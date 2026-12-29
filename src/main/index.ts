import { app, BrowserWindow, dialog, ipcMain, shell, clipboard, Menu } from 'electron'
import { fileURLToPath } from 'node:url'
import {realpath,stat} from 'node:fs/promises'
import {contained} from './files'
import { dirname, join, resolve, relative, isAbsolute, extname, basename } from 'node:path'
import { z } from 'zod'
import {ProjectStore} from './projects'
import {ProjectSourceRegistry} from './project-source-registry'
import {ProjectSubsets} from './project-subsets'
import {ProjectExports} from './project-exports'
import {projectFile,projectName,projectSource,type ProjectInfo,type ProjectRecent} from '../shared/project'
import {projectRecipeDraft} from '../shared/project-recipes'
import {col,query,conditionGroup} from './query-schema'
import {ChartPresets,chartConfiguration} from './chart-presets'
import {exportChartResult} from './chart-result-export'
import {exportStatisticsResult} from './statistics-result-export'
import { SqlService,type SqlTiming } from './sql-service'
import appIcon from '../../build/icon.png?asset'
import { Documents } from './documents'
import {initializeLanguage,languageState,changeLanguage} from './language'
import {t,formatList} from '../shared/i18n'
import {applicationInfo,copyApplicationInfo,thirdPartyNotices} from './app-info'
import {SettingsStore} from './settings'
import {SessionStore} from './session-store'
import {SessionController,SessionReferenceError} from './session-controller'
import {sessionViewSchema,type SessionStartup} from '../shared/session'
import {UpdatesService,releaseUrl} from './updates'
import {resetSettings,clearRecents,showDataFolder} from './settings-actions'
import {legacySettingsInputSchema,type SettingsState} from '../shared/settings'
import {applicationMenu,applicationShortcutHelp,type ApplicationMenuContext} from './application-menu'
import {applicationUiStateSchema,applicationCommandSchema,menuFingerprint} from './application-state'
import {MenuNativeEdits,nativeEditArguments} from './menu-native-edit'
import {removeMissingRecent} from './application-recents'
import {WindowClosePreparation,closePreparedArguments} from './application-close'
import {ApplicationWindowClose} from './application-window-close'
import {contextEditCommands,type ApplicationUiState} from '../shared/application'
import {detectPandoc,testPandoc} from './pandoc'
import {MenuPandocAvailability} from './menu-pandoc'
import {citationStyleIds} from '../shared/bibliography'
import { exportDocument,exportGraphic } from './export'
import { operateDocument } from './extract'
import { operationRequest } from './operation-schema'
import {viewRequest} from './large-view-schema'
import {isTableDocument} from '../shared/types'
import {textEncodings} from '../shared/csv-text'
import {contentSearchRequestSchema} from '../shared/content-search'
import type { Kind,TableEdit,TableOptions,TableExport,TableQuery,ExportRequest,TableRange,TableRangeEdit,TableTransformEdit } from '../shared/types'
const here=dirname(fileURLToPath(import.meta.url))
if(process.env.FREYALAB_USER_DATA)app.setPath('userData',resolve(process.env.FREYALAB_USER_DATA))
let window:BrowserWindow|undefined,windowReady:Promise<void>|undefined,docs:Documents,analytics:SqlService,presets:ChartPresets,settings:SettingsStore,updates:UpdatesService,settingsStartupNotice:string|undefined,quitting=false,quitRequested=false,closingWindow=false
let menuState:ApplicationUiState={activeId:null,mode:'split',focus:'none',locked:false,canEdit:false},menuSettings:SettingsState,menuRecents:string[]=[],menuSignature=''
let session:SessionController,sessionStartup:Promise<SessionStartup>|undefined,systemOpening=false
let projects:ProjectStore,projectSources:ProjectSourceRegistry,projectDraftFolder:string|undefined,menuProjectRecents:ProjectRecent[]=[]
let projectSubsets:ProjectSubsets
let projectExports:ProjectExports
let publishedProject:ProjectInfo|null=null,projectPublishGeneration=0,filesRoot:string|undefined
let projectSourceJob:{requestId:string;controller:AbortController}|undefined
const projectReference=projectSource.shape.id
const sourceFormat=projectSource.shape.format.pick({encoding:true,delimiter:true,header:true,eol:true}).partial()
let menuPandocAvailable=false
const menuPandoc=new MenuPandocAvailability(detectPandoc,()=>docs?.pandocPath,value=>{docs.pandocPath=value},value=>{menuPandocAvailable=value;refreshApplicationMenu()})
const nativeEdits=new MenuNativeEdits()
const closePreparation=new WindowClosePreparation(),applicationClose=new ApplicationWindowClose(closePreparation)
const waiting:string[]=[]
function sessionChanged(){window?.webContents.send('freya:event',{type:'session',closedTabs:session.closedCount});refreshApplicationMenu()}
async function startSession():Promise<SessionStartup>{
 if(!sessionStartup)sessionStartup=(async()=>{
  const state=await session.initial(),failures:string[]=[]
  if(state?.project){
   try{await projects.open(state.project);await publishProject()}
   catch{failures.push(basename(state.project));delete state.project}
  }
  if(state?.folder){
   try{const folder=await realpath(state.folder);if(!(await stat(folder)).isDirectory())throw new Error();docs.roots.add(folder);filesRoot=folder;state.folder=folder}
   catch{failures.push(basename(state.folder));delete state.folder}
  }
  return{session:state,systemOpening,failures,closedCount:session.closedCount}
 })()
 return sessionStartup
}
const id=z.uuid(),path=z.string().min(1).max(32768), text=z.string().max(20*1024*1024), rows=z.array(z.string().max(100)).max(2000000)
const csvView=z.enum(['table','text'])
const textEncoding=z.enum(textEncodings)
const range=z.object({top:z.number().int().nonnegative(),bottom:z.number().int().nonnegative(),left:col,right:col,query,revision:z.number().int().nonnegative()})
const rangeEdit=z.object({type:z.literal('range'),requestId:z.uuid().optional(),range,operation:z.enum(['fill','clear','trim','upper','lower','replace','paste','fillDown','series']),value:z.string().max(1024*1024).optional(),increment:z.string().max(1024*1024).optional(),unit:z.enum(['days','months']).optional(),find:z.string().max(10000).optional(),values:z.array(z.array(z.string().max(1024*1024)).max(100000)).max(100000).optional()})
const structureEdit=z.object({type:z.literal('structure'),operation:z.enum(['split','combine','deduplicate','normalize','headers','moveRows','moveColumns','commitOrder']),columns:z.array(col).max(200),revision:z.number().int().nonnegative(),requestId:z.uuid(),separator:z.string().max(64).optional(),name:z.string().max(10000).optional(),rowIds:rows.optional(),range:range.optional(),destination:z.number().int().nonnegative().optional(),query:query.optional()})
const emptyBase={type:z.literal('structure'),columns:z.array(col).min(1).max(2_000_000),revision:z.number().int().nonnegative(),requestId:id,includeSpaces:z.boolean()}
const emptyEdit=z.discriminatedUnion('operation',[
 z.strictObject({...emptyBase,operation:z.literal('fillEmpty'),columns:z.array(col).length(1),value:z.string().max(1024*1024)}),
 z.strictObject({...emptyBase,operation:z.literal('fillPrevious'),columns:z.array(col).length(1)}),
 z.strictObject({...emptyBase,operation:z.literal('deleteRowsWhere'),match:z.enum(['any','all'])})
])
const calculation=z.strictObject({
 type:z.literal('structure'),operation:z.literal('calculate'),name:z.string().min(1).max(10000),position:z.number().int().min(0).max(199),
 expression:z.string().trim().min(1).max(100000),columns:z.array(z.strictObject({index:z.number().int().min(0).max(198),read:z.enum(['text','number','date']),scale:z.number().int().min(0).max(12).optional()})).max(199),
 onError:z.enum(['empty','abort']),revision:z.number().int().nonnegative(),requestId:id
})
function isCalculation(value:unknown){return !!value&&typeof value==='object'&&'operation'in value&&value.operation==='calculate'}
function isEmptyCleanup(value:unknown){return !!value&&typeof value==='object'&&'operation'in value&&['fillEmpty','fillPrevious','deleteRowsWhere'].includes(value.operation as string)}
const edits=z.discriminatedUnion('type',[rangeEdit,structureEdit,
 z.object({type:z.literal('cell'),rowId:z.string().max(100),column:col,value:z.string().max(1024*1024)}),
 z.object({type:z.literal('paste'),rowId:z.string().max(100),column:col,values:z.array(z.array(z.string().max(1024*1024)).max(100000)).max(100000),view:z.object({query,revision:z.number().int().nonnegative()}).optional()}),
 z.object({type:z.literal('duplicateRows'),ids:rows.min(1)}),z.object({type:z.literal('duplicateColumn'),index:col}),
 z.object({type:z.literal('transform'),operation:z.enum(['trim','upper','lower']),rowIds:rows.min(1),columns:z.array(col).min(1).max(100000)}),
 z.object({type:z.literal('insertRow'),afterId:z.string().max(100).optional(),beforeId:z.string().min(1).max(100).optional()}).refine(value=>value.beforeId===undefined||value.afterId===undefined),z.object({type:z.literal('deleteRows'),ids:rows}),
 z.object({type:z.literal('insertColumn'),index:col,name:z.string().max(10000)}),z.object({type:z.literal('deleteColumn'),index:col}),z.object({type:z.literal('header'),index:col,name:z.string().max(10000)}),z.object({type:z.literal('replace'),find:z.string().min(1).max(10000),replacement:z.string().max(1024*1024),column:col.optional()})])
const tableExport=z.object({range:range.optional(),scope:z.enum(['all','filtered','selection']),query:query.optional(),rowIds:rows.optional(),columns:z.array(col).optional(),delimiter:z.enum([',',';','\t','|']).optional()})
async function publishProject(){
 const generation=++projectPublishGeneration,project=projects.active
 const [recents,paths]=await Promise.all([projects.recents(),projectSources.protectedPaths()])
 if(generation!==projectPublishGeneration)return
 const closing=!!publishedProject&&(project?.id!==publishedProject.id||project?.path!==publishedProject.path||project?.version!==publishedProject.version||project?.readonly!==publishedProject.readonly)
 if(closing){
  await Promise.all([projectSubsets.cancelCurrent(),projectExports.cancelCurrent()])
  if(generation!==projectPublishGeneration)return
  for(const record of [...docs.records.values()])if(record.info.analysisSubset){
   const id=record.info.id;analytics.forget(id)
   await docs.close(id).catch(error=>{if(docs.records.has(id))throw error})
  }
 }
 if(generation!==projectPublishGeneration)return
 if(project&&(!publishedProject||closing))filesRoot=project.path
 publishedProject=project;menuProjectRecents=recents
 docs.setProjectSources(paths,closing)
 if(project)docs.roots.add(project.path)
 const [sources,results]=await Promise.all([projectSources.list(),projectExports.list()])
 if(generation!==projectPublishGeneration)return
 window?.webContents.send('freya:event',{type:'project',project,projectRecents:recents,projectSources:sources,projectRecipes:recipeViews(sources),projectResults:results})
 if(project&&projects.recentWriteFailed)window?.webContents.send('freya:event',{type:'error',message:t('project.error.recentWrite')})
 refreshApplicationMenu()
}
async function refreshProjectSources(){
 const generation=projectPublishGeneration,project=projects.active
 const [projectSourcesNow,results]=await Promise.all([projectSources.list(),projectExports.list()])
 if(generation===projectPublishGeneration&&project===projects.active)window?.webContents.send('freya:event',{type:'project',projectSources:projectSourcesNow,projectRecipes:recipeViews(projectSourcesNow),projectResults:results})
}
function recipeViews(sources:Awaited<ReturnType<ProjectSourceRegistry['list']>>){
 return projects.recipeViews().map(recipe=>{
  const source=sources.find(source=>source.id===recipe.rootSourceId)
  return{...recipe,sourceStatus:source?.status,executable:recipe.executable&&source?.status==='verified',reason:recipe.reason??(source?.status==='verified'?undefined:t(source?.status==='external'?'project.source.authorize':source?.status==='changed'?'project.source.changed':'project.source.missing'))}
 })
}
async function keepProjectChanges(){
 const result=await dialog.showMessageBox(window!,{type:'warning',message:t('project.error.changed'),buttons:[t('project.reload'),t('project.keepMine')],defaultId:0,cancelId:0})
 return result.response===1
}
async function chooseProjectCsv(defaultPath?:string){
 if(process.env.FREYALAB_TEST==='1'&&process.env.FREYALAB_TEST_PROJECT_SOURCE_PATH)return process.env.FREYALAB_TEST_PROJECT_SOURCE_PATH
 const result=await dialog.showOpenDialog(window!,{title:t('project.source.add'),buttonLabel:t('dialog.open.button'),defaultPath,properties:['openFile'],filters:[{name:'CSV/TSV',extensions:['csv','tsv']}]})
 return result.canceled?null:result.filePaths[0]??null
}
async function projectSourceOperation(requestId:string,run:(signal:AbortSignal,progress:(bytes:number,total:number)=>void)=>Promise<boolean>){
 if(projectSourceJob)throw new Error(t('project.source.busy'))
 const controller=new AbortController()
 projectSourceJob={requestId,controller}
 try{
  const result=await run(controller.signal,(bytes,total)=>window?.webContents.send('freya:event',{type:'project-source-progress',sourceProgress:{requestId,bytes,total}}))
  await publishProject();return result
 }catch(error){if(controller.signal.aborted)return false;throw error}
 finally{projectSourceJob=undefined}
}
async function openProjectSource(sourceId:string){
 const source=projects.sources.find(source=>source.id===sourceId)
 if(!source)throw new Error(t('project.source.missing'))
 let target:string
 try{target=await projectSources.openPath(sourceId)}
 catch(error){
  if(!source.external)throw error
  const selected=await chooseProjectCsv(source.path);if(!selected)return null
  await projectSources.authorizeExternal(sourceId,selected);await publishProject()
  target=await projectSources.openPath(sourceId)
 }
 docs.grants.add(target)
 const document=(await openPaths([target]))[0]??null
 await refreshProjectSources()
 return document
}
async function openProjectFolder(folder:string,optional=false){
 try{const project=await(optional?projects.maybeOpen(folder):projects.open(folder));if(project)await publishProject()}
 catch(error){
  const options:Electron.MessageBoxOptions={type:'error',title:t('project.error.title'),message:error instanceof Error?error.message:String(error),buttons:[t('project.showFolder'),t('dialog.cancel')],defaultId:1,cancelId:1}
  const result=window?await dialog.showMessageBox(window,options):await dialog.showMessageBox(options)
  if(result.response===0)await shell.openPath(folder)
 }
}
async function pickFolder(newProject=false){
 if(process.env.FREYALAB_TEST==='1'&&process.env.FREYALAB_TEST_FOLDER)return resolve(process.env.FREYALAB_TEST_FOLDER)
 const result=await dialog.showOpenDialog(window!,{title:t(newProject?'project.pickFolder':'dialog.folder.title'),buttonLabel:t('dialog.open.button'),properties:newProject?['openDirectory','createDirectory']:['openDirectory']})
 return result.canceled?null:result.filePaths[0]??null
}
async function openPaths(paths:string[],fromSystem=false){const result=[];for(const p of paths){if(!await docs.allowed(p))throw new Error('Abre el archivo desde el selector o arrástralo a la ventana.');if(basename(p)===projectFile){await openProjectFolder(dirname(p));continue}const document=await docs.open(p,undefined,fromSystem&&(await settings.get()).values.abrirDesdeSistema==='leer');result.push(document);window?.webContents.send('freya:event',{type:'opened',document})}return result}
function assertSender(event:Electron.IpcMainInvokeEvent|Electron.IpcMainEvent){if(!window||event.sender!==window.webContents||event.senderFrame!==window.webContents.mainFrame)throw new Error('Origen no autorizado.')}
function applicationContext():ApplicationMenuContext {
 const documents=docs?[...docs.records.keys()].map(key=>{
  const{id,name,kind,readonly,locked,dirty,csvView,projectSource}=docs.info(key)
  return{id,name,kind,readonly,locked,dirty,projectSource,...(kind==='csv'?{csvView:csvView??'table'}:{})}
 }):[]
 return{...menuState,documents,closedTabs:session?.closedCount??0,recents:menuRecents,projectRecents:menuProjectRecents,projectActive:!!projects.active&&!projects.active.readonly,theme:menuSettings.values.tema,sidebar:menuSettings.values.barraLateral.visible,development:!app.isPackaged,showDevTools:menuSettings.values.avanzado.herramientasDeDesarrollo,updatesReady:true,docxAvailable:menuPandocAvailable,emojiSupported:app.isEmojiPanelSupported?.()??false}
}
function refreshApplicationMenu(){
 const context=applicationContext(),signature=languageState().language+'\n'+menuFingerprint(context)
 if(signature===menuSignature)return;menuSignature=signature
 Menu.setApplicationMenu(Menu.buildFromTemplate(applicationMenu(context,(id,argument)=>{const recent=typeof argument==='number'?(id==='file.openRecent'?context.recents[argument]:id==='file.openRecentProject'?context.projectRecents?.[argument]?.path:undefined):undefined;void dispatchApplicationCommand(id,argument,recent).catch(error=>window?.webContents.send('freya:event',{type:'error',message:error.message}))})))
}
async function refreshMenuRecents(){menuRecents=z.array(path).safeParse(await docs.recents()).data??[];refreshApplicationMenu()}
async function dispatchApplicationCommand(id:string,argument?:string|number,recent?:string){
 const command=applicationCommandSchema.parse({id,...(argument!==undefined?{argument}:{})})
 const target=await createApplicationWindow()
 if(id==='insert.emoji'){const context=applicationContext(),doc=context.documents.find(doc=>doc.id===context.activeId);if(doc?.kind==='markdown'&&!doc.readonly&&!doc.locked&&context.mode!=='preview'&&!context.locked&&app.isEmojiPanelSupported?.())app.showEmojiPanel();return}
 if(id==='file.openRecentProject'){if(recent){await projects.openRecent(recent);await publishProject()}return}
 if(id==='file.openRecent'){
  if(!recent)return;docs.grants.add(resolve(recent))
  try{await openPaths([recent])}catch(error){
   if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error
   try{await removeMissingRecent(recent)}catch{throw new Error(t('menu.file.missingRecentUnchanged',{name:basename(recent)}))}
   await refreshMenuRecents();target.webContents.send('freya:event',{type:'recents'});throw new Error(t('menu.file.missingRecent',{name:basename(recent)}))
  }
  await refreshMenuRecents();return
 }
 if(id==='window.zoom'){if(target.isMaximized())target.unmaximize();else target.maximize();return}
 const context=applicationContext(),document=context.documents.find(document=>document.id===context.activeId)
 const nonce=nativeEdits.issue(target.webContents.id,id,context.canEdit!==false&&(context.focus==='field'||context.focus==='sql'||!document?.readonly&&!document?.locked))
 target.webContents.send('freya:command',{...command,...(nonce?{nonce}:{})})
}
function changedSettings(state:SettingsState,explicitLanguage=false):SettingsState {
 menuSettings=state
 session?.preferenceChanged()
 if(explicitLanguage||state.values.idioma!==languageState().preference){const language=changeLanguage(state.values.idioma);window?.webContents.send('freya:event',{type:'language',language})}
 window?.webContents.send('freya:event',{type:'settings',settings:state})
 refreshApplicationMenu()
 return state
}
function setApplicationState(state:ApplicationUiState){
 menuState={...state,locked:closingWindow||state.locked,activeId:state.activeId&&docs.records.has(state.activeId)?state.activeId:null};refreshApplicationMenu()
}
async function handle(operation:string,args:unknown[]){
 const [a,b,c,d]=args
 switch(operation){
 case'application:state':{const [state]=z.tuple([applicationUiStateSchema]).parse(args);setApplicationState(state);return}
 case'application:contextEdit':{
  const[id,state]=z.tuple([z.enum(contextEditCommands),applicationUiStateSchema]).parse(args)
  if(state.focus==='none'||state.focus==='grid'||(id==='edit.cut'||id==='edit.copy')&&state.hasSelection!==true)return
  setApplicationState(state)
  if(!applicationShortcutHelp(applicationContext()).some(command=>command.id===id&&command.enabled))return
  await dispatchApplicationCommand(id);return
 }
 case'application:emoji':{z.tuple([]).parse(args);const context=applicationContext(),doc=context.documents.find(doc=>doc.id===context.activeId);if(doc?.kind==='markdown'&&!doc.readonly&&!doc.locked&&context.mode!=='preview'&&!context.locked&&app.isEmojiPanelSupported?.())app.showEmojiPanel();return}
 case'application:shortcuts':z.tuple([]).parse(args);return{platform:process.platform,commands:applicationShortcutHelp(applicationContext())}
 case'language':return languageState()
 case'appInfo':z.tuple([]).parse(args);return applicationInfo()
 case'copyAppInfo':z.tuple([]).parse(args);return copyApplicationInfo()
 case'thirdPartyNotices':z.tuple([]).parse(args);return thirdPartyNotices()
 case'updates:check':{z.tuple([]).parse(args);const result=await updates.check();changedSettings(await settings.get());return result}
 case'updates:cancel':z.tuple([]).parse(args);updates.cancel();return
 case'updates:skip':{const[version]=z.tuple([z.string().max(256)]).parse(args);return changedSettings(await updates.skip(version))}
 case'updates:remind':z.tuple([]).parse(args);return changedSettings(await updates.remind())
 case'updates:open':{const[url]=z.tuple([z.string().max(2048)]).parse(args);if(!releaseUrl(url))throw new Error(t('updates.error.invalid'));await shell.openExternal(url);return}
 case'settings:get':{z.tuple([]).parse(args);const state=await settings.get();return changedSettings(settingsStartupNotice&&!state.notice?{...state,notice:settingsStartupNotice}:state)}
 case'settings:set':{const [patch]=z.tuple([z.unknown()]).parse(args),state=await settings.set(patch);settingsStartupNotice=undefined;const result=changedSettings(state,typeof patch==='object'&&patch!==null&&Object.hasOwn(patch,'idioma'));if(!state.values.reabrirUltimo)await session.flush();return result}
 case'settings:migrate':{const [previous]=z.tuple([legacySettingsInputSchema]).parse(args);return changedSettings(await settings.migrate(previous))}
 case'settings:reset':{z.tuple([]).parse(args);const state=await resetSettings(settings,window);if(!state)return null;settingsStartupNotice=undefined;return changedSettings(state,true)}
 case'recents:clear':{z.tuple([]).parse(args);const cleared=await clearRecents(window);if(cleared){await session.clear();sessionStartup=Promise.resolve({session:null,systemOpening:false,failures:[],closedCount:0});sessionChanged()}return cleared}
 case'session:initial':z.tuple([]).parse(args);return startSession()
 case'session:ready':z.tuple([]).parse(args);session.ready();return
 case'session:update':{const[view]=z.tuple([sessionViewSchema]).parse(args);session.update(view);return}
 case'session:restore':{const[index]=z.tuple([z.number().int().min(0).max(19)]).parse(args);await startSession();return session.restore(index)}
 case'session:reopen':{z.tuple([]).parse(args);const result=await session.reopen();sessionChanged();return result}
 case'session:flush':z.tuple([]).parse(args);await session.flush();return
 case'settings:showDataFolder':z.tuple([]).parse(args);return showDataFolder()
 case'setLanguage':{const [preference]=z.tuple([z.enum(['sistema','es','en'])]).parse(args);changedSettings(await settings.set({idioma:preference}),true);settingsStartupNotice=undefined;return languageState()}
 case'pandocStatus':z.tuple([]).parse(args);return menuPandoc.refresh()
 case'pandocChoose':{
  z.tuple([]).parse(args)
  const selected=await dialog.showOpenDialog(window!,{title:t('pandoc.dialog.choose'),buttonLabel:t('dialog.open.button'),properties:['openFile']})
  if(selected.canceled)return menuPandoc.refresh()
  return menuPandoc.choose(selected.filePaths[0])
 }
 case'pandocTest':{z.tuple([]).parse(args);const status=await menuPandoc.refresh();if(!status.available)throw new Error(status.reason);return testPandoc(status.path)}
 case'open':{const result=await dialog.showOpenDialog(window!,{title:t('dialog.open.title'),buttonLabel:t('dialog.open.button'),properties:['openFile','multiSelections'],filters:[{name:t('dialog.open.filter'),extensions:['md','markdown','txt','mmd','mermaid','csv','tsv','freyalab']}]});for(const p of result.filePaths)docs.grants.add(resolve(p));return result.canceled?[]:openPaths(result.filePaths)}
 case'openPaths':return openPaths(z.array(path).max(100).parse(a))
 case'csvOpen':{const target=path.parse(a),view=csvView.parse(b);if(!await docs.allowed(target))throw new Error(t('csvText.openAuthorized'));const previous=new Map([...docs.records].map(([key,record])=>[key,record.info.csvView??'table'])),document=await docs.open(target,view);if(previous.has(document.id)&&previous.get(document.id)!==document.csvView)analytics.forget(document.id);window?.webContents.send('freya:event',{type:'opened',document});return document}
 case'csvView':{const key=id.parse(a),before=docs.info(key).csvView,document=await docs.setCsvView(key,csvView.parse(b),z.enum(['save','discard']).optional().parse(c));if(before!==document.csvView)analytics.forget(key);return document}
 case'csvViewInfo':{const target=path.parse(a);if(!await docs.allowed(target))throw new Error(t('csvText.openAuthorized'));return docs.csvViewInfo(target)}
 case'new':return docs.create(z.enum(['markdown','text','mermaid','csv']).parse(a) as Kind)
 case'documentShow':{const[key]=z.tuple([id]).parse(args),target=docs.records.get(key)?.info.path;if(!target)throw new Error(t('context.reveal.unsaved'));shell.showItemInFolder(target);return}
 case'fileShow':{
  const[requested]=z.tuple([path]).parse(args),root=filesRoot
  let target:string
  try{if(!root)throw new Error();target=await realpath(resolve(requested));if(!await contained(root,target)||filesRoot!==root)throw new Error()}
  catch{throw new Error(t('context.reveal.unavailable'))}
  shell.showItemInFolder(target);return
 }
 case'folder':{const folder=await pickFolder();if(folder){filesRoot=folder;docs.roots.add(folder);await openProjectFolder(folder,true)}return folder}
 case'project:state':{z.tuple([]).parse(args);const [sources,results]=await Promise.all([projectSources.list(),projectExports.list()]);return{project:projects.active,recents:await projects.recents(),sources,recipes:recipeViews(sources),results}}
 case'project:pickFolder':{z.tuple([]).parse(args);const folder=await pickFolder(true);if(!folder)return null;projectDraftFolder=folder;return{path:folder,name:basename(folder)}}
 case'project:cancelCreate':{z.tuple([]).parse(args);projectDraftFolder=undefined;return}
 case'project:create':{const[name,suggested]=z.tuple([projectName,z.boolean()]).parse(args),folder=projectDraftFolder;projectDraftFolder=undefined;if(!folder)throw new Error(t('project.pickFolder'));await projects.create(folder,name,suggested);await publishProject();return}
 case'project:close':{const[key]=z.tuple([z.string().min(1).max(32768)]).parse(args);await projects.close(key);await publishProject();return}
 case'project:show':{const[key]=z.tuple([z.string().min(1).max(32768)]).parse(args),project=projects.active;if(!project||project.id!==key)throw new Error(t('project.error.reference'));shell.showItemInFolder(join(project.path,projectFile));return}
 case'project:rename':{
  const[key,name]=z.tuple([projectReference,projectName]).parse(args)
  await projects.rename(key,name,keepProjectChanges)
  await publishProject();return
 }
 case'project:openRecent':{const[target]=z.tuple([path]).parse(args);await projects.openRecent(target);await publishProject();return}
 case'project:forgetRecent':{const[target]=z.tuple([path]).parse(args);await projects.forgetRecent(target);menuProjectRecents=await projects.recents();window?.webContents.send('freya:event',{type:'project',projectRecents:menuProjectRecents});refreshApplicationMenu();return}
 case'project:pickSource':{
  const [argument]=z.tuple([path.optional()]).parse(args),selected=argument??await chooseProjectCsv()
  if(!selected)return null
  const record=[...docs.records.values()].find(record=>record.info.path===selected&&record.info.kind==='csv'),current=record?.info
  const options=current?sourceFormat.safeParse({encoding:current.encoding,delimiter:current.delimiter,header:current.hasHeader}).data??{}:{}
  return projectSources.prepare(selected,options,argument===undefined)
 }
 case'project:inspectSource':{const[draft,format]=z.tuple([id,sourceFormat]).parse(args);return projectSources.inspectDraft(draft,format)}
 case'project:discardSourceDraft':{z.tuple([]).parse(args);projectSources.cancelDraft();return}
 case'project:registerSource':{
  const[project,draft,format,request]=z.tuple([projectReference,id,sourceFormat,id]).parse(args)
  const release=docs.reserveProjectSource(projectSources.registrationTarget(draft))
  try{return await projectSourceOperation(request,(signal,progress)=>projectSources.register(project,draft,format,signal,progress,keepProjectChanges))}
  finally{release()}
 }
 case'project:reregisterSource':{
  const[project,source,request]=z.tuple([projectReference,projectReference,id]).parse(args)
  return projectSourceOperation(request,(signal,progress)=>projectSources.reregister(project,source,signal,progress,keepProjectChanges))
 }
 case'project:openSource':{const[source]=z.tuple([projectReference]).parse(args);return openProjectSource(source)}
 case'project:showSource':{const[source]=z.tuple([projectReference]).parse(args);shell.showItemInFolder(await projectSources.openPath(source));return}
 case'project:forgetSource':{const[project,source]=z.tuple([projectReference,projectReference]).parse(args);await projectSources.forget(project,source,keepProjectChanges);await publishProject();return}
 case'project:relinkSource':{
  const[project,source,request]=z.tuple([projectReference,projectReference,id]).parse(args)
  let release:(()=>void)|undefined
  try{return await projectSourceOperation(request,async signal=>{
   const candidate=await projectSources.find(source,signal)
   if(!candidate)throw new Error(t('project.source.notFound'))
   const confirmation=await dialog.showMessageBox(window!,{type:'question',message:t('project.source.relinkConfirm',{name:basename(candidate)}),buttons:[t('project.source.relink'),t('dialog.cancel')],defaultId:1,cancelId:1})
   if(confirmation.response!==0)return false
   release=docs.reserveProjectSource(candidate)
   return projectSources.relink(project,source,candidate,signal,keepProjectChanges)
  })}finally{release?.()}
 }
 case'project:cancelSource':{const[request]=z.tuple([id]).parse(args);if(projectSourceJob?.requestId===request)projectSourceJob.controller.abort();return}
 case'project:recipeTry':{const[project,draft,request]=z.tuple([projectReference,projectRecipeDraft,id]).parse(args);try{return await projectSubsets.try(project,draft,request)}finally{await refreshProjectSources()}}
 case'project:recipeAnalyze':{const[project,recipe,request]=z.tuple([projectReference,projectReference,id]).parse(args);try{return await projectSubsets.analyze(project,recipe,request)}finally{await refreshProjectSources()}}
 case'project:recipeCancel':{const[request]=z.tuple([id]).parse(args);await Promise.all([projectSubsets.cancel(request),projectExports.cancel(request)]);return}
 case'project:recipeExport':{const[project,recipe,request]=z.tuple([projectReference,projectReference,id]).parse(args);try{return await projectExports.export(project,recipe,request,keepProjectChanges)}finally{await publishProject()}}
 case'project:registerResult':{const[project,result]=z.tuple([projectReference,projectReference]).parse(args);try{return await projectExports.register(project,result,keepProjectChanges)}finally{await publishProject()}}
 case'project:openResult':{const[project,result]=z.tuple([projectReference,projectReference]).parse(args);try{return await projectExports.open(project,result)}finally{await publishProject()}}
 case'project:showResult':{const[project,result]=z.tuple([projectReference,projectReference]).parse(args);shell.showItemInFolder(await projectExports.path(project,result));return}
 case'project:resultSource':{const[project,result]=z.tuple([projectReference,projectReference]).parse(args);return projectExports.prepareSource(project,result)}
 case'project:forgetResult':{const[project,result]=z.tuple([projectReference,projectReference]).parse(args);const saved=await projectExports.forget(project,result,keepProjectChanges);await publishProject();return saved}
 case'project:saveRecipe':{const[project,draft]=z.tuple([projectReference,projectRecipeDraft]).parse(args);const saved=await projects.saveRecipe(project,draft,keepProjectChanges);await publishProject();return saved}
 case'project:renameRecipe':{const[project,recipe,name]=z.tuple([projectReference,projectReference,projectName]).parse(args);const saved=await projects.renameRecipe(project,recipe,name,keepProjectChanges);await publishProject();return saved}
 case'project:removeRecipe':{const[project,recipe]=z.tuple([projectReference,projectReference]).parse(args);const saved=await projects.removeRecipe(project,recipe,keepProjectChanges);await publishProject();return saved}
 case'tree':return docs.tree(path.parse(a))
 case'findFiles':return docs.findFiles(path.parse(a),z.string().min(1).max(500).parse(b))
 case'cancelFileSearch':return docs.cancelFileSearch()
 case'findContent':{const[request]=z.tuple([contentSearchRequestSchema]).parse(args);return docs.findContent(request)}
 case'cancelContentSearch':{z.tuple([]).parse(args);return docs.cancelContentSearch()}
 case'listTags':return docs.listTags(path.parse(a))
 case'cancelTagList':return docs.cancelTagList()
 case'quickView':{const[target]=z.tuple([path]).parse(args),before=[...docs.records.keys()];const result=await docs.quickView(target);for(const key of before)if(!docs.records.has(key))analytics.forget(key);return result}
 case'promoteQuickView':{const[key,edit]=z.tuple([id,z.boolean()]).parse(args);return docs.promoteQuickView(key,edit)}
 case'closeQuickView':{z.tuple([]).parse(args);const before=[...docs.records.keys()];await docs.closeQuickView();for(const key of before)if(!docs.records.has(key))analytics.forget(key);return}
 case'documents':return[...docs.records.keys()].map(key=>docs.info(key))
 case'bibliography':return docs.bibliography(id.parse(a),text.parse(b))
 case'setLocked':{const[documentId,locked]=z.tuple([id,z.boolean()]).parse(args);return docs.setLocked(documentId,locked)}
 case'update':return docs.update(id.parse(a),text.parse(b))
 case'save':return docs.save(id.parse(a),z.boolean().optional().parse(b))
 case'close':{const key=id.parse(a),record=docs.get(key),closed=await docs.close(key);if(closed){analytics.forget(key);session.closed(record.info);sessionChanged()}return closed}
 case'reload':return docs.reload(id.parse(a))
 case'reopenTextEncoding':{const[key,encoding]=z.tuple([id,textEncoding]).parse(args);return docs.reopenTextEncoding(key,encoding)}
 case'saveTextEncoding':{const[key,encoding]=z.tuple([id,textEncoding]).parse(args);return docs.saveTextEncoding(key,encoding)}
 case'copyTable':{docs.requireTable(id.parse(a));const options=tableExport.parse(b),format=z.enum(['tsv','markdown']).parse(c),output=await docs.table.call<string>(format==='markdown'?'markdown':'clipboard',a,options);if(Buffer.byteLength(output,'utf8')>8*1024*1024)throw new Error('La copia supera 8 MiB. Reduce la selección o expórtala.');await clipboard.writeText(output);return}
 case'pasteTable':{const key=id.parse(a);docs.assertProjectEditable(key);docs.requireTable(key);const selected=range.parse(b);await docs.table.call('rangePreview',a,{type:'range',range:selected,operation:'clear'});const content=await clipboard.readText();if(Buffer.byteLength(content,'utf8')>8*1024*1024)throw new Error('El portapapeles supera 8 MiB. Pega un bloque menor.');return content}
 case'transformPreview':{const key=id.parse(a);docs.assertProjectEditable(key);if(isCalculation(b))return analytics.calculatePreview(key,calculation.parse(b));docs.requireTable(key);return docs.table.call('transformPreview',key,isEmptyCleanup(b)?emptyEdit.parse(b):structureEdit.parse(b))}
 case'rangePreview':{const key=id.parse(a);docs.assertProjectEditable(key);docs.requireTable(key);return docs.table.call('rangePreview',key,rangeEdit.parse(b) as TableRangeEdit)}
 case'rangeClipboard':docs.requireTable(id.parse(a));return docs.table.call('rangeClipboard',a,range.parse(b) as TableRange)
 case'page':docs.requireTable(id.parse(a));return docs.table.call('page',a,query.parse(b) as TableQuery)
 case'viewStart':docs.requireTable(id.parse(a));return docs.table.call('viewStart',a,viewRequest.parse(b))
 case'viewState':docs.requireTable(id.parse(a));return docs.table.call('viewState',a)
 case'viewCancel':docs.requireTable(id.parse(a));return docs.table.call('viewCancel',a,z.uuid().parse(b))
 case'viewClear':docs.requireTable(id.parse(a));return docs.table.call('viewClear',a)
 case'edit':{const key=id.parse(a);return isCalculation(b)?analytics.calculateApply(key,calculation.parse(b)):docs.tableEdit(key,(isEmptyCleanup(b)?emptyEdit.parse(b):edits.parse(b)) as TableEdit)}
 case'options':return docs.tableOptions(id.parse(a),z.object({encoding:z.enum(['utf8','utf16le','win1252']).optional(),delimiter:z.enum([',',';','\t','|']).optional(),header:z.boolean().optional()}).parse(b) as TableOptions)
 case'undo':return docs.undo(id.parse(a),z.boolean().optional().parse(b))
 case'chartPresets':return presets.list()
 case'saveChartPreset':{const document=docs.info(id.parse(a));if(!isTableDocument(document))throw new Error('Abre un CSV para guardar el gráfico.');return presets.save(b,document.headers??[])}
 case'deleteChartPreset':return presets.delete(id.parse(a))
 case'sqlRun':return analytics.run(z.object({requestId:z.uuid(),sources:z.array(z.object({id,revision:z.number().int().nonnegative(),query:query.optional(),where:conditionGroup.optional()})).min(1).max(4),sql:z.string().trim().min(1).max(100000)}).parse(a))
 case'sqlPage':return analytics.page(id.parse(a),z.number().int().min(0).max(9999).parse(b))
 case'sqlCancel':return analytics.cancel(id.parse(a))
 case'analyzeColumn':docs.requireTable(id.parse(a));return docs.table.call('analyzeColumn',a,z.object({column:col,otherColumn:col.optional(),query:query.optional(),revision:z.number().int().nonnegative(),requestId:z.uuid(),frequencyOffset:z.number().int().min(0).max(2000000),duplicatesOnly:z.boolean(),bins:z.number().int().min(1).max(30),profileOnly:z.literal(true).optional()}).parse(b))
 case'cancelAnalysis':{const key=id.parse(a),requestId=id.parse(b);docs.requireTable(key);analytics.cancelCalculation(key,requestId);return docs.table.call('cancelAnalysis',key,requestId)}
 case'operation':{const key=id.parse(a),outcome=await operateDocument(docs,key,operationRequest.parse(b));if(outcome?.document)window?.webContents.send('freya:event',{type:'opened',document:outcome.document});return outcome}
 case'cancelOperation':docs.requireTable(id.parse(a));return docs.table.call('cancelOperation',z.uuid().parse(b))
 case'cancelOpen':return docs.table.call('cancelOpen',id.parse(a)) // el documento aún no está en `records`: se está abriendo
 case'stats':docs.requireTable(id.parse(a));return docs.table.call('stats',a,rows.nullable().parse(b),z.array(col).max(100000).parse(c),z.object({requestId:z.uuid(),revision:z.number().int().nonnegative(),range:range.optional(),lane:z.literal('selection').optional()}).strict().optional().parse(d))
 case'markdown':docs.requireTable(id.parse(a));return docs.table.call('markdown',a,tableExport.parse(b) as TableExport)
 case'exportChartResult':return exportChartResult(docs,analytics,id.parse(a),z.object({requestId:id,revision:z.number().int().nonnegative(),configuration:chartConfiguration,format:z.enum(['csv','json','md']),protectFormulas:z.boolean()}).strict().parse(b))
 case'exportStatisticsResult':return exportStatisticsResult(docs,id.parse(a),b)
 case'exportGraphic':return exportGraphic(docs,id.parse(a),z.object({format:z.enum(['svg','png','pdf']),svg:text.min(1),revision:z.number().int().nonnegative()}).strict().parse(b))
 case'export':return exportDocument(docs,id.parse(a),z.object({format:z.enum(['pdf','html','svg','png','csv','tsv','docx']),html:text.optional(),svg:text.optional(),table:tableExport.optional(),revision:z.number().int().nonnegative().optional(),citationStyle:z.enum(citationStyleIds).optional()}).parse(b) as ExportRequest)
 case'locateImage':return docs.locateImage(id.parse(a),z.string().min(1).max(16*1024*1024).parse(b))
 case'chooseImage':{const[document,request]=z.tuple([id,z.object({revision:z.number().int().nonnegative(),from:z.number().int().nonnegative(),to:z.number().int().nonnegative()}).strict()]).parse(args);return docs.chooseImage(document,request)}
 case'insertImage':{const[document,request]=z.tuple([id,z.object({revision:z.number().int().nonnegative(),from:z.number().int().nonnegative(),to:z.number().int().nonnegative(),mime:z.string().min(1).max(100),data:z.instanceof(Uint8Array)}).strict()]).parse(args);return docs.insertImage(document,request)}
 case'image':return docs.image(id.parse(a),z.string().max(16*1024*1024).parse(b))
 case'link':{const url=z.url().parse(a),target=new URL(url);if(!['https:','http:','mailto:'].includes(target.protocol))throw new Error('Solo se permiten enlaces web o de correo.');if(target.protocol==='mailto:'&&[...target.searchParams.keys()].some(key=>['attach','attachment'].includes(key.toLowerCase())))throw new Error('No se permiten adjuntos en enlaces de correo.');await shell.openExternal(url);return}
 case'recents':{const recents=await docs.recents();for(const p of recents)docs.grants.add(resolve(p));return recents}
 case'recoveries':return docs.listRecoveries()
 case'recover':return docs.recover(id.parse(a))
 case'discardRecovery':return docs.discardRecovery(id.parse(a))
 default:throw new Error('Operación no compatible.')
 }
}
function openSystemPaths(paths:string[],focus=false){
 if(quitting)return
 if(paths.length)systemOpening=true
 if(!docs||closingWindow){waiting.push(...paths);return}
 for(const path of paths)docs.grants.add(resolve(path))
 void createApplicationWindow().then(target=>{if(focus){target.show();target.focus()}return openPaths(paths,true)}).then(()=>refreshMenuRecents()).catch(error=>{try{window?.webContents.send('freya:event',{type:'error',message:error.message})}catch{}})
}
function resumeSystemPaths(){if(!quitting&&!closingWindow&&waiting.length)openSystemPaths(waiting.splice(0),true)}
app.on('open-file',(event,path)=>{event.preventDefault();openSystemPaths([path])})
if(!app.requestSingleInstanceLock()&&process.env.FREYALAB_TEST!=='1')app.quit()
app.on('second-instance',(_event,argv)=>{openSystemPaths(argv.filter(p=>/\.(md|markdown|csv|tsv|mmd|mermaid|txt)$/i.test(p)&&!p.startsWith('-')),true)})
app.whenReady().then(async()=>{
 app.setName('FreyaLab')
 initializeLanguage(app.getPreferredSystemLanguages(),process.env)
 settings=new SettingsStore(join(app.getPath('userData'),'settings.json'))
 updates=new UpdatesService(settings,app.getVersion())
 const initialSettings=await settings.get();settingsStartupNotice=initialSettings.notice;menuSettings=initialSettings
 initializeLanguage(app.getPreferredSystemLanguages(),process.env,initialSettings.values.idioma)
 projects=new ProjectStore(app.getPath('userData'));menuProjectRecents=await projects.recents().catch(()=>[])
 docs=new Documents(event=>{
  window?.webContents.send('freya:event',event);refreshApplicationMenu()
  if(event.type==='external'&&event.id&&docs.records.has(event.id)&&docs.info(event.id).projectSource==='protected')void refreshProjectSources().catch(()=>{})
 })
 projectSources=new ProjectSourceRegistry(projects,path=>docs.allowed(path),path=>docs.assertProjectSourceClean(path),path=>[...docs.records.values()].find(record=>record.info.path===path)?.info)
 projectSubsets=new ProjectSubsets(projects,projectSources,docs.table,docs)
 projectExports=new ProjectExports(projects,projectSources,docs.table,docs,undefined,error=>{if(error)window?.webContents.send('freya:event',{type:'error',message:error.message});else void publishProject().catch(error=>window?.webContents.send('freya:event',{type:'error',message:error.message}))})
 session=new SessionController({enabled:()=>menuSettings.values.reabrirUltimo,documents:()=>[...docs.records.keys()].map(id=>docs.info(id)),folderAllowed:path=>docs.roots.has(resolve(path)),project:()=>projects.active?.path??null,
  restore:async state=>{docs.grants.add(resolve(state.path));return docs.restoreSession(state.path,state.view,state.locked,!!state.readonly)},
  store:new SessionStore(join(app.getPath('userData'),'session.json'),()=>window?.webContents.send('freya:event',{type:'error',message:t('session.saveFailed')}))})
 docs.table.recipeProgress=recipeProgress=>window?.webContents.send('freya:event',{type:'project-recipe-progress',recipeProgress})
 if(process.env.FREYALAB_TEST==='1'&&process.env.FREYALAB_TEST_PANDOC_PATH)docs.pandocPath=process.env.FREYALAB_TEST_PANDOC_PATH
 void menuPandoc.refresh().catch(error=>window?.webContents.send('freya:event',{type:'error',message:error.message}))
 presets=new ChartPresets(join(app.getPath('userData'),'chart-presets.json'))
 const analysisTimings:SqlTiming[]|undefined=process.env.FREYALAB_TEST==='1'&&process.env.FREYALAB_TEST_ANALYSIS_PROFILE==='1'?[]:undefined
 if(analysisTimings)Reflect.set(globalThis,'freyaSQLTimings',analysisTimings)
 analytics=new SqlService(docs,progress=>window?.webContents.send('freya:event',{type:'analysis',progress}),analysisTimings?value=>{analysisTimings.push(value);if(analysisTimings.length>100)analysisTimings.shift()}:undefined)
 ipcMain.handle('freya',async(event,operation,...args)=>{assertSender(event);try{const result=await handle(z.string().max(100).parse(operation),args);if(['open','openPaths','save','saveTextEncoding','recover','recents:clear','promoteQuickView','setLocked'].includes(operation)){await refreshMenuRecents();if(projects.active&&projects.results.length)await publishProject();if(operation==='recents:clear')window?.webContents.send('freya:event',{type:'recents'})}else if(['new','close','reload','reopenTextEncoding','quickView','closeQuickView'].includes(operation))refreshApplicationMenu();return result}catch(e){throw new Error(e instanceof z.ZodError?t('error.invalidOperation'):e instanceof SessionReferenceError?e.message:(e as Error).message)}})
 ipcMain.on('freya:drop',(event,paths)=>{assertSender(event);for(const p of z.array(path).max(100).parse(paths))docs.grants.add(resolve(p))})
 ipcMain.on('freya:paste-plain',event=>{
  try{assertSender(event);if(!event.sender.isDestroyed())event.sender.pasteAndMatchStyle()}
  catch{if(window&&!window.isDestroyed())window.webContents.send('freya:event',{type:'error',message:'No pude pegar sin formato.'})}
 })
 ipcMain.on('freya:menu-native',(event,...args)=>{try{assertSender(event);const[nonce]=nativeEditArguments.parse(args),method=nativeEdits.take(event.sender.id,nonce);if(method)event.sender[method]()}catch{window?.webContents.send('freya:event',{type:'error',message:t('menu.edit.error')})}})
 ipcMain.on('freya:close-prepared',(event,...args)=>{try{assertSender(event);const[nonce,ready]=closePreparedArguments.parse(args);closePreparation.complete(event.sender.id,nonce,ready)}catch{}})
 ipcMain.on('freya:menu-native-done',(event,...args)=>{try{assertSender(event);const[nonce]=nativeEditArguments.parse(args);nativeEdits.finish(event.sender.id,nonce)}catch{}})
 const initial=process.env.FREYALAB_TEST==='1'&&process.env.FREYALAB_TEST_OPEN?JSON.parse(process.env.FREYALAB_TEST_OPEN):process.argv.slice(1).filter(p=>/\.(md|markdown|csv|tsv|mmd|mermaid|txt)$/i.test(p))
 systemOpening=systemOpening||waiting.length>0||initial.length>0
 await refreshMenuRecents();await createApplicationWindow();await startSession()
 void updates.startup().then(async result=>{changedSettings(await settings.get());if(result)window?.webContents.send('freya:event',{type:'updates',update:result})}).catch(()=>{})
 for(const p of [...waiting.splice(0),...initial]){docs.grants.add(resolve(p));await openPaths([p],true).catch(e=>window?.webContents.send('freya:event',{type:'error',message:e.message}))}
 await refreshMenuRecents()
}).catch(e=>{console.error(e);app.exit(1)})
async function createApplicationWindow():Promise<BrowserWindow>{
 if(window&&!window.isDestroyed()){await windowReady;return window}
 window=new BrowserWindow({icon:appIcon,width:1440,height:900,minWidth:720,minHeight:600,title:'FreyaLab',backgroundColor:'#18181b',autoHideMenuBar:false,titleBarStyle:process.platform==='darwin'?'hiddenInset':'default',webPreferences:{preload:join(here,'../preload/index.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false}})
 const target=window,contents=target.webContents.id;target.on('closed',()=>{closePreparation.clear(contents);nativeEdits.clear(contents);if(window===target){window=undefined;windowReady=undefined;menuState={activeId:null,mode:menuState.mode,focus:'none',locked:false,canEdit:false};refreshApplicationMenu()}})
 if(process.platform!=='darwin')window.setMenuBarVisibility(true)
 window.webContents.setWindowOpenHandler(()=>({action:'deny'}))
 window.webContents.on('will-navigate',(event)=>event.preventDefault())
 window.webContents.session.setPermissionRequestHandler((_wc,_permission,callback)=>callback(false))
 if(!process.env.ELECTRON_RENDERER_URL)window.webContents.session.webRequest.onBeforeRequest((details,callback)=>{
  if(details.url.startsWith('data:')||details.url.startsWith('devtools:')){callback({cancel:false});return}
  try{const asset=relative(resolve(here,'../renderer'),fileURLToPath(details.url));callback({cancel:asset.startsWith('..')||isAbsolute(asset)})}catch{callback({cancel:true})}
 })
 window.on('close',event=>{if(quitting)return;event.preventDefault();requestWindowClose()})
 const url=process.env.ELECTRON_RENDERER_URL;windowReady=url?window.loadURL(url):window.loadFile(join(here,'../renderer/index.html'));await windowReady
 return window
}
function requestWindowClose(){void closeApplicationWindow().catch(error=>{quitRequested=false;dialog.showErrorBox(t('dialog.close.error'),error.message)})}
function closingNotice(owner:BrowserWindow|undefined,kind:'error'|'notice',message:string){
 try{if(owner&&!owner.isDestroyed()){owner.webContents.send('freya:event',{type:'close-status',closingKind:kind,message});return}}catch{}
 try{if(kind==='error')dialog.showErrorBox(t('dialog.close.error'),message);else void dialog.showMessageBox({type:'info',message}).catch(()=>{})}catch{}
}
async function closeApplicationWindow(){
 if(closingWindow||quitting)return
 const owner=window,wasLocked=menuState.locked
 const closed=await applicationClose.close({owner,currentWindow:()=>window,documents:docs,settings,
  started:()=>{closingWindow=true;menuState={...menuState,locked:true};refreshApplicationMenu()},
  ended:()=>{closingWindow=false;try{if(window===owner&&owner&&!owner.isDestroyed()){menuState={...menuState,locked:wasLocked};refreshApplicationMenu()}}catch{}finally{if(!quitting)resumeSystemPaths()}},
  failed:message=>{quitRequested=false;closingNotice(owner,'error',message)},
  cancelled:saved=>{quitRequested=false;closingNotice(owner,'notice',saved.length===1?t('menu.close.cancelledSaved',{name:saved[0]}):saved.length?t('menu.close.cancelledSavedMany',{names:formatList(saved.map(name=>`«${name}»`))}):t('menu.close.cancelled'))},
  finish:async ids=>{
   await session.flush()
   for(const id of ids)analytics.forget(id)
   analytics.stop();await docs.shutdown()
   if(window!==owner||owner?.isDestroyed())throw new Error(t('menu.close.changed'))
   quitting=true;owner?.destroy();app.quit()
  },
 })
 if(!closed)quitRequested=false
}
app.on('activate',()=>{if(docs&&!window&&!quitting&&!quitRequested&&!closingWindow)void createApplicationWindow().catch(error=>dialog.showErrorBox(t('dialog.close.error'),error.message))})
app.on('window-all-closed',()=>{if(!quitting)app.quit()})
app.on('before-quit',event=>{if(quitting||!docs)return;event.preventDefault();quitRequested=true;if(window&&!window.isDestroyed())window.close();else requestWindowClose()})

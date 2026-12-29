import { app, dialog, BrowserWindow } from 'electron'
import { readFile, open as openFile, mkdir, readdir, unlink, stat, lstat, realpath } from 'node:fs/promises'
import { basename, dirname, extname, join, resolve, relative } from 'node:path'
import { randomUUID, createHash } from 'node:crypto'
import {constants} from 'node:fs'
import {frontMatterOf,parseTags,normalizeTag} from '../shared/front-matter'
import {t} from '../shared/i18n'
import {textEditLimitError} from '../shared/text-edit-error'
import {bibliographyPath} from '../shared/bibliography-source'
import {loadBibliography} from './bibliography'
import type {DocumentBibliography} from '../shared/bibliography'
import {tokensFileQuery} from '../shared/tag-query'
import {CONTENT_SEARCH_BYTES,CONTENT_SEARCH_MATCHES,type ContentSearchRequest,type ContentSearchUpdate,type ContentSearchFile,type ContentTableSnapshot} from '../shared/content-search'
import {contentMatches} from './content-search'
import { watch, type FSWatcher } from 'chokidar'
import iconv from 'iconv-lite'
import { atomicWrite, contained, digest } from './files'
import {fingerprintCsvSource} from './project-sources'
import type {DocumentAssets} from './document-assets'
import { TableClient } from './table-client'
import {CsvViewStore} from './csv-view-store'
import {csvDelimiter} from './csv-delimiter'
import {decodeCsvText,decodeTextDocument,encodeCsvText,encodedTextFormat,csvTextByteLength} from './csv-text-codec'
import {isCsvTextFormat,isTextFormat,type TextFormat} from '../shared/csv-text'
import {csvOpenError} from './csv-open-error'
import {readCalculationError,type CalculateColumnEdit,type CalculatedValue} from '../shared/calculated-column'
import {isTableDocument,CSV_TEXT_LIMIT,type InsertImageRequest,type SaveOutcome,type CsvView,type CsvViewDecision,type AppEvent,type DocumentInfo,type Kind,type RecoveryEntry,type TableOptions,type TableEdit,type TableExport,type TreeEntry,type TextEncoding} from '../shared/types'
import type {RecipeAnalysisContext} from '../shared/recipe-operation'
interface RecordDoc { info:DocumentInfo; hash?:string; text:string; textFormat?:TextFormat; encodingOverride?:TextEncoding;undo:string[]; redo:string[]; root:string; saving:boolean; timer?:ReturnType<typeof setTimeout>; watcher?:FSWatcher }
const extensions:Record<string,Kind>={'.md':'markdown','.markdown':'markdown','.txt':'text','.mmd':'mermaid','.mermaid':'mermaid','.csv':'csv','.tsv':'csv'}
const textLimit=10*1024*1024
const defaultTextFormat:TextFormat={encoding:'utf8',bom:false}
const bytesHash=(bytes:Buffer)=>createHash('sha256').update(bytes).digest('hex')
const canonicalDestination=(path:string)=>realpath(path).catch(async()=>join(await realpath(dirname(path)).catch(()=>resolve(dirname(path))),basename(path)))
const textLimitError=()=>textEditLimitError('El documento supera el límite de edición de 10 MiB.')
function checkTextSize(text:string,format?:TextFormat){
 const bytes=format&&format.encoding!=='utf8'?csvTextByteLength(text,format):Buffer.byteLength(text)+(format?.bom?3:0)
 if(bytes>textLimit)throw textLimitError()
}
async function readDocumentText(path:string,encoding?:TextEncoding,reopen=false){
 const flags=process.platform==='win32'?'r':constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK
 const handle=await openFile(path,flags)
 try{
  const before=await handle.stat()
  if(!before.isFile())throw new Error(t('textEncoding.error.notFile'))
  const sample=before.size>textLimit
  if(sample&&reopen)throw new Error(t('textEncoding.error.sample'))
  const buffer=Buffer.alloc(sample?1024*1024:before.size)
  let offset=0
  while(offset<buffer.length){const {bytesRead}=await handle.read(buffer,offset,buffer.length-offset,offset);if(!bytesRead)break;offset+=bytesRead}
  const after=await handle.stat(),current=await lstat(path)
  if(offset!==buffer.length||after.size!==before.size||after.mtimeMs!==before.mtimeMs||current.isSymbolicLink()||current.ino!==before.ino||current.dev!==before.dev||current.size!==before.size||current.mtimeMs!==before.mtimeMs)throw new Error(t('textEncoding.error.changed'))
  const decoded=decodeTextDocument(buffer,sample?undefined:encoding,sample)
  return{...decoded,hash:sample?undefined:bytesHash(buffer),warning:sample?t('textEncoding.warning.sample'):decoded.warning??(decoded.readonly?t('csvText.codec.lossyWarning'):undefined)}
 }finally{await handle.close()}
}
function installText(record:RecordDoc,decoded:Awaited<ReturnType<typeof readDocumentText>>){
 record.text=decoded.text;record.textFormat=decoded.format;record.hash=decoded.hash
 Object.assign(record.info,{encoding:decoded.format.encoding,bom:decoded.format.bom,readonly:decoded.readonly,encodingPending:decoded.pending||undefined,warning:decoded.warning})
}
export class Documents {
 pandocPath?:string
 records=new Map<string,RecordDoc>(); roots=new Set<string>(); grants=new Set<string>(); table=new TableClient(progress=>this.emit({type:'analysis',progress}))
 private fileSearch=0
 private contentSearch=0
 private tagList=0
 private tagReaders=0
 private tagReadQueue:{check:()=>void;resolve:()=>void;reject:(error:unknown)=>void}[]=[]
 private operations=new Map<string,Promise<unknown>>()
 private applicationClose=false
 get isClosing(){return this.applicationClose}
 holdForApplicationClose(){
  if(this.applicationClose)throw new Error(t('menu.close.busy'))
  this.applicationClose=true;let released=false,closing:Promise<{closed:boolean;saved:string[]}>|undefined
  const ready=Promise.all([...this.operations.values()]).then(()=>{})
  return{ready,closeAll:(ownerIsCurrent:()=>boolean)=>closing??=ready.then(()=>{if(released)throw new Error(t('menu.close.busy'));return this.confirmAndDisposeAll(ownerIsCurrent)}),release:()=>{if(!released){released=true;this.applicationClose=false}}}
 }

 private projectSources=new Map<string,{sha256:string;format:TableOptions}>()
 private closedProjectSources=new Set<string>()
 private registeringSources=new Set<string>()
 private writingPaths=new Map<string,number>()
 setProjectSources(paths:Map<string,{sha256:string;format:TableOptions}>,closing=false){
  const previous=this.projectSources
  this.projectSources=paths
  for(const [id,record] of this.records){
   const path=record.info.path
   if(!path)continue
   if(paths.has(path))this.closedProjectSources.delete(id)
   else if(closing&&previous.has(path))this.closedProjectSources.add(id)
   if(paths.has(path)||previous.has(path))this.emit({type:'changed',document:this.info(id)})
  }
 }
 private sourceStatus(id:string,path:string|null){
  if(path&&this.projectSources.has(path))return 'protected' as const
  if(this.closedProjectSources.has(id))return 'closed' as const
 }
 assertProjectSourceClean(path:string){
  const record=[...this.records.values()].find(item=>item.info.path===path)
  if(this.writingPaths.has(path)||record&&(record.info.dirty||this.operations.has(record.info.id)))throw new Error(t('project.source.unsaved'))
 }
 reserveProjectSource(path:string){
  this.assertProjectSourceClean(path)
  if(this.registeringSources.has(path))throw new Error(t('project.source.busy'))
  this.registeringSources.add(path)
  return ()=>{this.registeringSources.delete(path)}
 }
 assertWritableDestination(path:string){
  if(this.projectSources.has(path)||this.registeringSources.has(path))throw new Error(t('project.source.protected'))
 }
 private reserveWrite(path:string){
  this.assertWritableDestination(path)
  this.writingPaths.set(path,(this.writingPaths.get(path)??0)+1)
  return ()=>{const count=this.writingPaths.get(path)??1;if(count>1)this.writingPaths.set(path,count-1);else this.writingPaths.delete(path)}
 }
 async writeProjectDestination<T>(path:string,operation:()=>Promise<T>){
  const canonical=await canonicalDestination(path),release=this.reserveWrite(canonical)
  try{return await operation()}finally{release()}
 }
 assertProjectEditable(id:string){
  if(this.get(id).info.analysisSubset)throw new Error(t('project.recipe.analysis.readonly'))
  const record=this.get(id),status=this.sourceStatus(id,record.info.path)
  if(status||record.info.path&&this.registeringSources.has(record.info.path))throw new Error(t(status==='closed'?'project.source.closed':'project.source.protected'))
 }
 assertContentEditable(id:string){this.assertProjectEditable(id);if(this.get(id).info.locked)throw new Error(t('reading.error.locked'))}
 async verifyProjectSource(id:string){
  const path=this.get(id).info.path,source=path?this.projectSources.get(path):undefined
  if(path&&source&&(await realpath(path)!==path||(await fingerprintCsvSource(path)).sha256!==source.sha256))throw new Error(t('project.source.changed'))
 }
 private reloading=new Set<string>()
 private serial<T>(id:string,operation:()=>Promise<T>):Promise<T>{if(this.applicationClose)return Promise.reject(new Error(t('menu.close.busy')));const task=(this.operations.get(id)??Promise.resolve()).catch(()=>{}).then(operation);this.operations.set(id,task);void task.finally(()=>{if(this.operations.get(id)===task)this.operations.delete(id)}).catch(()=>{});return task}
 private rejectDuringReload(id:string){if(this.reloading.has(id))throw new Error('Espera a que termine la recarga antes de editar.')}
 private reinterpret<T>(id:string,operation:()=>Promise<T>){this.rejectDuringReload(id);this.reloading.add(id);return this.serial(id,operation).finally(()=>this.reloading.delete(id))}
 private recoveryTasks=new Map<string,Promise<void>>()
 private recoveryDir=join(app.getPath('userData'),'recovery')
 private csvViews=new CsvViewStore(join(app.getPath('userData'),'csv-views.json'))
 constructor(private emit:(e:AppEvent)=>void){}
 private owner(){return BrowserWindow.getFocusedWindow()??BrowserWindow.getAllWindows()[0]}
 async authorize(path:string){const canonical=await realpath(path);if((await lstat(path)).isSymbolicLink())throw new Error('Los enlaces simbólicos no se abren para editar en esta alfa.');return canonical}
 private opening=new Map<string,Promise<DocumentInfo>>()
 private quickGeneration=0
 quickView(path:string):Promise<DocumentInfo|null>{
  const token=++this.quickGeneration
  return this.serial(`quick:${token}`,()=>this.quickViewNow(path,token))
 }
 private async quickViewNow(path:string,token:number):Promise<DocumentInfo|null>{
  const current=()=>token===this.quickGeneration&&!this.applicationClose
  try{
   if(!await this.allowed(path))throw new Error(t('quickView.openFromExplorer'))
   const canonical=await this.authorize(path)
   if(!current())return null
   const existing=[...this.records.values()].find(record=>record.info.path===canonical)
   if(existing){
    for(const record of [...this.records.values()])if(record.info.quickView&&record.info.id!==existing.info.id)await this.serial(record.info.id,async()=>{if(this.records.get(record.info.id)===record&&record.info.quickView)await this.disposeNow(record.info.id)})
    return current()?this.info(existing.info.id):null
   }
   for(const record of [...this.records.values()])if(record.info.quickView)await this.serial(record.info.id,async()=>{if(this.records.get(record.info.id)===record&&record.info.quickView)await this.disposeNow(record.info.id)})
   if(!current())return null
   return await this.openNew(canonical,'table',undefined,true,{token})
  }catch(error){
   if(!current())return null
   // El error se representa en la misma pestaña, nunca como un documento editable.
   for(const record of [...this.records.values()])if(record.info.quickView)await this.serial(record.info.id,async()=>{if(this.records.get(record.info.id)===record&&record.info.quickView)await this.disposeNow(record.info.id)})
   if(!current())return null
   const id=randomUUID(),target=resolve(path),message=error instanceof Error?error.message:String(error)
   const record:RecordDoc={info:{id,path:target,name:basename(target),kind:'text',dirty:false,readonly:true,locked:true,quickView:true,quickViewError:message,revision:0,encoding:'utf8',delimiter:','},text:'',undo:[],redo:[],root:dirname(target),saving:false}
   this.records.set(id,record);return this.info(id)
  }
 }
 async closeQuickView(){
  this.quickGeneration++
  for(const record of [...this.records.values()])if(record.info.quickView)await this.serial(record.info.id,async()=>{if(this.records.get(record.info.id)===record&&record.info.quickView)await this.disposeNow(record.info.id)})
 }
 async promoteQuickView(id:string,edit:boolean){return this.serial(id,()=>this.promoteQuickViewNow(id,edit))}
 private async promoteQuickViewNow(id:string,edit:boolean){
  const record=this.get(id)
  if(record.info.quickViewError)throw new Error(record.info.quickViewError)
  if(record.info.quickView){
   this.quickGeneration++
   delete record.info.quickView
   if(record.info.path)await this.addRecent(record.info.path).catch(()=>this.emit({type:'error',message:t('documents.recentsUnavailable')}))
  }
  if(edit)record.info.locked=false
  const document=this.info(id);this.emit({type:'changed',document});return document
 }

 async open(path:string,view?:CsvView,lockedFromSystem=false):Promise<DocumentInfo>{
  this.quickGeneration++
  return this.serial(`open:${resolve(path)}`,()=>this.openAuthorized(path,view,lockedFromSystem))
 }
 async restoreSession(path:string,view:CsvView|undefined,locked:boolean,readonly:boolean):Promise<DocumentInfo>{
  return this.serial(`open:${resolve(path)}`,async()=>{
   const canonical=await this.authorize(path)
   const existing=[...this.records.values()].find(record=>record.info.path===canonical)
   if(existing)return this.info(existing.info.id)
   return this.openNew(canonical,view,undefined,false,undefined,{locked,readonly})
  })
 }
 private async openAuthorized(path:string,view?:CsvView,lockedFromSystem=false):Promise<DocumentInfo>{
  const canonical=await this.authorize(path)
  if(view&&extensions[extname(canonical).toLowerCase()]!=='csv')throw new Error(t('csvText.chooseFileForView'))
  const existing=[...this.records.values()].find(r=>r.info.path===canonical);if(existing){if(existing.info.quickView)await this.promoteQuickView(existing.info.id,true);return view?this.setCsvView(existing.info.id,view):this.info(existing.info.id)}
  const running=this.opening.get(canonical);if(running){const document=await running;return view?this.setCsvView(document.id,view):document}
  const task=this.openNew(canonical,view,undefined,lockedFromSystem).finally(()=>this.opening.delete(canonical));this.opening.set(canonical,task);return task
 }
 // `records` es lo que ve la interfaz (`documents`, `existing`): un documento entra solo cuando su tabla o su texto ya están listos.
 private async openNew(canonical:string,requested?:CsvView,previous?:RecordDoc,lockedFromSystem=false,quick?:{token:number},restoring?:{locked:boolean;readonly:boolean}):Promise<DocumentInfo>{
  const kind=extensions[extname(canonical).toLowerCase()];if(!kind)throw new Error('Tipo de archivo no compatible. Usa Markdown, texto, Mermaid, CSV o TSV.')
  const size=(await stat(canonical)).size;if(!(await stat(canonical)).isFile())throw new Error('Selecciona un archivo.')
  const projectSource=this.projectSources.get(canonical)
  if(projectSource&&requested==='text')throw new Error(t('project.source.protected'))
  const transient=!!quick||!!previous?.info.quickView
  const view=kind==='csv'?(transient||projectSource?'table':requested??await this.csvViews.get(canonical)):undefined
  if(view==='text'&&size>CSV_TEXT_LIMIT)throw new Error(t('csvText.limit'))
  const locked=transient||(restoring?.locked??previous?.info.locked??(lockedFromSystem&&!await this.hasPendingRecovery(canonical)))
  const id=previous?.info.id??randomUUID();const record:RecordDoc={info:{id,name:basename(canonical),path:canonical,kind,csvView:view,byteLength:kind==='csv'?size:undefined,extract:previous?.info.extract,dirty:false,readonly:false,locked,...(transient?{quickView:true}:{}),revision:previous?previous.info.revision+1:0,encoding:'utf8',delimiter:kind==='csv'&&extname(canonical)==='.tsv'?'\t':','},text:'',undo:[],redo:[],root:dirname(canonical),saving:false}
  try {
   if(isTableDocument(record.info)){const before=size<=50*1024*1024?await digest(canonical):undefined;await this.table.call('open',id,canonical,projectSource?.format??{delimiter:extname(canonical)==='.tsv'?'\t':undefined});Object.assign(record.info,await this.table.call('info',id));if(!record.info.readonly){const after=await digest(canonical);if(before!==after)throw new Error('El archivo cambió durante la apertura. Vuelve a abrirlo.');record.hash=after}}
   else if(view==='text'){
    const bytes=await readFile(canonical)
    if(bytes.length>CSV_TEXT_LIMIT)throw new Error(t('csvText.limit'))
    const decoded=decodeCsvText(bytes)
    record.hash=bytesHash(bytes);record.text=decoded.text;record.textFormat=decoded.format
    // shortcut: detectar el separador en 64 KiB al abrir directamente como Texto, revisar si el primer registro puede ser mayor.
    const delimiter=previous?.info.delimiter??csvDelimiter(decoded.text.slice(0,64*1024),canonical)
    Object.assign(record.info,{encoding:decoded.format.encoding,readonly:decoded.readonly,warning:decoded.warning,byteLength:bytes.length,delimiter,hasHeader:previous?.info.hasHeader??true})
   }
   else installText(record,await readDocumentText(canonical))
   if(restoring?.readonly)record.info.readonly=true
   if(quick&&(quick.token!==this.quickGeneration||this.applicationClose))throw new Error('Vista rápida sustituida.')
   record.watcher=watch(canonical,{ignoreInitial:true,awaitWriteFinish:{stabilityThreshold:150,pollInterval:50}}).on('change',()=>{if(!record.saving)this.emit({type:'external',id})}).on('unlink',()=>this.emit({type:'external',id}))
   // La lista de recientes es auxiliar: su fallo no invalida el documento ya leído.
   if(!transient&&!restoring){await this.addRecent(canonical).catch(()=>this.emit({type:'error',message:t('documents.recentsUnavailable')}));if(requested)await this.csvViews.remember(canonical,requested)}
   if(previous){await previous.watcher?.close();if(isTableDocument(previous.info)&&!isTableDocument(record.info))await this.table.call('close',id)}
   this.records.set(id,record);return this.info(id)
  }catch(e){await record.watcher?.close();if(!previous)this.records.delete(id);if(isTableDocument(record.info)&&(!previous||!isTableDocument(previous.info)))await this.table.call('close',id).catch(()=>{});const failure=isTableDocument(record.info)?csvOpenError(canonical,size,e):undefined;if(failure&&!transient)this.emit({type:'csv-open-error',csvOpenError:failure});throw e}
 }
 async setCsvView(id:string,view:CsvView,decision?:CsvViewDecision){return this.reinterpret(id,async()=>{
  const record=this.get(id)
  if(record.info.kind!=='csv')throw new Error(t('csvText.chooseFileForView'))
  if(view!=='table'&&view!=='text'||decision!==undefined&&decision!=='save'&&decision!=='discard')throw new Error(t('csvText.invalidView'))
  if(!record.info.path)throw new Error(t('csvText.saveBeforeView'))
  if(view==='text')this.assertProjectEditable(id)
  if((record.info.csvView??'table')===view){await this.csvViews.remember(record.info.path,view);return this.info(id)}
  if(record.info.dirty){if(!decision)throw new Error(t('csvText.pendingChanges'));if(decision==='save'&&!await this.saveNow(id))return this.info(id)}
  const document=await this.openNew(record.info.path,view,record)
  clearTimeout(record.timer);await this.removeCsvRecovery(id)
  return document
 })}
 async csvViewInfo(path:string){const canonical=await this.authorize(path);if(extensions[extname(canonical).toLowerCase()]!=='csv')throw new Error(t('csvText.chooseFile'));const info=await stat(canonical);if(!info.isFile())throw new Error(t('csvText.selectFile'));const document=[...this.records.values()].find(record=>record.info.path===canonical);return{byteLength:info.size,textAllowed:info.size<=CSV_TEXT_LIMIT,projectSource:this.projectSources.has(canonical)?'protected' as const:document?this.sourceStatus(document.info.id,canonical):undefined,...(document?{id:document.info.id}:{})}}
 async create(kind:Kind,csvView:CsvView='table'){return this.serial('create',()=>this.createNow(kind,csvView))}
 async installSubset(snapshotId:string,context:RecipeAnalysisContext):Promise<DocumentInfo>{
  if(this.applicationClose)throw new Error(t('menu.close.busy'))
  if(this.records.has(snapshotId))throw new Error(t('project.error.reference'))
  const table=await this.table.call<Partial<DocumentInfo>>('info',snapshotId)
  if(this.applicationClose)throw new Error(t('menu.close.busy'))
  if(this.records.has(snapshotId)||table.readonly!==true||table.dirty!==false||table.large||table.rowCount!==context.coverage.resultCount||!context.coverage.complete||context.coverage.cancelled)throw new Error(t('project.error.changed'))
  const info:DocumentInfo={id:snapshotId,name:context.name,path:null,kind:'csv',csvView:'table',readonly:true,locked:false,dirty:false,revision:table.revision??0,encoding:table.encoding??'utf8',delimiter:table.delimiter??',',headers:table.headers,hasHeader:true,rowCount:table.rowCount,analysisSubset:structuredClone(context)}
  this.records.set(snapshotId,{info,text:'',undo:[],redo:[],root:'',saving:false})
  return this.info(snapshotId)
 }
 private async createNow(kind:Kind,csvView:CsvView='table'){const id=randomUUID();const extension=kind==='csv'?'csv':kind==='mermaid'?'mmd':kind==='text'?'txt':'md';const r:RecordDoc={info:{id,name:`Sin título.${extension}`,path:null,kind,csvView:kind==='csv'?csvView:undefined,byteLength:kind==='csv'?0:undefined,dirty:false,readonly:false,locked:false,revision:0,encoding:'utf8',delimiter:','},text:'',undo:[],redo:[],root:app.getPath('documents'),saving:false};if(isTableDocument(r.info)){await this.table.call('create',id);Object.assign(r.info,await this.table.call('info',id))}else if(kind!=='csv'){r.textFormat=defaultTextFormat;r.info.bom=false}this.records.set(id,r);return this.info(id)}
 get(id:string){const r=this.records.get(id);if(!r)throw new Error('El documento ya no está abierto.');return r}
 requireTable(id:string){const record=this.get(id);if(!isTableDocument(record.info))throw new Error(t('csvText.tableOnly'));return record}
 info(id:string){
  const r=this.get(id),projectSource=this.sourceStatus(id,r.info.path)
  return {...r.info,...projectSource?{projectSource,readonly:true,warning:t(projectSource==='closed'?'project.source.closed':'project.source.protected')}:null,...(!isTableDocument(r.info)?{text:r.text}:{})}
 }
 async bibliography(id:string,source:string):Promise<DocumentBibliography>{
  const record=this.get(id),path=record.info.path,revision=record.info.revision
  if(record.info.analysisSubset)throw new Error(t('project.recipe.analysis.readonly'))
  const assertCurrent=()=>{if(this.records.get(id)!==record||record.text!==source||record.info.path!==path||record.info.revision!==revision)throw new Error(t('bibliography.error.changedDocument'))}
  assertCurrent()
  const library=bibliographyPath(frontMatterOf(source).frontMatter)
  if(!library)return{ok:true,entries:[],bytes:0,sha256:''}
  if(!path)return{ok:false,error:{code:'invalid-path',message:t('bibliography.error.saveFirst')}}
  const result=await loadBibliography({documentPath:path,documentRoot:record.root,bibliographyPath:library,pandocPath:this.pandocPath});assertCurrent()
  if(!result.ok)return result
  return{ok:true,entries:result.entries,bytes:result.bytes,sha256:result.sha256}
 }
 async setLocked(id:string,locked:boolean){return this.serial(id,async()=>{const r=this.get(id);if(r.info.quickView&&!locked)return this.promoteQuickViewNow(id,true);if(r.info.locked===locked)return this.info(id);r.info.locked=locked;const document=this.info(id);this.emit({type:'changed',document});return document})}
 async syncTable(id:string){const r=this.get(id);Object.assign(r.info,await this.table.call('info',id));return this.info(id)}
 async update(id:string,text:string){this.rejectDuringReload(id);return this.serial(id,()=>this.updateNow(id,text))}
 private async updateNow(id:string,text:string){this.assertContentEditable(id);const r=this.get(id);if(r.info.encodingPending)throw new Error(t('textEncoding.error.confirm'));if(r.info.readonly||isTableDocument(r.info))throw new Error('El documento no permite edición de texto.');checkTextSize(text,r.textFormat);if(text!==r.text){r.undo.push(r.text);while(r.undo.length>1&&(r.undo.length>100||r.undo.reduce((n,t)=>n+Buffer.byteLength(t),0)>20*1024*1024))r.undo.shift();r.redo=[];r.text=text;r.info.dirty=true;r.info.revision++;this.schedule(id)}return this.info(id)}
 schedule(id:string){const r=this.get(id);clearTimeout(r.timer);r.timer=setTimeout(()=>{this.checkpoint(id).catch(e=>this.emit({type:'error',message:`No se pudo guardar recuperación: ${(e as Error).message}`}))},2000)}
 checkpoint(id:string):Promise<void>{const pending=this.recoveryTasks.get(id);if(pending)return pending;const task=this.checkpointNow(id).finally(()=>this.recoveryTasks.delete(id));this.recoveryTasks.set(id,task);return task}
 private async checkpointNow(id:string){const r=this.get(id);if(r.info.quickView||!r.info.dirty||r.info.readonly)return;await mkdir(this.recoveryDir,{recursive:true,mode:0o700});const revision=r.info.revision;const data=isTableDocument(r.info)?await this.table.call<string>('checkpoint',id,{...r.info}):JSON.stringify({version:1,info:r.info,savedAt:new Date().toISOString(),snapshot:{text:r.text,...(r.textFormat?{format:r.textFormat}:{})}});await atomicWrite(join(this.recoveryDir,`${id}.json`),data);if(revision!==r.info.revision)this.schedule(id)}
 async tableEdit(id:string,edit:TableEdit){this.rejectDuringReload(id);if((edit.type==='structure'||edit.type==='range')&&this.operations.has(id))throw new Error('Espera a que termine el guardado o la edición anterior antes de preparar el cambio.');return this.serial(id,()=>this.tableEditNow(id,edit))}
 private async tableEditNow(id:string,edit:TableEdit){this.assertContentEditable(id);this.requireTable(id);await this.table.call('edit',id,edit);await this.syncTable(id);this.schedule(id);return this.info(id)}
 async calculationSource(id:string,revision:number){
  this.assertContentEditable(id)
  const record=this.requireTable(id)
  const path=record.info.path,hash=record.hash
  if(record.info.readonly||record.info.revision!==revision)throw new Error(t('calculate.error.changed'))
  let canonical:string|undefined
  if(path){
   try{
    canonical=await this.authorize(path)
    if(!hash||dirname(canonical)!==record.root)throw new Error()
    const limit=50*1024*1024,actual=createHash('sha256')
    const flags=process.platform==='win32'?'r':constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK
    const file=await openFile(canonical,flags)
    try{
     const info=await file.stat()
     if(!info.isFile()||info.size>limit)throw new Error()
     for await(const chunk of file.createReadStream({autoClose:false,end:limit}))actual.update(chunk)
     if(actual.digest('hex')!==hash)throw new Error()
    }finally{await file.close()}
   }
   catch{throw new Error(t('calculate.error.disk'))}
  }
  if(this.records.get(id)!==record||record.info.revision!==revision||record.info.path!==path||record.hash!==hash)throw new Error(t('calculate.error.changed'))
  return canonical&&hash?{path:canonical,hash}:undefined
 }
 async calculationApply(id:string,edit:CalculateColumnEdit,values:CalculatedValue[],signal:AbortSignal){
  this.rejectDuringReload(id)
  if(this.operations.has(id))throw new Error(t('calculate.error.changed'))
  return this.serial(id,async()=>{
   const expectedSource=await this.calculationSource(id,edit.revision)
   signal.throwIfAborted()
   await this.table.call('calculationApply',id,edit,values,expectedSource)
   await this.syncTable(id);this.schedule(id)
   return this.info(id)
  })
 }
 async tableOptions(id:string,options:TableOptions){return this.reinterpret(id,()=>this.tableOptionsNow(id,options))}
 private async tableOptionsNow(id:string,options:TableOptions){this.assertContentEditable(id);const r=this.requireTable(id);if(r.info.dirty)throw new Error('Guarda los cambios antes de cambiar cómo se interpreta el archivo.');if(!r.info.path)throw new Error('Guarda el archivo antes de cambiar su interpretación.');const initial=await stat(r.info.path);const before=initial.size<=50*1024*1024?await digest(r.info.path):undefined;if(r.hash!==undefined&&r.hash!==before)throw new Error('El archivo cambió en disco. Recárgalo antes de cambiar su interpretación.');await this.table.call('open',id,r.info.path,options);await this.syncTable(id);const after=await stat(r.info.path);if(before!==undefined?before!==await digest(r.info.path):initial.size!==after.size||initial.mtimeMs!==after.mtimeMs)throw new Error('El archivo cambió durante la lectura. Recárgalo antes de guardar.');r.hash=before;return this.info(id)}
 async undo(id:string,redo=false){this.rejectDuringReload(id);return this.serial(id,()=>this.undoNow(id,redo))}
 private async undoNow(id:string,redo=false){this.assertContentEditable(id);const r=this.get(id);if(r.info.readonly)return this.info(id);if(isTableDocument(r.info)){await this.table.call('undo',id,redo);await this.syncTable(id)}else{const from=redo?r.redo:r.undo,to=redo?r.undo:r.redo;const text=from.pop();if(text===undefined)return this.info(id);to.push(r.text);r.text=text;r.info.dirty=true;r.info.revision++}this.schedule(id);return this.info(id)}
 private async saveDestination(r:RecordDoc){if(process.env.FREYALAB_TEST==='1'&&(process.env.FREYALAB_TEST_SAVE_PATH||process.env.FREYALAB_TEST_SAVE_DIR))return process.env.FREYALAB_TEST_SAVE_PATH??join(process.env.FREYALAB_TEST_SAVE_DIR!,r.info.name.replace('Sin título','documento'));const result=await dialog.showSaveDialog(this.owner(),{title:t('dialog.save.title'),buttonLabel:t('dialog.save'),defaultPath:r.info.path??r.info.name});return result.canceled?null:result.filePath??null}
 async save(id:string,as=false){return this.serial(id,()=>this.saveNow(id,as))}
 async saveTextEncoding(id:string,encoding:TextEncoding){return this.serial(id,()=>{this.assertContentEditable(id);return this.saveNow(id,false,encoding)})}
 private async copyProjectSource(r:RecordDoc){
  const path=r.info.path!,source=this.projectSources.get(path)!
  const dest=await this.saveDestination(r);if(!dest)return null
  const canonical=await canonicalDestination(dest),release=this.reserveWrite(canonical)
  const flags=process.platform==='win32'?'r':constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK
  try{
   if(await realpath(path)!==path)throw new Error(t('project.source.changed'))
   const handle=await openFile(path,flags)
   try{
    const before=await handle.stat()
    if(!before.isFile())throw new Error(t('project.source.changed'))
    async function* bytes(){
     const hash=createHash('sha256')
     for await(const chunk of handle.createReadStream({autoClose:false})){hash.update(chunk);yield chunk as Buffer}
     if(hash.digest('hex')!==source.sha256)throw new Error(t('project.source.changed'))
    }
    await atomicWrite(dest,bytes(),null)
   }catch(error){if((error as NodeJS.ErrnoException).code==='EEXIST')throw new Error(t('project.source.copyExists'));throw error}
   finally{await handle.close()}
   return this.open(dest)
  }finally{release()}
 }
 private async saveNow(id:string,as=false,encoding?:TextEncoding){
  const r=this.get(id)
  if(as&&!encoding&&this.sourceStatus(id,r.info.path)==='protected')return this.copyProjectSource(r)
  this.assertProjectEditable(id)
  if(encoding&&r.info.kind==='csv')throw new Error(t('textEncoding.error.kind'))
  if(r.info.encodingPending)throw new Error(t('textEncoding.error.confirm'))
  if(r.info.readonly)throw new Error('La muestra es de solo lectura.')
  const format=encoding?encodedTextFormat(r.textFormat??defaultTextFormat,encoding):r.textFormat
  const dest=as||!r.info.path?await this.saveDestination(r):r.info.path;if(!dest)return null
  const canonical=await canonicalDestination(dest),release=this.reserveWrite(canonical)
  try{
  if([...this.records.values()].some(other=>other!==r&&other.info.path===canonical))throw new Error('El destino corresponde a otro documento abierto. Guarda una copia con otro nombre.')
  if((await lstat(dest).catch(()=>null))?.isSymbolicLink())throw new Error('No se sobrescriben enlaces simbólicos.')
  const revision=r.info.revision,same=r.info.path===dest||r.info.path===canonical
  if(same&&dirname(canonical)!==r.root)throw new Error(t('file.error.changedLocation'))
  const encode=(source:string)=>{
   checkTextSize(source,format)
   return format?encodeCsvText(source,format,r.info.kind!=='csv'):Buffer.from(source,'utf8')
  }
  let data=isTableDocument(r.info)?Buffer.from(await this.table.call('serialize',id).catch(error=>{const known=readCalculationError(error);if(known)throw new Error(t('calculate.error.'+known.code));throw error})):encode(r.text),assets:DocumentAssets|undefined
  r.saving=true
  try{
   if(r.info.kind==='markdown'&&!same){
    const {saveMarkdownCopy}=await import('./document-assets')
    const result=await saveMarkdownCopy(r.text,r.info.path,dest,encode);data=result.bytes;assets=result.assets
    if(result.text!==r.text){r.text=result.text;r.info.revision++}
   }else await atomicWrite(dest,data,same?r.hash:undefined)
   r.hash=bytesHash(data)
   if(encoding&&format){
    r.textFormat=format;r.info.encoding=format.encoding;r.info.bom=format.bom
    r.encodingOverride=format.bom||encoding==='utf8'?undefined:encoding
   }
   if(revision===r.info.revision||assets){
    if(isTableDocument(r.info)){const marked=await this.table.call('markSaved',id,revision,{path:canonical,hash:r.hash});if(marked.revision>=r.info.revision)Object.assign(r.info,marked)}else r.info.dirty=false
    if(!r.info.dirty){clearTimeout(r.timer);await this.recoveryTasks.get(id);if(!r.info.dirty)await this.discardRecovery(id)}
   }
   r.info.path=dest;r.info.name=basename(dest);if(!same)r.root=dirname(await realpath(dest));await r.watcher?.close();r.watcher=watch(dest,{ignoreInitial:true}).on('change',()=>{if(!r.saving)this.emit({type:'external',id})});await this.addRecent(dest)
   return{...this.info(id),...(assets?{assets}:{})}
  }finally{setTimeout(()=>{r.saving=false},300)}
  }finally{release()}
 }

 async insertImage(id:string,request:InsertImageRequest):Promise<SaveOutcome>{this.rejectDuringReload(id);return this.serial(id,()=>this.insertImageNow(id,request))}
 private async insertImageNow(id:string,request:InsertImageRequest):Promise<SaveOutcome>{
  this.assertContentEditable(id)
  const r=this.get(id)
  if(r.info.kind!=='markdown')throw new Error(t('image.insert.kind'))
  if(r.info.readonly)throw new Error(t('image.insert.readonly'))
  if(!r.info.path)throw new Error(t('image.insert.unsaved'))
  if(r.info.encodingPending)throw new Error(t('textEncoding.error.confirm'))
  const source=r.text,path=r.info.path,revision=r.info.revision
  const assertCurrent=()=>{this.assertContentEditable(id);if(this.records.get(id)!==r||r.info.path!==path||r.info.readonly||r.text!==source||r.info.revision!==revision||revision!==request.revision)throw new Error(t('image.insert.changed'))}
  assertCurrent()
  const boundary=(offset:number)=>!(source[offset-1]==='\r'&&source[offset]==='\n'||/[\uD800-\uDBFF]/.test(source[offset-1]??'')&&/[\uDC00-\uDFFF]/.test(source[offset]??''))
  if(!Number.isSafeInteger(request.from)||!Number.isSafeInteger(request.to)||request.from<0||request.to<request.from||request.to>source.length||!boundary(request.from)||!boundary(request.to))throw new Error(t('image.insert.range'))
  const {insertMarkdownImage}=await import('./document-assets')
  const result=await insertMarkdownImage(source,path,request,assertCurrent,text=>checkTextSize(text,r.textFormat),r.root)
  return{...await this.updateNow(id,result.text),assets:result.assets}
 }
 private async chooseImageFile():Promise<string|undefined>{
  if(process.env.FREYALAB_TEST==='1'&&process.env.FREYALAB_TEST_IMAGE_PATH!==undefined)return process.env.FREYALAB_TEST_IMAGE_PATH||undefined
  const result=await dialog.showOpenDialog(this.owner(),{title:t('dialog.image.title'),buttonLabel:t('dialog.open.button'),properties:['openFile'],filters:[{name:t('dialog.image.filter'),extensions:['png','jpg','jpeg','gif','webp','svg']}]})
  return result.canceled?undefined:result.filePaths[0]
 }
 async chooseImage(id:string,request:Pick<InsertImageRequest,'revision'|'from'|'to'>):Promise<SaveOutcome|null>{
  this.rejectDuringReload(id)
  return this.serial(id,async()=>{
   this.assertContentEditable(id)
   const r=this.get(id)
   if(r.info.kind!=='markdown')throw new Error(t('image.insert.kind'))
   if(r.info.readonly)throw new Error(t('image.insert.readonly'))
   if(!r.info.path)throw new Error(t('image.insert.unsaved'))
   const selected=await this.chooseImageFile();if(!selected)return null
   const {selectedMarkdownImage}=await import('./document-assets')
   return this.insertImageNow(id,{...request,...await selectedMarkdownImage(selected)})
  })
 }
 async locateImage(id:string,missingURL:string){return this.serial(id,()=>this.locateImageNow(id,missingURL))}
 private async locateImageNow(id:string,missingURL:string){
  this.assertContentEditable(id)
  const r=this.get(id)
  if(r.info.kind!=='markdown')throw new Error('Buscar imágenes está disponible en documentos Markdown.')
  if(r.info.readonly)throw new Error('La muestra es de solo lectura.')
  if(!r.info.path)throw new Error('Guarda el documento para poder insertar imágenes')
  const source=r.text,path=r.info.path,revision=r.info.revision
  const {hasImageReference,locateMarkdownImage}=await import('./document-assets')
  if(!hasImageReference(source,missingURL))throw new Error('La referencia de imagen debe ser relativa y seguir presente en el documento.')
  const selected=await this.chooseImageFile()
  if(!selected)return null
  const assertCurrent=()=>{if(this.records.get(id)!==r||r.info.path!==path||r.info.readonly||r.text!==source||r.info.revision!==revision)throw new Error('El documento cambió mientras elegías la imagen. Vuelve a intentarlo.')}
  assertCurrent()
  const result=await locateMarkdownImage(source,path,missingURL,selected,assertCurrent,text=>checkTextSize(text,r.textFormat))
  return{...await this.updateNow(id,result.text),assets:result.assets}
 }
 async close(id:string){if(this.records.get(id)?.info.quickView)this.quickGeneration++;return this.serial(id,()=>this.closeNow(id))}
 private async confirmCloseNow(id:string):Promise<'clean'|'saved'|'discard'|'cancel'>{
  const record=this.get(id);if(!record.info.dirty)return'clean'
  const{response}=await dialog.showMessageBox(this.owner(),{type:'question',buttons:[t('dialog.save'),t('dialog.cancel'),t('dialog.discard')],defaultId:0,cancelId:1,message:t('dialog.close.message',{nombre:record.info.name})})
  if(response===1)return'cancel'
  if(response===0)return await this.saveNow(id)?'saved':'cancel'
  return'discard'
 }
 private async disposeNow(id:string){
  const record=this.get(id);clearTimeout(record.timer)
  // Un checkpoint anterior todavía usa el registro y, si cambió la revisión,
  // puede reprogramar recuperación. Se espera con sus recursos aún abiertos.
  if(!record.info.quickView)await this.discardRecovery(id);clearTimeout(record.timer)
  await record.watcher?.close();if(isTableDocument(record.info))await this.table.call('close',id);this.records.delete(id);this.closedProjectSources.delete(id)
 }
 private async closeNow(id:string){if(await this.confirmCloseNow(id)==='cancel')return false;await this.disposeNow(id);return true}
 private async confirmAndDisposeAll(ownerIsCurrent:()=>boolean):Promise<{closed:boolean;saved:string[]}>{
  const ids=[...this.records.keys()],saved:string[]=[],confirmed:{id:string;record:RecordDoc;revision:number}[]=[]
  for(const id of ids){
   if(!ownerIsCurrent())return{closed:false,saved}
   const decision=await this.confirmCloseNow(id);if(decision==='cancel')return{closed:false,saved}
   const record=this.get(id);if(decision==='saved')saved.push(record.info.name);confirmed.push({id,record,revision:record.info.revision})
  }
  if(!ownerIsCurrent())return{closed:false,saved}
  if(ids.length!==this.records.size||confirmed.some(({id,record,revision})=>this.records.get(id)!==record||record.info.revision!==revision))throw new Error(t('document.actionChanged'))
  for(const id of ids)await this.disposeNow(id)
  return{closed:true,saved}
 }

 async reload(id:string){return this.reinterpret(id,()=>this.reloadNow(id))}
 async reopenTextEncoding(id:string,encoding:TextEncoding){return this.reinterpret(id,()=>{this.assertContentEditable(id);return this.reloadNow(id,encoding)})}
 private async reloadNow(id:string,encoding?:TextEncoding){
  const r=this.get(id)
  if(encoding&&r.info.kind==='csv')throw new Error(t('textEncoding.error.kind'))
  if(!r.info.path)throw new Error(encoding?t('textEncoding.error.noPath'):'El documento no tiene un archivo original.')
  const csvText=r.info.kind==='csv'&&r.info.csvView==='text'
  if(r.info.dirty){const {response}=await dialog.showMessageBox(this.owner(),{type:'warning',title:t('dialog.reload.title'),buttons:[t('dialog.reload.keep'),t('dialog.reload.discard')],defaultId:0,cancelId:0,message:t('dialog.reload.message')});if(response===0)return this.info(id)}
  if(isTableDocument(r.info)){const size=(await stat(r.info.path)).size;const before=size<=50*1024*1024?await digest(r.info.path):undefined;await this.table.call('open',id,r.info.path,this.projectSources.get(r.info.path)?.format??{encoding:r.info.encoding,delimiter:r.info.delimiter});await this.syncTable(id);if(!r.info.readonly&&before!==await digest(r.info.path))throw new Error('El archivo cambió durante la recarga. Vuelve a intentarlo.')}
  else if(csvText){
   if((await stat(r.info.path)).size>CSV_TEXT_LIMIT)throw new Error(t('csvText.limit'))
   const bytes=await readFile(r.info.path);if(bytes.length>CSV_TEXT_LIMIT)throw new Error(t('csvText.limit'))
   const decoded=decodeCsvText(bytes);r.text=decoded.text;r.textFormat=decoded.format;r.info.encoding=decoded.format.encoding;r.info.readonly=decoded.readonly;r.info.warning=decoded.warning;r.info.byteLength=bytes.length;r.hash=decoded.readonly?undefined:bytesHash(bytes);r.info.revision++;r.info.dirty=false
  }else {
   const canonical=await this.authorize(r.info.path)
   if(dirname(canonical)!==r.root)throw new Error(t('file.error.changedLocation'))
   installText(r,await readDocumentText(canonical,encoding??r.encodingOverride,!!encoding))
   if(encoding)r.encodingOverride=encoding
   r.info.revision++;r.info.dirty=false
  }
  if(isTableDocument(r.info))r.hash=r.info.readonly?undefined:await digest(r.info.path);r.undo=[];r.redo=[];clearTimeout(r.timer);if(csvText)await this.removeCsvRecovery(id);else await this.discardRecovery(id);return this.info(id)
 }
 async tree(path:string):Promise<TreeEntry[]>{if(!await this.allowed(path))throw new Error('Carpeta no autorizada.');const entries=await readdir(path,{withFileTypes:true});return entries.filter(e=>!e.name.startsWith('.')&&e.name!=='node_modules'&&!e.isSymbolicLink()&&(e.isDirectory()||extensions[extname(e.name).toLowerCase()])).sort((a,b)=>Number(b.isDirectory())-Number(a.isDirectory())||a.name.localeCompare(b.name)).map(e=>({name:e.name,path:join(path,e.name),directory:e.isDirectory()}))}
 cancelFileSearch(){this.fileSearch++;this.cancelQueuedTagReads()}
 async findFiles(root:string,query:string){
  const token=++this.fileSearch,check=()=>{if(token!==this.fileSearch)throw new Error('Búsqueda cancelada.')}
  this.cancelQueuedTagReads()
  const tokens=tokensFileQuery(query),tags=tokens.filter(part=>part.tag).map(part=>normalizeTag(part.value)),entries:TreeEntry[]=[]
  let limited:boolean
  if(tags.length){
   const names=tokens.filter(part=>!part.tag).map(part=>part.value.toLocaleLowerCase())
   limited=await this.scanTaggedFiles(root,check,entry=>names.every(name=>entry.name.toLocaleLowerCase().includes(name)),batch=>{
    for(const {entry,tags:values} of batch){const keys=new Set(values.map(normalizeTag));if(tags.every(tag=>keys.has(tag))){entries.push(entry);if(entries.length===200)return true}}
    return false
   })
  }else{
   const needle=query.toLocaleLowerCase()
   limited=await this.scanFiles(root,check,async batch=>{for(const entry of batch)if(entry.name.toLocaleLowerCase().includes(needle)){entries.push(entry);if(entries.length===200)return true};return false})
  }
  check();return{entries,limited}
 }
 cancelContentSearch(){this.contentSearch++}
 findContent(request:ContentSearchRequest):Promise<ContentSearchUpdate>{
  const token=++this.contentSearch
  return this.serial('content-search',()=>this.findContentNow(request,token))
 }
 private async findContentNow(request:ContentSearchRequest,token:number):Promise<ContentSearchUpdate>{
  const cancelled=Symbol(),rootChanged=Symbol(),files:ContentSearchFile[]=[]
  let total=0,scanned=0,omittedSize=0,omittedRead=0,omittedDirectories=0,limited=false
  const check=()=>{if(token!==this.contentSearch||this.applicationClose)throw cancelled}
  const state=(done:boolean,stopped=false,delta=files):ContentSearchUpdate=>({generation:request.generation,root:request.root,files:delta,total,scanned,omittedSize,omittedRead,omittedDirectories,limited,done,cancelled:stopped})
  const emit=(delta:ContentSearchFile[],removed?:string[])=>{check();this.emit({type:'content-search',contentSearch:{...state(false,false,delta),...(removed?{removed}:{})}})}
  try{
   check();if(!request.query)return state(true)
   const authorized=await this.allowed(request.root);check();if(!authorized)throw new Error(t('contentSearch.error.root'))
   const initial=await lstat(request.root);check();if(initial.isSymbolicLink()||!initial.isDirectory())throw new Error(t('contentSearch.error.root'))
   const root=await realpath(request.root);check()
   const checkRoot=async()=>{
    check()
    try{const current=await lstat(request.root);check();const canonical=await realpath(request.root);check();const authorized=await this.allowed(request.root);check();if(!authorized||current.isSymbolicLink()||!current.isDirectory()||current.dev!==initial.dev||current.ino!==initial.ino||canonical!==root)throw rootChanged}catch(error){check();if(error===rootChanged)throw error;throw rootChanged}
   }
   const pruned=await this.scanFiles(request.root,check,async batch=>{
    await checkRoot()
    for(const entry of batch){
     check();scanned++
     let handle:Awaited<ReturnType<typeof openFile>>|undefined,partial:ContentSearchFile|undefined
     try{
      if(!await this.allowed(entry.path)||!await contained(root,entry.path))throw new Error()
      check();const before=await lstat(entry.path);check();if(before.isSymbolicLink()||!before.isFile())throw new Error()
      const canonical=await realpath(entry.path);check()
      const pendingRecord=[...this.records.values()].find(record=>record.info.path===canonical)
      if(pendingRecord){await this.operations.get(pendingRecord.info.id);check()}
      const record=[...this.records.values()].find(record=>record.info.path===canonical),revision=record?.info.revision
      const currentRecord=()=>{check();if(record&&(this.records.get(record.info.id)!==record||record.info.revision!==revision||record.info.path!==canonical))throw new Error()}
      let text:string
      if(record?.info.dirty){
       currentRecord();await checkRoot()
       if(isTableDocument(record.info)){
        const snapshot=await this.table.call<ContentTableSnapshot>('contentSnapshot',record.info.id);currentRecord()
        if('tooLarge'in snapshot||snapshot.bytes.byteLength>CONTENT_SEARCH_BYTES){omittedSize++;continue}
        const bytes=Buffer.from(snapshot.bytes)
        const decoded=decodeCsvText(bytes);if(decoded.readonly)throw new Error();text=decoded.text
       }else{
        const format=record.textFormat??defaultTextFormat,length=format.encoding==='utf16le'||format.encoding==='utf16be'?record.text.length*2+(format.bom?2:0):format.encoding==='utf8'?Buffer.byteLength(record.text)+(format.bom?3:0):record.text.length
        if(length>CONTENT_SEARCH_BYTES){omittedSize++;continue}
        text=record.text
       }
      }else{
       if(before.size>CONTENT_SEARCH_BYTES){omittedSize++;continue}
       handle=await openFile(entry.path,constants.O_RDONLY|(constants.O_NOFOLLOW??0)|(constants.O_NONBLOCK??0));check()
       const info=await handle.stat(),current=await lstat(entry.path);check()
       if(!info.isFile()||current.isSymbolicLink()||!current.isFile()||info.dev!==before.dev||info.ino!==before.ino||current.dev!==info.dev||current.ino!==info.ino||info.size!==before.size||current.size!==info.size)throw new Error()
       if(await realpath(entry.path)!==canonical||!await contained(root,canonical)||!await this.allowed(canonical))throw new Error()
       await checkRoot()
       const bytes=Buffer.alloc(info.size);let offset=0
       while(offset<bytes.length){check();const read=await handle.read(bytes,offset,Math.min(65536,bytes.length-offset),offset);check();if(!read.bytesRead)break;offset+=read.bytesRead}
       const after=await handle.stat(),now=await lstat(entry.path);check()
       if(offset!==bytes.length||after.size!==info.size||after.mtimeMs!==info.mtimeMs||now.isSymbolicLink()||now.dev!==info.dev||now.ino!==info.ino||now.size!==info.size||now.mtimeMs!==info.mtimeMs||await realpath(entry.path)!==canonical)throw new Error()
       await checkRoot();currentRecord()
       const decoded=extensions[extname(entry.name).toLowerCase()]==='csv'?decodeCsvText(bytes):decodeTextDocument(bytes,record?.encodingOverride)
       if(decoded.readonly&&!('pending'in decoded&&decoded.pending))throw new Error()
       // Confirmar lectura sin pérdidas no confirma ni guarda la codificación del documento.
       if('pending'in decoded&&decoded.pending)decodeTextDocument(bytes,decoded.format.encoding)
       text=decoded.text
      }
      if(text.includes('\0'))throw new Error()
      const result:ContentSearchFile={path:canonical,name:entry.name,relativePath:relative(root,canonical),kind:extensions[extname(entry.name).toLowerCase()],matches:[]},delta:typeof result.matches=[];partial=result
      for await(const match of contentMatches(text,request.query,request.exact,{limit:CONTENT_SEARCH_MATCHES-total,check:currentRecord})){
       currentRecord();if(!result.matches.length)files.push(result)
       result.matches.push(match);delta.push(match);total++
       if(result.matches.length===1||delta.length===16){await checkRoot();currentRecord();emit([{...result,matches:delta.splice(0)}])}
      }
      if(delta.length){await checkRoot();currentRecord();emit([{...result,matches:delta}])}
      if(total===CONTENT_SEARCH_MATCHES)return true
     }catch(error){check();if(error===rootChanged)throw error;omittedRead++;if(partial){const index=files.indexOf(partial);if(index!==-1){files.splice(index,1);total-=partial.matches.length;emit([],[partial.path])}}}
     finally{await handle?.close().catch(()=>{})}
    }
    return false
   },()=>{omittedDirectories++})
   limited=pruned||omittedDirectories>0
   await checkRoot();check();return state(true)
  }catch(error){if(error===cancelled)return state(true,true);if(error===rootChanged){files.length=0;total=0;omittedDirectories++;limited=true;return state(true,true)}throw error}
 }
 cancelTagList(){this.tagList++;this.cancelQueuedTagReads()}
 async listTags(root:string){
  const token=++this.tagList,check=()=>{if(token!==this.tagList)throw new Error('Lectura de etiquetas cancelada.')}
  this.cancelQueuedTagReads()
  const counts=new Map<string,{count:number;variants:Map<string,number>}>();let overflow=false
  const limited=await this.scanTaggedFiles(root,check,()=>true,batch=>{
   for(const {tags} of batch)for(const tag of tags){
    const key=normalizeTag(tag);let entry=counts.get(key)
    if(!entry){if(counts.size===500){overflow=true;continue};entry={count:0,variants:new Map()};counts.set(key,entry)}
    entry.count++;entry.variants.set(tag,(entry.variants.get(tag)??0)+1)
   }
   return false
  })
  check()
  const tags=Array.from(counts.values(),entry=>{
   let tag='',frequency=0
   for(const [variant,count] of entry.variants)if(count>frequency){tag=variant;frequency=count}
   return{tag,count:entry.count}
  }).sort((a,b)=>normalizeTag(a.tag).localeCompare(normalizeTag(b.tag),'es'))
  return{tags,limited:limited||overflow}
 }
 private async scanFiles(root:string,check:()=>void,visit:(batch:TreeEntry[])=>Promise<boolean>,skipped?:()=>void):Promise<boolean>{
  check();const authorized=await this.allowed(root);check();if(!authorized)throw new Error('Carpeta no autorizada.')
  const queue=[root],batch:TreeEntry[]=[];let cursor=0,pruned=false
  while(cursor<queue.length){
   check();const directory=queue[cursor++];let children:TreeEntry[]
   try{const info=await lstat(directory);check();if(info.isSymbolicLink()||!info.isDirectory()){skipped?.();continue};children=await this.tree(directory)}catch{check();skipped?.();continue}
   check()
   for(const entry of children){
    check()
    if(entry.directory){if(queue.length<1000)queue.push(entry.path);else pruned=true}
    else{batch.push(entry);if(batch.length===8){if(await visit(batch.splice(0)))return true;check()}}
   }
  }
  if(batch.length&&await visit(batch))return true
  check();return pruned
 }
 private async scanTaggedFiles(root:string,check:()=>void,accept:(entry:TreeEntry)=>boolean,visit:(batch:{entry:TreeEntry;tags:string[]}[])=>boolean):Promise<boolean>{
  let read=0
  return this.scanFiles(root,check,async batch=>{
   const markdown=batch.filter(entry=>/\.(?:md|markdown)$/i.test(entry.name)&&accept(entry))
   for(let offset=0;offset<markdown.length;){
    check();const entries=markdown.slice(offset,offset+5000-read);offset+=entries.length
    const results=await Promise.allSettled(entries.map(entry=>this.fileTags(root,entry.path,check)));check()
    const values=results.map((result,index)=>{if(result.status==='rejected')throw result.reason;read+=Number(result.value.read);return{entry:entries[index],tags:result.value.tags}})
    if(visit(values)||read===5000)return true
   }
   return false
  })
 }
 private cancelQueuedTagReads(){
  this.tagReadQueue=this.tagReadQueue.filter(waiter=>{try{waiter.check();return true}catch(error){waiter.reject(error);return false}})
 }
 private async fileTags(root:string,path:string,check:()=>void):Promise<{tags:string[];read:boolean}>{
  check()
  if(this.tagReaders<8)this.tagReaders++
  else await new Promise<void>((resolve,reject)=>this.tagReadQueue.push({check,resolve,reject}))
  let handle:Awaited<ReturnType<typeof openFile>>|undefined,read=false
  try{
   check();const authorized=await this.allowed(path);check();if(!authorized)return{tags:[],read}
   const inside=await contained(root,path);check();if(!inside)return{tags:[],read}
   const before=await lstat(path);check();if(!before.isFile()||before.isSymbolicLink())return{tags:[],read}
   const canonical=await realpath(path);check()
   handle=await openFile(path,constants.O_RDONLY|(constants.O_NOFOLLOW??0)|(constants.O_NONBLOCK??0));check()
   const info=await handle.stat();check()
   const current=await lstat(path);check()
   if(!info.isFile()||!current.isFile()||current.isSymbolicLink()||info.dev!==before.dev||info.ino!==before.ino||current.dev!==info.dev||current.ino!==info.ino)return{tags:[],read}
   const openedPath=await realpath(path);check();if(openedPath!==canonical)return{tags:[],read}
   const stillInside=await contained(root,openedPath);check();if(!stillInside)return{tags:[],read}
   const stillAuthorized=await this.allowed(openedPath);check();if(!stillAuthorized)return{tags:[],read}
   read=true;const bytes=Buffer.alloc(Math.min(16384,info.size));let offset=0
   while(offset<bytes.length){check();const result=await handle.read(bytes,offset,bytes.length-offset,offset);check();if(!result.bytesRead)break;offset+=result.bytesRead}
   const after=await handle.stat();check();if(after.size!==info.size||after.mtimeMs!==info.mtimeMs)return{tags:[],read}
   const decoder=new TextDecoder('utf-8',{fatal:true}),source=decoder.decode(bytes.subarray(0,offset),{stream:offset===16384&&info.size>offset})
   return{tags:parseTags(frontMatterOf(source).frontMatter),read}
  }catch{check();return{tags:[],read}}
  finally{
   try{await handle?.close()}catch{}
   const next=this.tagReadQueue.shift()
   if(next)next.resolve();else this.tagReaders--
  }
 }
 async allowed(path:string){for(const root of this.roots)if(await contained(root,path).catch(()=>false))return true;return this.grants.has(resolve(path))||process.env.FREYALAB_TEST==='1'}
 async recents():Promise<string[]>{try{return JSON.parse(await readFile(join(app.getPath('userData'),'recents.json'),'utf8'))}catch{return[]}}
 private async addRecent(path:string){const list=[path,...(await this.recents()).filter(p=>p!==path)].slice(0,15);await mkdir(app.getPath('userData'),{recursive:true});await atomicWrite(join(app.getPath('userData'),'recents.json'),JSON.stringify(list))}
 // El modo de apertura no debe ocultar un borrador recuperable del mismo archivo.
 private async hasPendingRecovery(canonical:string){
  const files=await readdir(this.recoveryDir).catch((error:NodeJS.ErrnoException)=>{if(error.code==='ENOENT')return [];throw error})
  for(const file of files.filter(name=>/^[a-f0-9-]+\.json$/.test(name))){
   let source:string
   try{source=await readFile(join(this.recoveryDir,file),'utf8')}catch(error){if((error as NodeJS.ErrnoException).code==='ENOENT')continue;throw error}
   let data:{version?:unknown;info?:{path?:unknown}}|null
   try{data=JSON.parse(source)}catch{continue}
   if(data?.version!==1||typeof data.info?.path!=='string')continue
   if(data.info.path===canonical)return true
   try{if(await realpath(data.info.path)===canonical)return true}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error}
  }
  return false
 }
 async listRecoveries():Promise<RecoveryEntry[]>{await mkdir(this.recoveryDir,{recursive:true,mode:0o700});const entries=await readdir(this.recoveryDir);const result:RecoveryEntry[]=[];for(const f of entries.filter(f=>/^[a-f0-9-]+\.json$/.test(f))){try{const d=JSON.parse(await readFile(join(this.recoveryDir,f),'utf8'));if(d.version===1)result.push({id:f.slice(0,-5),name:d.info.name,savedAt:d.savedAt})}catch{}}return result}
 async recover(id:string){return this.serial(`recover:${id}`,()=>this.recoverNow(id))}
 private async recoverNow(id:string){
  const data=JSON.parse(await readFile(join(this.recoveryDir,`${id}.json`),'utf8'))
  if(data.version!==1)throw new Error('Versión de recuperación no compatible. El archivo se conserva.')
  const csvText=data.info.kind==='csv'&&data.info.csvView==='text',text=data.snapshot?.text
  // Las recuperaciones antiguas de Markdown, Texto y Mermaid guardaban el BOM dentro de text.
  const legacyBom=data.info.kind!=='csv'&&data.snapshot?.format===undefined&&typeof text==='string'&&text.startsWith('\uFEFF')
  const format=data.snapshot?.format===undefined?{encoding:'utf8',bom:legacyBom}:data.snapshot.format
  if(csvText&&(typeof data.snapshot?.text!=='string'||!isCsvTextFormat(format)))throw new Error(t('csvText.invalidRecovery'))
  if(data.info.kind!=='csv'&&(typeof data.snapshot?.text!=='string'||!isTextFormat(format)))throw new Error(t('textEncoding.error.recovery'))
  const info=await this.create(data.info.kind,csvText?'text':'table'),r=this.get(info.id)
  if(isTableDocument(info)){try{await this.table.call('restore',info.id,data.snapshot);await this.syncTable(info.id)}catch(error){await this.table.call('close',info.id).catch(()=>{});this.records.delete(info.id);throw error}}
  else{r.text=legacyBom?text.slice(1):text;r.textFormat=format;r.info.encoding=format.encoding;if(!csvText)r.info.bom=format.bom}
  r.info.name=`Recuperado-${data.info.name}`;r.info.path=null;r.info.dirty=true;r.root=app.getPath('documents');this.schedule(info.id);return this.info(info.id)
 }
 async discardRecovery(id:string){await this.recoveryTasks.get(id);await unlink(join(this.recoveryDir,`${id}.json`)).catch(e=>{if(e.code!=='ENOENT')throw e})}
 private async removeCsvRecovery(id:string){
  try{
   await this.recoveryTasks.get(id)
   const data=JSON.parse(await readFile(join(this.recoveryDir,`${id}.json`),'utf8'))
   if(data.version!==1||data.info?.id!==id||data.info.csvView==='text'&&data.snapshot?.format!==undefined&&!isCsvTextFormat(data.snapshot.format))throw new Error(t('csvText.invalidRecovery'))
   await this.discardRecovery(id)
  }catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')this.emit({type:'error',message:t('csvText.recoveryCleanup')})}
 }
 async image(id:string,source:string){if(this.get(id).info.analysisSubset)return null;if(source.startsWith('data:image/')&&source.length<16*1024*1024)return source;if(/^[a-z]+:/i.test(source)||source.startsWith('//'))return null;const r=this.get(id);try{const file=resolve(r.root,decodeURIComponent(source.split(/[?#]/)[0]));if(!await contained(r.root,file))return null;const mime:Record<string,string>={'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.gif':'image/gif','.webp':'image/webp','.svg':'image/svg+xml'};const type=mime[extname(file).toLowerCase()];if(!type||(await stat(file)).size>8*1024*1024)return null;return `data:${type};base64,${(await readFile(file)).toString('base64')}`}catch{return null}}
 async shutdown(){this.cancelContentSearch();await this.operations.get('content-search');for(const [id,r] of this.records){clearTimeout(r.timer);await this.checkpoint(id);await r.watcher?.close()}this.table.stop()}
}

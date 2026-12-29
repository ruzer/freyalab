import type {MenuItemConstructorOptions} from 'electron'
import {basename,win32} from 'node:path'
import {t} from '../shared/i18n'
import type {ProjectRecent} from '../shared/project'

type Group='app'|'file'|'edit'|'search'|'view'|'mode'|'theme'|'go'|'window'|'help'|'export'|'dynamic'|'format'|'insert'|'alert'
type Requirement='always'|'explorerFile'|'document'|'editable'|'save'|'content'|'markdownView'|'saveAs'|'projectCsv'|'editing'|'textEditing'|'selection'|'markdown'|'csv'|'csvPalette'|'undo'|'redo'|'tabs'|'updates'|'recents'|'markdownEditing'|'closedTabs'
type Focus='none'|'editor'|'field'|'grid'|'cell'|'sql'
export interface ApplicationMenuContext {
 documents:readonly {id:string;name:string;kind:'markdown'|'mermaid'|'csv'|'text';readonly:boolean;locked?:boolean;dirty:boolean;projectSource?:'protected'|'closed';csvView?:'table'|'text'}[]
 recents:readonly string[];projectRecents?:readonly ProjectRecent[];projectActive?:boolean;activeId:string|null;mode:'edit'|'split'|'preview';theme:'system'|'light'|'dark';sidebar:boolean;focus:Focus;locked:boolean;development:boolean
 explorerFile?:boolean;canUndo?:boolean;canRedo?:boolean;canEdit?:boolean;hasSelection?:boolean;inCodeMirror?:boolean;modal?:boolean;showDevTools?:boolean;updatesReady?:boolean;docxAvailable?:boolean;emojiSupported?:boolean;analysis?:'open'|'active';closedTabs?:number
}
interface Command {
 id:string;labelKey:string;group:Group;accelerator?:string;requires:Requirement;separator?:boolean;macOnly?:boolean
 role?:MenuItemConstructorOptions['role'];submenu?:'recent'|'projectRecent'|'export'|'search'|'mode'|'theme'|'alerts';developer?:boolean;format?:string;markdown?:string;emoji?:boolean
}
const command=(id:string,group:Group,accelerator?:string,requires:Requirement='always',extra:Partial<Command>={}):Command=>({id,labelKey:`menu.${id}`,group,accelerator,requires,...extra})

// Única tabla de acciones: menú, validación de ID y ayuda consumen estas entradas.
export const applicationCommands:readonly Command[]=[
 command('app.about','app'),command('app.updates','app',undefined,'updates'),
 command('app.settings','app','CommandOrControl+,','always',{separator:true}),
 command('app.services','app',undefined,'always',{role:'services',macOnly:true,separator:true}),
 command('app.hide','app','Command+H','always',{role:'hide',macOnly:true,separator:true}),
 command('app.hideOthers','app','Alt+Command+H','always',{role:'hideOthers',macOnly:true}),
 command('app.showAll','app',undefined,'always',{role:'unhide',macOnly:true}),
 command('app.quit','app','CommandOrControl+Q','always',{role:'quit',separator:true}),
 command('file.newMarkdown','file','CommandOrControl+N'),command('file.newMermaid','file','CommandOrControl+Shift+N'),command('file.newCsv','file','CommandOrControl+Alt+N'),
 command('file.open','file','CommandOrControl+O','always',{separator:true}),command('file.openFolder','file','CommandOrControl+Shift+O'),
 command('file.recents','file',undefined,'always',{submenu:'recent'}),
 command('file.reopenClosed','file',undefined,'closedTabs'),
 command('file.newProject','file'),command('file.addProjectSource','file',undefined,'projectCsv'),command('file.projectRecents','file',undefined,'always',{submenu:'projectRecent'}),
 command('file.close','file','CommandOrControl+W','document',{separator:true}),command('file.save','file','CommandOrControl+S','save'),command('file.saveAs','file','CommandOrControl+Shift+S','saveAs'),
 command('file.exports','file',undefined,'editable',{submenu:'export'}),
 command('file.openRecent','dynamic'),command('file.openRecentProject','dynamic'),command('file.clearRecents','dynamic',undefined,'recents'),command('window.document','dynamic'),
 command('edit.undo','edit','CommandOrControl+Z','undo'),command('edit.redo','edit','CommandOrControl+Shift+Z','redo'),
 command('edit.cut','edit','CommandOrControl+X','editing',{separator:true}),command('edit.copy','edit','CommandOrControl+C','selection'),command('edit.paste','edit','CommandOrControl+V','editing'),
 command('edit.pastePlain','edit','CommandOrControl+Alt+Shift+V','textEditing'),command('edit.selectAll','edit','CommandOrControl+A','selection'),
 command('edit.commandPalette','edit','CommandOrControl+K','csvPalette'),
 command('edit.search','edit',undefined,'always',{separator:true,submenu:'search'}),
 command('search.document','search','CommandOrControl+F','document'),command('search.replace','search','CommandOrControl+Shift+F','content'),command('search.folder','search'),command('search.folderContent','search'),
 command('format.paragraph','format','CommandOrControl+Alt+0','markdownEditing',{markdown:'paragraph'}),
 command('format.heading1','format','CommandOrControl+Alt+1','markdownEditing',{markdown:'heading1'}),
 command('format.heading2','format','CommandOrControl+Alt+2','markdownEditing',{markdown:'heading2'}),
 command('format.heading3','format','CommandOrControl+Alt+3','markdownEditing',{markdown:'heading3'}),
 command('format.heading4','format','CommandOrControl+Alt+4','markdownEditing',{markdown:'heading4'}),
 command('format.heading5','format','CommandOrControl+Alt+5','markdownEditing',{markdown:'heading5'}),
 command('format.heading6','format','CommandOrControl+Alt+6','markdownEditing',{markdown:'heading6'}),
 command('format.bold','format','CommandOrControl+B','markdownEditing',{markdown:'bold',separator:true}),
 command('format.italic','format','CommandOrControl+I','markdownEditing',{markdown:'italic'}),
 command('format.underline','format','CommandOrControl+U','markdownEditing',{markdown:'underline'}),
 command('format.strike','format','CommandOrControl+Shift+X','markdownEditing',{markdown:'strike'}),
 command('format.highlight','format','CommandOrControl+Shift+H','markdownEditing',{markdown:'highlight'}),
 command('format.inline','format','CommandOrControl+E','markdownEditing',{markdown:'inline'}),
 command('format.subscript','format',undefined,'markdownEditing',{markdown:'subscript'}),
 command('format.superscript','format',undefined,'markdownEditing',{markdown:'superscript'}),
 command('format.keyboard','format',undefined,'markdownEditing',{markdown:'keyboard'}),
 command('format.ordered','format','CommandOrControl+Alt+7','markdownEditing',{markdown:'ordered',separator:true}),
 command('format.list','format','CommandOrControl+Alt+8','markdownEditing',{markdown:'list'}),
 command('format.task','format','CommandOrControl+Alt+9','markdownEditing',{markdown:'task'}),
 command('format.quote','format','CommandOrControl+Shift+B','markdownEditing',{markdown:'quote'}),
 command('insert.break','insert',undefined,'markdownEditing',{markdown:'break'}),
 command('insert.rule','insert',undefined,'markdownEditing',{markdown:'rule'}),
 command('insert.link','insert','CommandOrControl+K','markdownEditing',{markdown:'link',separator:true}),
 command('insert.image','insert','CommandOrControl+Shift+I','markdownEditing'),
 command('insert.table','insert','CommandOrControl+Alt+T','markdownEditing',{markdown:'table'}),
 command('insert.footnote','insert','CommandOrControl+Alt+F','markdownEditing',{markdown:'footnote'}),
 command('insert.alerts','insert',undefined,'markdownEditing',{submenu:'alerts'}),
 command('insert.alertNote','alert',undefined,'markdownEditing',{markdown:'alertNote'}),
 command('insert.alertTip','alert',undefined,'markdownEditing',{markdown:'alertTip'}),
 command('insert.alertImportant','alert',undefined,'markdownEditing',{markdown:'alertImportant'}),
 command('insert.alertWarning','alert',undefined,'markdownEditing',{markdown:'alertWarning'}),
 command('insert.alertCaution','alert',undefined,'markdownEditing',{markdown:'alertCaution'}),
 command('insert.details','insert',undefined,'markdownEditing',{markdown:'details'}),
 command('insert.code','insert','CommandOrControl+Alt+C','markdownEditing',{markdown:'code',separator:true}),
 command('insert.math','insert',undefined,'markdownEditing',{markdown:'math'}),
 command('insert.mermaid','insert',undefined,'markdownEditing',{markdown:'mermaid'}),
 command('insert.toc','insert',undefined,'markdownEditing',{markdown:'toc',separator:true}),
 command('insert.definition','insert',undefined,'markdownEditing',{markdown:'definition'}),
 command('insert.emoji','insert',undefined,'markdownEditing',{emoji:true}),
 command('insert.date','insert',undefined,'markdownEditing',{markdown:'date'}),
 command('insert.datetime','insert',undefined,'markdownEditing',{markdown:'datetime'}),
 command('view.quickView','view',undefined,'explorerFile'),
 command('view.reading','view','CommandOrControl+Shift+R','document'),
 command('view.mode','view',undefined,'markdownView',{submenu:'mode'}),
 command('view.mode.edit','mode',undefined,'markdownView'),command('view.mode.split','mode',undefined,'markdownView'),command('view.mode.preview','mode',undefined,'markdownView'),
 command('view.sidebar','view','CommandOrControl+B'),command('view.outline','view',undefined,'markdown'),
 command('view.theme','view',undefined,'always',{submenu:'theme'}),
 command('view.theme.system','theme'),command('view.theme.light','theme'),command('view.theme.dark','theme'),
 command('view.actualSize','view','CommandOrControl+0','always',{separator:true,role:'resetZoom'}),
 command('view.zoomIn','view','CommandOrControl+Plus','always',{role:'zoomIn'}),command('view.zoomOut','view','CommandOrControl+-','always',{role:'zoomOut'}),
 command('view.fullscreen','view','F11','always',{role:'togglefullscreen'}),
 command('view.reload','view','CommandOrControl+R','always',{separator:true,role:'reload',developer:true}),
 command('view.devTools','view','Alt+CommandOrControl+I','always',{role:'toggleDevTools',developer:true}),
 command('go.row','go','CommandOrControl+G','csv'),command('go.nextTab','go','Control+Tab','tabs'),command('go.previousTab','go','Control+Shift+Tab','tabs'),
 command('go.files','go',undefined,'always',{separator:true}),command('go.outline','go',undefined,'markdown'),
 command('window.minimize','window','CommandOrControl+M','always',{role:'minimize'}),command('window.zoom','window',undefined,'always',{role:'zoom'}),command('window.front','window',undefined,'always',{role:'front',macOnly:true}),
 command('help.documentation','help'),command('help.shortcuts','help'),command('help.releaseNotes','help'),command('help.issue','help'),command('help.licenses','help',undefined,'always',{separator:true}),command('help.security','help'),
 ...(['svg','png','pdf','html','csv','tsv','docx'] as const).map(format=>command(`export.${format}`,'export',undefined,'editable',{format})),
]
export const applicationCommandIds=applicationCommands.filter(item=>!item.submenu).map(item=>item.id)
export function isApplicationCommand(id:string){return applicationCommandIds.includes(id)}

const active=(context:ApplicationMenuContext)=>context.documents.find(document=>document.id===context.activeId)
function enabled(requirement:Requirement,context:ApplicationMenuContext):boolean{
 const document=active(context),editing=context.focus!=='none'
 if(context.locked)return false
 switch(requirement){
  case'explorerFile':return context.explorerFile===true
  case'document':return !!document
  case'editable':return context.analysis!=='active'&&!!document&&!document.readonly
  case'save':return enabled('editable',context)&&(!document?.locked||!!document.dirty)
  case'content':return enabled('editable',context)&&!document?.locked
  case'markdownView':return document?.kind==='markdown'&&!document.locked
  case'saveAs':return context.analysis!=='active'&&!!document&&(!document.readonly||document.projectSource==='protected')
  case'projectCsv':return context.analysis!=='active'&&!!context.projectActive&&document?.kind==='csv'&&!document.projectSource
  case'editing':return !(document?.kind==='markdown'&&context.focus==='editor'&&(context.mode==='preview'||context.inCodeMirror===false))&&editing&&context.canEdit!==false&&(context.focus==='field'||context.focus==='sql'||!document?.readonly&&!document?.locked)
  case'textEditing':return context.focus!=='grid'&&enabled('editing',context)
  case'selection':return editing
  case'markdownEditing':return context.analysis!=='active'&&document?.kind==='markdown'&&!document.readonly&&!document.locked&&context.mode!=='preview'
  case'markdown':return document?.kind==='markdown'
  case'csvPalette':return context.analysis!=='active'&&document?.kind==='csv'
  case'csv':return context.analysis!=='active'&&document?.kind==='csv'&&document.csvView!=='text'
  case'undo':return editing&&context.canEdit!==false&&(context.focus==='field'||context.focus==='sql'||!document?.readonly&&!document?.locked)&&(context.canUndo??(['field','cell','sql','grid'].includes(context.focus)))
  case'redo':return editing&&context.canEdit!==false&&(context.focus==='field'||context.focus==='sql'||!document?.readonly&&!document?.locked)&&(context.canRedo??(['field','cell','sql','grid'].includes(context.focus)))
  case'tabs':return context.documents.length>1||!!context.analysis
  case'updates':return !!context.updatesReady
  case'recents':return context.recents.length>0
  case'closedTabs':return(context.closedTabs??0)>0
  default:return true
 }
}
function accelerator(item:Command,context:ApplicationMenuContext,platform:NodeJS.Platform=process.platform){
 // El editor Markdown ya posee Mod+B; el menú conserva el contexto previo.
 if(item.id==='view.sidebar'&&context.focus==='editor'&&context.inCodeMirror!==false&&active(context)?.kind==='markdown')return undefined
 if(item.id==='go.row'&&(context.focus==='sql'||context.inCodeMirror))return undefined
 if(item.id==='go.row'&&!enabled('csv',context)||item.id==='edit.commandPalette'&&!enabled('csvPalette',context))return undefined
 if(['format','insert','alert'].includes(item.group)&&!enabled('markdownEditing',context))return undefined
 if(item.id==='edit.redo'&&platform==='win32')return 'Control+Y'
 if(item.id==='view.fullscreen'&&platform==='darwin')return 'Control+Command+F'
 return item.accelerator
}
function available(item:Command,context:ApplicationMenuContext){return enabled(item.requires,context)&&(!context.modal||item.group==='edit'&&!item.submenu||!!item.role)}
function formats(context:ApplicationMenuContext){
 const document=active(context)
 if(!document||document.readonly)return[]
 if(document.kind==='markdown')return['pdf','html',...(context.docxAvailable?['docx']:[])]
 if(document.kind==='mermaid')return['svg','png','pdf']
 if(document.kind==='text')return['pdf']
 if(document.kind==='csv'&&document.csvView!=='text')return['csv','tsv']
 return[]
}

export function applicationMenu(context:ApplicationMenuContext,dispatch:(id:string,argument?:string|number)=>void,platform:NodeJS.Platform=process.platform):MenuItemConstructorOptions[]{
 const mac=platform==='darwin',visible=(item:Command)=>(!item.macOnly||mac)&&(!item.developer||context.development||context.showDevTools)&&(!item.emoji||context.emojiSupported)
 const definitions=new Map(applicationCommands.map(item=>[item.id,item]))
 const label=(name:string)=>mac?name:name.replaceAll('&','&&')
 function item(definition:Command):MenuItemConstructorOptions{
  const result:MenuItemConstructorOptions={id:definition.id,label:t(definition.labelKey),enabled:available(definition,context),accelerator:accelerator(definition,context,platform)}
  // CodeMirror posee estas teclas: evita doble aplicación y no captura AltGr fuera del editor.
  if(['format','insert','alert'].includes(definition.group))result.registerAccelerator=false
  if(definition.submenu){
   if(definition.submenu==='recent'){
    result.submenu=context.recents.slice(0,10).map((path,index)=>({id:`recent.${index}`,label:label((platform==='win32'?win32.basename:basename)(path)),enabled:!context.locked,click:()=>dispatch('file.openRecent',index)}))
    if(result.submenu.length)result.submenu.push({type:'separator'})
    result.submenu.push(item(definitions.get('file.clearRecents')!))
   }else if(definition.submenu==='projectRecent'){
    result.submenu=(context.projectRecents??[]).map((recent,index)=>({id:`project.recent.${index}`,label:label(recent.missing?t('project.recentMissing',{name:recent.name}):recent.name),enabled:!!result.enabled&&!recent.missing,click:()=>dispatch('file.openRecentProject',index)}))
    result.enabled=!!result.enabled&&result.submenu.length>0
   }else if(definition.submenu==='export'){result.submenu=formats(context).map(format=>item(definitions.get(`export.${format}`)!));result.enabled=!!result.enabled&&result.submenu.length>0}
   else result.submenu=group(definition.submenu==='alerts'?'alert':definition.submenu)
  }else if(definition.role&&!(definition.id==='window.zoom'&&!mac))result.role=definition.role
  else result.click=()=>dispatch(definition.id)
  if(definition.group==='mode'){result.type='radio';result.checked=definition.id===`view.mode.${context.mode}`}
  if(definition.group==='theme'){result.type='radio';result.checked=definition.id===`view.theme.${context.theme}`}
  if(definition.id==='view.sidebar'){result.type='checkbox';result.checked=context.sidebar}
  if(definition.id==='view.reading'){result.type='checkbox';result.checked=!!active(context)?.locked}
  return result
 }
 function group(name:Group){
  const result:MenuItemConstructorOptions[]=[]
  for(const definition of applicationCommands.filter(command=>command.group===name&&visible(command))){
   if(definition.separator&&result.length)result.push({type:'separator'})
   result.push(item(definition))
  }
  return result
 }
 const file=group('file'),help=group('help'),window=group('window')
 if(!mac){file.push({type:'separator'},item(definitions.get('app.settings')!),item(definitions.get('app.quit')!));help.push({type:'separator'},item(definitions.get('app.about')!),item(definitions.get('app.updates')!))}
 if(context.documents.length){window.push({type:'separator'},...context.documents.map(document=>({id:`document.${document.id}`,label:label(document.name),type:'checkbox' as const,checked:document.id===context.activeId,enabled:!context.locked,click:()=>dispatch('window.document',document.id)})))}
 return[
  ...(mac?[{label:t('about.product'),submenu:group('app')}]:[]),
  {label:t('menu.file'),submenu:file},{label:t('menu.edit'),submenu:group('edit')},
  {id:'format',label:t('menu.format'),enabled:enabled('markdownEditing',context)&&!context.modal,submenu:group('format')},{id:'insert',label:t('menu.insert'),enabled:enabled('markdownEditing',context)&&!context.modal,submenu:group('insert')},
  {label:t('menu.view'),submenu:group('view')},{label:t('menu.go'),submenu:group('go')},
  {label:t('menu.window'),submenu:window},{label:t('menu.help'),submenu:help},
 ]
}

export function applicationShortcutHelp(context:ApplicationMenuContext,platform:NodeJS.Platform=process.platform){
 return applicationCommands.filter(item=>(!item.submenu||item.submenu==='alerts')&&item.group!=='dynamic'&&(!item.macOnly||platform==='darwin')&&(!item.developer||context.development||context.showDevTools)).filter(item=>!item.emoji||context.emojiSupported).map(item=>({id:item.id,label:t(item.labelKey),group:item.group==='alert'?'insert':item.group,markdown:item.markdown,separator:item.separator,parent:item.group==='alert'?'insert.alerts':undefined,submenu:item.submenu==='alerts',accelerator:(['format','insert','alert'].includes(item.group)?item.accelerator:accelerator(item,context,platform))??null,enabled:available(item,context)}))
}

<script lang="ts">
 import {onMount,tick,untrack} from 'svelte'
 import {controlHint,controlReasons} from './lib/control-hint'
 import {t,plural,formatNumber,setUILanguage,getUILanguage} from './lib/i18n.svelte'
 import {defaultSettings,type Settings,type SettingsPatch,type SettingsState} from '../shared/settings'
 import type {SessionDocument,SessionView,SessionStartup} from '../shared/session'
 import {loadSettings} from './lib/settings-client'
 import {Transaction,StateEffect} from '@codemirror/state'
 import {csvTextStatistics} from '../shared/csv-text'
 import {editorText,editorTextChanged,replaceCsvText,csvTextRange} from './lib/csv-text-model'
 import {visibleEditError} from '../shared/text-edit-error'
 import {undo as undoText,redo as redoText,undoDepth,redoDepth} from '@codemirror/commands'
 import {EditorView} from '@codemirror/view'
 import {openSearchPanel} from '@codemirror/search'
 import {applicationEditingState,routeApplicationEdit} from './lib/application-editing'
 import {formatApplicationShortcut,contextEditCommands,type ContextEditCommand,type ApplicationCommand,type ApplicationShortcuts,type ApplicationUiState} from '../shared/application'
 import {ApplicationClosing,type ClosingNotice} from './lib/application-closing'
 import {autocompletion} from '@codemirror/autocomplete'
 import {completeCitations} from './lib/citation-completion'
 import {assetTransaction} from './lib/asset-changes'
 import {createMarkdownSession,taskTransaction,type TaskReference,type MarkdownSession} from './lib/markdown-tasks'
 import appIcon from '../../build/icon.png'
 import {isTableDocument,CSV_TEXT_LIMIT,MARKDOWN_IMAGE_LIMIT,type CsvView,type CsvViewDecision,type CsvOpenError as CsvOpenIssue,type DocumentInfo,type SaveOutcome,type Kind,type TreeEntry,type RecoveryEntry,type ExportRequest,type AssetChange,type TextEncoding} from '../shared/types'
 import Editor from './components/Editor.svelte'
 import ContentSearchResults from './components/ContentSearchResults.svelte'
 import type {ContentSearchFile,ContentMatch} from '../shared/content-search'
 import {contentMatchText} from './lib/content-search-navigation'
 type ContentSearchJump={query:string;match:ContentMatch;exact?:boolean;source?:boolean}
 import MarkdownToolbar from './components/MarkdownToolbar.svelte'
 import TextStats from './components/TextStats.svelte'
 import TextEncodingControl from './components/TextEncodingControl.svelte'
 import type {TextSelection} from './lib/text-stats'
 import {lineFormatState,markdownCommands,type MarkdownAction,type CodeLanguage} from './lib/markdown-commands'
 import Preview from './components/Preview.svelte'
 import Outline from './components/Outline.svelte'
 import Diagram from './components/Diagram.svelte'
 import CsvTable from './components/CsvTable.svelte'
 import ProjectResultOrigin from './components/ProjectResultOrigin.svelte'
 import type {ProjectResultView,ProjectExportOutcome} from '../shared/project-exports'
 import type {ProjectExportJob} from './lib/project-result'
 import CsvCommands from './components/CsvCommands.svelte'
 import AnalysisWorkspace from './components/AnalysisWorkspace.svelte'
 import {csvAnalysisViews,emptyCsvAnalysisView,type CsvEmptyIntent} from './lib/csv-analysis-view'
 import {workspaceTabs,openAnalysisTab,closeDocumentAnalysis,type AnalysisTab,type AnalysisSection,type AnalysisStatistics,type WorkspaceTab} from './lib/workspace-tabs'
 import CsvFileMenu from './components/CsvFileMenu.svelte'
 import ContextMenu from './components/ContextMenu.svelte'
 import WorkspaceTabs from './components/WorkspaceTabs.svelte'
 import CsvViewDialog from './components/CsvViewDialog.svelte'
 import CsvOpenError from './components/CsvOpenError.svelte'
 import Tree from './components/Tree.svelte'
 import ProjectDialog from './components/ProjectDialog.svelte'
 import ProjectPanel from './components/ProjectPanel.svelte'
 import SubsetPanel,{type SubsetIntent} from './components/SubsetPanel.svelte'
 import ProjectSourceDialog from './components/ProjectSourceDialog.svelte'
 import type {ProjectInfo,ProjectRecent,ProjectSourceDraft,ProjectSourceView} from '../shared/project'
 import type {ProjectRecipeView} from '../shared/project-recipes'
 import AssetWarnings from './components/AssetWarnings.svelte'
 import AboutDialog from './components/AboutDialog.svelte'
 import SettingsDialog from './components/SettingsDialog.svelte'
 import RosettaNotice from './components/RosettaNotice.svelte'
 import {releasePageUrl,type ApplicationInfo} from '../shared/app-info'
 import {shouldShowRosettaNotice,nextRosettaDismissal} from '../shared/rosetta'
 import UpdateDialog from './components/UpdateDialog.svelte'
 import UpdateNotice from './components/UpdateNotice.svelte'
 import type {UpdateResult} from '../shared/updates'
 import ShortcutsDialog from './components/ShortcutsDialog.svelte'
 import PandocDialog from './components/PandocDialog.svelte'
 import type {PandocStatus} from '../shared/pandoc'
 import type {CitationStyleId} from '../shared/bibliography'
 import {frontMatterOf} from '../shared/front-matter'
 import {bibliographyPath} from '../shared/bibliography-source'
 import Icon from './components/Icon.svelte'
 import {kindIcon,fileKind} from './lib/icons'
 import type {Heading} from './lib/render'
 import type {DiagramBlock} from './lib/diagram-diagnostics'
 import type {DiagramDiagnostics} from './lib/diagram-marks'
 import {normalizeTag} from '../shared/front-matter'
 import {tokensFileQuery,tagQueryToken} from '../shared/tag-query'
 import {matchHeadings,currentHeading as headingAtPosition,type EditorHeading} from './lib/outline'
 type SidebarTab='files'|'outline'
 type WorkspaceSidebarTab=SidebarTab|'project'
 const initialSettings=defaultSettings()
 let preferencesState=$state<SettingsState>({values:initialSettings,readonly:false,migrationPending:true});let settingsReady:Promise<void>|undefined,settingsNotice:string|undefined,settingsWrites=0
 function applySettings(state:SettingsState){
  preferencesState=state;if(!settingsWrites){theme=state.values.tema;sidebar=state.values.barraLateral.visible;sidebarWidth=state.values.barraLateral.ancho;sidebarTab=state.values.barraLateral.pestana;fileSearchMode=state.values.barraLateral.busqueda;split=state.values.division}
  if(state.notice!==settingsNotice){settingsNotice=state.notice;if(state.notice)notify(state.notice,'info')}
 }
 async function savePreferences(patch:SettingsPatch){settingsWrites++;try{await settingsReady;applySettings(await window.freya.setSettings(patch))}finally{settingsWrites--;if(!settingsWrites)applySettings(preferencesState)}}
 function remember(patch:SettingsPatch){void action(()=>savePreferences(patch))}
 let runtimeInfo=$state<ApplicationInfo>(),rosettaDismissed=$state(false)
 const showRosettaNotice=$derived(!rosettaDismissed&&!!runtimeInfo&&shouldShowRosettaNotice(runtimeInfo,preferencesState.values.avisosIntelPospuestos))
 async function dismissRosettaNotice(){
  rosettaDismissed=true
  // Estado transitorio de esta ventana: sobrevive una recarga, no otro arranque.
  try{window.sessionStorage.setItem('freya-rosetta-dismissed','1')}catch{}
  try{await savePreferences({avisosIntelPospuestos:nextRosettaDismissal(preferencesState.values.avisosIntelPospuestos)})}
  catch{notify(t('rosetta.notSaved'),'warning')}
 }

 async function resetPreferences(){const state=await window.freya.resetSettings();if(!state)return false;applySettings(state);return true}
 async function clearRecentList(){await persistSessionView();const cleared=await window.freya.clearRecents();if(cleared){recent=[];sessionEpoch++;sessionSavingAllowed=false;closedTabs=0}return cleared}
 let external=$state<string[]>([])
 let documents=$state<DocumentInfo[]>([]),activeId=$state(''),folderPath=$state(''),entries=$state<TreeEntry[]>([]),recent=$state<string[]>([]),recoveries=$state<RecoveryEntry[]>([])
 let analyses=$state<AnalysisTab[]>([]),selectedAnalysisId=$state('')
 const tabs=$derived(workspaceTabs(documents,analyses))
 const activeAnalysis=$derived(analyses.find(tab=>tab.id===selectedAnalysisId))
 const selectedTabId=$derived(activeAnalysis?.id??activeId)
 let workspaceTabBar=$state<WorkspaceTabs>()
 let closedDuringStartup:Set<string>|undefined=new Set()
 type SessionPosition=Omit<SessionView['documents'][number],'id'>
 const sessionPositions=new Map<string,SessionPosition>()
 let sessionLoaded=$state(false),sessionRestoring=$state(false),closedTabs=$state(0),sessionMissing=$state<string[]>([])
 let sessionEpoch=0,sessionInteraction=0,sessionSavingAllowed=true,sessionQueued=false,sessionWrite=Promise.resolve(),sessionWriteFailed=false
 const sessionName=(path:string)=>path.split(/[\\/]/).at(-1)??path
 function savedPosition(id:string):SessionPosition{
  const previous=sessionPositions.get(id)
  if(previous)return previous
  const doc=documents.find(value=>value.id===id),position:SessionPosition={mode:doc?.kind==='markdown'||doc?.kind==='mermaid'?preferencesState.values.markdown.modoInicial:'edit',lastUsed:Date.now()}
  sessionPositions.set(id,position);return position
 }
 function restoredPosition({mode,lastUsed,selection,scroll,previewScroll}:SessionDocument):SessionPosition{return{mode,lastUsed,...(selection?{selection}:{}),...(scroll?{scroll}:{}),...(previewScroll!==undefined?{previewScroll}:{})}}
 function captureActivePosition(){
  const doc=documents.find(value=>value.id===activeId)
  if(!doc||selectedAnalysisId||doc.quickView||doc.analysisSubset)return
  const position=savedPosition(doc.id),textPosition=doc.kind==='csv'&&doc.csvView!=='text'?csv?.sessionPosition():editor?.sessionPosition()
  sessionPositions.set(doc.id,{...position,...textPosition,mode,...(doc.kind==='markdown'&&effectiveMode!=='edit'?{previewScroll:preview?.sessionPosition()??position.previewScroll}:{} )})
 }
 function sessionView():SessionView{
  return{documents:documents.filter(doc=>doc.path&&!doc.quickView&&!doc.analysisSubset).map(doc=>({id:doc.id,...savedPosition(doc.id),...(doc.id===activeId?{mode}:{} )})),activeId:activeId||null,...(folderPath?{folder:folderPath}:{}),...(activeProject?{project:activeProject.path}:{})}
 }
 function queueSessionSave(){
  if(!sessionLoaded||!sessionSavingAllowed||!preferencesState.values.reabrirUltimo||sessionQueued)return
  sessionQueued=true
  queueMicrotask(()=>{
   sessionQueued=false
   if(!sessionLoaded||!sessionSavingAllowed||!preferencesState.values.reabrirUltimo)return
   const value=sessionView()
   sessionWrite=sessionWrite.catch(()=>{}).then(()=>window.freya.sessionUpdate(value)).then(()=>{sessionWriteFailed=false},()=>{if(!sessionWriteFailed)notify(t('session.saveFailed'),'warning');sessionWriteFailed=true})
  })
 }
 function receiveSessionPosition(id:string){return(position:Pick<SessionDocument,'selection'|'scroll'>)=>{
  const previous=savedPosition(id)
  if(JSON.stringify([previous.selection,previous.scroll])===JSON.stringify([position.selection,position.scroll]))return
  sessionPositions.set(id,{...previous,...position});if(sessionLoaded&&document.activeElement?.closest('.cm-content,.csv-scroll'))sessionSavingAllowed=true;queueSessionSave()
 }}
 function receivePreviewPosition(id:string){return(previewScroll:number)=>{const previous=savedPosition(id);if(previous.previewScroll!==previewScroll){sessionPositions.set(id,{...previous,previewScroll});queueSessionSave()}}}
 async function persistSessionView(){captureActivePosition();if(sessionLoaded&&!preferencesState.values.reabrirUltimo){await window.freya.sessionUpdate(sessionView());return}queueSessionSave();await Promise.resolve();await sessionWrite}
 async function reopenClosed(){await action(async()=>{
  captureActivePosition();const restored=await window.freya.reopenClosed();if(!restored)return
  sessionPositions.set(restored.document.id,restoredPosition(restored.state));merge(restored.document);await activate(restored.document.id);await tick()
  if(restored.document.locked&&restored.document.kind==='markdown')preview?.focus();else if(restored.document.kind==='csv'&&restored.document.csvView!=='text')csv?.focusDocument();else editor?.focus()
 })}
 async function restoreSession(startup:SessionStartup){
  closedTabs=startup.closedCount;const missing=[...startup.failures]
  const plan=startup.session,epoch=sessionEpoch
  sessionRestoring=!!plan?.documents.length
  try{
   if(plan?.folder&&!folderPath&&!sessionInteraction){folderPath=plan.folder;const tree=await window.freya.tree(plan.folder);if(folderPath===plan.folder)entries=tree}
   if(plan){
    const indexes=plan.documents.map((_,index)=>index),activeIndex=plan.documents.findIndex(value=>value.path===plan.activePath)
    if(activeIndex>=0)indexes.splice(0,0,...indexes.splice(activeIndex,1))
    for(const index of indexes){
     if(epoch!==sessionEpoch)break
     const state=plan.documents[index]
     try{
      const restored=await window.freya.sessionRestore(index)
      if(epoch!==sessionEpoch)break
      if(!documents.some(value=>value.id===restored.document.id)){
       sessionPositions.set(restored.document.id,restoredPosition(restored.state));documents=[...documents,restored.document]
       const order=new Map(plan.documents.map((value,index)=>[value.path,index]));documents=[...documents].sort((a,b)=>(order.get(a.path??'')??Infinity)-(order.get(b.path??'')??Infinity))
      }
      if(!startup.systemOpening&&!activeId&&!sessionInteraction)await activate(restored.document.id,'',true)
      await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()))
     }catch{missing.push(sessionName(state.path))}
    }
   }
  }finally{if(epoch===sessionEpoch)sessionMissing=missing;sessionRestoring=false;await window.freya.sessionReady();sessionLoaded=true;queueSessionSave()}
 }
 let sidebar=$state(initialSettings.barraLateral.visible),sidebarWidth=$state(initialSettings.barraLateral.ancho),split=$state(initialSettings.division),filterFiles=$state('')
 let sidebarTab=$state<SidebarTab>(initialSettings.barraLateral.pestana)
 let activeProject=$state<ProjectInfo|null>(null),projectRecents=$state<ProjectRecent[]>([]),showProject=$state(false),projectDialog=$state(false),projectGeneration=0
 let projectCandidate=$state<{id:string;path:string;name:string}|null>(null)
 let projectSources=$state<ProjectSourceView[]>([]),sourceDraft=$state<ProjectSourceDraft|null>(null)
 let projectRecipes=$state<ProjectRecipeView[]>([])
 let projectResults=$state<ProjectResultView[]>([]),projectExportJobs=$state<Record<string,ProjectExportJob>>({}),projectExportAnnouncement=$state('')
 const activeProjectExports=$derived(Object.values(projectExportJobs).filter(job=>job.projectId===activeProject?.id))
 const registeringProjectResults=new Set<string>()
 let subsetAnalysisJob=$state<{requestId:string;projectId:string;cancelled:boolean;bytesRead:number;scanned:number;totalBytes:number}|null>(null)
 let projectSubset=$state<{projectId:string;projectPath:string;sourceId:string;intent:SubsetIntent}|null>(null),projectSubsetPanel=$state<SubsetPanel>(),projectSubsetReturn:HTMLElement|null=null
 const projectSubsetSource=$derived(projectSubset?projectSources.find(source=>source.id===projectSubset?.sourceId):undefined)
 $effect(()=>{if(projectSubset&&(projectSubset.projectId!==activeProject?.id||projectSubset.projectPath!==activeProject?.path))projectSubset=null})
 let filesScroll=$state<HTMLDivElement>(),indexScroll=$state<HTMLDivElement>()
 const sidebarScroll={files:0,outline:0}
 let folderTags=$state<{tag:string;count:number}[]>([]),tagsBusy=$state(false),tagsLimited=$state(false),tagsRefresh=$state(0),tagGeneration=0,tagFolder=''
 const activeTags=$derived(new Set(tokensFileQuery(filterFiles).filter(token=>token.tag).map(token=>normalizeTag(token.value))))
 let fileSearchMode=$state(initialSettings.barraLateral.busqueda),contentExact=$state(false)
 let contentSourceId=$state('')
 function setFileSearchMode(value:Settings['barraLateral']['busqueda']){fileSearchMode=value;remember({barraLateral:{busqueda:value}})}
 let fileMatches=$state<TreeEntry[]>([]),fileSearchBusy=$state(false),fileSearchLimited=$state(false),fileSearchGeneration=0
 type ToastKind='success'|'info'|'warning'|'error'
 let mode=$state<'edit'|'preview'|'split'>(initialSettings.markdown.modoInicial),headings=$state<Heading[]>([]),headingDocument=$state(''),status=$state('Todo se procesa en este equipo'),statusDocumentId=$state(''),toast=$state(''),toastKind=$state<ToastKind>('info'),busy=$state(false)
 let theme=$state<Settings['tema']>(initialSettings.tema),systemDark=$state(matchMedia('(prefers-color-scheme: dark)').matches)
 const dark=$derived(theme==='system'?systemDark:theme==='dark')
 const active=$derived(documents.find(doc=>doc.id===activeId))
 const contentSourceVisible=$derived(!!active?.locked&&contentSourceId===active.id)
 $effect(()=>{if(contentSourceId&&(contentSourceId!==activeId||!active?.locked))contentSourceId=''})
 const activeProjectResult=$derived(projectResults.find(result=>result.documentId===active?.id)??active?.projectResult)
 const csvText=$derived(active?.kind==='csv'&&active.csvView==='text')
 const displayStatus=$derived(statusDocumentId&&(statusDocumentId!==activeId||!!selectedAnalysisId||csvText)?active?.name??'':status)
 const csvTextReason=$derived(active?.projectSource==='protected'?'projectProtected':active?.projectSource==='closed'?'projectClosed':(active?.byteLength??0)>CSV_TEXT_LIMIT?'textLimit':null)
 const csvTextInfo=$derived(csvText?csvTextStatistics(active?.text??''):undefined)
 let csvWrap=$state(false),csvSpaces=$state(false),csvOptions=$state<HTMLDetailsElement>()
 $effect(()=>{activeId;csvText;csvWrap=false;csvSpaces=false})
 function textOption(action:'wrap'|'spaces'|'colors'|'line'){if(action==='wrap')csvWrap=!csvWrap;else if(action==='spaces')csvSpaces=!csvSpaces;else if(action==='colors')remember({editor:{csvColumnColors:!preferencesState.values.editor.csvColumnColors}});if(csvOptions)csvOptions.open=false;if(action==='line')editor?.goToLine();else editor?.focus()}
 let explorerSelection=$state<{entry:TreeEntry;origin:HTMLElement}|null>(null)
 // El explorador conserva la ruta elegida; main devuelve la ruta canónica.
 let quickSourcePath=$state(''),quickLoading=$state(false),quickAnnouncement=$state(''),quickGeneration=0,quickTimer:ReturnType<typeof setTimeout>|undefined
 const quickVisible=$derived(!!active?.quickView&&!activeAnalysis)
 function selectExplorer(entry:TreeEntry,origin:HTMLElement){explorerSelection={entry,origin}}
 function cancelQuickRequest(){clearTimeout(quickTimer);quickTimer=undefined;quickGeneration++;quickLoading=false}
 function forgetQuickDocuments(except?:string){
  const removed=documents.filter(doc=>doc.quickView&&doc.id!==except).map(doc=>doc.id)
  documents=documents.filter(doc=>!removed.includes(doc.id));if(!except)quickSourcePath='';external=external.filter(id=>!removed.includes(id))
  for(const id of removed){textSessions.delete(id);csvAnalysisViews.delete(id);delete collapsedByDocument[id];delete assetWarnings[id]}
 }
 async function closeQuickView(restoreFocus=true){
  cancelQuickRequest();const origin=explorerSelection?.origin,closing=documents.filter(doc=>doc.quickView).map(doc=>doc.id)
  await action(async()=>{await window.freya.closeQuickView();forgetQuickDocuments();if(closing.includes(activeId))await activate(documents[0]?.id??'');quickAnnouncement=t('quickView.closed')})
  if(restoreFocus){await tick();origin?.focus({preventScroll:true})}
 }
 function showQuick(entry:TreeEntry,origin:HTMLElement,toggle=false,delayed=false){
  selectExplorer(entry,origin)
  if(toggle&&quickVisible&&quickSourcePath===entry.path){void closeQuickView();return}
  clearTimeout(quickTimer);const generation=++quickGeneration
  const load=async()=>{
   quickLoading=true;quickAnnouncement=t('quickView.loading',{name:entry.name})
   try{
    const doc=await window.freya.quickView(entry.path)
    if(generation!==quickGeneration||!doc)return
    const place=documents.findIndex(doc=>doc.quickView),existing=documents.some(value=>value.id===doc.id)
    forgetQuickDocuments(doc.id)
    if(existing)merge(doc)
    else if(place>=0)documents=[...documents.slice(0,place),doc,...documents.slice(place)]
    else documents=[...documents,doc]
    quickSourcePath=doc.quickView?entry.path:'';await activate(doc.id);quickAnnouncement=t('quickView.opened',{name:doc.name})
    await tick();if(origin.isConnected)origin.focus({preventScroll:true})
   }catch(cause){if(generation===quickGeneration)error(cause instanceof Error?cause.message:String(cause))}
   finally{if(generation===quickGeneration)quickLoading=false}
  }
  if(delayed)quickTimer=setTimeout(()=>void load(),150)
  else void load()
 }
 async function editQuickView(id=activeId){
  const doc=documents.find(doc=>doc.id===id);if(!doc?.quickView||doc.quickViewError)return
  cancelQuickRequest()
  if(activeId===id){await changeReading(false);recent=await window.freya.recents();return}
  await action(async()=>{merge(await window.freya.promoteQuickView(id,true));await activate(id);recent=await window.freya.recents()})
 }
 let csvFileMenu=$state<{path:string;directory:boolean;x:number;y:number;origin:HTMLElement}|null>(null)
 let tabMenu=$state<{tab:WorkspaceTab;name:string;x:number;y:number;origin:HTMLElement}|null>(null)
 type TextMenu={target:HTMLElement;x:number;y:number;state:ApplicationUiState;plain:boolean;ranges:Range[];field?:{start:number;end:number;direction:'forward'|'backward'|'none'}}
 let textMenu=$state<TextMenu|null>(null)
 let formatSubmenu=$state<{group:'format'|'insert';origin:HTMLElement}|null>(null)

 let csvChange=$state<{id:string;name:string;view:CsvView;busy:boolean;message:string;content?:ContentSearchJump;analysis?:{section:AnalysisSection;statistics?:AnalysisStatistics}}|null>(null)
 let textCommands=$state(false)
 async function closeTextCommands(){textCommands=false;await tick();editor?.focus()}
 async function chooseTextAnalysis(){await closeTextCommands();if(active)await openAnalysis(active.id)}
 let csvFailure=$state<(CsvOpenIssue&{saved?:boolean})|null>(null),csvOpening=$state(false),csvFailureOrigin:HTMLElement|undefined
 let assetBusy=$state<Record<string,string>>({})
 let assetWarnings=$state<Record<string,string[]>>({})
 let readingChanging=$state<string|null>(null)
 let applicationClosing=$state(false),closingNotice=$state<ClosingNotice|null>(null),compositionActive=false
 const effectiveMode=$derived(active?.locked&&(active.kind==='markdown'||active.kind==='mermaid')?contentSourceVisible?'split':'preview':mode)
 const fileActionsLocked=$derived(!!activeAnalysis||applicationClosing||!!readingChanging||!active||active.readonly||!!assetBusy[active.id]||!!csvChange)
 const editingLocked=$derived(!!activeAnalysis||applicationClosing||!!readingChanging||!active||active.readonly||active.locked||!!assetBusy[active.id]||!!csvChange)
 let saving=$state<Record<string,{primary:boolean}>>({})
 const savingActive=$derived(!!active&&!!saving[active.id])
 const saveNeeded=$derived(!!active&&!activeAnalysis&&!active.readonly&&(active.dirty||!active.path&&!active.locked))
 const savePrimary=$derived(active?saving[active.id]?.primary??saveNeeded:false)
 const exportPrimary=$derived(!!active&&!activeAnalysis&&!active.readonly&&!csvText&&!savePrimary)
 const openPrimary=$derived(!savePrimary&&!exportPrimary)
 const editingReason=$derived(activeAnalysis?'analysisTab':!active?'noDocument':active.projectSource==='protected'?'projectProtected':active.projectSource==='closed'?'projectClosed':active.readonly?'readonly':active.locked?'reading':editingLocked?'busy':null)
 const projectCopy=$derived(active?.projectSource==='protected'&&!activeAnalysis&&!applicationClosing&&!busy&&!assetBusy[activeId])
 const fileActionReason=$derived(readingChanging?'busy':editingReason==='reading'?null:editingReason)
 const saveReason=$derived(fileActionReason??(savingActive?'busy':!saveNeeded?'saved':null))
 const exportReason=$derived(fileActionReason??(busy||savingActive?'busy':csvText?'textExport':null))
 const effectiveSidebarTab=$derived<WorkspaceSidebarTab>(showProject&&activeProject?'project':active?.kind==='markdown'?sidebarTab:'files')
 const indexVisible=$derived(sidebar&&effectiveSidebarTab==='outline'&&active?.kind==='markdown')
 const outlineHeadings=$derived(headingDocument===activeId?headings:[])
 let appDialog=$state<'about'|'licenses'|'settings'|'shortcuts'|null>(null)
 let updatesOpen=$state(false),updateInitial=$state<UpdateResult|undefined>(),updateNotice=$state<Extract<UpdateResult,{status:'available'}>|null>(null)
 function openUpdates(initial?:UpdateResult){updateInitial=initial;updatesOpen=true;updateNotice=null}
 let shortcutInfo=$state<ApplicationShortcuts>(),applicationReady=false,applicationQueued=false,applicationSignature='',shortcutContext=''
 let newMenu=$state(false),exportMenu=$state(false),exportScope=$state<'all'|'filtered'|'selection'>('all')
 let pandocOpen=$state(false),pandocStatus=$state<PandocStatus>(),citationStyle=$state<CitationStyleId>('apa'),pandocGeneration=0
 let collapsedByDocument=$state<Record<string,Set<string>>>({})
 let previewHeading=$state<string|undefined>()
 let headingsSource=$state(''),editorSource=$state(''),editorHeadings=$state<EditorHeading[]>([]),editorLine=$state(0),editorDocument=$state('')
 const headingPositions=$derived(headingDocument===activeId&&editorDocument===activeId&&headingsSource===active?.text&&editorSource===active?.text?matchHeadings(outlineHeadings,editorHeadings):new Map<string,number>())
 const editorPositions=$derived([...headingPositions].map(([id,top])=>({id,top})).sort((a,b)=>a.top-b.top))
 const editorHeading=$derived(headingAtPosition(editorPositions,editorLine,0,Infinity))
 let markdownState=$state(lineFormatState('',0)),textSelection=$state<TextSelection|null>(null)
 let editor=$state<Editor>(),preview=$state<Preview>(),diagram=$state<Diagram>(),csv=$state<CsvTable>()
 let encodingControl=$state<TextEncodingControl>(),reopenedText=$state(0)
 let diagramCandidates=$state<{id:string;source:string;blocks:DiagramBlock[];complete:boolean}|undefined>()
 let diagnostics=$state<{id:string;value:DiagramDiagnostics}|undefined>()
 function receiveBlocks(id:string){return(blocks:DiagramBlock[],source:string,complete:boolean)=>{if(id===activeId&&source===active?.text)diagramCandidates={id,source,blocks,complete}}}
 function receiveDiagnostics(id:string){return(value:DiagramDiagnostics)=>{if(id!==activeId||value.source!==active?.text)return;diagnostics={id,value}}}
 $effect(()=>{const current=diagnostics,owner=editor;if(current?.id===activeId&&current.value.source===active?.text)owner?.setDiagnostics(current.value)})
 const pending=new Map<string,Promise<unknown>>()
 const textSessions=new Map<string,MarkdownSession>()
 // Apertura de un archivo grande en curso (se indexa de una pasada): progreso y botón para cancelar.
 let opening=$state<{id:string;phase:string}|null>(null)
 async function cancelOpening(){const id=opening?.id;if(id)await window.freya.cancelOpen(id).catch(()=>{})}
 let toastTimer:ReturnType<typeof setTimeout>
 function error(message:string){opening=null;const clean=visibleEditError(message.replace(/^Error:\s*/,''));if(csvFailure?.message===clean)return;notify(clean,'error')}
 function notify(message:string,kind:ToastKind){toastKind=kind;toast=message;clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast='',kind==='error'?7000:3500)}
 function toggleSidebar(){sidebar=!sidebar;remember({barraLateral:{visible:sidebar}})}
 async function selectSidebarTab(tab:WorkspaceSidebarTab,focus=false){
  if(tab==='outline'&&active?.kind!=='markdown'||tab==='project'&&!activeProject)return
  showProject=tab==='project'
  if(tab!=='project'&&active?.kind==='markdown'){sidebarTab=tab;remember({barraLateral:{pestana:tab}})}
  if(focus){await tick();document.getElementById(`freya-${tab}-tab`)?.focus()}
 }
 function sidebarKeydown(event:KeyboardEvent){
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return
  event.preventDefault()
  const tabs:WorkspaceSidebarTab[]=['files',...(active?.kind==='markdown'?['outline'] as const:[]),...(activeProject?['project'] as const:[])]
  const index=tabs.indexOf(effectiveSidebarTab)
  const next=event.key==='Home'?0:event.key==='End'?tabs.length-1:(index+(event.key==='ArrowLeft'?-1:1)+tabs.length)%tabs.length
  void selectSidebarTab(tabs[next],true)
 }
 async function receiveProject(project:ProjectInfo|null|undefined,recents:ProjectRecent[]|undefined,sources?:ProjectSourceView[],recipes?:ProjectRecipeView[],results?:ProjectResultView[]){
  if(sources)projectSources=sources
  if(recipes)projectRecipes=recipes
  if(results){
   const removed=new Set(projectResults.filter(previous=>!results.some(result=>result.id===previous.id)).map(result=>result.id))
   documents=documents.map(doc=>doc.projectResult&&removed.has(doc.projectResult.id)?{...doc,projectResult:undefined}:doc)
   projectResults=results
   for(const job of Object.values(projectExportJobs))if(job.outcome&&job.outcome.status!=='cancelled'&&removed.has(job.outcome.result.id))delete projectExportJobs[job.requestId]
  }
  if(recents)projectRecents=recents
  if(project===undefined)return
  const changed=project?.id!==activeProject?.id||project?.path!==activeProject?.path||project?.version!==activeProject?.version||project?.readonly!==activeProject?.readonly,wasProject=showProject
  if(changed){
   projectExportJobs={};projectExportAnnouncement=''
   if(subsetAnalysisJob)subsetAnalysisJob.cancelled=true
   const subsetIds=new Set(documents.filter(doc=>doc.analysisSubset).map(doc=>doc.id))
   documents=documents.filter(doc=>!subsetIds.has(doc.id));analyses=analyses.filter(tab=>!subsetIds.has(tab.source.documentId))
   for(const id of subsetIds)csvAnalysisViews.delete(id)
   if(subsetIds.has(activeId)){activeId=documents[0]?.id??'';selectedAnalysisId=''}
  }
  activeProject=project
  if(!project){projectRecipes=[];projectResults=[];showProject=false;if(wasProject)await selectSidebarTab('files',true);return}
  if(!changed)return
  sidebar=true;showProject=true;remember({barraLateral:{visible:true}})
  if(folderPath!==project.path){folderPath=project.path;entries=[];const tree=await window.freya.tree(project.path);if(folderPath===project.path)entries=tree}
 }
 function closeProject(){if(activeProject)void action(()=>window.freya.projectClose(activeProject!.id))}
 async function openProjectDialog(){await action(async()=>{
  if(newMenu)document.activeElement?.closest('.menu-anchor')?.querySelector<HTMLButtonElement>(':scope>button')?.focus()
  newMenu=false;projectCandidate=null
  const current=active,tab=tabs.find(tab=>tab.id===selectedTabId)
  if(current?.kind==='csv'&&tab?.type==='document'&&tab.id===current.id){
   const path=current.path
   await prepareDocumentAction(current.id)
   const latest=documents.find(doc=>doc.id===current.id)
   if(selectedTabId===tab.id&&latest?.kind==='csv'&&!latest.analysisSubset&&path&&latest.path===path&&!latest.dirty)projectCandidate={id:latest.id,path,name:latest.name}
  }
  projectDialog=true
 })}
 function closeProjectDialog(){projectDialog=false;projectCandidate=null;void tick().then(()=>{if(showProject)document.getElementById('freya-project-tab')?.focus()})}
 function projectCreated(includeSource:boolean){
  const candidate=includeSource?projectCandidate:null
  closeProjectDialog()
  if(candidate)void action(async()=>{
   await tick()
   const state=await window.freya.projectState()
   await receiveProject(state.project,state.recents,state.sources,state.recipes,state.results)
   const current=documents.find(doc=>doc.id===candidate.id)
   if(current?.path!==candidate.path)throw new Error(t('document.actionChanged'))
   if(current.dirty)throw new Error(t('project.source.unsaved'))
   addProjectSource(candidate.path)
  })
 }
 function addProjectSource(path?:string){void action(async()=>{
  const current=active
  if(path&&current?.path===path)await prepareDocumentAction(current.id)
  const selected=await window.freya.projectPickSource(path)
  if(selected)sourceDraft=selected
 })}
 function openProjectSource(source:string,analyze:boolean){void action(async()=>{
  const document=await window.freya.projectOpenSource(source)
  if(document){merge(document,true);if(analyze)await openAnalysis(document.id)}
 })}
 function updateProjectExport(job:ProjectExportJob){
  projectExportJobs[job.requestId]=job
  if(job.error)projectExportAnnouncement=job.error
  else if(job.running)projectExportAnnouncement=t('project.export.running',{name:job.name})+' '+t('subset.progressBytes',{bytes:formatNumber(job.progress.bytesRead),total:formatNumber(job.progress.totalBytes)})
  else if(job.outcome?.status==='cancelled')projectExportAnnouncement=t('project.export.cancelled')
  else if(job.outcome?.status==='unregistered')projectExportAnnouncement=t('project.result.registerFailed',{path:job.outcome.result.path,error:job.outcome.error})
  else if(job.outcome)projectExportAnnouncement=plural('project.export.finished',job.outcome.result.provenance.coverage.matched,{name:job.outcome.result.name})
 }
 async function exportProjectSubset(recipe:ProjectRecipeView){
  const project=activeProject
  if(!project||project.readonly||!recipe.executable)return
  const requestId=crypto.randomUUID(),source=projectSources.find(source=>source.id===recipe.rootSourceId)
  updateProjectExport({requestId,projectId:project.id,recipeId:recipe.id,name:recipe.name,running:true,progress:{bytesRead:0,scanned:0,totalBytes:source?.bytes??0}})
  try{
   const outcome=await window.freya.projectRecipeExport(project.id,recipe.id,requestId),job=projectExportJobs[requestId]
   if(!job||activeProject?.id!==project.id)return
   if(!outcome){delete projectExportJobs[requestId];projectExportAnnouncement='';return}
   updateProjectExport({...job,running:false,outcome})
  }catch(failure){const job=projectExportJobs[requestId];if(job)updateProjectExport({...job,running:false,error:failure instanceof Error?failure.message:String(failure)})}
 }
 async function cancelProjectExport(requestId:string){
  try{await window.freya.projectRecipeCancel(requestId)}catch(failure){const job=projectExportJobs[requestId];if(job)updateProjectExport({...job,error:failure instanceof Error?failure.message:String(failure)})}
 }
 async function registerProjectResult(resultId:string){
  const job=Object.values(projectExportJobs).find(job=>job.outcome&&job.outcome.status!=='cancelled'&&job.outcome.result.id===resultId),project=activeProject
  if(!job||!project||job.outcome?.status!=='unregistered'||registeringProjectResults.has(job.requestId))return
  registeringProjectResults.add(job.requestId)
  try{const outcome=await window.freya.projectRegisterResult(project.id,resultId);if(projectExportJobs[job.requestId]&&activeProject?.id===project.id)updateProjectExport({...job,running:false,outcome,error:undefined})}
  catch(failure){if(projectExportJobs[job.requestId])updateProjectExport({...job,error:failure instanceof Error?failure.message:String(failure)})}
  finally{registeringProjectResults.delete(job.requestId)}
 }
 function openProjectResult(resultId:string){const project=activeProject;if(project)void action(async()=>{const doc=await window.freya.projectOpenResult(project.id,resultId);merge(doc,true)})}
 function showProjectResult(resultId:string){const project=activeProject;if(project)void action(()=>window.freya.projectShowResult(project.id,resultId))}
 function addProjectResultSource(resultId:string){const project=activeProject;if(project)void action(async()=>{const draft=await window.freya.projectResultSource(project.id,resultId);if(activeProject?.id===project.id)sourceDraft=draft})}
 async function analyzeProjectSubset(recipe:ProjectRecipeView){
  const project=activeProject
  if(!project||subsetAnalysisJob||!recipe.executable)return
  const existing=documents.find(doc=>doc.analysisSubset?.projectId===project.id&&doc.analysisSubset.recipeId===recipe.id)
  const job={requestId:crypto.randomUUID(),projectId:project.id,cancelled:false,bytesRead:0,scanned:0,totalBytes:projectSources.find(source=>source.id===recipe.rootSourceId)?.bytes??0}
  subsetAnalysisJob=job
  try{
   const snapshot=await window.freya.projectRecipeAnalyze(project.id,recipe.id,job.requestId)
   if(subsetAnalysisJob?.requestId!==job.requestId||subsetAnalysisJob.cancelled||activeProject?.id!==project.id||activeProject.path!==project.path){await window.freya.close(snapshot.id);return}
   merge(snapshot,false);await openAnalysis(snapshot.id)
   if(existing)await close(existing.id)
  }catch(cause){if(subsetAnalysisJob?.cancelled)notify(t('subset.analysis.cancelled'),'info');else error(cause instanceof Error?cause.message:String(cause))}
  finally{if(subsetAnalysisJob?.requestId===job.requestId)subsetAnalysisJob=null}
 }
 async function cancelSubsetAnalysis(){if(subsetAnalysisJob){subsetAnalysisJob.cancelled=true;await window.freya.projectRecipeCancel(subsetAnalysisJob.requestId)}}
 async function returnToProject(){sidebar=true;remember({barraLateral:{visible:true}});await selectSidebarTab('project',true)}
 function openProjectSubset(sourceId:string,intent:SubsetIntent){
  const project=activeProject,source=projectSources.find(value=>value.id===sourceId)
  if(!project||source?.status!=='verified'||project.readonly&&!intent.recipeId)return
  const origin=document.activeElement instanceof HTMLElement?document.activeElement:null
  const open=()=>{projectSubsetReturn=origin;projectSubset={projectId:project.id,projectPath:project.path,sourceId,intent:{draftId:crypto.randomUUID(),...intent}}}
  if(csv)csv.closeSubsetThen(open);else open()
 }
 function projectSubsetModal(node:HTMLDialogElement){
  const origin=projectSubsetReturn;node.showModal();void tick().then(()=>{if(node.open)projectSubsetPanel?.focusInitial()})
  return{destroy(){node.close();void tick().then(()=>{if(origin?.isConnected)origin.focus()})}}
 }
 function toggleIndex(){if(indexVisible)void selectSidebarTab('files');else{sidebar=true;remember({barraLateral:{visible:true}});void selectSidebarTab('outline')}}
 async function filterByTag(tag:string){
  if(!folderPath){notify('Abre una carpeta para filtrar por etiqueta','info');return}
  if(fileSearchMode!=='nombre')setFileSearchMode('nombre')
  sidebar=true;remember({barraLateral:{visible:true}});await selectSidebarTab('files')
  if(!tokensFileQuery(filterFiles).some(token=>token.tag&&normalizeTag(token.value)===normalizeTag(tag)))filterFiles=[filterFiles.trim(),tagQueryToken(tag)].filter(Boolean).join(' ')
  await tick();document.querySelector<HTMLInputElement>('.sidebar-search input')?.focus()
 }
 async function toggleTag(tag:string){
  const found=tokensFileQuery(filterFiles).find(token=>token.tag&&normalizeTag(token.value)===normalizeTag(tag))
  if(!found){await filterByTag(tag);return}
  filterFiles=[filterFiles.slice(0,found.from).trim(),filterFiles.slice(found.to).trim()].filter(Boolean).join(' ')
  await tick();document.querySelector<HTMLInputElement>('.sidebar-search input')?.focus()
 }
 function receiveCurrent(docId:string){return(value:string|undefined)=>{if(activeId===docId)previewHeading=value}}
 function receiveHeadings(docId:string){return(value:Heading[],source:string)=>{if(activeId===docId){headings=value;headingDocument=docId;headingsSource=source}}}
 function receiveEditorHeadings(id:string){return(value:EditorHeading[],source:string)=>{if(activeId===id){editorHeadings=value;editorSource=source;editorDocument=id}}}
 function receiveEditorLine(id:string){return(from:number)=>{if(activeId===id)editorLine=from}}
 function selectHeading(heading:Heading){
  if(effectiveMode!=='edit'){preview?.scrollToHeading(heading.id);return}
  if(editor?.isComposing())return
  const from=headingPositions.get(heading.id)
  if(from===undefined||!editor?.goToHeading(from,headingsSource))notify('Ese título no se puede localizar en el editor','warning')
 }
 let activationGeneration=0
 async function prepareDocumentAction(id:string){
  const before=documents.find(document=>document.id===id)
  if(!before)throw new Error(t('document.actionChanged'))
  const wasActive=activeId===id,owner=wasActive&&isTableDocument(before)?csv:undefined
  await owner?.flushEditing();await pending.get(id)
  const after=documents.find(document=>document.id===id)
  if(!after||before.csvView!==after.csvView||wasActive&&activeId!==id||owner&&csv!==owner)throw new Error(t('document.actionChanged'))
 }
 async function changeReading(locked:boolean){
  const doc=active;if(!doc||activeAnalysis||applicationClosing||readingChanging||assetBusy[doc.id])return
  if(compositionActive||editor?.isComposing()){notify(t('textEncoding.finishWriting'),'warning');return}
  readingChanging=doc.id;let changed=false
  try{await action(async()=>{
   // Congelar la entrada antes de drenar evita enviar nuevas revisiones detrás del bloqueo.
   await tick();await prepareDocumentAction(doc.id)
   merge(await window.freya.setLocked(doc.id,locked));changed=true
   notify(t(locked?'reading.enabled':'reading.disabled'),'info');await tick()
  })}finally{readingChanging=null;await tick()}
  if(changed&&activeId===doc.id){if(!locked&&!active?.readonly){if(isTableDocument(doc))csv?.focusDocument();else editor?.focus()}else if(active?.kind==='markdown')preview?.focus()}
 }
 const closingFlow=new ApplicationClosing({
  snapshot:()=>({documents,activeId,busy:busy||!!readingChanging||csvOpening||!!csvChange||Object.values(assetBusy).some(Boolean)||Object.values(projectExportJobs).some(job=>job.running),modal:!!appDialog||projectDialog||!!sourceDraft||!!document.querySelector('dialog[open]'),composing:compositionActive||!!editor?.isComposing()}),
  prepare:prepareDocumentAction,locked:value=>applicationClosing=value,notice:value=>{if(value?.kind==='error')toast='';closingNotice=value}
 })
 function placeClosingNotice(node:HTMLElement){
  const focused=document.activeElement instanceof Element?document.activeElement.closest('dialog[open]'):null
  const parent=focused??Array.from(document.querySelectorAll('dialog[open]')).at(-1)??document.body
  parent.appendChild(node);return{destroy:()=>node.remove()}
 }
 function receiveDocumentStatus(value:string,id:string){if(activeId===id&&!csvText){status=value;statusDocumentId=id}}
 function activate(id:string,analysisId='',restoring=false){
  const generation=++activationGeneration
  if(activeId===id&&selectedAnalysisId===analysisId){workspaceTabBar?.revealSelected();return}
  const previous=activeId
  captureActivePosition()
  if(!restoring)sessionSavingAllowed=true
  return action(async()=>{
   if(previous&&documents.some(document=>document.id===previous))await prepareDocumentAction(previous)
   if(generation!==activationGeneration||activeId!==previous||id&&!documents.some(document=>document.id===id))return
   selectedAnalysisId=analysisId;exportMenu=false
   if(activeId===id)return
   activeId=id;if(id){const position=savedPosition(id);mode=position.mode;if(!restoring)sessionPositions.set(id,{...position,lastUsed:Date.now()})}queueSessionSave();diagramCandidates=undefined;diagnostics=undefined;headings=[];headingDocument='';previewHeading=undefined;headingsSource='';editorSource='';editorHeadings=[];editorLine=0;editorDocument=''
  })
 }
 async function openAnalysis(documentId:string,section:AnalysisSection='info',statistics?:AnalysisStatistics){await action(async()=>{
  let current=documents.find(doc=>doc.id===documentId)
  if(!current)return
  if(current.quickView){cancelQuickRequest();current=await window.freya.promoteQuickView(current.id,false);merge(current);recent=await window.freya.recents()}
  if(current.csvView==='text'){
   await prepareDocumentAction(documentId)
   current=documents.find(doc=>doc.id===documentId)
   if(!current)return
   if(current.dirty){csvChange={id:current.id,name:current.name,view:'table',busy:false,message:'',analysis:{section,statistics}};return}
   await finishCsvView(await window.freya.csvView(current.id,'table'))
  }
  const source={documentId},id=openAnalysisTab(analyses,source,section,statistics).tab.id
  await activate(documentId,id)
  if(selectedAnalysisId===id)analyses=openAnalysisTab(analyses,source,section,statistics).tabs
 })}
 async function activateTab(tab:WorkspaceTab){if(tab.type==='analysis')await openAnalysis(tab.source.documentId,tab.section,tab.statistics);else await activate(tab.id)}
 function analysisSection(id:string,section:AnalysisSection){analyses=analyses.map(tab=>tab.id===id?{...tab,section}:tab)}
 async function focusDocumentTab(id:string){await tick();document.getElementById('workspace-tab-'+id)?.focus()}
 async function returnToCsv(id:string){await activate(id);if(activeId===id&&!selectedAnalysisId)await focusDocumentTab(id)}
 async function openEmptyAction(id:string,intent:CsvEmptyIntent){await action(async()=>{
  const captured=documents.find(doc=>doc.id===id)
  if(!captured||!isTableDocument(captured)||captured.revision!==intent.revision)throw new Error(t('empty.error.changed'))
  await returnToCsv(id);await tick()
  if(activeId!==id||selectedAnalysisId||!csv)throw new Error(t('empty.error.changed'))
  await csv.openEmpty(intent)
 })}
 async function closeAnalysis(tab:AnalysisTab){
  if(documents.find(doc=>doc.id===tab.source.documentId)?.analysisSubset){await close(tab.source.documentId);await returnToProject();return}
  analyses=analyses.filter(value=>value.id!==tab.id)
  if(selectedAnalysisId===tab.id){selectedAnalysisId='';await focusDocumentTab(tab.source.documentId)}
 }
 $effect(()=>{
  const tab=effectiveSidebarTab,shown=sidebar
  if(tab==='project')return
  const target=tab==='files'?filesScroll:indexScroll
  if(shown&&target)void tick().then(()=>{if(sidebar&&effectiveSidebarTab===tab&&target.isConnected)target.scrollTop=sidebarScroll[tab]})
 })
 function textSession(doc:DocumentInfo){
  let session=textSessions.get(doc.id)
  if(!session){
   session=createMarkdownSession(doc.text??'')
   session.state=session.state.update({effects:StateEffect.appendConfig.of(autocompletion({interactionDelay:0,override:[context=>completeCitations(context,async()=>{
    const source=editorText(context.state);await pending.get(doc.id)
    if(context.aborted)return[]
    const library=await window.freya.bibliography(doc.id,source)
    return library.ok?library.entries:[]
   })]}))}).state
   textSessions.set(doc.id,session)
  }
  return session
 }
 $effect(()=>{
  const doc=active
  if(doc?.kind==='markdown'&&mode==='preview'){const selection=textSession(doc).state.selection.main;textSelection=selection.empty?null:{from:selection.from,to:selection.to}}
 })
 function receiveText(id:string){return(transactions:readonly Transaction[])=>{
  const session=textSessions.get(id);if(!session||!transactions.length)return
  let current=session.state
  for(const transaction of transactions){if(transaction.startState!==current)return;current=transaction.state}
  session.state=current;session.receive?.(transactions)
  if(transactions.some(editorTextChanged))updateText(id,editorText(current))
 }}
 function toggleTask(id:string,snapshot:string,reference:TaskReference){
  const doc=documents.find(value=>value.id===id)
  if(!doc||id!==activeId||doc.kind!=='markdown'||doc.readonly||doc.locked||assetBusy[id])return false
  const session=textSession(doc),transaction=doc.text===snapshot?taskTransaction(session.state,snapshot,reference):undefined
  if(!transaction){notify('La lista cambió. Espera a que se actualice la vista previa y vuelve a intentarlo.','warning');return false}
  receiveText(id)([transaction]);return true
 }
 async function searchText(){if(active?.locked){if(active.kind==='markdown'){preview?.search();return}if(active.kind==='mermaid'){diagram?.search();return}}if(active?.kind==='markdown'&&mode==='preview'){mode='edit';await tick()}editor?.search()}
 function merge(doc:DocumentInfo,focus=false,assetUpdate?:{source:string;changes:AssetChange[];undoable:boolean;selection?:{anchor:number;head:number}}){
  const old=documents.find(value=>value.id===doc.id);if(old&&old.csvView!==doc.csvView){sessionPositions.set(doc.id,{mode:'edit',lastUsed:Date.now()});exportMenu=false;external=external.filter(value=>value!==doc.id);if(doc.id===activeId){status=doc.name;statusDocumentId=doc.id}}
  const fresh=!old,session=textSessions.get(doc.id)
  if(session&&doc.text!==undefined&&doc.text!==editorText(session.state)){const transaction=assetUpdate?assetTransaction(session.state,assetUpdate.source,assetUpdate.changes,doc.text,assetUpdate.undoable,assetUpdate.selection):session.state.update({...replaceCsvText(session.state,0,session.state.doc.length,doc.text),annotations:Transaction.addToHistory.of(false)});if(!transaction)throw new Error('El documento cambió durante la operación. Se conserva tu edición; revisa la copia guardada antes de continuar.');session.state=transaction.state;session.receive?.([transaction])}
  if(opening?.id===doc.id)opening=null;documents=fresh?[...documents,doc]:documents.map(d=>d.id===doc.id?doc:d);if(focus||!activeId)activate(doc.id)}
 async function action<T>(operation:()=>Promise<T>):Promise<T|undefined>{try{return await operation()}catch(e){error(e instanceof Error?e.message:String(e))}}
 async function open(){cancelQuickRequest();await action(async()=>{await settingsReady;for(const doc of await window.freya.open())merge(doc,true);recent=await window.freya.recents()})}
 async function openPath(path:string){
  const quick=documents.find(doc=>doc.quickView&&(doc.path===path||quickSourcePath===path))
  if(quick){await editQuickView(quick.id);return}
  cancelQuickRequest();await action(async()=>{await settingsReady;await window.freya.closeQuickView();forgetQuickDocuments();for(const doc of await window.freya.openPaths([path]))merge(doc,true)})
 }
 async function openContentMatch(file:ContentSearchFile,match:ContentMatch){
  const query=filterFiles,exact=contentExact
  await openPath(file.path)
  const target=documents.find(doc=>doc.path===file.path)
  if(!target)return
  await activate(target.id)
  if(activeId!==target.id||activeAnalysis)return
  if(target.kind==='csv'){
   if(target.csvView==='text'){
    await chooseCsvView('table',file.path)
    if(csvChange?.id===target.id){csvChange={...csvChange,content:{query,match,exact}};return}
   }
   await searchContentTable(target.id,{query,match,exact});return
  }
  if(target.kind==='markdown'||target.kind==='mermaid'){
   if(target.locked)contentSourceId=target.id
   else mode='edit'
  }
  await tick()
  if(activeId===target.id&&!editor?.goToContentMatch(match))notify(t('contentSearch.unavailable'),'warning')
 }
 async function selectContentSource(id:string,match:ContentMatch){
  await activate(id);await tick()
  if(activeId!==id||activeAnalysis)return
  if(!csvText||!editor?.goToContentMatch(match)){notify(t('contentSearch.unavailable'),'warning');return}
  notify(t('contentSearch.csvSource'),'info')
 }
 async function searchContentTable(id:string,jump:ContentSearchJump){await action(async()=>{
  await activate(id);await tick();if(activeId!==id||activeAnalysis||csvText)return
  const literal=contentMatchText(jump.match)
  if(!literal){notify(t('contentSearch.unavailable'),'warning');return}
  const found=await csv?.searchContent(literal)
  if(activeId!==id||activeAnalysis||csvText)return
  if(found===true){if(literal!==jump.query||jump.exact)notify(t('contentSearch.tableLiteral',{text:literal}),'info');return}
  if(found!==false||!active?.path){notify(t('contentSearch.unavailable'),'warning');return}
  await chooseCsvView('text',active.path)
  if(csvChange?.id===id){csvChange={...csvChange,content:{...jump,source:true}};return}
  if(activeId!==id||activeAnalysis||!csvText)return
  await selectContentSource(id,jump.match)
 })}
 async function returnToReading(){contentSourceId='';await tick();document.querySelector<HTMLElement>('.preview-pane [tabindex="0"]')?.focus()}
 async function focusFolderSearch(){sidebar=true;remember({barraLateral:{visible:true}});await selectSidebarTab('files');if(!folderPath)await openFolder();await tick();document.querySelector<HTMLInputElement>('.sidebar-search input')?.focus()}
 async function finishCsvView(doc:DocumentInfo){merge(doc,true);notify(t('csvText.viewAnnouncement',{view:t(doc.csvView==='text'?'csvText.text':'csvText.table')}),'info');await tick();document.querySelector<HTMLButtonElement>('[data-csv-view] button[aria-pressed="true"]')?.focus()}
 async function chooseCsvView(view:CsvView,path?:string){await action(async()=>{
  const id=path?(await window.freya.csvViewInfo(path)).id:active?.id,existing=documents.find(doc=>doc.id===id);if(existing?.id===active?.id&&existing&&isTableDocument(existing))await csv?.flushEditing();if(existing)await pending.get(existing.id)
  const current=existing?documents.find(doc=>doc.id===existing.id):undefined
  if(current?.dirty&&(current.csvView??'table')!==view){csvChange={id:current.id,name:current.name,view,busy:false,message:''};return}
  clearCsvError()
  const doc=current?await window.freya.csvView(current.id,view):await window.freya.csvOpen(path!,view);await finishCsvView(doc)
 })}
 async function resolveCsvChange(decision:CsvViewDecision|'cancel'){
  const request=csvChange;if(!request||request.busy)return
  if(decision==='cancel'){csvChange=null;await tick();document.querySelector<HTMLButtonElement>('[data-csv-view] button[aria-pressed="true"]')?.focus();return}
  csvChange={...request,busy:true,message:''}
  clearCsvError()
  try{await pending.get(request.id);const doc=await window.freya.csvView(request.id,request.view,decision);csvChange=null;await finishCsvView(doc);if(request.analysis)await openAnalysis(doc.id,request.analysis.section,request.analysis.statistics);if(request.content){if(request.content.source)await selectContentSource(doc.id,request.content.match);else await searchContentTable(doc.id,request.content)}}
  catch(error){
   const document=await window.freya.documents().then(values=>values.find(value=>value.id===request.id),()=>undefined)
   if(document)merge(document)
   if(decision==='save'&&document?.csvView==='text'&&!document.dirty&&csvFailure?.path===document.path){csvFailure={...csvFailure,saved:true};csvChange=null;await activate(document.id);await tick();if(activeId===document.id)editor?.focus();return}
   csvChange={...request,busy:false,message:error instanceof Error?error.message:String(error)}
  }
 }
 function clearCsvError(){csvFailure=null}
 function receiveCsvError(issue:CsvOpenIssue){csvFailureOrigin=document.activeElement instanceof HTMLElement?document.activeElement:undefined;csvFailure=issue;opening=null;if(toast===issue.message)toast=''}
 async function dismissCsvError(){clearCsvError();await tick();if(csvFailureOrigin?.isConnected)csvFailureOrigin.focus();else document.querySelector<HTMLButtonElement>('.tabs [role="tab"][aria-selected="true"]')?.focus()}
 async function openFailedCsv(){
  const issue=csvFailure;if(!issue||csvOpening)return
  csvOpening=true
  try{const doc=await window.freya.csvOpen(issue.path,'text');await finishCsvView(doc);if(csvFailure===issue)csvFailure=null;await tick();if(issue.reportedLine){if(editor?.goToPhysicalLine(issue.reportedLine))notify(t('csvText.error.openedLine',{line:issue.reportedLine}),'info');else{editor?.focus();notify(t('csvText.error.noLine'),'info')}}else editor?.focus()}
  catch(failure){error(failure instanceof Error?failure.message:String(failure))}finally{csvOpening=false}
 }
 function csvContext(event:MouseEvent|KeyboardEvent,path:string,directory=false){event.preventDefault();event.stopPropagation();tabMenu=null;const origin=event.currentTarget as HTMLElement,rect=origin.getBoundingClientRect();csvFileMenu={path,directory,origin,x:event instanceof MouseEvent?event.clientX:rect.left,y:event instanceof MouseEvent?event.clientY:rect.bottom}}
 function closeCsvContext(restoreFocus:boolean){const origin=csvFileMenu?.origin;csvFileMenu=null;if(restoreFocus)origin?.focus()}
 function openTabMenu(event:MouseEvent|KeyboardEvent,tab:WorkspaceTab,name:string){event.preventDefault();event.stopPropagation();csvFileMenu=null;const origin=event.currentTarget as HTMLElement,rect=origin.getBoundingClientRect();tabMenu={tab,name,origin,x:event instanceof MouseEvent?event.clientX:rect.left,y:event instanceof MouseEvent?event.clientY:rect.bottom}}
 function closeTabMenu(restoreFocus:boolean){const origin=tabMenu?.origin;tabMenu=null;if(restoreFocus){if(origin?.isConnected)origin.focus();else document.querySelector<HTMLElement>('.tabs [role="tab"][aria-selected="true"]')?.focus()}}
 function closeContextTab(){const tab=tabMenu?.tab;closeTabMenu(true);if(tab)void(tab.type==='analysis'?closeAnalysis(tab):close(tab.id))}
 function revealContextTab(){const tab=tabMenu?.tab;closeTabMenu(true);if(tab?.type==='document')void action(()=>window.freya.documentShow(tab.id))}

 async function openFolder(){await action(async()=>{await settingsReady;const path=await window.freya.folder();if(path){sessionSavingAllowed=true;folderPath=path;entries=await window.freya.tree(path);sidebar=true;remember({barraLateral:{visible:true}})}})}
 async function create(kind:Kind){newMenu=false;await action(async()=>{await settingsReady;merge(await window.freya.newDocument(kind),true)})}
 function updateText(id:string,text:string){documents=documents.map(d=>d.id===id?{...d,text,dirty:true}:d);const previous=pending.get(id)??Promise.resolve();const task=previous.catch(()=>{}).then(()=>window.freya.update(id,text)).then(doc=>{const current=documents.find(d=>d.id===id);if(current?.text===text)merge(doc)}).catch(e=>{error(String(e));throw e});pending.set(id,task);void task.then(()=>{if(pending.get(id)===task)pending.delete(id)},()=>{})}
 async function openStatisticsReport(text:string){await action(async()=>{await settingsReady;if(new TextEncoder().encode(text).byteLength>10*1024*1024)throw new Error('El informe supera el límite de edición de 10 MiB. Reduce el alcance del análisis.');const doc=await window.freya.newDocument('markdown');merge(doc,true);updateText(doc.id,text);await pending.get(doc.id)})}
 // Las rutas del diálogo y del documento pueden usar alias distintos del sistema.
 async function save(as=false,encoding?:TextEncoding){
  if(!active||fileActionsLocked&&!(as&&projectCopy)||active.locked&&!as&&!active.dirty||saving[active.id])return
  const id=active.id,markdown=active.kind==='markdown'
  if(encoding&&(compositionActive||editor?.isComposing()))throw new Error(t('textEncoding.finishWriting'))
  if(markdown&&editor?.isComposing()){notify('Termina de escribir antes de guardar el documento.','warning');return}
  saving[id]={primary:savePrimary}
  if(markdown)assetBusy[id]='Guardando…'
  const operation=async()=>{
   await prepareDocumentAction(id);const snapshot=documents.find(doc=>doc.id===id)?.text??'',saved=encoding?await window.freya.saveTextEncoding(id,encoding):await window.freya.save(id,as)
   if(saved){
    const {assets,...doc}=saved,current=documents.find(value=>value.id===id)
    // La respuesta confirma qué texto llegó a disco. El editor puede haber avanzado mientras esperaba.
    if(doc.id!==id)merge(doc,true)
    else if(!markdown&&doc.text!==undefined&&current?.text!==undefined&&(current.text!==doc.text||current.revision>doc.revision)){
     merge({...current,name:doc.name,path:doc.path,encoding:doc.encoding,bom:doc.bom,dirty:true,revision:Math.max(current.revision,doc.revision)})
    }else merge(doc,false,assets?{source:snapshot,changes:assets.changes,undoable:false}:undefined)
    external=external.filter(value=>value!==id);if(doc.kind==='markdown')tagsRefresh++
    if(assets){if(assets.warnings.length)assetWarnings[id]=assets.warnings;else delete assetWarnings[id]}
    notify([encoding?t('textEncoding.saved'):'Archivo guardado',...(assets?.copied?[`${assets.copied===1?'Se copió':'Se copiaron'} ${assets.copied} ${assets.copied===1?'imagen':'imágenes'}`]:[]),...(assets?.warnings.length?[assets.warnings.length===1?'1 imagen no se copió':`${assets.warnings.length} imágenes no se copiaron`]:[])].join(' · '),assets?.warnings.length?'warning':'success')
   }
   return !!saved
  }
  try{return encoding?await operation():await action(operation)}finally{delete assetBusy[id];delete saving[id]}
 }
 async function reopenTextEncoding(encoding:TextEncoding){
  const doc=active
  if(!doc?.path||doc.kind==='csv'||applicationClosing||assetBusy[doc.id]||saving[doc.id])return false
  if(compositionActive||editor?.isComposing())throw new Error(t('textEncoding.finishWriting'))
  const {id}=doc
  assetBusy[id]=t('textEncoding.busy')
  try{
   await prepareDocumentAction(id)
   const reopened=await window.freya.reopenTextEncoding(id,encoding)
   if(reopened.dirty)return false
   textSessions.delete(id)
   merge(reopened);if(id===activeId)reopenedText++
   external=external.filter(value=>value!==id);notify(t('textEncoding.reopened'),'info');return true
  }finally{delete assetBusy[id]}
 }
 async function insertImage(file:File|undefined,selection:TextSelection,snapshot:string){
  const doc=active
  if(!doc||doc.kind!=='markdown'||activeAnalysis||editingLocked)return
  if(compositionActive||editor?.isComposing()){notify(t('image.insert.composing'),'warning');return}
  if(!doc.path){notify(t('image.insert.unsaved'),'info');return}
  if(file&&file.size>MARKDOWN_IMAGE_LIMIT){notify(t('image.insert.size'),'warning');return}
  const id=doc.id,session=textSession(doc),from=selection.from,to=selection.to
  if(editorText(session.state)!==snapshot||from<0||to<from||to>session.state.doc.length){notify(t('image.insert.range'),'warning');return}
  const range={from:csvTextRange(session.state,0,from).length,to:csvTextRange(session.state,0,to).length}
  assetBusy[id]=t('image.insert.busy')
  try{await action(async()=>{
   await pending.get(id)
   const current=documents.find(value=>value.id===id)
   if(!current||current.text!==snapshot||editorText(session.state)!==snapshot)throw new Error(t('image.insert.changed'))
   let result:SaveOutcome|null
   if(file){
    let data:Uint8Array
    try{data=new Uint8Array(await file.arrayBuffer())}catch{throw new Error(t('image.insert.failed'))}
    result=await window.freya.insertImage(id,{revision:current.revision,...range,mime:file.type,data})
   }else result=await window.freya.chooseImage(id,{revision:current.revision,...range})
   if(!result)return
   const {assets,...updated}=result
   merge(updated,false,assets?{source:snapshot,changes:assets.changes,undoable:true,selection:{anchor:from+2,head:from+2}}:undefined)
   notify(t('image.insert.success'),'success')
  })}finally{delete assetBusy[id];if(activeId===id){await tick();editor?.focus()}}
 }
 async function locateImage(id:string,snapshot:string,source:string){
  const doc=documents.find(doc=>doc.id===id)
  if(!doc||id!==activeId||doc.readonly||doc.locked||assetBusy[id])return
  if(doc.text!==snapshot){notify('La vista previa cambió. Espera a que termine de actualizarse y vuelve a buscar la imagen.','warning');return}
  if(!doc.path){notify('Guarda el documento para poder insertar imágenes','info');return}
  if(editor?.isComposing()){notify('Termina de escribir antes de buscar la imagen.','warning');return}
  assetBusy[id]='Buscando imagen…'
  try{await action(async()=>{
   await pending.get(id);const found=await window.freya.locateImage(id,source)
   if(found){const {assets,...updated}=found;merge(updated,false,assets?{source:snapshot,changes:assets.changes,undoable:true}:undefined);notify('Imagen copiada. Guarda el documento para conservar la nueva referencia.','success')}
  })}finally{delete assetBusy[id];if(activeId===id){await tick();if(mode==='preview')preview?.focus();else editor?.focus()}}
 }
 async function reload(id:string){if(assetBusy[id])return;await action(async()=>{merge(await window.freya.reload(id));external=external.filter(value=>value!==id)})}
 async function close(id:string){if(assetBusy[id])return;if(documents.find(doc=>doc.id===id)?.quickView){await closeQuickView();return}await action(async()=>{await prepareDocumentAction(id);await persistSessionView();if(await window.freya.close(id)){closedDuringStartup?.add(id);const index=documents.findIndex(d=>d.id===id);documents=documents.filter(d=>d.id!==id);analyses=closeDocumentAnalysis(analyses,id);csvAnalysisViews.delete(id);textSessions.delete(id);delete collapsedByDocument[id];delete assetWarnings[id];sessionPositions.delete(id);sessionSavingAllowed=true;if(activeId===id)activate(documents[Math.max(0,index-1)]?.id??'')}})}
 async function undo(redo=false){if(!active||editingLocked)return;if(isTableDocument(active))await csv?.undoEdit(redo);else if(active.kind==='markdown'){const id=active.id,session=textSession(active);(redo?redoText:undoText)({state:session.state,dispatch:transaction=>receiveText(id)([transaction])})}else if(redo)editor?.redoEdit();else editor?.undoEdit()}
 async function toggleExport(){
  exportMenu=!exportMenu
  if(!exportMenu||active?.kind!=='markdown')return
  const token=++pandocGeneration;pandocStatus=undefined
  try{const status=await window.freya.pandocStatus();if(token===pandocGeneration)pandocStatus=status}catch(cause){if(token===pandocGeneration)error(cause instanceof Error?cause.message:String(cause))}
 }
 async function exportDocument(format:ExportRequest['format']){
  if(!active||activeAnalysis||assetBusy[active.id]||csvText||active.kind==='text'&&format!=='pdf')return
  const id=active.id,kind=active.kind,table=csv,documentPreview=preview,documentDiagram=diagram
  exportMenu=false;busy=true
  try{await action(async()=>{
   await prepareDocumentAction(id)
   if(active?.id!==id)throw new Error(t('bibliography.error.changedDocument'))
   const current=documents.find(doc=>doc.id===id)!,request:ExportRequest={format}
   if(kind==='csv')request.table=table?.exportOptions(exportScope)
   else if(kind==='mermaid'){if(format==='svg'||format==='png')request.svg=await documentDiagram?.exportSVG();else request.html=await documentDiagram?.exportHTML()}
   else if(kind==='text')request.revision=current.revision
   else{request.revision=current.revision;request.citationStyle=citationStyle;request.html=await documentPreview?.exportHTML()}
   if(active?.id!==id)throw new Error(t('bibliography.error.changedDocument'))
   const missing=kind==='markdown'?documentPreview?.missingImages()??0:0,result=await window.freya.export(id,request),path=typeof result==='string'?result:result?.path,mathWarnings=typeof result==='object'&&result?result.mathWarnings:0
   if(path)notify(`Exportado: ${path}`+(missing?` · ${missing===1?'1 imagen no se encontró':`${missing} imágenes no se encontraron`}; se exportó con su texto alternativo`:'')+(mathWarnings?' · '+plural('report.mathWarnings',mathWarnings):''),missing||mathWarnings?'warning':'success')
  })}finally{busy=false}
 }
 async function recover(id:string){await action(async()=>{merge(await window.freya.recover(id),true);recoveries=await window.freya.recoveries()})}
 async function discard(id:string){await action(async()=>{await window.freya.discardRecovery(id);recoveries=await window.freya.recoveries()})}
 function keydown(event:KeyboardEvent){if(!event.defaultPrevented&&event.key==='Escape'&&csvOptions?.open&&event.target instanceof Node&&csvOptions.contains(event.target)){event.preventDefault();csvOptions.open=false;editor?.focus()}}
 function focusedElement(){return document.activeElement instanceof HTMLElement?document.activeElement:null}
 function previewEditing(target:HTMLElement|null){return !!active&&(active.kind==='markdown'&&(effectiveMode==='preview'||!!target?.closest('.preview'))||active.kind==='mermaid'&&active.locked&&!!target?.closest('.diagram-canvas'))&&applicationEditingState(target).focus==='none'}
 function applicationState(target:HTMLElement|null=focusedElement()):ApplicationUiState{
  let capabilities=applicationEditingState(target)
  if(previewEditing(target)&&active){const state=active.kind==='markdown'?textSession(active).state:undefined;capabilities={focus:'editor',editable:active.kind==='markdown'&&!editingLocked,canUndo:!!state&&undoDepth(state)>0,canRedo:!!state&&redoDepth(state)>0,hasSelection:window.getSelection()?.isCollapsed===false}}
  // El visor pertenece a la pestaña; los diálogos de formulario siguen bloqueando el menú.
  return{explorerFile:!!explorerSelection?.origin.isConnected&&!explorerSelection.entry.directory,activeId:active?.id??null,analysis:activeAnalysis?'active':analyses.length?'open':undefined,mode:effectiveMode,focus:capabilities.focus,...(active?.kind==='csv'?{csvView:active.csvView??'table'}:{}),inCodeMirror:!!target?.closest('.cm-editor'),locked:applicationClosing||!!readingChanging||busy||!!assetBusy[activeId],modal:!!appDialog||projectDialog||!!sourceDraft||!!document.querySelector('dialog[open]:not(.diagram-modal)'),canEdit:capabilities.editable??(capabilities.focus==='grid'&&!editingLocked),...(capabilities.canUndo!==undefined?{canUndo:capabilities.canUndo}:{}),...(capabilities.canRedo!==undefined?{canRedo:capabilities.canRedo}:{}),...(capabilities.hasSelection!==undefined?{hasSelection:capabilities.hasSelection}:{})}
 }
 function openTextMenu(event:MouseEvent|KeyboardEvent){
  if(event.defaultPrevented||event instanceof KeyboardEvent&&!(event.key==='ContextMenu'||event.key==='F10'&&event.shiftKey))return
  const target=event.target instanceof Element?event.target.closest<HTMLElement>('input,textarea,.cm-content,.preview,.diagram-canvas'):null
  if(!target)return
  const state=applicationState(target)
  if(state.focus==='none'||state.focus==='grid')return
  event.preventDefault();event.stopPropagation();tabMenu=null;csvFileMenu=null;formatSubmenu=null
  const box=target.getBoundingClientRect(),selection=window.getSelection(),field=target instanceof HTMLInputElement||target instanceof HTMLTextAreaElement?target:null
  textMenu={target,state,x:event instanceof MouseEvent?event.clientX:box.left,y:event instanceof MouseEvent?event.clientY:box.top+Math.min(box.height,24),plain:active?.kind==='markdown'&&!activeAnalysis&&state.focus==='editor'&&!!target.closest('.cm-content'),ranges:selection?Array.from({length:selection.rangeCount},(_,i)=>selection.getRangeAt(i).cloneRange()):[],...field&&typeof field.selectionStart==='number'&&typeof field.selectionEnd==='number'?{field:{start:field.selectionStart,end:field.selectionEnd,direction:field.selectionDirection??'none'}}:{}}
 }
 function restoreTextTarget(menu:TextMenu){
  const target=menu.target
  if(!target.isConnected||!target.getClientRects().length)return false
  target.focus({preventScroll:true})
  if(menu.field&&(target instanceof HTMLInputElement||target instanceof HTMLTextAreaElement))target.setSelectionRange(menu.field.start,menu.field.end,menu.field.direction)
  else if(menu.ranges.length){const selection=window.getSelection();selection?.removeAllRanges();for(const range of menu.ranges)if(range.startContainer.isConnected&&range.endContainer.isConnected)selection?.addRange(range)}
  return document.activeElement===target||target.contains(document.activeElement)
 }
 function closeTextMenu(restoreFocus:boolean){
  const menu=textMenu;textMenu=null;formatSubmenu=null
  if(!menu)return
  if(restoreFocus)restoreTextTarget(menu)
  else if(menu.target.matches('.cell-input,.column-filter:not([data-column-filter])')&&restoreTextTarget(menu))menu.target.blur()
 }
 $effect(()=>{selectedTabId;mode;untrack(()=>closeTextMenu(false))})
 function textMenuReason(id:ContextEditCommand){
  if(!textMenu||textMenu.state.locked)return 'busy'
  const state=textMenu.state,mutation=id!=='edit.copy'&&id!=='edit.selectAll'
  if(mutation&&(state.canEdit===false||state.focus==='editor'&&!state.inCodeMirror))return 'readonly'
  if((id==='edit.cut'||id==='edit.copy')&&state.hasSelection!==true)return 'selection'
  return null
 }
 function executeContextEdit(event:Event){
  const id=event.target instanceof Element?event.target.closest('button[data-application-edit]')?.getAttribute('data-application-edit'):null,menu=textMenu
  if(!menu||!contextEditCommands.some(command=>command===id)||textMenuReason(id as ContextEditCommand)||!restoreTextTarget(menu))return
  textMenu=null
  // El puente consume el gesto síncrono: no intercalar await ni tick aquí.
  void window.freya.contextEdit(id as ContextEditCommand,applicationState(menu.target)).catch(value=>error(String(value)))
 }
 function contextFormat(id:string){const menu=textMenu;if(!menu||!restoreTextTarget(menu))return;textMenu=null;formatSubmenu=null;applicationCommand({id},()=>{})}
 function refreshShortcuts(){void window.freya.applicationShortcuts().then(value=>shortcutInfo=value).catch(()=>{})}
 function queueApplicationState(){
  if(!applicationReady||applicationQueued)return;applicationQueued=true
  queueMicrotask(()=>{applicationQueued=false;if(!applicationReady)return;const state=applicationState(),signature=JSON.stringify(state);if(signature===applicationSignature)return;applicationSignature=signature
   const context=JSON.stringify([state.activeId,state.analysis,state.csvView,state.focus,state.inCodeMirror,getUILanguage(),preferencesState.values.avanzado.herramientasDeDesarrollo]),refresh=context!==shortcutContext;shortcutContext=context
   void window.freya.setApplicationState(state).then(()=>{if(refresh)refreshShortcuts()}).catch(value=>error(String(value)))
  })
 }
 function commandShortcut(id:string){const command=shortcutInfo?.commands.find(command=>command.id===id);return command?.accelerator?formatApplicationShortcut(command.accelerator,shortcutInfo!.platform):''}
 function commandTitle(id:string,label:string){const shortcut=commandShortcut(id);return shortcut?`${label} · ${shortcut}`:label}
 function searchFocusedEditor(replace=false){const root=focusedElement()?.closest<HTMLElement>('.cm-editor');if(!root)return false;const view=EditorView.findFromDOM(root);if(!view)return false;openSearchPanel(view);if(replace)view.dom.querySelector<HTMLInputElement>('.cm-search input[name="replace"]')?.focus();return true}
 function formatMarkdown(action:MarkdownAction,language:CodeLanguage='text'){const command=shortcutInfo?.commands.find(command=>command.markdown===action);if(command)applicationCommand({id:command.id},()=>{},language)}
 function applicationCommand(command:ApplicationCommand,delegate:()=>void,language:CodeLanguage='text'){
  const id=command.id,target=focusedElement()
  if(id.startsWith('format.')||id.startsWith('insert.')){
   if(active?.kind!=='markdown'||activeAnalysis||editingLocked||effectiveMode==='preview')return
   if(id==='insert.image'){const value=editor?.imageSelection();if(value)void insertImage(undefined,value.selection,value.source);return}
   if(id==='insert.emoji'){editor?.focus();void window.freya.showEmojiPanel().catch(cause=>error(String(cause)));return}
   const action=shortcutInfo?.commands.find(command=>command.id===id)?.markdown
   if(action&&action in markdownCommands)editor?.format(action as MarkdownAction,language)
   return
  }
  if(['edit.undo','edit.redo','edit.cut','edit.copy','edit.paste','edit.pastePlain','edit.selectAll'].includes(id)){
   if(previewEditing(target)){
    if(id==='edit.undo'||id==='edit.redo')void undo(id==='edit.redo')
    else if(id==='edit.copy')delegate()
    else if(id==='edit.selectAll'){const content=document.querySelector(active?.kind==='mermaid'?'.diagram-svg svg':'.preview article');if(content){const range=document.createRange();range.selectNodeContents(content);const selection=window.getSelection();selection?.removeAllRanges();selection?.addRange(range)}}
   }else routeApplicationEdit(id,target,{grid:id=>csv?.menuEdit(id),delegate})
   queueApplicationState();return
  }
  void action(async()=>{
   switch(id){
    case'app.about':appDialog='about';return
    case'app.updates':openUpdates();return
    case'help.licenses':appDialog='licenses';return
    case'app.settings':appDialog='settings';return
    case'help.shortcuts':appDialog='shortcuts';return
    case'file.newProject':await openProjectDialog();return
    case'file.addProjectSource':if(active?.path)addProjectSource(active.path);else notify(t('project.source.saveFirst'),'info');return
    case'file.newMarkdown':await create('markdown');return
    case'file.newMermaid':await create('mermaid');return
    case'file.newCsv':await create('csv');return
    case'file.open':await open();return
    case'file.openFolder':await openFolder();return
    case'file.reopenClosed':await reopenClosed();return
    case'file.close':if(activeAnalysis)await closeAnalysis(activeAnalysis);else if(active)await close(active.id);return
    case'file.save':await save();return
    case'file.saveAs':await save(true);return
    case'file.clearRecents':await clearRecentList();return
    case'window.document':if(typeof command.argument==='string'&&documents.some(document=>document.id===command.argument))activate(command.argument);return
    case'edit.commandPalette':if(!activeAnalysis){if(csvText)textCommands=true;else csv?.applicationCommand(id)}return
    case'search.document':case'search.replace':if(searchFocusedEditor(id==='search.replace'))return;if(active?.kind==='csv')csv?.applicationCommand(id);else{await searchText();if(id==='search.replace')searchFocusedEditor(true)}return
    case'search.folder':setFileSearchMode('nombre');await focusFolderSearch();return
    case'search.folderContent':setFileSearchMode('contenido');await focusFolderSearch();return
    case'view.reading':await changeReading(!active?.locked);return
    case'view.mode.edit':if(active?.locked)return;mode='edit';return
    case'view.mode.split':if(active?.locked)return;mode='split';return
    case'view.mode.preview':if(active?.locked)return;mode='preview';return
    case'view.sidebar':toggleSidebar();return
    case'view.outline':toggleIndex();return
    case'view.theme.system':themeChange('system');return
    case'view.theme.light':themeChange('light');return
    case'view.quickView':if(explorerSelection?.origin.isConnected&&!explorerSelection.entry.directory)showQuick(explorerSelection.entry,explorerSelection.origin,true,false);return
    case'view.theme.dark':themeChange('dark');return
    case'go.row':csv?.applicationCommand(id);return
    case'go.nextTab':case'go.previousTab':{if(tabs.length){const index=tabs.findIndex(tab=>tab.id===selectedTabId);await activateTab(tabs[(index+(id==='go.nextTab'?1:tabs.length-1))%tabs.length])}return}
    case'go.files':sidebar=true;remember({barraLateral:{visible:true}});await selectSidebarTab('files',true);return
    case'go.outline':if(active?.kind==='markdown'){sidebar=true;remember({barraLateral:{visible:true}});await selectSidebarTab('outline',true)}return
    case'help.documentation':await window.freya.openLink('https://github.com/ruzer/freyalab#readme');return
    case'help.security':await window.freya.openLink('https://github.com/ruzer/freyalab/blob/main/SECURITY.md');return
    case'help.issue':await window.freya.openLink('https://github.com/ruzer/freyalab/issues/new');return
    case'help.releaseNotes':{const info=await window.freya.appInfo();await window.freya.openLink(releasePageUrl(info.version));return}
    case'export.pdf':await exportDocument('pdf');return
    case'export.html':await exportDocument('html');return
    case'export.docx':await exportDocument('docx');return
    case'export.svg':await exportDocument('svg');return
    case'export.png':await exportDocument('png');return
    case'export.csv':await exportDocument('csv');return
    case'export.tsv':await exportDocument('tsv');return
   }
  })
 }
 function themeChange(value:string){if(value==='system'||value==='light'||value==='dark'){theme=value;remember({tema:value})}}
 function drop(event:DragEvent){
  event.preventDefault();const files=Array.from(event.dataTransfer?.files??[])
  if(active?.kind==='markdown'&&event.target instanceof Element&&event.target.closest('.editor-pane')&&files.filter(file=>file.type.startsWith('image/')).length>1){notify(t('image.insert.oneAtATime'),'info');return}
  if(files.length)void action(async()=>{for(const doc of await window.freya.openPaths(window.freya.droppedPaths(files)))merge(doc,true)})
 }
 function resizeSidebar(event:PointerEvent){const start=event.clientX,width=sidebarWidth;const move=(e:PointerEvent)=>sidebarWidth=Math.min(420,Math.max(180,width+e.clientX-start));const stop=()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',stop);remember({barraLateral:{ancho:sidebarWidth}})};window.addEventListener('pointermove',move);window.addEventListener('pointerup',stop)}
 function resizeSplit(event:PointerEvent){const pane=(event.currentTarget as Element).parentElement!;const rect=pane.getBoundingClientRect();const move=(e:PointerEvent)=>split=Math.max(20,Math.min(80,(e.clientX-rect.left)/rect.width*100));const stop=()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',stop);remember({division:split})};window.addEventListener('pointermove',move);window.addEventListener('pointerup',stop)}
 onMount(()=>{
  try{rosettaDismissed=window.sessionStorage.getItem('freya-rosetta-dismissed')==='1'}catch{}
  const mq=matchMedia('(prefers-color-scheme: dark)'),change=()=>systemDark=mq.matches;mq.addEventListener('change',change)
  settingsReady=(async()=>{let storage:Storage|undefined;try{storage=window.localStorage}catch{}applySettings(await loadSettings(window.freya,storage));setUILanguage((await window.freya.language()).language)})()
  void settingsReady.then(()=>{applicationReady=true;queueApplicationState()}).catch(()=>{})
  void action(async()=>{await settingsReady;runtimeInfo=await window.freya.appInfo()})
  window.addEventListener('freya-context-edit',executeContextEdit)
 const unsubscribeCommand=window.freya.onCommand(applicationCommand)
  const unsubscribeClose=window.freya.onPrepareClose({prepare:async()=>{const ready=await closingFlow.prepare();if(ready)await persistSessionView();return ready},aborted:()=>{closingFlow.abort();if(closingNotice?.kind==='progress')closingNotice=null}})

  const sessionActivity=()=>{sessionInteraction++}
  document.addEventListener('pointerdown',sessionActivity,true);document.addEventListener('keydown',sessionActivity,true)
  const contextEvents=['focusin','focusout','input','keyup','pointerup','selectionchange'] as const
  for(const event of contextEvents)document.addEventListener(event,queueApplicationState)
  void settingsReady.catch(value=>error(value instanceof Error?value.message:String(value)))
  void action(async()=>{
   await settingsReady
   const startup=await window.freya.sessionInitial()
   try{
    const initial=await window.freya.documents(),current=new Set(documents.map(document=>document.id))
    // El inventario puede ser anterior a una apertura, edición o cierre ya recibidos.
    documents=[...initial.filter(document=>!current.has(document.id)&&!closedDuringStartup?.has(document.id)),...documents]
    if(!activeId&&documents.length)activate(documents[0].id)
   }finally{closedDuringStartup=undefined}
   recent=await window.freya.recents();recoveries=await window.freya.recoveries()
   const generation=projectGeneration,state=await window.freya.projectState()
   if(generation===projectGeneration)await receiveProject(state.project,state.recents,state.sources,state.recipes,state.results)
   await restoreSession(startup)
  })
  const unsubscribe=window.freya.onEvent(event=>{if(event.type==='session'){closedTabs=event.closedTabs??0}else if(event.type==='project'){projectGeneration++;void action(()=>receiveProject(event.project,event.projectRecents,event.projectSources,event.projectRecipes,event.projectResults))}else if(event.type==='project-recipe-progress'&&event.recipeProgress){const job=projectExportJobs[event.recipeProgress.requestId];if(job?.running)updateProjectExport({...job,progress:event.recipeProgress});if(subsetAnalysisJob?.requestId===event.recipeProgress.requestId)subsetAnalysisJob={...subsetAnalysisJob,...event.recipeProgress}}else if(event.type==='updates'&&event.update?.status==='available'){if(!updatesOpen)updateNotice=event.update}else if(event.type==='language'&&event.language){setUILanguage(event.language.language);refreshShortcuts()}else if(event.type==='recents'){void window.freya.recents().then(value=>recent=value).catch(value=>error(String(value)))}else if(event.type==='settings'&&event.settings)applySettings(event.settings);else if(event.type==='csv-open-error'&&event.csvOpenError)receiveCsvError(event.csvOpenError);else if(event.type==='opened'&&event.document){cancelQuickRequest();const document=event.document;void action(async()=>{await settingsReady;merge(document,true);recent=await window.freya.recents()})}else if(event.type==='changed'&&event.document){if(!pending.has(event.document.id))merge(event.document)}else if(event.type==='close-status'&&event.message)closingNotice={kind:event.closingKind??'notice',message:event.message};else if(event.type==='error')error(event.message??'Ocurrió un error');else if(event.type==='analysis'&&event.progress?.requestId.startsWith('open:'))opening={id:event.progress.requestId.slice(5),phase:event.progress.phase};else if(event.type==='external'){if(event.id&&!external.includes(event.id))external=[...external,event.id];const changed=documents.find(doc=>doc.id===event.id),bannerVisible=!!changed&&changed.id===active?.id&&!activeAnalysis&&!changed.analysisSubset;if(!bannerVisible)notify(changed?t('app.external.changed',{name:changed.name}):t('app.external.changedUnknown'),'warning')}})
  return()=>{applicationReady=false;document.removeEventListener('pointerdown',sessionActivity,true);document.removeEventListener('keydown',sessionActivity,true);window.removeEventListener('freya-context-edit',executeContextEdit);for(const event of contextEvents)document.removeEventListener(event,queueApplicationState);unsubscribeCommand();unsubscribeClose();closingFlow.abort();mq.removeEventListener('change',change);unsubscribe();clearTimeout(toastTimer)}
 })
 $effect(()=>{
  const root=folderPath,query=fileSearchMode==='nombre'?filterFiles.trim():'',token=++fileSearchGeneration
  fileMatches=[];fileSearchLimited=false;fileSearchBusy=!!root&&!!query
  if(!root||!query)return
  const timer=setTimeout(async()=>{try{const result=await window.freya.findFiles(root,query);if(token!==fileSearchGeneration)return;fileMatches=result.entries;fileSearchLimited=result.limited}catch(e){if(token===fileSearchGeneration)error(String(e))}finally{if(token===fileSearchGeneration)fileSearchBusy=false}},150)
  return()=>{clearTimeout(timer);void window.freya.cancelFileSearch().catch(()=>{})}
 })
 $effect(()=>{
  tagsRefresh
  const root=folderPath,visible=sidebar&&effectiveSidebarTab==='files'&&fileSearchMode==='nombre',token=++tagGeneration
  if(tagFolder!==root){tagFolder=root;folderTags=[];tagsLimited=false}
  tagsBusy=!!root&&visible
  if(!root||!visible)return
  const timer=setTimeout(async()=>{try{const result=await window.freya.listTags(root);if(token!==tagGeneration)return;folderTags=result.tags;tagsLimited=result.limited}catch(e){if(token===tagGeneration)error(String(e))}finally{if(token===tagGeneration)tagsBusy=false}},150)
  return()=>{clearTimeout(timer);void window.freya.cancelTagList().catch(()=>{})}
 })
 $effect(()=>{document.documentElement.classList.toggle('dark',dark)})
 $effect(()=>{document.documentElement.lang=getUILanguage()})
 $effect(()=>{documents;activeId;mode;folderPath;activeProject?.path;preferencesState.values.reabrirUltimo;if(sessionLoaded)untrack(()=>queueSessionSave())})
 $effect(()=>{explorerSelection;filterFiles;fileMatches;entries;folderPath;sidebar;effectiveSidebarTab;active?.id;active?.readonly;active?.locked;readingChanging;activeAnalysis;analyses.length;mode;busy;applicationClosing;assetBusy[activeId];appDialog;updatesOpen;getUILanguage();preferencesState.values.avanzado.herramientasDeDesarrollo;queueApplicationState()})
</script>
<svelte:window oncompositionstart={()=>compositionActive=true} oncompositionend={()=>compositionActive=false} onkeydown={event=>{keydown(event);openTextMenu(event)}} oncontextmenu={openTextMenu} ondragover={event=>event.preventDefault()} ondrop={drop}/>
<div class="app-shell" class:dark inert={applicationClosing}>
 {#each controlReasons as reason}<span hidden id={"control-reason-"+reason}>{t("ui.reason."+reason)}</span>{/each}
 <header class="toolbar" class:analysis-active={!!activeAnalysis}>
  <div class="toolbar-left"><button class="icon-button" aria-label="Mostrar u ocultar explorador" title={commandTitle('view.sidebar',t('menu.view.sidebar'))} onclick={toggleSidebar}><Icon name="panel-left"/></button><span class="separator"></span><button class="btn-sm" class:btn-primary={openPrimary} class:btn-ghost={!openPrimary} title={commandTitle('file.open',t('toolbar.open'))} onclick={open}><Icon name="file"/> {t('toolbar.open')}</button><button title={commandTitle('file.openFolder',t('dialog.folder.title'))} aria-label={t('dialog.folder.title')} onclick={openFolder}><Icon name="folder-open"/></button><div class="menu-anchor"><button title={commandTitle('file.newMarkdown',t('menu.file.newMarkdown'))} onclick={()=>newMenu=!newMenu}><Icon name="plus"/> Nuevo <Icon name="chevron-down" size={12}/></button>{#if newMenu}<div class="dropdown">{#each [{kind:'markdown',label:'Documento Markdown'},{kind:'csv',label:'Tabla CSV'},{kind:'mermaid',label:'Diagrama Mermaid'},{kind:'text',label:'Texto plano'}] as item}<button onclick={()=>create(item.kind as Kind)}><span class="kind-{item.kind}"><Icon name={kindIcon[item.kind as Kind]}/></span> {item.label}</button>{/each}<button onclick={openProjectDialog}><Icon name="folder-open"/> {t('menu.file.newProject')}</button></div>{/if}</div></div>
  <div class="document-title">{#if activeAnalysis&&active}<strong class="truncate" title={t('analysis.tab.title',{name:active.name})}>{t('analysis.tab.title',{name:active.name})}</strong>{:else if active}<span class="tag">{active.kind==='markdown'?'MD':active.kind==='csv'?'CSV':active.kind==='mermaid'?'MMD':'TXT'}</span><strong class="truncate" title={active.path??active.name}>{active.name}</strong>{#if active.dirty}<span class="dirty-badge">● Editado</span>{/if}{:else}<img class="brand-mark small" src={appIcon} alt=""/><strong>FreyaLab</strong>{/if}</div>
  <div class="toolbar-right"><button class="btn-icon btn-ghost btn-sm" {...controlHint(editingReason,commandTitle('edit.undo',t('menu.edit.undo')))} aria-label="Deshacer" disabled={editingLocked} onclick={()=>undo()}><Icon name="undo-2"/></button><button class="btn-icon btn-ghost btn-sm" {...controlHint(editingReason,commandTitle('edit.redo',t('menu.edit.redo')))} aria-label="Rehacer" disabled={editingLocked} onclick={()=>undo(true)}><Icon name="redo-2"/></button><button class="save-button btn-sm" class:btn-primary={savePrimary} disabled={!!saveReason} {...controlHint(saveReason,commandTitle('file.save',t('toolbar.save')))} aria-label={t('toolbar.save')} aria-busy={savingActive} onclick={()=>save()}><span class="button-icon" aria-hidden="true">{#if savingActive}<span class="button-spinner"></span>{:else}<Icon name={!active||saveNeeded||active.readonly?'save':'square-check-big'}/>{/if}</span><span class="button-label" aria-hidden="true"><span class:visible={!savingActive&&(!active||saveNeeded||active.readonly)}>{t('toolbar.save')}</span><span class:visible={savingActive}>{t('ui.button.saving')}</span><span class:visible={!!active&&!active.readonly&&!savingActive&&!saveNeeded}>{t('ui.button.saved')}</span></span></button><button class="btn-icon btn-ghost btn-sm" disabled={fileActionsLocked&&!projectCopy||savingActive} {...controlHint((projectCopy?null:fileActionReason)??(savingActive?'busy':null),commandTitle('file.saveAs',t('toolbar.saveAs')))} aria-label={t('toolbar.saveAs')} onclick={()=>save(true)}><Icon name="save-all"/></button><div class="menu-anchor"><button class="export-button btn-sm" class:btn-primary={exportPrimary} disabled={!!exportReason} {...controlHint(exportReason,t('dialog.export.title'))} aria-label={t('menu.file.exports')} aria-busy={busy} onclick={toggleExport}><span class="button-icon" aria-hidden="true">{#if busy}<span class="button-spinner"></span>{:else}<Icon name="upload"/>{/if}</span><span class="button-label" aria-hidden="true"><span class:visible={!busy}>{t('menu.file.exports')}</span><span class:visible={busy}>{t('ui.button.exporting')}</span></span><Icon name="chevron-down" size={12}/></button>{#if exportMenu&&active}<div class="dropdown export-dropdown"><div class="dropdown-label">Exportar una copia</div>{#if active.kind==='csv'}<label>Contenido<select bind:value={exportScope}><option value="all">Documento completo</option><option value="filtered">Filas filtradas</option><option value="selection">Selección</option></select></label><button onclick={()=>exportDocument('csv')}>CSV</button><button onclick={()=>exportDocument('tsv')}>TSV</button>{:else}<button onclick={()=>exportDocument('pdf')}>Documento PDF</button>{#if active.kind==='markdown'}<button disabled={!pandocStatus?.available} {...controlHint(!pandocStatus?.available?'pandoc':null)} onclick={()=>exportDocument('docx')}>{t('pandoc.export.docx')}</button>{#if bibliographyPath(frontMatterOf(active.text??'').frontMatter)}<label>{t('pandoc.export.style')}<select aria-label={t('pandoc.export.style')} disabled={!pandocStatus?.available} title={!pandocStatus?.available?t('pandoc.export.styleRequire'):undefined} bind:value={citationStyle}><option value="apa">APA 7</option><option value="ieee">IEEE</option><option value="vancouver">Vancouver (NLM)</option><option value="chicago">Chicago 18</option><option value="mla">MLA 9</option></select></label>{/if}<button onclick={()=>{exportMenu=false;pandocOpen=true}}>{t('pandoc.dialog.title')}</button>{/if}{#if active.kind==='mermaid'}<button onclick={()=>exportDocument('svg')}>Imagen SVG</button><button onclick={()=>exportDocument('png')}>Imagen PNG</button>{/if}{#if active.kind!=='text'}<button onclick={()=>exportDocument('html')}>HTML autónomo</button>{/if}<p style="max-width:240px;margin:8px 12px;font-size:11px;line-height:1.4;color:var(--muted);white-space:normal">Se exporta con colores claros para que se lea en papel y en cualquier pantalla</p>{/if}</div>{/if}</div></div>
 </header>
 <div class="workspace">
  {#if sidebar}<aside class="sidebar" style:width={`${sidebarWidth}px`}>
   <div class="sidebar-tabs" role="tablist" aria-label="Barra lateral">
    <button id="freya-files-tab" role="tab" onkeydown={sidebarKeydown} aria-selected={effectiveSidebarTab==='files'} aria-controls="freya-files-panel" tabindex={effectiveSidebarTab==='files'?0:-1} onclick={()=>selectSidebarTab('files')}>Archivos</button>
    <button id="freya-outline-tab" role="tab" onkeydown={sidebarKeydown} aria-selected={effectiveSidebarTab==='outline'} aria-controls="freya-outline-panel" aria-disabled={active?.kind!=='markdown'} {...controlHint(active?.kind!=='markdown'?'markdownOnly':null)} disabled={active?.kind!=='markdown'} title={active?.kind!=='markdown'?'El índice está disponible en documentos Markdown':undefined} tabindex={effectiveSidebarTab==='outline'?0:-1} onclick={()=>selectSidebarTab('outline')}>Índice</button>
    {#if activeProject}<button id="freya-project-tab" role="tab" onkeydown={sidebarKeydown} aria-selected={effectiveSidebarTab==='project'} aria-controls="freya-project-panel" tabindex={effectiveSidebarTab==='project'?0:-1} onclick={()=>selectSidebarTab('project')}>{t('project.tab')}</button>{/if}
   </div>
   <div id="freya-files-panel" class="sidebar-tab-panel" role="tabpanel" aria-label="Archivos" hidden={effectiveSidebarTab!=='files'}><div class="sidebar-label">EXPLORADOR <button aria-label={"Abrir carpeta"} class="icon-button" title="Abrir carpeta" onclick={openFolder}><Icon name="plus" size={14}/></button></div><div class="file-search-options"><label>{t('contentSearch.mode')}<select aria-label={t('contentSearch.mode')} value={fileSearchMode} onchange={event=>setFileSearchMode(event.currentTarget.value as Settings['barraLateral']['busqueda'])}><option value="nombre">{t('contentSearch.name')}</option><option value="contenido">{t('contentSearch.content')}</option></select></label></div><div class="sidebar-search"><Icon name="search" size={14}/><input aria-label={fileSearchMode==='contenido'?t('contentSearch.query'):t('contentSearch.nameQuery')} placeholder={fileSearchMode==='contenido'?t('contentSearch.placeholder'):t('contentSearch.namePlaceholder')} maxlength={fileSearchMode==='contenido'?500:undefined} bind:value={filterFiles}/></div>{#if fileSearchMode==='contenido'}<label class="content-exact"><input type="checkbox" bind:checked={contentExact}/>{t('contentSearch.exact')}</label>{/if}{#if folderPath}<div class="folder-root" title={folderPath}><Icon name="chevron-down" size={12}/> <span class="folder-icon"><Icon name="folder-open" size={14}/></span> {folderPath.split(/[\\/]/).at(-1)}</div><div class="tree-scroll" bind:this={filesScroll} onscroll={event=>{if(event.currentTarget.clientHeight)sidebarScroll.files=event.currentTarget.scrollTop}}>{#if fileSearchMode==='contenido'}<ContentSearchResults root={folderPath} query={filterFiles} exact={contentExact} onopen={(file,match)=>void openContentMatch(file,match)} onselect={(file,origin)=>selectExplorer({...file,directory:false},origin)} oncontext={(event,file)=>{selectExplorer({...file,directory:false},event.currentTarget as HTMLElement);csvContext(event,file.path)}} onquick={(file,origin,toggle,delayed)=>showQuick({...file,directory:false},origin,toggle,delayed)} onclosequick={()=>void closeQuickView()} {quickVisible}/>{:else if filterFiles.trim()}<div class="file-search-status" role="status">{fileSearchBusy?'Buscando en la carpeta…':fileSearchLimited?'Resultados limitados; acota la búsqueda.':`${fileMatches.length} archivos encontrados`}</div><Tree entries={fileMatches} results resultRoot={folderPath} open={openPath} onerror={error} oncsvcontext={csvContext} onselect={selectExplorer} onquick={showQuick} onclosequick={()=>void closeQuickView()} {quickVisible}/>{:else}<Tree {entries} open={openPath} onerror={error} oncsvcontext={csvContext} onselect={selectExplorer} onquick={showQuick} onclosequick={()=>void closeQuickView()} {quickVisible}/>{/if}</div>{#if tagsBusy}<p class="file-tag-status" role="status">Leyendo etiquetas…</p>{/if}{#if tagsLimited}<p class="file-tag-status" role="status">Lista parcial: la carpeta tiene demasiados archivos</p>{/if}{#if folderTags.length&&fileSearchMode==='nombre'}<section class="file-tags" role="group" aria-label="Etiquetas"><div class="sidebar-label">ETIQUETAS <button class="icon-button" aria-label="Actualizar" title="Volver a leer las etiquetas guardadas" onclick={()=>tagsRefresh++}><span aria-hidden="true">↻</span></button></div><div class="file-tags-scroll">{#each folderTags as item (normalizeTag(item.tag))}<button aria-label={`${item.tag}, ${item.count} documentos`} aria-pressed={activeTags.has(normalizeTag(item.tag))} title={item.tag} onclick={()=>toggleTag(item.tag)}><span>{item.tag}</span><small>{item.count}</small></button>{/each}</div></section>{/if}{:else}<div class="sidebar-empty"><p>Explora tus archivos<br/>en un solo lugar.</p><button onclick={openFolder}>Abrir carpeta</button></div>{/if}
    {#if !activeProject}<div class="project-start">
     <button onclick={openProjectDialog}>{t('project.create')}</button>
     {#if projectRecents.length}<div class="sidebar-label">{t('menu.file.projectRecents')}</div>
      <ul>{#each projectRecents as recent (recent.path)}
       <li>{#if recent.missing}<span>{t('project.recentMissing',{name:recent.name})}</span><button title={t('project.removeRecent',{name:recent.name})} aria-label={t('project.removeRecent',{name:recent.name})} onclick={()=>void action(()=>window.freya.projectForgetRecent(recent.path))}><Icon name="x" size={12}/></button>
       {:else}<button title={recent.path} onclick={()=>void action(()=>window.freya.projectOpenRecent(recent.path))}>{recent.name}</button>{/if}</li>
      {/each}</ul>
     {/if}
    </div>{/if}
   </div>
   <div id="freya-outline-panel" class="sidebar-tab-panel" role="tabpanel" aria-label="Índice del documento" hidden={effectiveSidebarTab!=='outline'}>
    <div class="sidebar-label">EN ESTE DOCUMENTO</div>
    <Outline headings={outlineHeadings} current={effectiveMode==='edit'?editorHeading:previewHeading} collapsed={collapsedByDocument[activeId]??new Set()} oncollapse={next=>collapsedByDocument={...collapsedByDocument,[activeId]:next}} ready={headingDocument===activeId} shown={indexVisible} bind:container={indexScroll} onscroll={top=>sidebarScroll.outline=top} onselect={selectHeading} canselect={()=>effectiveMode!=='edit'||!editor?.isComposing()}/>
   </div>
   {#if activeProject}<div id="freya-project-panel" class="sidebar-tab-panel" role="tabpanel" aria-label={t('project.tab')} hidden={effectiveSidebarTab!=='project'}>{#key activeProject.id}<ProjectPanel project={activeProject} sources={projectSources} recipes={projectRecipes} results={projectResults} exportJobs={activeProjectExports} onexportsubset={recipe=>void exportProjectSubset(recipe)} onopenresult={openProjectResult} onshowresult={showProjectResult} onaddresultsource={addProjectResultSource} onregisterresult={id=>void registerProjectResult(id)} oncancelexport={id=>void cancelProjectExport(id)} onclose={closeProject} onadd={()=>addProjectSource()} onopen={openProjectSource} onnewsubset={(sourceId,baseRecipeId)=>openProjectSubset(sourceId,{blank:true,...baseRecipeId?{baseRecipeId}:{}})} onopensubset={recipe=>openProjectSubset(recipe.rootSourceId,{recipeId:recipe.id,autorun:recipe.executable})} onanalyzesubset={recipe=>void analyzeProjectSubset(recipe)} analysisBusy={!!subsetAnalysisJob}/>{/key}{#if subsetAnalysisJob}<div class="subset-analysis-progress"><p role="status" aria-live="polite">{t('subset.analysis.preparing')} {t('subset.progressBytes',{bytes:formatNumber(subsetAnalysisJob.bytesRead),total:formatNumber(subsetAnalysisJob.totalBytes)})}</p><progress max={subsetAnalysisJob.totalBytes||1} value={subsetAnalysisJob.bytesRead} aria-label={t('subset.progress')}></progress><button type="button" onclick={()=>void action(cancelSubsetAnalysis)}>{t('dialog.cancel')}</button></div>{/if}</div>{/if}
   <div class="sidebar-bottom"><img class="brand-mark small" src={appIcon} alt=""/><button class="text-button" aria-label={t('about.title')} onclick={()=>appDialog='about'}>{t('about.product')}</button><span class="spacer"></span><select aria-label="Tema" value={theme} onchange={e=>themeChange(e.currentTarget.value)}><option value="system">Sistema</option><option value="light">Claro</option><option value="dark">Oscuro</option></select></div>
  </aside><button class="resize-handle sidebar-handle" aria-valuenow={sidebarWidth} aria-valuemin="180" aria-valuemax="420" role="slider" aria-label="Ancho del explorador" aria-orientation="vertical" tabindex="0" onpointerdown={resizeSidebar} onkeydown={e=>{if(e.key==='ArrowRight')sidebarWidth=Math.min(420,sidebarWidth+10);if(e.key==='ArrowLeft')sidebarWidth=Math.max(180,sidebarWidth-10);if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();remember({barraLateral:{ancho:sidebarWidth}})}}}></button>{/if}
  <main class="main-area">
   {#if showRosettaNotice&&runtimeInfo}<RosettaNotice ondownload={()=>void action(()=>window.freya.openLink(releasePageUrl(runtimeInfo!.version)))} ondismiss={()=>void dismissRosettaNotice()}/>{/if}
   {#if csvFailure&&!csvChange}<CsvOpenError issue={csvFailure} saved={csvFailure.saved} textOpen={documents.some(document=>document.path===csvFailure?.path&&document.csvView==='text')} busy={csvOpening} onopen={()=>void openFailedCsv()} onclose={()=>void dismissCsvError()}/>{/if}
   {#if tabs.length}<WorkspaceTabs bind:this={workspaceTabBar} {tabs} {documents} selectedId={selectedTabId} onactivate={activateTab} onclose={tab=>tab.type==='analysis'?closeAnalysis(tab):close(tab.id)} oncontext={openTabMenu} onedit={id=>void editQuickView(id)}/>{/if}
   {#if active&&recoveries.length}<details class="session-recovery"><summary>{t('session.recovery')}</summary><div>{#each recoveries as item}<div class="recovery-item"><button onclick={()=>recover(item.id)}><Icon name="history" size={14}/> {t('session.recover',{name:item.name})} <span>{new Date(item.savedAt).toLocaleString()}</span></button><button class="btn-danger" aria-label={t('session.discardRecovery',{name:item.name})} onclick={()=>discard(item.id)}>{t('dialog.discard')}</button></div>{/each}</div></details>{/if}
   {#if active}
    {#if !active.analysisSubset}<div class="document-workspace" id={'workspace-panel-'+active.id} role="tabpanel" aria-labelledby={'workspace-tab-'+active.id} hidden={!!activeAnalysis} inert={readingChanging===active.id} aria-busy={readingChanging===active.id}>
    {#if active.locked}<div class="reading-banner"><span>{t('reading.banner')}</span>{#if !active.readonly}<button onclick={()=>changeReading(false)}>{t('reading.edit')}</button>{/if}</div>{/if}
    {#if contentSourceVisible}<div class="warning-banner content-source-notice" role="status"><span>{t('contentSearch.readingSource')}</span><button onclick={returnToReading}>{t('contentSearch.returnReading')}</button></div>{/if}
    {#if external.includes(active.id)}<div class="warning-banner external-banner"><span>{t('app.external.banner')}</span><button onclick={()=>reload(active!.id)}>Recargar</button><button onclick={()=>save(true)}>Guardar copia</button><button onclick={()=>external=external.filter(value=>value!==active!.id)}>Conservar mi edición</button></div>{/if}
    {#if assetWarnings[active.id]}<AssetWarnings warnings={assetWarnings[active.id]} ondismiss={()=>{delete assetWarnings[active!.id];if(effectiveMode==='preview')preview?.focus();else editor?.focus()}}/>{/if}
    {#snippet csvViewControls()}<div class="mode-switch" role="group" data-csv-view aria-label={t('csvText.viewGroup')}><button class:active={!csvText} aria-pressed={!csvText} aria-label={t('csvText.table')} title={t('csvText.table')} onclick={()=>{if(csvText)void chooseCsvView('table')}}><Icon name="table" size={14}/> <span>{t('csvText.table')}</span></button><button class:active={csvText} aria-pressed={csvText} aria-label={t('csvText.text')} disabled={!!csvTextReason} {...controlHint(csvTextReason,t('csvText.text'))} {...csvTextReason==='textLimit'?{title:t('csvText.limit')}: {}} onclick={()=>chooseCsvView('text')}><Icon name="file-text" size={14}/> <span>{t('csvText.text')}</span></button></div>{/snippet}
    {#if active.quickViewError}<section class="quick-view-error" role="status"><h2>{t('quickView.errorTitle')}</h2><p>{active.quickViewError}</p><p>{t('quickView.errorHint')}</p></section>{:else}
    {#key `${active.id}:${active.csvView??'table'}:${active.kind==='csv'?0:reopenedText}`}
     {#if active.kind==='csv'}
      {#if csvText}<div class="document-tools csv-text-tools">{@render csvViewControls()}<button class="analyze" title={t('analysis.tab.search')} onclick={()=>void openAnalysis(active!.id)}><Icon name="chart-column" size={14}/>{t('analysis.tab.open')}</button><span class="spacer"></span><details class="insert-menu csv-text-options" bind:this={csvOptions}><summary>{t('csvText.options')}</summary><div class="dropdown"><button class:btn-tint={csvWrap} aria-pressed={csvWrap} onclick={()=>textOption('wrap')}>{t('csvText.wrap')}</button><button class:btn-tint={csvSpaces} aria-pressed={csvSpaces} onclick={()=>textOption('spaces')}>{t('csvText.spaces')}</button><button class:btn-tint={preferencesState.values.editor.csvColumnColors} aria-pressed={preferencesState.values.editor.csvColumnColors} disabled={preferencesState.readonly} onclick={()=>textOption('colors')}>{t('csvText.columnColors')}</button><button onclick={()=>textOption('line')} title={t('csvText.goto.title')}>{t('csvText.goto')}</button></div></details><button class="text-button" onclick={searchText}><Icon name="search" size={14}/> {t('csvText.search')}</button></div>{/if}
      {#if activeProjectResult}<ProjectResultOrigin result={activeProjectResult} dirty={active.dirty}/>{/if}
      {#if csvText}{#if active.warning}<div class="warning-banner" style="color:var(--text)">{active.warning}</div>{/if}<div class="document-panes"><div class="editor-pane" style:width="100%"><div class="pane-caption">{t('csvText.caption')}{#if active.readonly}<span>{t('csvText.readonly')}</span>{/if}</div><Editor bind:this={editor} initialPosition={sessionPositions.get(active.id)} onsession={receiveSessionPosition(active.id)} commands={shortcutInfo?.commands??[]} oncommand={id=>applicationCommand({id},()=>{})} editing={preferencesState.values.editor} text={active.text??''} readonly={editingLocked} kind="csv-text" label={t('csvText.editorLabel')} wrapLines={csvWrap} showWhitespace={csvSpaces} csvDelimiter={active.delimiter} csvHeader={active.hasHeader!==false} csvColors={preferencesState.values.editor.csvColumnColors} onchange={text=>updateText(active!.id,text)}/></div></div>
      {:else}<CsvTable numberMode={preferencesState.values.decimalesAnalisis} bind:this={csv} initialScroll={sessionPositions.get(active.id)?.scroll} onsession={receiveSessionPosition(active.id)} onexportsubset={recipe=>void exportProjectSubset(recipe)} doc={active} project={activeProject} sourceInfo={projectSources.find(source=>source.documentId===active.id)} recipes={projectRecipes} externalChange={external.includes(active.id)} onanalysis={(section,statistics)=>void openAnalysis(active!.id,section,statistics)} analysisHidden={!!activeAnalysis} {commandTitle} {commandShortcut} viewControls={csvViewControls} onchange={doc=>merge(doc)} onerror={error} onstatus={receiveDocumentStatus}/>{/if}
     {:else}
      <div class="document-tools" class:markdown-tools={active.kind==='markdown'}><span class="tag subtle">{active.kind==='mermaid'?'DIAGRAMA':active.kind==='text'?'TEXTO':'DOCUMENTO'}</span><div class="mode-switch" role="group" aria-label="Modo de edición"><button class:active={effectiveMode==='edit'} disabled={active.locked} title={active.locked?t('reading.viewHint'):undefined} onclick={()=>mode='edit'}>Editar</button>{#if active.kind!=='text'}<button class:active={effectiveMode==='split'} disabled={active.locked} title={active.locked?t('reading.viewHint'):undefined} onclick={()=>mode='split'}>Dividido</button><button class:active={effectiveMode==='preview'} disabled={active.locked} title={active.locked?t('reading.viewHint'):undefined} onclick={()=>mode='preview'}>Vista previa</button>{/if}</div>{#if active.kind==='markdown'&&effectiveMode!=='preview'}<MarkdownToolbar readonly={editingLocked} formatState={markdownState} commands={shortcutInfo?.commands??[]} platform={shortcutInfo?.platform??runtimeInfo?.platform??''} oncommand={(id,language)=>applicationCommand({id},()=>{},language)} onformat={formatMarkdown} onsearch={searchText} onindex={toggleIndex} {indexVisible}/>{:else}<span class="spacer"></span><button class="text-button" onclick={searchText}><Icon name="search" size={14}/> Buscar</button>{#if active.kind==='markdown'}<button class="text-button" class:active={indexVisible} aria-pressed={indexVisible} onclick={toggleIndex}><Icon name="table-of-contents" size={14}/> Índice</button>{/if}{/if}</div>
      {#if active.warning}<div class="warning-banner"><span role={active.encodingPending?'status':undefined}>{active.warning}</span>{#if active.encodingPending} <button type="button" onclick={()=>encodingControl?.open()}>{t('textEncoding.confirm')}</button>{/if}</div>{/if}
      <div class="document-panes">
       {#if active.kind!=='markdown'||effectiveMode!=='preview'}<div class:hidden={effectiveMode==='preview'&&active.kind!=='text'} class="editor-pane" style:width={effectiveMode==='split'&&active.kind!=='text'?`${split}%`:'100%'}><div class="pane-caption">{active.kind==='mermaid'?'DEFINICIÓN MERMAID':active.kind==='text'?'TEXTO':'MARKDOWN'}{#if assetBusy[active.id]}<span role="status">{assetBusy[active.id]}</span>{:else if active.readonly}<span>Solo lectura</span>{/if}</div><Editor bind:this={editor} initialPosition={sessionPositions.get(active.id)} onsession={receiveSessionPosition(active.id)} commands={shortcutInfo?.commands??[]} oncommand={id=>applicationCommand({id},()=>{})} editing={preferencesState.values.editor} session={active.kind==='markdown'?textSession(active):undefined} ontransactions={active.kind==='markdown'?receiveText(active.id):undefined} text={active.text??''} readonly={editingLocked} kind={active.kind} showStatus={active.kind==='text'||effectiveMode!=='preview'} onformatstate={state=>markdownState=state} onselection={selection=>textSelection=selection} onimage={(file,selection,source)=>void insertImage(file,selection,source)} onchange={text=>updateText(active!.id,text)} onscroll={ratio=>{if(effectiveMode==='split')preview?.scrollRatio(ratio)}} outlineEnabled={active.kind==='markdown'&&effectiveMode==='edit'&&indexVisible} onoutline={receiveEditorHeadings(active.id)} oncurrentline={receiveEditorLine(active.id)} onblocks={active.kind==='markdown'?receiveBlocks(active.id):undefined}/></div>{/if}
       {#if active.kind!=='text'}<button class:hidden={effectiveMode!=='split'} class="resize-handle split-handle" aria-valuenow={split} aria-valuemin="20" aria-valuemax="80" role="slider" aria-label="Ancho del editor" aria-orientation="vertical" tabindex="0" onpointerdown={resizeSplit} onkeydown={e=>{if(e.key==='ArrowRight')split=Math.min(80,split+2);if(e.key==='ArrowLeft')split=Math.max(20,split-2);if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();remember({division:split})}}}></button><div class:hidden={effectiveMode==='edit'} class="preview-pane"><div class="pane-caption">VISTA PREVIA <span>{active.kind==='mermaid'?'SVG':'Renderizado local'}</span></div>{#if active.kind==='mermaid'}<Diagram bind:this={diagram} text={active.text??''} {dark} onerror={error} ondiagnostics={receiveDiagnostics(active.id)}/>{:else}<Preview bind:this={preview} initialScroll={sessionPositions.get(active.id)?.previewScroll} onsession={receivePreviewPosition(active.id)} text={active.text??''} id={active.id} path={active.path} renderEnabled={effectiveMode!=='edit'||indexVisible} candidates={diagramCandidates?.id===active.id?diagramCandidates:undefined} ondiagnostics={receiveDiagnostics(active.id)} {dark} readonly={editingLocked} ontask={toggleTask} onheadings={receiveHeadings(active.id)} oncurrent={receiveCurrent(active.id)} onfiltertag={filterByTag} onlocateimage={locateImage} onerror={error}/>{/if}</div>{/if}
      </div>
     {/if}
    {/key}{/if}
    </div>{/if}
   {:else}
    <section class="welcome"><div class="welcome-content"><img class="brand-mark" src={appIcon} alt=""/><h1>Tu siguiente idea empieza aquí.</h1><p>Documentos, tablas y diagramas.<br/>Abre un archivo y sigue con lo importante.</p><div class="welcome-actions">{#if recent[0]}<button aria-label={t('session.openLast')} onclick={()=>openPath(recent[0])}><span class="welcome-action-icon"><Icon name="history" size={18}/></span><strong>{t('session.openLast')}</strong><span>{sessionName(recent[0])}</span></button>{/if}<button onclick={open}><span class="welcome-action-icon"><Icon name="file-text" size={18}/></span><strong>Abrir archivo</strong><span>Markdown, CSV, Mermaid o texto</span></button><button onclick={openFolder}><span class="welcome-action-icon"><Icon name="folder-open" size={18}/></span><strong>Abrir carpeta</strong><span>Explora y trabaja con varios archivos</span></button><button onclick={()=>create('markdown')}><span class="welcome-action-icon"><Icon name="file-plus" size={18}/></span><strong>Nuevo archivo</strong><span>Empieza con un documento Markdown</span></button><button onclick={openProjectDialog}><span class="welcome-action-icon"><Icon name="folder-open" size={18}/></span><strong>{t('menu.file.newProject')}</strong><span>{t('project.startDescription')}</span></button></div><div class="drop-zone">Arrastra aquí tus archivos <span>Se abren y procesan en este equipo</span></div>{#if recoveries.length}<div class="recent-heading">RECUPERAR TRABAJO</div>{#each recoveries as item}<div class="recovery-item"><button onclick={()=>recover(item.id)}><Icon name="history" size={14}/> {item.name} <span>{new Date(item.savedAt).toLocaleString()}</span></button><button class="btn-danger" onclick={()=>discard(item.id)}>Descartar</button></div>{/each}{/if}{#if recent.length}<div class="recent-heading">RECIENTES</div>{#each recent.slice(0,5) as path}{@const type=fileKind(path)}<button class="recent-item" onclick={()=>openPath(path)}><span><span class="kind-{type.kind}"><Icon name={type.icon} size={14}/></span> {path.split(/[\\/]/).at(-1)}</span><span class="muted truncate">{path}</span></button>{/each}{/if}<div class="welcome-footer"><span>Hecho para trabajar sin interrupciones.</span><button class="text-button" onclick={()=>appDialog='about'}>{t('about.title')}</button></div></div></section>
   {/if}
   {#each analyses as tab (tab.id)}
    {@const doc=documents.find(value=>value.id===tab.source.documentId)}
    {#if doc}<AnalysisWorkspace {tab} {doc} numberMode={preferencesState.values.decimalesAnalisis} numberModeReadonly={preferencesState.readonly} onnumbermodechange={mode=>savePreferences({decimalesAnalisis:mode})} shown={activeAnalysis?.id===tab.id} view={csvAnalysisViews.get(doc.id)??emptyCsvAnalysisView(doc)} external={external.includes(doc.id)} onsection={section=>analysisSection(tab.id,section)} onreturn={()=>void (doc.analysisSubset?returnToProject():returnToCsv(doc.id))} onempty={intent=>void openEmptyAction(doc.id,intent)} onerror={error} onreport={openStatisticsReport}/>{/if}
   {/each}
  </main>
 </div>
 {#if !projectSubset}<span class="sr-only" role="status" aria-live="polite" aria-atomic="true">{projectExportAnnouncement}</span>{/if}
 <span class="sr-only" role="status" aria-live="polite">{sessionRestoring?t('session.restoring'):''}</span>
 <span class="sr-only" role="status" aria-live="polite">{quickAnnouncement}</span>{#if sessionMissing.length}<div class="session-notice" role="status" aria-live="polite" aria-label={t('session.notice')}><div><strong>{plural('session.missing',sessionMissing.length)}</strong><ul>{#each sessionMissing as name}<li>{name}</li>{/each}</ul></div><button class="text-button" onclick={()=>sessionMissing=[]}>{t('session.dismiss')}</button></div>{/if}
 <footer class="statusbar"><span class="status-dot"></span><span class="truncate">{displayStatus}</span>{#if opening}<span role="status">{opening.phase}</span><button onclick={cancelOpening}>Cancelar apertura</button>{/if}<span class="spacer"></span>{#if quickLoading}<span>{t('quickView.wait')}</span>{/if}<div id="document-status"></div>{#if active&&(active.kind==='markdown'||active.kind==='text')}<TextStats id={active.id} name={active.name} text={active.text??''} markdown={active.kind==='markdown'} partial={active.readonly} selection={textSelection}/>{/if}{#if active}{#if csvText&&csvTextInfo}<span role="status" aria-label={t('csvText.format')} aria-live="polite">{t(`csvText.encoding.${active.encoding}`)} · {plural('csvText.lines',csvTextInfo.lines)}</span>{:else if active.kind!=='csv'}{#key active.id}<TextEncodingControl bind:this={encodingControl} doc={active} locked={active.locked||busy||savingActive||applicationClosing||!!assetBusy[active.id]} onreopen={reopenTextEncoding} onsave={async encoding=>!!(await save(false,encoding))}/>{/key}{/if}{#if active.locked}<span class="reading-status">{t('reading.status')}</span>{/if}{#if active.readonly||!active.path||active.dirty}<span>{active.readonly?'Solo lectura':!active.path?'Sin guardar':'Cambios pendientes'}</span>{/if}{/if}<span>Local</span></footer>
 {#if projectSubset&&projectSubsetSource&&activeProject}
  <dialog class="project-subset-dialog" use:projectSubsetModal aria-label={t('subset.projectDialog',{source:projectSubsetSource.name})} aria-describedby="project-subset-context" oncancel={event=>{event.preventDefault();projectSubsetPanel?.closeThen()}}>
   <span class="sr-only" role="status" aria-live="polite" aria-atomic="true">{projectExportAnnouncement}</span>
   <p id="project-subset-context" class="project-subset-context">{t('subset.projectContext',{project:activeProject.name,source:projectSubsetSource.name})}</p>
   {#key projectSubset}<SubsetPanel bind:this={projectSubsetPanel} project={activeProject} source={projectSubsetSource} recipes={projectRecipes} intent={projectSubset.intent} results={projectResults} exportJobs={activeProjectExports} onexport={id=>{const recipe=projectRecipes.find(recipe=>recipe.id===id);if(recipe)void exportProjectSubset(recipe)}} onopenresult={openProjectResult} onshowresult={showProjectResult} onaddresultsource={addProjectResultSource} onregisterresult={id=>void registerProjectResult(id)} oncancelexport={id=>void cancelProjectExport(id)} ontry={(draft,requestId)=>window.freya.projectRecipeTry(projectSubset!.projectId,draft,requestId)} oncancel={requestId=>window.freya.projectRecipeCancel(requestId)} onsave={draft=>window.freya.projectSaveRecipe(projectSubset!.projectId,draft)} onclose={()=>projectSubset=null}/>{/key}
  </dialog>
 {/if}
 {#if sourceDraft&&activeProject}<ProjectSourceDialog initial={sourceDraft} projectId={activeProject.id} onclose={()=>sourceDraft=null}/>{/if}
 {#if projectDialog}<ProjectDialog sourceName={projectCandidate?.name} oncreated={projectCreated} onclose={closeProjectDialog}/>{/if}
 {#if textCommands}<CsvCommands commands={[{id:'openAnalysis',label:t('analysis.tab.command'),detail:t('analysis.tab.search'),disabled:false,run:chooseTextAnalysis}]} context={t('analysis.tab.textView')} onexecute={()=>void chooseTextAnalysis()} onclose={()=>void closeTextCommands()}/>{/if}
 {#if csvChange}<CsvViewDialog name={csvChange.name} busy={csvChange.busy} message={csvChange.message} onchoose={decision=>void resolveCsvChange(decision)}/>{/if}
 {#if textMenu}
  <ContextMenu x={textMenu.x} y={textMenu.y} label={t('context.text.menu')} container={textMenu.target.closest<HTMLElement>('dialog[open]')??undefined} onclose={closeTextMenu}>
   <div class="column-menu-items">
    {#each contextEditCommands.filter(id=>id!=='edit.pastePlain'||textMenu?.plain) as id}
     {#if id==='edit.selectAll'}<div class="column-menu-separator" role="separator"></div>{/if}
     <button role="menuitem" data-application-edit={id} disabled={!!textMenuReason(id)} {...controlHint(textMenuReason(id))}><span>{t('menu.'+id)}</span>{#if commandShortcut(id)}<kbd aria-hidden="true">{commandShortcut(id)}</kbd>{/if}</button>
    {/each}
    {#if textMenu.plain}
     <div class="column-menu-separator" role="separator"></div>
     {#each ['format','insert'] as group}
      <button role="menuitem" aria-haspopup="menu" aria-expanded={formatSubmenu?.group===group} onpointerenter={event=>formatSubmenu={group:group as 'format'|'insert',origin:event.currentTarget}} onclick={event=>formatSubmenu={group:group as 'format'|'insert',origin:event.currentTarget}} onkeydown={event=>{if(event.key==='ArrowRight'){event.preventDefault();formatSubmenu={group:group as 'format'|'insert',origin:event.currentTarget}}}}>{t('menu.'+group)} <Icon name="chevron-right" size={14}/></button>
     {/each}
    {/if}
   </div>
  {#if formatSubmenu}
   <ContextMenu x={0} y={0} parentItem={formatSubmenu.origin} label={t('menu.'+formatSubmenu.group)} onclose={restore=>{const origin=formatSubmenu?.origin;formatSubmenu=null;if(restore)origin?.focus()}}>
    <div class="column-menu-items">
     {#each (shortcutInfo?.commands??[]).filter(command=>command.group===formatSubmenu?.group&&!command.submenu) as command (command.id)}
      {#if command.separator}<div class="column-menu-separator" role="separator"></div>{/if}
      <button role="menuitem" disabled={editingLocked} onclick={()=>contextFormat(command.id)}><span>{command.label}</span>{#if command.accelerator}<kbd aria-hidden="true">{commandShortcut(command.id)}</kbd>{/if}</button>
     {/each}
    </div>
   </ContextMenu>
  {/if}
  </ContextMenu>
 {/if}
 {#if tabMenu}
  {@const tab=tabMenu.tab}
  {@const document=tab.type==='document'?documents.find(doc=>doc.id===tab.id):undefined}
  <ContextMenu x={tabMenu.x} y={tabMenu.y} label={tabMenu.name} onclose={closeTabMenu}>
   <div class="column-menu-items">
    <span class="dropdown-label column-menu-title" role="presentation">{tabMenu.name}</span>
    <button role="menuitem" disabled={!closedTabs} onclick={()=>{closeTabMenu(false);void reopenClosed()}}>{t('menu.file.reopenClosed')}</button>
    <button role="menuitem" onclick={closeContextTab}><span>{t('context.close')}</span>{#if commandShortcut('file.close')}<kbd aria-hidden="true">{commandShortcut('file.close')}</kbd>{/if}</button>
    {#if document?.path}<div class="column-menu-separator" role="separator"></div><button role="menuitem" onclick={revealContextTab}>{t('project.showFolder')}</button>{/if}
   </div>
  </ContextMenu>
 {/if}
 {#if csvFileMenu}{#key csvFileMenu.path}<CsvFileMenu path={csvFileMenu.path} directory={csvFileMenu.directory} x={csvFileMenu.x} y={csvFileMenu.y} onfileopen={path=>void openPath(path)} onquick={path=>{if(explorerSelection)showQuick({...explorerSelection.entry,path},explorerSelection.origin,false,false)}} onopen={(path,view)=>void chooseCsvView(view,path)} onclose={closeCsvContext} onerror={error} onproject={activeProject&&!activeProject.readonly?addProjectSource:undefined}/>{/key}{/if}
 {#if toast}<div class="toast {toastKind}" role="status"><Icon name={toastKind==='success'?'circle-check':toastKind==='info'?'info':'triangle-alert'} size={16}/><span>{toast}</span><button title={"Cerrar aviso"} onclick={()=>toast=''} aria-label="Cerrar aviso"><Icon name="x" size={14}/></button></div>{/if}
 {#if appDialog==='about'||appDialog==='licenses'}<AboutDialog initialLicenses={appDialog==='licenses'} onupdates={()=>openUpdates()} onclose={()=>appDialog=null}/>{:else if appDialog==='settings'}<SettingsDialog mac={runtimeInfo?.platform==='darwin'} settings={preferencesState} onsave={savePreferences} onreset={resetPreferences} onclearrecents={clearRecentList} onshowdata={()=>window.freya.showDataFolder()} onupdates={()=>openUpdates()} onclose={()=>appDialog=null}/>{:else if appDialog==='shortcuts'}<ShortcutsDialog onclose={()=>appDialog=null}/>{/if}
 {#if updateNotice}<UpdateNotice release={updateNotice.release} onview={()=>openUpdates(updateNotice!)} ondismiss={()=>updateNotice=null}/>{/if}
 {#if updatesOpen}<UpdateDialog initialResult={updateInitial} onclose={()=>updatesOpen=false}/>{/if}
 {#if pandocOpen}<PandocDialog onstatus={status=>{pandocGeneration++;pandocStatus=status}} onclose={()=>{pandocOpen=false;void tick().then(()=>editor?.focus())}}/>{/if}
</div>
{#if closingNotice}<div use:placeClosingNotice class="toast close-notice {closingNotice.kind==='error'?'error':'info'}" role={closingNotice.kind==='error'?'alert':'status'} aria-live={closingNotice.kind==='error'?'assertive':'polite'} aria-atomic="true"><span>{closingNotice.message}</span>{#if closingNotice.kind!=='progress'}<button title={(t('menu.close.dismiss'))} onclick={()=>closingNotice=null} aria-label={t('menu.close.dismiss')}><Icon name="x" size={14}/></button>{/if}</div>{/if}

<style>
 .file-search-options{padding:0 12px 6px}.file-search-options label{display:flex;align-items:center;gap:8px;font-size:11px;color:var(--muted)}.file-search-options select{flex:1;min-width:0;padding:3px 5px;font-size:11px}.content-exact{display:flex;align-items:center;gap:6px;padding:0 12px 8px;font-size:11px;color:var(--text)}.content-exact input{margin:0}
 .document-workspace{display:contents}.document-workspace[hidden]{display:none}
 @media(max-width:960px){
  .toolbar.analysis-active :is(.save-button,.export-button) .button-label{display:none}
  .toolbar.analysis-active .document-title strong{max-width:none}
 }
 .project-subset-dialog{width:min(1000px,calc(100vw - 32px));max-height:calc(100vh - 32px);padding:0;border:1px solid var(--border);border-radius:var(--radius-control);background:var(--panel);color:var(--text);box-shadow:var(--shadow-dialog)}.project-subset-dialog::backdrop{background:#0007}.project-subset-context{margin:0;padding:10px 12px;border-bottom:1px solid var(--border);overflow-wrap:anywhere;font-size:var(--font-control,13px)}
 .project-start{border-top:1px solid var(--border);padding:8px;overflow:auto;max-height:40%}
 .project-start ul{list-style:none;margin:0;padding:0}
 .project-start li{display:flex;gap:4px;align-items:center;overflow-wrap:anywhere}
 .project-start li button{min-width:0;text-align:left;overflow-wrap:anywhere}
 /* Mantén espacio para los modos, el formato prioritario y Más en ventanas estrechas. */
 .workspace:has(.markdown-tools)>.sidebar{max-width:min(420px,calc(100% - 466px))}
 .markdown-tools{container-type:inline-size}
 .markdown-tools>.mode-switch{flex:none}
 @container (max-width:550px){
  .markdown-tools>.tag{display:none}
  .markdown-tools>.mode-switch button{padding-inline:4px}
 }
 .csv-text-tools{gap:6px;container-type:inline-size}
 @container (max-width:560px){
  .csv-text-tools .mode-switch span{display:none}
  .csv-text-tools .mode-switch button{padding-inline:6px}
 }
 @media(max-width:899px){.workspace:has(:global(.analysis-workspace:not([hidden])))>:is(.sidebar,.sidebar-handle){display:none}}
 .csv-text-options>.dropdown{left:auto;right:0}
 .close-notice{max-width:min(600px,calc(100vw - 32px));color:var(--text)}.close-notice.error{border-color:var(--accent)}
 .session-recovery{flex:none;border-bottom:1px solid var(--border);padding:7px 14px;background:var(--panel)}.session-recovery>summary{cursor:pointer}.session-recovery>div{max-height:150px;overflow:auto;padding-top:7px}
 .session-notice{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;max-height:140px;overflow:auto;flex:none;padding:9px 14px;background:var(--panel);border-top:1px solid var(--border);color:var(--text)}.session-notice ul{margin:4px 0 0;padding-left:20px}.session-notice button{flex:none}
 .quick-view-error{padding:24px;min-height:0;overflow:auto}.quick-view-error h2{font-size:18px;margin:0 0 12px}
 .reading-banner{display:flex;align-items:center;justify-content:space-between;gap:12px;flex:none;padding:5px 12px;border-bottom:1px solid var(--border);background:var(--panel);color:var(--text);font-size:13px}.reading-banner button{flex:none}.reading-status{color:var(--text)}
</style>

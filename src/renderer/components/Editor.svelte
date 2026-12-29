<script lang="ts">
 import {onMount} from 'svelte'
 import type {ApplicationShortcut} from '../../shared/application'
 import {markdownApplicationKeys} from '../lib/markdown-application-keys'
 import {EditorState,EditorSelection,Compartment,Transaction} from '@codemirror/state'
 import {EditorView,keymap,lineNumbers,highlightActiveLine,drawSelection,scrollPastEnd,highlightWhitespace} from '@codemirror/view'
 import {defaultKeymap,history,historyKeymap,undo,redo,isolateHistory} from '@codemirror/commands'
 import {searchKeymap,highlightSelectionMatches,openSearchPanel,gotoLine} from '@codemirror/search'
 import {csvTextDocument,csvLineEndings,csvTextRange,replaceCsvText,insertCsvText,editorText,editorTextChanged,editorLineEnding,convertLineEndings} from '../lib/csv-text-model'
 import {editorPosition} from '../lib/editor-status'
 import {contentMatchSelection} from '../lib/content-search-navigation'
 import type {ContentMatch} from '../../shared/content-search'
 import {csvColumnExtensions,type CsvColumnPosition} from '../lib/csv-column-colors'
 import EditorStatus from './EditorStatus.svelte'
 import {t,getUILanguage} from '../lib/i18n.svelte'
 import {syntaxHighlighting,defaultHighlightStyle,syntaxTree,syntaxTreeAvailable,forceParsing} from '@codemirror/language'
 import {editorHeadings,type EditorHeading} from '../lib/outline'
 import {markdownDiagramBlocks,type DiagramBlock} from '../lib/diagram-diagnostics'
 import {diagramMarkExtensions,setDiagramMarks,type DiagramDiagnostics} from '../lib/diagram-marks'
 import type {MarkdownSession} from '../lib/markdown-tasks'
 import {markdownCommands,lineFormatState,type MarkdownAction,type CodeLanguage} from '../lib/markdown-commands'
 import type {TextSelection} from '../lib/text-stats'
 import {markdownLinkOnPaste} from '../lib/markdown-paste'
 import {markdownFormatChange} from '../lib/markdown-editing'
 import {editorEditingExtensions,editorIndentation} from '../lib/editor-editing'
 import type {Settings} from '../../shared/settings'
 import type {SessionDocument} from '../../shared/session'
 type SavedEditorPosition=Pick<SessionDocument,'selection'|'scroll'>
 let {commands=[],oncommand,text='',readonly=false,kind='markdown',label='Editor de texto',showStatus=true,wrapLines=true,showWhitespace=false,csvDelimiter=',',csvHeader=true,csvColors=true,editing,onchange,onscroll,onformatstate,onselection,onimage,session,ontransactions,initialPosition,onsession,outlineEnabled=false,onoutline,oncurrentline,onblocks}: {initialPosition?:SavedEditorPosition;onsession?:(position:SavedEditorPosition)=>void;commands?:readonly ApplicationShortcut[];oncommand?:(id:string)=>void;onblocks?:(blocks:DiagramBlock[],source:string,complete:boolean)=>void;outlineEnabled?:boolean;onoutline?:(headings:EditorHeading[],source:string)=>void;oncurrentline?:(from:number)=>void;session?:MarkdownSession;ontransactions?:(transactions:readonly Transaction[])=>void;text:string;label?:string;readonly?:boolean;kind?:string;showStatus?:boolean;wrapLines?:boolean;showWhitespace?:boolean;csvDelimiter?:string;csvHeader?:boolean;csvColors?:boolean;editing?:Settings['editor'];onchange:(text:string)=>void;onscroll?:(ratio:number)=>void;onformatstate?:(state:ReturnType<typeof lineFormatState>)=>void;onselection?:(selection:TextSelection|null)=>void;onimage?:(file:File,selection:TextSelection,source:string)=>void}=$props()
 let host:HTMLDivElement
 let view:EditorView|undefined
 let mountedSession:MarkdownSession|undefined
 let pendingPosition:SavedEditorPosition|undefined
 const sessionMeasureKey={}
 export function sessionPosition():SavedEditorPosition|undefined{
  if(!view)return
  const {anchor,head}=view.state.selection.main,{scrollTop:top,scrollLeft:left}=view.scrollDOM
  return{selection:{anchor,head},scroll:{top:Math.max(0,top),left:Math.max(0,left)}}
 }
 function publishSession(){if(!pendingPosition){const value=sessionPosition();if(value)onsession?.(value)}}
 function restoreSessionPosition(){
  const owner=view,saved=pendingPosition;if(!owner||!saved)return
  owner.requestMeasure({key:sessionMeasureKey,read:()=>owner.scrollDOM.clientHeight,write:height=>{
   if(!height||view!==owner||pendingPosition!==saved)return
   owner.scrollDOM.scrollTo({top:saved.scroll?.top??0,left:saved.scroll?.left??0})
   pendingPosition=undefined;publishSession()
  }})
 }
 let applying=false
 let plainPaste=false,diagnosticSummary=$state(''),generalDiagramError=$state(false)
 const permission=new Compartment()
 const applicationKeys=new Compartment()
 function applicationKeymap(){return keymap.of(kind==='markdown'?markdownApplicationKeys(commands).map(binding=>({key:binding.key,run:()=>{if(!readonly&&!isComposing())oncommand?.(binding.id);return true}})):[])}
 const accessibility=new Compartment()
 const textDisplay=new Compartment()
 const indentation=new Compartment()
 const csvDisplay=new Compartment()
 let csvPosition=$state<CsvColumnPosition>()
 function csvExtensions(delimiter:string,header:boolean,colors:boolean){return csvColumnExtensions(delimiter,header,colors,value=>{csvPosition=value})}
 function displayExtensions(wrap:boolean,spaces:boolean){return[
  ...(wrap?[EditorView.lineWrapping]:[]),...(spaces?[highlightWhitespace()]:[]),
  ...(kind==='csv-text'?[EditorState.phrases.of({
   'Find':t('csvText.cm.find'),'Replace':t('csvText.cm.replaceField'),'next':t('csvText.cm.next'),'previous':t('csvText.cm.previous'),'all':t('csvText.cm.all'),
   'match case':t('csvText.cm.case'),'regexp':t('csvText.cm.regexp'),'by word':t('csvText.cm.word'),'replace':t('csvText.cm.replace'),'replace all':t('csvText.cm.replaceAll'),'close':t('csvText.cm.close'),
   'Go to line':t('csvText.goto'),'go':t('csvText.cm.go'),'replaced match on line $':t('csvText.cm.replacedLine'),'replaced $ matches':t('csvText.cm.replacedCount'),'current match':t('csvText.cm.current'),'on line':t('csvText.cm.onLine')
  })]:[]),
  ...(kind==='markdown'?[EditorState.phrases.of({
   'folded code':t('editor.foldedSection'),'unfold':t('editor.unfoldSection'),'Fold line':t('editor.foldSection'),'Unfold line':t('editor.unfoldSection'),
   'Folded lines':t('editor.foldedLines'),'Unfolded lines':t('editor.unfoldedLines'),'to':t('editor.rangeTo')
  })]:[])
 ]}
 // El margen del documento también necesita espacio para alinear su última línea.
 const outlinePadding=new Compartment()
 let outlineIdle=0,lastOutlineTree:ReturnType<typeof syntaxTree>|undefined,lastOutlineDoc:EditorState['doc']|undefined,lastVisibleLine=-1
 const lineMeasureKey={}
 function publishVisibleLine(){
  if(!view||!outlineEnabled)return
  const owner=view,doc=owner.state.doc
  owner.requestMeasure({key:lineMeasureKey,read:()=>{
   if(!outlineEnabled||owner!==view||!owner.scrollDOM.clientHeight)return
   const top=owner.scrollDOM.getBoundingClientRect().top+owner.scrollDOM.clientTop
   return owner.state.doc.lineAt(owner.lineBlockAtHeight(Math.max(0,top-owner.documentTop)).from).from
  },write:from=>{if(from!==undefined&&outlineEnabled&&owner===view&&doc===owner.state.doc&&from!==lastVisibleLine){lastVisibleLine=from;oncurrentline?.(from)}}})
 }
 function cancelOutline(){cancelIdleCallback(outlineIdle);outlineIdle=0}
 function publishOutline(){
  if(!view||kind!=='markdown'||(!outlineEnabled&&!onblocks))return
  const tree=syntaxTree(view.state),doc=view.state.doc
  if(tree!==lastOutlineTree||doc!==lastOutlineDoc){
   lastOutlineTree=tree;lastOutlineDoc=doc
   const state=view.state
   if(outlineEnabled){const result=editorHeadings(state);onoutline?.(result.headings.map(heading=>({...heading,from:state.doc.lineAt(heading.from).from})),result.complete?editorText(state):'')}
   const diagrams=markdownDiagramBlocks(state);onblocks?.(diagrams.blocks,editorText(state),diagrams.complete)
  }
  if(!syntaxTreeAvailable(view.state,doc.length)&&!outlineIdle&&!isComposing())outlineIdle=requestIdleCallback(()=>{
   outlineIdle=0
   if(!view||(!outlineEnabled&&!onblocks)||isComposing())return
   // shortcut: presupuesto cooperativo; revisar si un paso indivisible bloquea documentos grandes.
   forceParsing(view,view.state.doc.length,10);publishOutline()
  })
 }
 export function setDiagnostics(value:DiagramDiagnostics){if(!view||value.source!==editorText(view.state))return;view.dispatch({effects:setDiagramMarks.of(value),annotations:Transaction.addToHistory.of(false)});generalDiagramError=(value.errors??[]).some(error=>!value.marks.some(mark=>mark.error===error));diagnosticSummary=(value.errors??[]).map(error=>{const mark=value.marks.find(mark=>mark.error===error);return `${mark?`Línea ${mark.line}. `:''}${error.title} ${error.hint}`}).join(' ')}
 export function isComposing(){return !!view&&(view.composing||view.compositionStarted)}
 export function goToHeading(from:number,source:string){
  if(!view||isComposing()||!Number.isInteger(from)||from<0||from>view.state.doc.length||editorText(view.state)!==source||!syntaxTreeAvailable(view.state,view.state.doc.length))return false
  const position=view.state.doc.lineAt(from).from
  view.dispatch({selection:EditorSelection.cursor(position),effects:EditorView.scrollIntoView(position,{y:'start',yMargin:0}),annotations:Transaction.addToHistory.of(false)});view.focus();return true
 }
 let lastFormat=''
 let position=$state<ReturnType<typeof editorPosition>>(),ending=$state<ReturnType<typeof editorLineEnding>>('LF')
 let lastEndings:unknown
 function publishStatus(state:EditorState){
  const endings=state.field(csvLineEndings,false)
  if(!endings)return
  if(endings!==lastEndings){lastEndings=endings;ending=editorLineEnding(state)}
  position=editorPosition(state)
 }
 function changeEnding(ending:'LF'|'CRLF'){
  if(!view||readonly||isComposing())return false
  const change=convertLineEndings(view.state,ending)
  if(!change)return false
  view.dispatch(change);view.focus();return true
 }
 function publishSelection(state:EditorState){const selection=state.selection.main;onselection?.(selection.empty?null:{from:selection.from,to:selection.to})}
 function publishFormat(state:EditorState){
  if(kind!=='markdown'||!onformatstate)return
  const head=state.selection.main.head,line=state.doc.lineAt(head),tree=syntaxTree(state)
  const active=lineFormatState(line.text,head-line.from)
  const node=tree.resolveInner(head,head===line.from?1:-1);let fenced=false,fenceStartsHere=false
  for(let current:typeof node|null=node;current;current=current.parent){
   const inside=head>=(current.firstChild?.to??current.from)&&head<=(current.lastChild?.from??current.to)
   if(inside&&current.name==='StrongEmphasis')active.bold=true
   if(inside&&current.name==='Emphasis')active.italic=true
   if(inside&&current.name==='InlineCode')active.inline=true
   if(current.name==='FencedCode'||current.name==='CodeBlock'){fenced=true;fenceStartsHere=current.from>=line.from&&current.from<=line.to}
   if(/^ATXHeading[1-6]$/.test(current.name))active.block=`heading${current.name.at(-1)}` as typeof active.block
  }
  // Cuatro tildes también forman una cerca: su centro conserva el tachado vacío recién insertado.
  if(fenced)Object.assign(active,{bold:false,italic:false,strike:fenceStartsHere&&active.strike&&/^ {0,3}~~~~[ \t]*$/.test(line.text),inline:false,block:'paragraph'})
  const signature=JSON.stringify(active)
  if(signature!==lastFormat){lastFormat=signature;onformatstate(active)}
 }
 export function imageSelection(){if(!view||kind!=='markdown'||readonly||isComposing())return;const {from,to}=view.state.selection.main;return{selection:{from,to},source:editorText(view.state)}}
 export function format(action:MarkdownAction,language:CodeLanguage='text'){
  if(!view||kind!=='markdown'||readonly||view.state.readOnly||view.composing||view.compositionStarted)return
  const now=action==='date'||action==='datetime'?new Date():undefined
  const result=markdownCommands[action](view.state.doc.toString(),view.state.selection.main,language,now,getUILanguage())
  view.dispatch({...markdownFormatChange(view.state,result),annotations:isolateHistory.of('full'),scrollIntoView:true,userEvent:'input'})
  view.focus()
 }

 export function undoEdit(){if(view) undo(view)}
 export function redoEdit(){if(view) redo(view)}
 export function insertText(value:string){
  if(!view||readonly||view.state.readOnly||isComposing())return false
  view.dispatch({...view.state.replaceSelection(value),annotations:isolateHistory.of('full'),scrollIntoView:true,userEvent:'input'})
  view.focus();return true
 }
 export function focus(){view?.focus()}
 export function search(){if(view) openSearchPanel(view)}
 export function goToLine(){if(view)gotoLine(view)}
 export function goToPhysicalLine(line:number){
  if(!view||!Number.isSafeInteger(line)||line<1||line>view.state.doc.lines||isComposing())return false
  const position=view.state.doc.line(line).from
  view.dispatch({selection:EditorSelection.cursor(position),effects:EditorView.scrollIntoView(position,{y:'center'}),annotations:Transaction.addToHistory.of(false)});view.focus();return true
 }
 export function goToContentMatch(match:ContentMatch){
  if(!view||isComposing())return false
  const selection=contentMatchSelection(editorText(view.state),match)
  if(!selection)return false
  view.dispatch({selection:EditorSelection.range(selection.anchor,selection.head),effects:EditorView.scrollIntoView(selection.anchor,{y:'center'}),annotations:Transaction.addToHistory.of(false)});view.focus();return true
 }
 function clipboard(event:ClipboardEvent,cut=false){
  if(!view||!view.state.field(csvLineEndings,false)||!event.clipboardData)return false
  const state=view.state,ranges=state.selection.ranges.filter(range=>!range.empty)
  if(!ranges.length)return false
  event.clipboardData.setData('text/plain',ranges.map(range=>csvTextRange(state,range.from,range.to)).join('\n'));event.preventDefault()
  if(cut&&!readonly&&!state.readOnly)view.dispatch({...state.changeByRange(range=>({changes:{from:range.from,to:range.to},range:EditorSelection.cursor(range.from)})),annotations:isolateHistory.of('full'),userEvent:'delete.cut'})
  return true
 }
 function paste(event:ClipboardEvent,view:EditorView){
  const plain=plainPaste;plainPaste=false
  if(kind==='csv-text'&&!readonly&&!view.state.readOnly&&event.clipboardData){view.dispatch({...insertCsvText(view.state,event.clipboardData.getData('text/plain')),annotations:isolateHistory.of('full'),scrollIntoView:true});return true}
  const file=!event.clipboardData?.getData('text/plain')?Array.from(event.clipboardData?.files??[]).find(file=>file.type.startsWith('image/')):undefined
  if(file&&kind==='markdown'&&!plain&&onimage){event.preventDefault();if(!readonly&&!view.state.readOnly&&!isComposing())onimage(file,view.state.selection.main,editorText(view.state));return true}
  if(kind!=='markdown'||readonly||view.state.readOnly||plain||view.composing||view.compositionStarted)return false
  const result=markdownLinkOnPaste(view.state,event.clipboardData?.getData('text/plain')??'')
  if(!result)return false
  view.dispatch({changes:result.changes,selection:EditorSelection.range(result.selection.anchor,result.selection.head),annotations:isolateHistory.of('full'),scrollIntoView:true,userEvent:'input.paste'})
  return true
 }
 function drop(event:DragEvent,view:EditorView){
  const files=Array.from(event.dataTransfer?.files??[]),file=files.length===1?files[0]:undefined
  if(!files.length)return false
  if(kind!=='markdown'||!onimage||!file?.type.startsWith('image/')){event.preventDefault();return true}
  event.preventDefault();event.stopPropagation()
  if(!readonly&&!view.state.readOnly&&!isComposing()){
   const from=view.posAtCoords({x:event.clientX,y:event.clientY})??view.state.selection.main.from
   onimage(file,{from,to:from},editorText(view.state))
  }
  return true
 }
 onMount(()=>{
  const sessionAtMount=session,dispatch=ontransactions;mountedSession=sessionAtMount
  const textDocument=!sessionAtMount&&['markdown','text','mermaid','csv-text'].includes(kind)?csvTextDocument(text):undefined
  // Los números van antes del control de plegado para dejarlo fuera del separador lateral.
  const extensions=[...(textDocument?.extensions??[]),textDisplay.of(displayExtensions(wrapLines,showWhitespace)),...(kind==='csv-text'?[csvDisplay.of(csvExtensions(csvDelimiter,csvHeader,csvColors))]:[]),indentation.of(editorIndentation(editing)),accessibility.of(EditorView.contentAttributes.of({'aria-label':label,tabindex:'0'})),lineNumbers(),editorEditingExtensions(kind),(['markdown','mermaid'].includes(kind)?diagramMarkExtensions:[]),outlinePadding.of(outlineEnabled?[scrollPastEnd(),EditorView.theme({'.cm-scroller':{paddingBottom:'1lh'}})]:[]),highlightActiveLine(),drawSelection(),...(!sessionAtMount?[history()]:[]),highlightSelectionMatches(),applicationKeys.of(applicationKeymap()),keymap.of([...defaultKeymap,...historyKeymap,...searchKeymap]),syntaxHighlighting(defaultHighlightStyle),permission.of([EditorState.readOnly.of(readonly),EditorView.editable.of(!readonly)]),EditorView.theme({
   '&':{height:'100%',fontSize:'13px'},
   '.cm-scroller':{fontFamily:'"JetBrains Mono", monospace',lineHeight:'1.8'},
   '.cm-content':{padding:'20px 0'},
   '.cm-gutters':{backgroundColor:'transparent',color:'var(--muted)',borderRight:'1px solid var(--border)'},
   '.cm-activeLine':{backgroundColor:'color-mix(in srgb,var(--hover) 35%,transparent)'},
   '.cm-activeLineGutter':{backgroundColor:'var(--hover)'},
   '.cm-cursor':{borderLeftColor:'var(--text)'},
   '.cm-selectionBackground':{backgroundColor:'var(--selection-inactive)'},
   '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground':{backgroundColor:'var(--selection)'},
   '.cm-content ::selection, .cm-content::selection':{color:'var(--text)'},
   '.cm-panels':{backgroundColor:'var(--panel)',color:'var(--text)'},
   '.cm-search input':{color:'var(--text)'}
  }),EditorView.updateListener.of(update=>{
   const changed=update.transactions.some(editorTextChanged)
   if(changed){diagnosticSummary='';generalDiagramError=false;cancelOutline();if(!update.docChanged)lastOutlineDoc=undefined;if(!applying&&!sessionAtMount)onchange(editorText(update.state))}
   publishFormat(update.state)
   if(changed||update.selectionSet){publishSelection(update.state);publishSession()}
   if(changed||update.selectionSet||update.startState.field(csvLineEndings,false)!==update.state.field(csvLineEndings,false))publishStatus(update.state)
   if(changed||syntaxTree(update.startState)!==syntaxTree(update.state))publishOutline()
   if(update.geometryChanged||update.viewportChanged){publishVisibleLine();restoreSessionPosition()}
  }),EditorView.domEventHandlers({paste,drop,copy:event=>clipboard(event),cut:event=>clipboard(event,true),keydown:()=>{plainPaste=false},blur:()=>{plainPaste=false},scroll:()=>{const el=view!.scrollDOM;onscroll?.(el.scrollTop/Math.max(1,el.scrollHeight-el.clientHeight));publishVisibleLine();publishSession()},compositionstart:()=>{cancelOutline()},compositionend:()=>{queueMicrotask(publishOutline)}})]
  if(sessionAtMount&&dispatch)dispatch([sessionAtMount.state.update({effects:sessionAtMount.ui.reconfigure(extensions)})])
  view=new EditorView({parent:host,state:sessionAtMount?.state??EditorState.create({doc:textDocument?.doc??text,extensions}),...(sessionAtMount&&dispatch?{dispatchTransactions:dispatch}:{})})
  if(sessionAtMount)sessionAtMount.receive=transactions=>view?.update(transactions)
  pendingPosition=initialPosition
  if(pendingPosition?.selection){
   const clamp=(value:number)=>{
    const doc=view!.state.doc;let offset=Math.max(0,Math.min(value,doc.length))
    if(offset>0&&offset<doc.length&&/[\uD800-\uDBFF]/.test(doc.sliceString(offset-1,offset))&&/[\uDC00-\uDFFF]/.test(doc.sliceString(offset,offset+1)))offset--
    return offset
   }
   view.dispatch({selection:EditorSelection.range(clamp(pendingPosition.selection.anchor),clamp(pendingPosition.selection.head)),annotations:Transaction.addToHistory.of(false)})
  }
  restoreSessionPosition()
  const plain=()=>{plainPaste=!!view?.hasFocus}
  window.addEventListener('freya-paste-plain',plain)
  publishFormat(view.state);publishSelection(view.state);publishStatus(view.state);publishOutline();publishVisibleLine();publishSession()
  return()=>{cancelOutline();window.removeEventListener('freya-paste-plain',plain);if(sessionAtMount){sessionAtMount.receive=undefined;dispatch?.([sessionAtMount.state.update({effects:sessionAtMount.ui.reconfigure([])})])}view?.destroy();view=undefined}
 })
 $effect(()=>{commands;if(view)view.dispatch({effects:applicationKeys.reconfigure(applicationKeymap())})})
 $effect(()=>{const enabled=outlineEnabled;cancelOutline();lastOutlineTree=undefined;lastOutlineDoc=undefined;lastVisibleLine=-1;if(view)view.dispatch({effects:outlinePadding.reconfigure(enabled?[scrollPastEnd(),EditorView.theme({'.cm-scroller':{paddingBottom:'1lh'}})]:[])});publishOutline();if(enabled)publishVisibleLine()})
 $effect(()=>{const name=label;if(view)view.dispatch({effects:accessibility.reconfigure(EditorView.contentAttributes.of({'aria-label':name,tabindex:'0'}))})})
 $effect(()=>{const locked=readonly;if(view)view.dispatch({effects:permission.reconfigure([EditorState.readOnly.of(locked),EditorView.editable.of(!locked)])})})
 $effect(()=>{const value=text;if(view&&!mountedSession&&value!==editorText(view.state)){applying=true;view.dispatch(view.state.field(csvLineEndings,false)?replaceCsvText(view.state,0,view.state.doc.length,value):{changes:{from:0,to:view.state.doc.length,insert:value}});applying=false}})
 $effect(()=>{const extensions=editorIndentation(editing);if(view)view.dispatch({effects:indentation.reconfigure(extensions)})})
 $effect(()=>{const delimiter=csvDelimiter,header=csvHeader,colors=csvColors;if(view&&kind==='csv-text')view.dispatch({effects:csvDisplay.reconfigure(csvExtensions(delimiter,header,colors))})})
 $effect(()=>{const wrap=wrapLines,spaces=showWhitespace;if(view)view.dispatch({effects:textDisplay.reconfigure(displayExtensions(wrap,spaces))})})
</script>
{#if kind==='markdown'||kind==='mermaid'}<span class:sr-only={!generalDiagramError} class="diagram-editor-notice" role="status" aria-label="Diagnósticos de diagramas" aria-live="polite">{diagnosticSummary}</span>{/if}
<div class="code-editor" class:csv-column-editor={kind==='csv-text'} bind:this={host} aria-label="Editor de texto"></div>
{#if showStatus&&position}<EditorStatus {position} {csvPosition} {ending} {kind} {readonly} indent={editing?.indent??2} onending={changeEnding}/>{/if}

<style>
 .diagram-editor-notice:not(.sr-only){padding:6px 10px;font-size:12px;background:var(--panel);color:var(--text);border-bottom:1px solid var(--border)}
 .code-editor{--diagram-error-bg:var(--danger-tint);--diagram-error-ink:var(--danger)}
 .code-editor :global(.cm-foldPlaceholder){color:var(--text);background:var(--hover);border-color:var(--border)}
 .code-editor :global(.cm-foldGutter){color:var(--text)}
 :global(.dark) .code-editor{--diagram-error-bg:var(--danger-tint);--diagram-error-ink:var(--danger)}
 .csv-column-editor{--csv-column-1:#1d4ed8;--csv-column-2:#92400e;--csv-column-3:#166534;--csv-column-4:#7e22ce;--csv-column-5:#be123c;--csv-column-6:#115e59;--csv-column-tint:8%}
 :global(.dark) .csv-column-editor{--csv-column-1:#93c5fd;--csv-column-2:#fbbf24;--csv-column-3:#4ade80;--csv-column-4:#d8b4fe;--csv-column-5:#fda4af;--csv-column-6:#5eead4;--csv-column-tint:14%}
 .csv-column-editor :global(.csv-column-1){color:var(--csv-column-1)}
 .csv-column-editor :global(.csv-column-2){color:var(--csv-column-2)}
 .csv-column-editor :global(.csv-column-3){color:var(--csv-column-3)}
 .csv-column-editor :global(.csv-column-4){color:var(--csv-column-4)}
 .csv-column-editor :global(.csv-column-5){color:var(--csv-column-5)}
 .csv-column-editor :global(.csv-column-6){color:var(--csv-column-6)}
 .csv-column-editor :global(.csv-column-muted){color:var(--muted)}
 .csv-column-editor :global(.csv-current-column){background:color-mix(in srgb,var(--accent) var(--csv-column-tint),transparent)}
 .csv-column-editor :global(.csv-header-line){font-weight:500}
 @media(forced-colors:active){
  .code-editor{--selection:Highlight;--selection-inactive:Highlight}
  .code-editor :global(.cm-activeLine){background-color:transparent}
  .code-editor :global(.cm-matchingBracket){outline:1px solid Highlight}
  .code-editor :global(.cm-selectionBackground){forced-color-adjust:none}
  .code-editor :global(.cm-content ::selection),.code-editor :global(.cm-content::selection){color:HighlightText}
 }
</style>

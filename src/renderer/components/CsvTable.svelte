<script lang="ts">
 import {controlHint} from '../lib/control-hint'
 import {csvAnalysisViews,csvAnalysisQueryReady,type CsvEmptyIntent} from '../lib/csv-analysis-view'
 import type {AnalysisSection,AnalysisStatistics} from '../lib/workspace-tabs'
 import {csvShortcuts,matchCsvShortcut,formatCsvShortcut} from '../../shared/csv-shortcuts'
 import {formatApplicationShortcut} from '../../shared/application'
 import {inferFillSeries} from '../../shared/fill-series'
 import Icon from './Icon.svelte'
 import ContextMenu from './ContextMenu.svelte'
 import {t,plural,formatNumber,getUILanguage} from '../lib/i18n.svelte'
 import {createTable,tableFeatures} from '@tanstack/svelte-table'
 import {createVirtualizer,observeElementOffset} from '@tanstack/svelte-virtual'
 import {scrollScale,scrollHeight,toLogical,toPhysical,rowTop} from '../lib/virtual-scroll'
 import {get} from 'svelte/store'
 import {untrack,tick,onDestroy,onMount} from 'svelte'
 import type {Snippet} from 'svelte'
 import CsvCommands,{type CsvCommand} from './CsvCommands.svelte'
 import CsvRangePreview from './CsvRangePreview.svelte'
 import CsvTransform from './CsvTransform.svelte'
 import CsvQueryTools from './CsvQueryTools.svelte'
 import CsvExtract from './CsvExtract.svelte'
 import SubsetPanel,{type SubsetIntent} from './SubsetPanel.svelte'
 import type {ProjectInfo,ProjectSourceView} from '../../shared/project'
 import type {ProjectRecipeView} from '../../shared/project-recipes'
 import {fidelityLabel} from '../../shared/operations'
 import {parse} from 'csv-parse/browser/esm/sync'
 import {SelectionSummary,type SummaryState} from '../lib/selection-summary'
 import {formatAnalysisNumber,type AnalysisNumberMode} from '../../shared/analysis-number-format'
 import type {DocumentInfo,TablePage,TableQuery,TableEdit,TableExport,TableStats,Encoding,TableFilter,TableSort,TableRange,TableRangeEdit,TableEmptyEdit,LargeViewState,LargeViewQuery} from '../../shared/types'
 import type {CalculateColumnEdit} from '../../shared/calculated-column'
 let {initialScroll,onsession,doc,numberMode='auto',externalChange=false,onanalysis,analysisHidden=false,onchange,onerror,onstatus,viewControls,project=null,sourceInfo,recipes=[],onexportsubset,commandTitle=(_id:string,label:string)=>label,commandShortcut=(_id:string)=>''}:{initialScroll?:{top:number;left:number};onsession?:(position:{scroll:{top:number;left:number}})=>void;doc:DocumentInfo;numberMode?:AnalysisNumberMode;externalChange?:boolean;onanalysis:(section?:AnalysisSection,statistics?:AnalysisStatistics)=>void;analysisHidden?:boolean;onchange:(doc:DocumentInfo)=>void;onerror:(message:string)=>void;onstatus:(status:string,documentId:string)=>void;viewControls?:Snippet;project?:ProjectInfo|null;sourceInfo?:ProjectSourceView;recipes?:ProjectRecipeView[];onexportsubset?:(recipe:ProjectRecipeView)=>void;commandTitle?:(id:string,label:string)=>string;commandShortcut?:(id:string)=>string}=$props()
 let showExtract=$state(false),extractButton=$state<HTMLButtonElement>()
 let subset=$state<SubsetIntent|null>(null),subsetPanel=$state<SubsetPanel>(),subsetButton=$state<HTMLButtonElement>(),subsetContext=''
 $effect(()=>{
  const key=project&&sourceInfo?JSON.stringify([project.path,project.id,sourceInfo.id]):''
  untrack(()=>{if(key===subsetContext)return;if(subsetContext&&subset)subsetDrafts.set(subsetContext,$state.snapshot(subset));subsetContext=key;subset=key?structuredClone(subsetDrafts.get(key)??null):null})
 })
 onDestroy(()=>{if(subsetContext&&subset)subsetDrafts.set(subsetContext,$state.snapshot(subset))})
 function closeSubset(){if(subsetContext)subsetDrafts.delete(subsetContext);subset=null;subsetButton?.focus()}
 export function closeSubsetThen(run:()=>void){withSubsetClosed(run)}
 function withSubsetClosed(run:()=>void){if(subset&&subsetPanel)subsetPanel.closeThen(run);else run()}
 export function openSubset(intent:SubsetIntent={}){
  if(!project||!sourceInfo)return
  const applied=large?{...$state.snapshot(largeView?.query??{}),offset:0,limit:200,requestId:0}:$state.snapshot(query())
  const next={draftId:crypto.randomUUID(),...intent,...!intent.blank&&!intent.recipeId&&!intent.baseRecipeId?{query:applied,ignoredSearch:[applied.search??'',...Object.values('filters' in applied?applied.filters??{}:{})].filter(Boolean)}:{}}
  withSubsetClosed(()=>{showExtract=false;showQuery=false;subset=next})
 }
 let showCommands=$state(false),commandsButton=$state<HTMLButtonElement>(),commandReturn:HTMLElement|null=null
 type TransformOperation=import('../../shared/types').TableTransformEdit['operation']|TableEmptyEdit['operation']|'calculate'
 let showTransform=$state(false),transformStart=$state<TransformOperation>(),calculationPosition=$state<number>(),emptyColumn=$state<number>(),emptyMarked=$state(false),transformReturn:HTMLElement|null=null
 // Las páginas grandes usan la vista aplicada; escribir en el buscador no inicia un recorrido.
 const large=$derived(!!doc.large)
 let largeView=$state<LargeViewState|null>(null),viewReady=$state(false),changingView=$state(false),viewAnnouncement=$state(''),viewGeneration=0
 let contentViewWaiting:{requestId:string;resolve:(view:LargeViewState|null)=>void}|undefined
 function settleContentView(next:LargeViewState|null){
  const waiting=contentViewWaiting
  if(waiting&&(!next||next.requestId!==waiting.requestId||next.status!=='running')){contentViewWaiting=undefined;waiting.resolve(next?.requestId===waiting.requestId?next:null)}
 }
 const viewRunning=$derived(largeView?.status==='running')
 let showGoto=$state(false),gotoValue=$state<number|null>(null),gotoError=$state(''),gotoInput=$state<HTMLInputElement>(),gotoButton=$state<HTMLButtonElement>()
 let bodyWidth=$state(0),announcement=$state(''),interpreting=$state(false)
 const delimiterLabel=$derived(doc.delimiter===','?t('project.source.comma'):doc.delimiter===';'?t('project.source.semicolon'):doc.delimiter==='\t'?t('project.source.tab'):doc.delimiter==='|'?t('project.source.pipe'):doc.delimiter)
 const formatSummary=$derived(`${t('csvText.encoding.'+doc.encoding)} · ${delimiterLabel} · ${t(doc.hasHeader?'csv.format.withHeader':'csv.format.withoutHeader')}`)
 let toolbar=$state<HTMLDivElement>(),toolbarWidth=$state(0),hiddenToolbarLabels=$state(0),cleanButton=$state<HTMLElement>()
 const paletteShortcut=$derived(commandTitle('edit.commandPalette','').replace(/^\s*·\s*/,'').replaceAll('+',' '))
 const paletteTitle=$derived(paletteShortcut?`${t('charts.toolbar.findAction')} · ${paletteShortcut}`:t('charts.toolbar.findAction'))
 $effect(()=>{
  const node=toolbar
  void toolbarWidth;void bodyWidth;void viewActive;void filterCount;void project;void large;void paletteShortcut;void analysisHidden
  t('charts.toolbar.filter');t('charts.toolbar.clean');t('charts.toolbar.structure');t('analysis.tab.open')
  let cancelled=false
  if(node&&toolbarWidth>0&&!analysisHidden)void(async()=>{
   await document.fonts.ready;if(cancelled)return
   hiddenToolbarLabels=0;await tick()
   for(let hidden=0;hidden<=3;hidden++){
    if(cancelled||!node.isConnected)return
    const style=getComputedStyle(node),gap=parseFloat(style.columnGap)||0
    const controls=Array.from(node.children).filter(child=>!child.classList.contains('spacer'))
    // El espaciador aporta un hueco más; se tolera medio píxel de redondeo.
    const needed=controls.reduce((width,child)=>width+child.getBoundingClientRect().width,0)+gap*controls.length
    const available=node.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)
    if(needed<=available+.5||hidden===3)return
    hiddenToolbarLabels=hidden+1;await tick()
   }
  })()
  return()=>{cancelled=true}
 })
 function analyze(section:AnalysisSection='info',statistics?:AnalysisStatistics){
  showQuery=false
  onanalysis(section,statistics)
 }
 const initialView=untrack(()=>csvAnalysisViews.get(doc.id)),initialQuery=initialView?.query
 let firstLoad=true,viewInitialization:Promise<void>=Promise.resolve()
 let reloadTimer:ReturnType<typeof setTimeout>|undefined
 let conditions=$state<TableFilter[]>(initialQuery?.conditions??[]),order=$state<TableSort[]>(initialQuery?.order??[]),filterMode=$state<'all'|'any'>(initialQuery?.filterMode??'all'),showQuery=$state(false),queryError=$state(''),filterError=$state(''),queryButton=$state<HTMLElement>()
 const subsetReason=$derived(!sourceInfo?t('subset.addSource'):project?.readonly?t('project.future',{version:project.version}):sourceInfo.status!=='verified'?t('subset.sourceUnavailable',{reason:t('project.source.status.'+sourceInfo.status)}):queryError?t('ui.reason.query'):'')
 const copyLocked=$derived(doc.readonly||interpreting||!!queryError)
 const locked=$derived(copyLocked||doc.locked)
 const readonlyReason=$derived(doc.projectSource==='protected'?'projectProtected':doc.projectSource==='closed'?'projectClosed':'readonly')
 const calculationDisabled=$derived(doc.projectSource?t('ui.reason.'+readonlyReason):large||doc.readonly?t('calculate.readonly'):doc.locked?t('ui.reason.reading'):externalChange?t('calculate.error.disk'):(doc.headers?.length??0)>=200?t('calculate.error.limitColumns'):locked?t('ui.reason.busy'):'')
 let search=$state(initialQuery?.search??''),filters=$state<Record<string,string>>(initialQuery?.filters??{}),sort=$state<TableQuery['sort']>(initialQuery?.sort),page=$state<TablePage>({rows:[],total:0,matched:0,revision:0,requestId:0,sample:false}),busy=$state(false),showFilters=$state(false),showReplace=$state(false)
 const activeOrder=$derived(order.length?order:sort?[sort]:[])
 const filterCount=$derived(large?(largeView?.query.conditions?.length??0)+(largeView?.query.search?1:0):Object.values(filters).filter(Boolean).length+conditions.length+(search?1:0))
 const viewActive=$derived(large?!!largeView&&largeView.status!=='invalidated':filterCount>0||activeOrder.length>0),gotoTotal=$derived(large?(doc.rowCount??page.total):page.matched)
 let selectedRows=$state<string[]>([]),selectedColumns=$state<number[]>(initialView?.columns??[]),selectionStats=$state<TableStats|null>(null)
 let rowStatsGeneration=0
 let searchInput=$state<HTMLInputElement>(),replaceInput=$state<HTMLInputElement>()
 let replaceFind=$state(''),replaceWith=$state(''),header=$state(true)
 let sortQueue:Promise<void>=Promise.resolve(),sortMounted=true,sortViewVersion=0,sortProfileRequest:{id:string;requestId:string}|undefined
 let sortingColumn=$state<number|null>(null)
 let scrollElement=$state<HTMLDivElement>(),pageOffset=$state(0),requestId=0
 let editing=$state<{rowId:string;column:number;value:string;atEnd?:boolean}|null>(null),editingHeader=$state<{index:number;value:string}|null>(null)
 type Cell={row:number;column:number}
 const initialRange=untrack(()=>initialView?.range?.revision===doc.revision?initialView.range:null)
 let selection=$state<{anchor:Cell;end:Cell;query:TableQuery;revision:number}|null>(initialRange?{anchor:{row:initialRange.top,column:initialRange.left},end:{row:initialRange.bottom,column:initialRange.right},query:initialRange.query,revision:initialRange.revision}:null),dragging=$state(false),pendingCell=$state<Cell|null>(null)
 let rangeDialog=$state<{edit:TableRangeEdit;typing?:boolean;cut?:boolean;documentScope?:boolean;column?:{name:string;rows:number;hidden?:number;title:string}}|null>(null),context=$state<{x:number;y:number;kind:'range'|'rows'|'columns';column?:number;headerColumn?:number;rowNumber?:number}|null>(null)
 let contextReturn:HTMLElement|null=null
 let cleanMenu=$state(false),columnCleanButton=$state<HTMLButtonElement>()
 const menuColumn=$derived(context?.kind==='columns'?context.column??context.headerColumn:undefined)
 const menuColumnLabel=(index:number)=>doc.headers?.[index]||t('csv.columnMenu.unnamed',{position:index+1})
 let dragPoint={x:0,y:0}
 const cellRange=$derived<TableRange|null>(selection?{top:Math.min(selection.anchor.row,selection.end.row),bottom:Math.max(selection.anchor.row,selection.end.row),left:Math.min(selection.anchor.column,selection.end.column),right:Math.max(selection.anchor.column,selection.end.column),query:selection.query,revision:selection.revision}:null)
 const rangeActions=$derived([['copy','Copiar rango'],['cut','Cortar rango…'],['paste','Pegar en rango…'],['fill','Rellenar rango…'],['fillDown',t('csv.shortcut.fillDown')],['series',t('csv.range.series.action')],['clear','Vaciar rango…'],['trim','Quitar espacios del rango…'],['upper','Mayúsculas en el rango…'],['lower','Minúsculas en el rango…'],['replace','Reemplazar en el rango…'],['transformations','Transformar documento…']] as const)
 let shortcutPlatform=$state('')
 onMount(()=>{let mounted=true;void window.freya.applicationShortcuts().then(value=>{if(mounted)shortcutPlatform=value.platform}).catch(()=>{});return()=>{mounted=false}})
 const rangeCellCount=$derived(cellRange?(cellRange.bottom-cellRange.top+1)*(cellRange.right-cellRange.left+1):0)
 let rangeSummary=$state<SummaryState>({status:'idle',cells:0}),summaryMenu=$state<{x:number;y:number}|null>(null),summaryButton=$state<HTMLButtonElement>()
 const summaryFields=['sum','average','min','max','numeric','cells'] as const
 const summaryNumber=(value:number,kind:'count'|'number'='number')=>formatAnalysisNumber(value,numberMode,getUILanguage(),kind)
 const summaryText=$derived(rangeSummary.result?(rangeSummary.result.numeric?[
  ...(['sum','average','min','max'] as const).map(key=>t('csv.selectionSummary.'+key,{value:summaryNumber(rangeSummary.result![key]!)})),
  t('csv.selectionSummary.numbers',{numeric:summaryNumber(rangeSummary.result.numeric,'count'),cells:summaryNumber(rangeSummary.result.cells,'count')}),
 ].join(' · '):plural('csv.status.cells',rangeSummary.result.cells)):'')
 const rangeCoordinator=new SelectionSummary({
  run:({id,range,revision,requestId,lane})=>window.freya.stats(id,null,[],{range,revision,requestId,lane}),
  cancel:(id,requestId)=>window.freya.cancelAnalysis(id,requestId),
  publish:state=>{rangeSummary=state;summaryMenu=null},
 })
 $effect(()=>{rangeCoordinator.set({id:doc.id,revision:doc.revision,range:cellRange?$state.snapshot(cellRange):null,dragging,large})})
 onDestroy(()=>rangeCoordinator.dispose())
 function showSummary(){if(!summaryButton)return;const rect=summaryButton.getBoundingClientRect();summaryMenu={x:rect.left,y:rect.top}}
 function closeSummary(restore:boolean){summaryMenu=null;if(restore)summaryButton?.focus()}
 async function copySummary(key:typeof summaryFields[number]){
  const value=rangeSummary.result?.[key];if(value===undefined||value===null)return
  const field=document.createElement('textarea')
  field.value=String(value);field.readOnly=true;field.tabIndex=-1
  field.style.cssText='position:fixed;left:-10000px;top:0'
  document.body.append(field)
  try{field.select();if(!document.execCommand('copy'))throw new Error();announcement=t('csv.selectionSummary.copied');closeSummary(true)}
  catch{onerror(t('csv.selectionSummary.copyError'))}
  finally{field.remove()}
 }

 const rangeEditable=$derived(!locked&&!busy&&!externalChange)
 const showRangeHint=$derived(rangeCellCount>=2&&rangeEditable)
 function rangeShortcut(action:string){const entry=csvShortcuts.find(entry=>entry.action===action);return entry?formatCsvShortcut(entry.action,shortcutPlatform,getUILanguage()):''}
 function rangeReason(action:string){
  if(doc.readonly)return t('ui.reason.'+readonlyReason)
  if(doc.locked&&action!=='copy')return t('ui.reason.reading')
  if(externalChange)return t('ui.reason.external')
  if((action==='copy'?copyLocked:locked)||busy)return t('ui.reason.busy')
  if(action==='series'&&(!cellRange||cellRange.left!==cellRange.right||cellRange.top===cellRange.bottom))return t('csv.range.series.selection')
  if(action==='fillDown'&&(!cellRange||cellRange.top===cellRange.bottom))return t('csv.range.fillDown.selection')
  return ''
 }
 // Columna sobre la que actúan las acciones de limpieza: la del menú ▾ de su cabecera o, desde la paleta, la única columna marcada.
 const targetColumn=$derived(context?.kind==='columns'&&context.column!==undefined?context.column:selectedColumns.length===1?selectedColumns[0]:undefined)
 const emptyTarget=$derived(context?.column??context?.headerColumn??(selectedColumns.length===1?selectedColumns[0]:undefined))
 const emptyReason=$derived(doc.projectSource==='protected'?t('empty.protected'):doc.projectSource==='closed'?t('ui.reason.projectClosed'):large?t('empty.large'):doc.readonly?t('empty.readonly'):doc.locked?t('ui.reason.reading'):externalChange?t('empty.error.disk'):locked||busy?t('ui.reason.busy'):'')
 const emptyLabel=(index:number)=>{const name=doc.headers?.[index]??'';return name&&(doc.headers??[]).filter(header=>header===name).length===1?name:t('empty.columnAt',{position:index+1,name:name||t('empty.unnamed')})}
 const emptyIntent=(action:CsvEmptyIntent['action'],target=emptyTarget,origin=context?contextReturn:commandsButton??null)=>{const column=action==='delete'?target??selectedColumns[0]:target;if(column!==undefined)return openEmpty({action,column,revision:doc.revision},action==='delete'&&target===undefined&&selectedColumns.length>1,origin)}
 const columnLabel=(index:number)=>doc.headers?.[index]||`Columna ${index+1}`
 // La intención de columna usa todas las filas del documento, sin cambiar la consulta de la vista. Reutiliza la previa y el deshacer del rango.
 const columnRange=(index:number):TableRange=>({top:0,bottom:Math.max((doc.rowCount??0)-1,0),left:index,right:index,query:{offset:0,limit:200,requestId:0},revision:doc.revision})
 function cleanColumn(operation:'upper'|'lower'|'trim',column=targetColumn,origin?:HTMLElement){
  if(column===undefined||locked||busy||!doc.rowCount)return
  if(origin)contextReturn=origin
  context=null;pendingCell=null;selection=null
  const titles={upper:'Mayúsculas',lower:'Minúsculas',trim:'Quitar espacios'}
  rangeDialog={edit:{type:'range',range:columnRange(column),operation,value:'',find:''},column:{name:columnLabel(column),rows:doc.rowCount,title:`${titles[operation]} en la columna «${columnLabel(column)}»`}}
 }
 async function filterColumn(){const column=targetColumn;if(column===undefined)return;context=null;if(large){await openLargeFilters(column);return}showFilters=true;get(columnsVirtual).scrollToIndex(column);await tick();document.querySelector<HTMLInputElement>(`[data-column-filter="${column}"]`)?.focus()}
 async function openLargeFilters(column?:number){
  if(!viewReady||changingView||interpreting)return
  showExtract=false;showQuery=false;filterError=''
  conditions=structuredClone($state.snapshot(largeView?.query.conditions??[]));filterMode=largeView?.query.filterMode??'all'
  if(column!==undefined&&!conditions.some(rule=>rule.column===column)&&conditions.length<20)conditions=[...conditions,{column,op:'contains',value:''}]
  await tick();showQuery=true
 }
 function columnStatistics(){if(targetColumn===undefined)return;selectedColumns=[targetColumn];context=null;analyze('statistics',{scope:'selected'})}
 const toolbarColumn=$derived(selection?.end.column)
 const toolbarCleanLabel=(action:'fill'|'delete'|'duplicates'|'trim'|'upper'|'lower',column:number|undefined)=>t(`charts.toolbar.column.${action}${column===undefined?'':'Named'}`,column===undefined?{}:{column:emptyLabel(column)})
 function emptyCommand(action:'fill'|'delete',column:number|undefined,fromToolbar=false):CsvCommand{
  const marked=action==='delete'&&!fromToolbar&&selectedColumns.length>0
  const missing=column===undefined&&!marked
  return{id:action==='fill'?'emptyFill':'emptyDelete',label:fromToolbar?toolbarCleanLabel(action,column):t(action==='fill'?'empty.fillColumn':'empty.deleteColumn'),detail:t(action==='fill'?'empty.command.fill':'empty.command.delete'),disabled:missing||!!emptyReason,disabledReason:emptyReason||(missing?t(fromToolbar?'charts.toolbar.columnRequired':'empty.columnRequired'):undefined),run:()=>fromToolbar?emptyIntent(action,column,cleanButton):emptyIntent(action)}
 }
 function columnTextCommand(operation:'upper'|'lower'|'trim',column:number|undefined,fromToolbar=false):CsvCommand{
  const names={upper:'Mayúsculas en la columna…',lower:'Minúsculas en la columna…',trim:'Quitar espacios en la columna…'}
  return{id:'column-'+operation,label:fromToolbar?toolbarCleanLabel(operation,column):names[operation],detail:t('charts.toolbar.column.'+operation+'Help'),disabled:locked||busy||!doc.rowCount||column===undefined,disabledReason:fromToolbar&&column===undefined&&!locked&&!busy?t('charts.toolbar.columnRequired'):undefined,run:()=>cleanColumn(operation,column,fromToolbar?cleanButton:undefined)}
 }
 function columnDuplicatesCommand(column:number|undefined,fromToolbar=false):CsvCommand{
  return{id:'columnDuplicates',label:fromToolbar?toolbarCleanLabel('duplicates',column):'Quitar filas duplicadas de la columna…',detail:t('charts.toolbar.column.duplicatesHelp'),disabled:locked||column===undefined,disabledReason:fromToolbar&&column===undefined&&!locked&&!busy?t('charts.toolbar.columnRequired'):undefined,run:()=>{if(fromToolbar){transformReturn=cleanButton??null;openTransform('deduplicate',column)}else{if(column!==undefined)selectedColumns=[column];openTransform('deduplicate',column)}}}
 }
 const toolbarCleanCommands=$derived([emptyCommand('fill',toolbarColumn,true),emptyCommand('delete',toolbarColumn,true),columnDuplicatesCommand(toolbarColumn,true),...(['trim','upper','lower']as const).map(operation=>columnTextCommand(operation,toolbarColumn,true))])
 const markedRowsReason=$derived(!locked&&!busy&&!selectedRows.length?t('csv.context.markRows'):undefined)
 const singleRowReason=$derived(!locked&&!busy&&selectedRows.length!==1?markedRowsReason??t('csv.context.markOneRow'):undefined)
 const exportKeywords='exportar extraer guardar como archivo export extract csv conjunto subset'
 const exportSubsetCommands=$derived.by<CsvCommand[]>(()=>{
  if(!project)return[]
  if(!recipes.length)return[{id:'exportSubset:none',label:t('project.export.action'),detail:t('project.export.commandHelp'),keywords:exportKeywords,disabled:true,disabledReason:t('project.export.noRecipes'),run:()=>{}}]
  if(!onexportsubset)return[]
  return recipes.map(recipe=>{
   const status=recipe.sourceStatus??(sourceInfo?.id===recipe.rootSourceId?sourceInfo.status:undefined)
   const reason=project!.readonly?t('project.future',{version:project!.version}):status&&status!=='verified'?recipe.reason??t('subset.sourceUnavailable',{reason:t('project.source.status.'+status)}):!recipe.executable?recipe.reason??t('subset.unknown'):''
   return{id:'exportSubset:'+recipe.id,label:t('project.export.command',{name:recipe.name}),detail:t('project.export.commandHelp'),keywords:exportKeywords,disabled:!!reason,disabledReason:reason||undefined,run:()=>withSubsetClosed(()=>onexportsubset?.(recipe))}
  })
 })
 const commands=$derived<CsvCommand[]>([
  {id:'goToRow',label:'Ir a la fila…',detail:commandTitle('go.row','Salta a una fila por su número'),disabled:!gotoTotal,run:openGoto},
  {id:'search',label:'Buscar en tabla',detail:large?'Buscar en el archivo completo con Enter · Ctrl/⌘ + F':'Filtra filas · Ctrl/⌘ + F',disabled:large&&!viewReady,run:()=>{searchInput?.focus();searchInput?.select()}},
  {id:'viewDocument',label:'Ver en el documento completo',detail:'Quita la búsqueda y enfoca la fila original · Ctrl/⌘ + Mayús + G',disabled:!large||!viewActive||selectedRows.length!==1,run:()=>revealRow(Number(selectedRows[0]))},
  {id:'replaceDocument',label:'Reemplazar en documento…',detail:doc.projectSource?t('ui.reason.'+readonlyReason):'Documento completo, incluidas filas ocultas · vista previa · Ctrl/⌘ + Mayús + F',disabled:doc.locked||large||!!doc.projectSource,run:focusReplace},
  {id:'filters',label:'Filtros por columna',detail:large?'Usa Filtrar: en archivos grandes cada filtro recorre el archivo':'Mostrar u ocultar filtros de texto en encabezados',disabled:large,run:()=>showFilters=!showFilters},
  {id:'query',label:large?'Filtrar archivo completo':'Consulta avanzada',detail:large?'Filtrar por texto, número, fecha o regex al pulsar Aplicar':'Filtrar por texto, número, fecha o regex; ordenar varias columnas · solo vista',disabled:large&&(!viewReady||changingView),run:()=>withSubsetClosed(()=>{if(large)void openLargeFilters();else showQuery=!showQuery})},
  {id:'extract',label:'Extraer filas a un archivo nuevo…',detail:'Filtra por condiciones y columnas el archivo grande y crea un archivo nuevo; el original no se modifica',disabled:!large,run:()=>withSubsetClosed(()=>{showQuery=false;showExtract=!showExtract})},
  ...project?[{id:'saveSubset',label:t('subset.saveAs'),detail:t('subset.saveAsHint'),keywords:'conjunto subconjunto muestra muestreo semilla subset sample dataset receta',disabled:!!subsetReason,disabledReason:subsetReason,run:()=>openSubset()},{id:'newSubset',label:t('subset.new'),detail:t('subset.newHint'),keywords:'conjunto subconjunto muestra muestreo semilla subset sample dataset receta',disabled:!!subsetReason,disabledReason:subsetReason,run:()=>openSubset({blank:true})}]:[],
  ...exportSubsetCommands,
  {id:'clearQuery',label:large?'Quitar búsqueda y filtros':'Quitar filtros y orden',detail:'Restaura la vista de todas las filas; no cambia el documento',disabled:large?!largeView:!search&&!Object.values(filters).some(Boolean)&&!sort&&!order.length&&!conditions.length,run:()=>{if(large)return clearView();sortViewVersion++;search='';filters={};sort=undefined;conditions=[];order=[];showQuery=false}},
  {id:'sql',label:'Análisis SQL y asistentes',detail:'Mostrar u ocultar agrupaciones, tablas dinámicas (pivot) y cruces de archivos con DuckDB',disabled:false,run:()=>analyze('sql')},
  {id:'statistics',label:'Estadísticas y exploración',detail:large?'Las estadísticas llegan en una fase posterior':'Mostrar u ocultar perfiles, frecuencias, valores faltantes, duplicados y correlación',disabled:large,run:()=>analyze('statistics')},
  {id:'charts',label:'Gráficos',detail:'Mostrar u ocultar histogramas, barras, líneas, dispersión, mapas de calor y cajas',disabled:false,run:()=>analyze('charts')},
  {id:'columnFilter',label:'Filtrar esta columna',detail:large?'Abre las condiciones con esta columna seleccionada':'Muestra los filtros por columna y lleva el foco al de esta columna',disabled:interpreting||targetColumn===undefined||large&&(!viewReady||changingView),run:filterColumn},
  {id:'columnStats',label:'Estadísticas de la columna',detail:'Abre el resumen con esta columna marcada: faltantes, únicos, duplicados y distribución',disabled:large||targetColumn===undefined,run:columnStatistics},
  {id:'emptyView',label:t('empty.viewColumn'),detail:t('empty.command.view'),disabled:emptyTarget===undefined||interpreting||large&&(!viewReady||changingView),disabledReason:emptyTarget===undefined?t('empty.columnRequired'):undefined,run:()=>emptyIntent('view')},
  emptyCommand('fill',emptyTarget),emptyCommand('delete',emptyTarget),
  ...(['upper','lower','trim']as const).map(operation=>columnTextCommand(operation,targetColumn)),
  columnDuplicatesCommand(targetColumn),
  {id:'transformations',label:'Transformar documento…',detail:'Asistente para dividir/combinar columnas, normalizar, eliminar duplicados, mover filas/columnas y fijar orden · vista previa · Ctrl/⌘ + Mayús + T',disabled:locked||(doc.headers?.length??0)>200,run:openTransform},
  {id:'calculate',label:t('calculate.action'),detail:calculationDisabled||t('calculate.actionHint'),disabled:!!calculationDisabled,disabledReason:calculationDisabled,run:()=>openCalculation(undefined,commandReturn?.isConnected?commandReturn:commandsButton??null)},
  {id:'insertRow',label:'Añadir fila',detail:'Después de la última fila marcada por número; sin marcas, al final del documento',disabled:locked,run:()=>edit({type:'insertRow',afterId:selectedRows.at(-1)})},
  {id:'insertRowBefore',label:'Insertar fila arriba',detail:'Antes de una única fila marcada, en el orden del documento',disabled:locked||selectedRows.length!==1,disabledReason:singleRowReason,run:()=>edit({type:'insertRow',beforeId:selectedRows[0]})},
  {id:'insertRowAfter',label:'Insertar fila abajo',detail:'Después de una única fila marcada, en el orden del documento',disabled:locked||selectedRows.length!==1,disabledReason:singleRowReason,run:()=>edit({type:'insertRow',afterId:selectedRows[0]})},
  {id:'insertColumnBefore',label:'Insertar columna a la izquierda',detail:'Antes de una única columna marcada',disabled:locked||selectedColumns.length!==1,run:()=>edit({type:'insertColumn',index:selectedColumns[0],name:`Columna ${(doc.headers?.length??0)+1}`})},
  {id:'insertColumnAfter',label:'Insertar columna a la derecha',detail:'Después de una única columna marcada',disabled:locked||selectedColumns.length!==1,run:()=>edit({type:'insertColumn',index:selectedColumns[0]+1,name:`Columna ${(doc.headers?.length??0)+1}`})},
  {id:'sortAscending',label:t('csv.columnMenu.sortAscending'),detail:t('csv.sort.help'),disabled:large||interpreting||selectedColumns.length!==1,run:()=>sortBy(selectedColumns[0],false,false)},
  {id:'sortDescending',label:t('csv.columnMenu.sortDescending'),detail:t('csv.sort.help'),disabled:large||interpreting||selectedColumns.length!==1,run:()=>sortBy(selectedColumns[0],false,true)},
  {id:'insertColumn',label:'Añadir columna',detail:'Al final del documento',disabled:locked,run:()=>edit({type:'insertColumn',index:doc.headers?.length??0,name:`Columna ${(doc.headers?.length??0)+1}`})},
  {id:'duplicateRows',label:'Duplicar filas seleccionadas',detail:'Necesita filas marcadas por su número; conserva las originales',disabled:locked||!selectedRows.length,disabledReason:markedRowsReason,run:()=>edit({type:'duplicateRows',ids:selectedRows})},
  {id:'duplicateColumn',label:'Duplicar columna seleccionada',detail:'Necesita una columna marcada; restablece filtros y orden al cambiar columnas',disabled:locked||selectedColumns.length!==1,run:()=>edit({type:'duplicateColumn',index:selectedColumns[0]})},
  {id:'deleteRows',label:'Eliminar filas seleccionadas',detail:'Necesita filas marcadas por su número · un paso de deshacer',disabled:locked||!selectedRows.length,disabledReason:markedRowsReason,run:()=>edit({type:'deleteRows',ids:selectedRows})},
  {id:'deleteColumn',label:'Eliminar columna seleccionada',detail:'Necesita una columna marcada · un paso de deshacer',disabled:locked||selectedColumns.length!==1,run:()=>edit({type:'deleteColumn',index:selectedColumns[0]})},
  ...([['trim','Quitar espacios al inicio y final'],['upper','Convertir a mayúsculas'],['lower','Convertir a minúsculas']] as const).map(([operation,label])=>({id:'rows-'+operation,label,detail:'Filas marcadas por número; columnas marcadas o todas',disabled:locked||!selectedRows.length,disabledReason:markedRowsReason,run:()=>edit({type:'transform',operation,rowIds:selectedRows,columns:selectedColumns.length?selectedColumns:(doc.headers??[]).map((_,i)=>i)})})),
  {id:'undo',label:'Deshacer edición CSV',detail:commandTitle('edit.undo','Un paso del historial compartido'),disabled:locked,run:()=>undoEdit()},
  {id:'redo',label:'Rehacer edición CSV',detail:commandTitle('edit.redo','Un paso del historial compartido'),disabled:locked,run:()=>undoEdit(true)},
  {id:'copyMarkdown',label:'Copiar como Markdown',detail:'Rango, filas marcadas o vista filtrada, según la selección',disabled:copyLocked||busy,run:copyMarkdown},
  ...rangeActions.filter(([action])=>action!=='transformations').map(([action,label])=>({id:action,label,detail:'Necesita un rango de celdas seleccionado en la vista',disabled:(action==='copy'?copyLocked||busy||externalChange:!rangeEditable)||!cellRange||!!rangeReason(action),disabledReason:rangeReason(action)||undefined,run:()=>rangeAction(action)})),
  {id:'rangeStatistics',label:t('analysis.tab.range'),detail:t('analysis.tab.rangeHelp'),disabled:large||!cellRange||busy||!!queryError,run:()=>analyze('statistics',{scope:'range'})},
  {id:'describe',label:t('describe.command'),detail:large?t('analysis.tab.large'):t('describe.commandHelp',{command:'describe'}),disabled:large,run:()=>analyze('statistics')},
  {id:'openAnalysis',label:t('analysis.tab.command'),detail:t('analysis.tab.search'),disabled:false,run:()=>analyze()}
 ])

 const rangeCommands=$derived([...rangeActions.map(([action])=>commands.find(command=>command.id===action)!),commands.find(command=>command.id==='rangeStatistics')!])
 function openCommands(){if(showTransform||rangeDialog)return;commandReturn=document.activeElement instanceof HTMLElement?document.activeElement:null;pendingCell=null;context=null;dragging=false;showCommands=true}
 async function closeCommands(){showCommands=false;await tick();if(commandReturn?.isConnected)commandReturn.focus();else commandsButton?.focus()}
 function commandDisabled(id:string){return commands.find(command=>command.id===id)?.disabled??true}
 async function executeCommand(command:CsvCommand|undefined){if(!command||command.disabled)return;const fromContext=!!context;pendingCell=null;try{const result=command.run();if(fromContext)closeContext();await result}catch(error){if(fromContext)closeContext();onerror(String(error))}}
 async function runCommand(id:string){await executeCommand(commands.find(command=>command.id===id))}
 async function chooseCommand(id:string){const command=commands.find(command=>command.id===id);if(!command||command.disabled)return;await closeCommands();await runCommand(id)}
 function inside(row:number,column:number){return !!cellRange&&row>=cellRange.top&&row<=cellRange.bottom&&column>=cellRange.left&&column<=cellRange.right}
 function selectCell(row:number,column:number,extend=false){
  if(queryError||page.revision!==doc.revision)return
  selectedRows=[];selectionStats=null;rowStatsGeneration++
  selection=extend&&selection?{...selection,end:{row,column}}:{anchor:{row,column},end:{row,column},query:$state.snapshot(pageQuery),revision:page.revision}
 }
 function beginSelection(event:PointerEvent,row:number,column:number){if(event.button!==0||(event.target as HTMLElement).tagName==='INPUT'||busy)return;event.preventDefault();selectCell(row,column,event.shiftKey);dragging=true;dragPoint={x:event.clientX,y:event.clientY};(event.currentTarget as HTMLElement).focus()}
 $effect(()=>{if(!dragging)return;const timer=setInterval(()=>{const grid=scrollElement;if(!grid)return;const rect=grid.getBoundingClientRect(),{x,y}=dragPoint;const dy=y>rect.bottom-24?32:y<rect.top+44?-32:0;if(rowScale>1&&dy)get(rowsVirtual).scrollToOffset((get(rowsVirtual).scrollOffset??0)+dy);grid.scrollBy({top:rowScale>1?0:dy,left:x>rect.right-24?32:x<rect.left+54?-32:0});const cell=document.elementFromPoint(Math.max(rect.left+54,Math.min(x,rect.right-8)),Math.max(rect.top+(showFilters?80:44),Math.min(y,rect.bottom-8)))?.closest<HTMLElement>('.csv-cell');if(cell&&selection)selection={...selection,end:{row:Number(cell.dataset.row),column:Number(cell.dataset.column)}}},50);return()=>clearInterval(timer)})
 $effect(()=>{const target=pendingCell;void page;void renderedRows;void $rowsVirtual.getVirtualItems();void $columnsVirtual.getVirtualItems();if(target&&!busy)void tick().then(()=>{if(busy||pendingCell!==target)return;const node=scrollElement?.querySelector<HTMLElement>(`.csv-cell[data-row="${target.row}"][data-column="${target.column}"]`);if(node){node.focus({preventScroll:true});if(document.activeElement===node)pendingCell=null}})})
 function focusCell(row:number,column:number,extend=false,align:'auto'|'none'='auto'){if(!page.matched){pendingCell=null;scrollElement?.focus({preventScroll:true});return}row=Math.max(0,Math.min(row,page.matched-1));column=Math.max(0,Math.min(column,(doc.headers?.length??1)-1));selectCell(row,column,extend);pendingCell={row,column};if(align==='auto')get(rowsVirtual).scrollToIndex(row,{align});get(columnsVirtual).scrollToIndex(column,{align:'auto'});if(row<pageOffset||row>=pageOffset+page.rows.length)void load(Math.floor(row/100)*100)}
 function openContext(x:number,y:number,kind:'range'|'rows'|'columns'='range',origin?:HTMLElement,column?:number,headerColumn?:number,rowNumber?:number){
  cleanMenu=false;pendingCell=null;contextReturn=origin??(document.activeElement instanceof HTMLElement?document.activeElement:null)
  const row=kind==='range'&&large&&cellRange?page.rows[cellRange.top-pageOffset]:undefined
  context={kind,column,headerColumn,rowNumber:rowNumber??(row?Number(row.id):undefined),x:Math.max(0,Math.min(x,window.innerWidth-270)),y:Math.max(0,Math.min(y,window.innerHeight-(kind==='columns'?590:370)))}
 }
 function structuralContext(event:MouseEvent|KeyboardEvent,kind:'rows'|'columns',item:string|number,rowNumber?:number){
  if(event.target instanceof HTMLElement&&event.target.classList.contains('column-filter'))return
  event.preventDefault();event.stopPropagation();if(queryError||page.revision!==doc.revision)return
  selection=null;context=null
  if(kind==='rows'){const id=String(item);if(large&&viewActive||!selectedRows.includes(id))selectRow(id,false)}else{const column=Number(item);if(!selectedColumns.includes(column))selectColumn(column,true)}
  const element=event.currentTarget as HTMLElement,origin=(event.target instanceof HTMLElement?event.target:element).closest<HTMLElement>('button,input')??element.querySelector<HTMLElement>('button,input')??element,rect=origin.getBoundingClientRect()
  openContext(event instanceof MouseEvent?event.clientX:rect.left,event instanceof MouseEvent?event.clientY:rect.bottom,kind,origin,undefined,kind==='columns'?Number(item):undefined,rowNumber)
 }

 // El mismo menú que el clic derecho de la cabecera, ahora con un botón visible. Actúa solo sobre su columna.
 function columnMenu(event:MouseEvent,index:number){
  event.stopPropagation();if(queryError||page.revision!==doc.revision)return
  if(context?.kind==='columns'&&context.column===index){closeContext();return}
  selection=null;context=null;if(!selectedColumns.includes(index))selectedColumns=[index];void stats()
  const origin=event.currentTarget as HTMLElement,rect=origin.getBoundingClientRect()
  openContext(rect.left,rect.bottom+4,'columns',origin,index)
 }
 function structuralKey(event:KeyboardEvent,kind:'rows'|'columns',item:string|number,rowNumber?:number){if(event.key==='ContextMenu'||event.key==='F10'&&event.shiftKey)structuralContext(event,kind,item,rowNumber)}
 $effect(()=>{if(!context)cleanMenu=false})
 const contextTitle=$derived(context?.kind==='rows'
  ?selectedRows.length===1?t('csv.context.row',{row:formatNumber(context.rowNumber??Number(selectedRows[0]))}):plural('csv.context.rows',selectedRows.length)
  :cellRange?cellRange.top===cellRange.bottom&&cellRange.left===cellRange.right
   ?t('csv.context.cell',{column:menuColumnLabel(cellRange.left),row:formatNumber(context?.rowNumber??cellRange.top+1)})
   :t(`csv.context.range.${cellRange.top===cellRange.bottom?'one':'other'}.${cellRange.left===cellRange.right?'one':'other'}`,{rows:formatNumber(cellRange.bottom-cellRange.top+1),columns:formatNumber(cellRange.right-cellRange.left+1)}) : '')
 function contextLabel(id:string){if(id==='fillDown')return t('csv.shortcut.fillDown');if(id==='series')return t('csv.range.series.action');return id==='duplicateRows'||id==='deleteRows'?plural('csv.context.'+id,selectedRows.length):t('csv.context.'+id)}
 function closeColumnContext(restoreFocus:boolean){if(restoreFocus)closeContext();else context=null}
 function closeCleanMenu(restoreFocus:boolean,all=false){if(all){context=null;return}cleanMenu=false;if(restoreFocus)columnCleanButton?.focus()}
 function closeContext(){const kind=context?.kind;cleanMenu=false;context=null;if(kind==='range'&&selection)focusCell(selection.end.row,selection.end.column,true);else if(contextReturn?.isConnected)contextReturn.focus();else commandsButton?.focus()}
 async function rangeAction(action:string){
  context=null;pendingCell=null
  const reason=rangeReason(action);if(reason){announcement=reason;onstatus(reason,doc.id);return}if(!cellRange)return
  const id=doc.id,range=$state.snapshot(cellRange)
  if(action==='fillDown'&&rangeCellCount<=10000){
   const error=await edit({type:'range',range,operation:'fillDown'})
   if(error===null){focusCell(range.bottom,range.right);announcement=t('csv.range.fillDown.applied',{count:formatNumber((range.bottom-range.top)*(range.right-range.left+1)),shortcut:formatApplicationShortcut('CommandOrControl+Z',shortcutPlatform)})}
   return
  }
  try{if(action==='copy'){await window.freya.tableCopy(id,{scope:'selection',range:$state.snapshot(cellRange)},'tsv');onstatus('Rango copiado',id);return}
   if(action==='paste'){preparePaste(await window.freya.tablePaste(doc.id,$state.snapshot(cellRange)));return}
   if(action==='series'){
    const cached=page.rows.slice(range.top-pageOffset,range.top-pageOffset+2)
    const rows=range.top>=pageOffset&&cached.length===2?cached:(await window.freya.tablePage(id,{...range.query,offset:range.top,limit:2,requestId:Date.now()})).rows
    if(doc.id!==id||doc.revision!==range.revision||!rangeEditable||JSON.stringify(cellRange)!==JSON.stringify(range))return
    rangeDialog={edit:{type:'range',range,operation:'series',...inferFillSeries(rows[0]?.cells[range.left]??'',rows[1]?.cells[range.left]??'')}};return
   }
   rangeDialog={edit:{type:'range',range,operation:(action==='cut'?'clear':action) as TableRangeEdit['operation'],value:'',find:''},cut:action==='cut'}
  }catch(error){onerror(action==='paste'?'No se pudo leer el portapapeles. Usa Ctrl/⌘ + V sobre la tabla.':String(error))}
 }
 function openTransform(start?:TransformOperation,column?:number,marked=false){if(locked)return;transformStart=start;emptyColumn=column;emptyMarked=marked;if((doc.headers?.length??0)>200&&!['fillEmpty','fillPrevious','deleteRowsWhere'].includes(start??'')){onerror('Estas transformaciones admiten hasta 200 columnas por documento.');return}context=null;pendingCell=null;showTransform=true}
 export async function openEmpty(intent:CsvEmptyIntent,marked=false,origin?:HTMLElement|null){
  const headers=JSON.stringify(doc.headers),id=doc.id
  if(intent.revision!==doc.revision||!Number.isInteger(intent.column)||intent.column<0||intent.column>=(doc.headers?.length??0))throw new Error(t('empty.error.changed'))
  await flushEditing()
  if(doc.id!==id||doc.revision!==intent.revision||JSON.stringify(doc.headers)!==headers)throw new Error(t('empty.error.changed'))
  if(intent.action==='view'){
   if(interpreting||large&&(!viewReady||changingView))throw new Error(t('ui.reason.busy'))
   context=null;pendingCell=null;selection=null;selectedRows=[];search='';filters={};sort=undefined;order=[];announcement=''
   const next:TableFilter[]=[{column:intent.column,op:'empty'}]
   if(large){if(!await startView({conditions:next,filterMode:'all'}))return}
   else applyQuery(next,[],'all')
   announcement=t('empty.viewApplied',{column:emptyLabel(intent.column)})
   await tick();searchInput?.focus();return
  }
  if(emptyReason)throw new Error(emptyReason)
  transformReturn=origin??(document.activeElement instanceof HTMLElement?document.activeElement:null)
  openTransform(intent.action==='fill'?'fillEmpty':'deleteRowsWhere',intent.column,marked)
 }
 function openCalculation(position:number|undefined,trigger:HTMLElement|null){
  if(calculationDisabled)return
  calculationPosition=position;transformReturn=trigger;announcement='';openTransform('calculate')
 }
 function openToolbarCalculation(event:MouseEvent&{currentTarget:HTMLButtonElement}){
  const menu=event.currentTarget.closest('details')
  menu?.removeAttribute('open');openCalculation(undefined,menu?.querySelector('summary')??null)
 }
 async function applyTransform(change:import('../../shared/types').TableTransformEdit|CalculateColumnEdit|TableEmptyEdit){const error=await edit(change);if(error===null){if(['moveRows','moveColumns','commitOrder'].includes(change.operation)){search='';filters={};sort=undefined;conditions=[];order=[];showQuery=false}selection=null;selectedRows=[];selectedColumns=[];selectionStats=null;await load(0);scrollElement?.scrollTo({top:0,left:0});if(change.operation==='calculate')announcement=t('calculate.progress.applied');else if(['fillEmpty','fillPrevious','deleteRowsWhere'].includes(change.operation))announcement=t('empty.progress.applied')}return error}
 function closeTransform(){showTransform=false;transformStart=undefined;calculationPosition=undefined;emptyColumn=undefined;emptyMarked=false;if(transformReturn){const trigger=transformReturn;transformReturn=null;void tick().then(()=>{if(trigger.isConnected)trigger.focus();else commandsButton?.focus()})}else if(selection)focusCell(selection.end.row,selection.end.column,true);else document.querySelector<HTMLElement>('[aria-label="Operaciones CSV"]')?.focus()}
 function preparePaste(text:string){if(!cellRange||locked)return;try{rangeDialog={edit:{type:'range',range:$state.snapshot(cellRange),operation:'paste',values:parse(text,{delimiter:'\t',relax_column_count:true,skip_empty_lines:false}) as string[][]}}}catch(error){onerror(String(error))}}
 async function applyRange(change:TableRangeEdit,cancelled:()=>boolean){const returnFocus=!rangeDialog?.documentScope&&!rangeDialog?.column;try{if(rangeDialog?.cut)await window.freya.tableCopy(doc.id,{scope:'selection',range:change.range},'tsv');if(cancelled())return 'Preparación del rango cancelada.';const error=await edit(change);if(error===null&&returnFocus)focusCell(change.range.bottom,change.range.right);if(error===null&&change.operation==='series')announcement=t('csv.range.series.applied',{count:formatNumber(change.range.bottom-change.range.top+1)});if(error===null&&change.operation==='fillDown')announcement=t('csv.range.fillDown.applied',{count:formatNumber((change.range.bottom-change.range.top)*(change.range.right-change.range.left+1)),shortcut:formatApplicationShortcut('CommandOrControl+Z',shortcutPlatform)});return error}catch(error){const message=String(error).replace(/^.*Error: /,'');onerror(message);return message}}
 function closeRangeDialog(){const documentScope=rangeDialog?.documentScope,fromColumn=!!rangeDialog?.column,origin=rangeDialog?.edit.range;rangeDialog=null;if(documentScope)void tick().then(()=>replaceInput?.focus());else if(selection)focusCell(selection.end.row,selection.end.column,true);else if(fromColumn)void tick().then(()=>{if(contextReturn?.isConnected)contextReturn.focus()});else if(origin)focusCell(origin.bottom,origin.right)}
 function gridKey(event:KeyboardEvent){
  const target=event.target as HTMLElement,command=event.metaKey||event.ctrlKey
  if(event.defaultPrevented)return
  if(target.tagName==='INPUT'||target.tagName==='TEXTAREA')return
  const shortcut=matchCsvShortcut(event)
  if(shortcut==='transformations'){event.preventDefault();void runCommand('transformations');return}
  if(command&&event.key.toLowerCase()==='z'){event.preventDefault();void runCommand(event.shiftKey?'redo':'undo');return}
  if(shortcut==='copy'&&(cellRange||selectedRows.length)){event.preventDefault();void(cellRange?rangeAction('copy'):copyCells());return}
  if(shortcut==='cut'&&cellRange){event.preventDefault();void rangeAction('cut');return}
  if(shortcut==='selectAll'&&page.matched){event.preventDefault();selectAllCells();return}
  const row=Number(target.closest<HTMLElement>('.csv-cell')?.dataset.row),column=Number(target.closest<HTMLElement>('.csv-cell')?.dataset.column)
  if(!Number.isInteger(row)||!Number.isInteger(column))return
  if(event.key==='ContextMenu'||event.key==='F10'&&event.shiftKey){event.preventDefault();event.stopPropagation();if(!inside(row,column))selectCell(row,column);const rect=target.getBoundingClientRect();openContext(rect.left,rect.bottom);return}
  if(['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Home','End','PageDown','PageUp'].includes(event.key)){event.preventDefault();let nextRow=row,nextColumn=column;if(event.key==='ArrowDown')nextRow++;if(event.key==='ArrowUp')nextRow--;if(event.key==='ArrowRight')nextColumn++;if(event.key==='ArrowLeft')nextColumn--;if(event.key==='PageDown')nextRow+=Math.max(1,Math.floor((scrollElement?.clientHeight??320)/32)-1);if(event.key==='PageUp')nextRow-=Math.max(1,Math.floor((scrollElement?.clientHeight??320)/32)-1);if(event.key==='Home'){nextColumn=0;if(command)nextRow=0}if(event.key==='End'){nextColumn=(doc.headers?.length??1)-1;if(command)nextRow=page.matched-1}focusCell(nextRow,nextColumn,event.shiftKey);return}
  if((shortcut==='clear'||shortcut==='fill'||shortcut==='fillDown')&&cellRange){event.preventDefault();void rangeAction(shortcut);return}
  if(shortcut==='type'){
   if(!rangeEditable){event.preventDefault();announcement=rangeReason('fill');onstatus(announcement,doc.id);return}
   const value=event.key==='Dead'?'':event.key
   // Leave the native dead-key composition pending while focus moves to the input.
   if(event.key!=='Dead')event.preventDefault()
   if(rangeCellCount>=2&&cellRange){pendingCell=null;rangeDialog={edit:{type:'range',range:$state.snapshot(cellRange),operation:'fill',value},typing:true}}
   else{const record=page.rows[row-pageOffset];if(record)editing={rowId:record.id,column,value,atEnd:true}}
   return
  }
  if(shortcut==='escape'){selection=null;context=null}

 }
 const features=tableFeatures({})
 const table=createTable({features,get columns(){return(doc.headers??[]).map((name,index)=>({id:String(index),header:name,accessorFn:(row:{id:string;cells:string[]})=>row.cells[index]}))},get data(){return page.rows},getRowId:row=>row.id})
 // Con más filas de las que caben en un elemento, la barra se escala (ver lib/virtual-scroll.ts): el virtualizador trabaja en píxeles lógicos y el DOM en físicos.
 let rowScale=$state(1),viewHeight=$state(0)
 const rowsVirtual=createVirtualizer<HTMLDivElement,HTMLDivElement>({count:0,getScrollElement:()=>scrollElement??null,estimateSize:()=>32,overscan:8,paddingStart:40,observeElementOffset:(instance,callback)=>observeElementOffset(instance,(offset,scrolling)=>callback(toLogical(offset,rowScale),scrolling)),scrollToFn:(offset,{adjustments=0,behavior},instance)=>instance.scrollElement?.scrollTo({top:toPhysical(offset+adjustments,rowScale),behavior})})
 // La biblioteca acota los desplazamientos con el alto físico del elemento (scrollHeight − clientHeight): con la barra escalada el máximo es el lógico.
 {const rows=get(rowsVirtual) as unknown as {getMaxScrollOffset:()=>number;getTotalSize:()=>number},physicalMax=rows.getMaxScrollOffset;rows.getMaxScrollOffset=()=>rowScale>1?Math.max(rows.getTotalSize()-(scrollElement?.clientHeight??0),0):physicalMax()}
 const columnsVirtual=createVirtualizer<HTMLDivElement,HTMLDivElement>({horizontal:true,count:0,getScrollElement:()=>scrollElement??null,estimateSize:()=>180,overscan:2,paddingStart:52})
 const rowMap=$derived(new Map(table.getRowModel().rows.map(row=>[row.original.id,row.original])))
 const renderedRows=$derived(page.rows.map(row=>rowMap.get(row.id)!).filter(Boolean))
 $effect(()=>{const count=page.matched,padding=showFilters?76:40,columns=doc.headers?.length??0;get(rowsVirtual).setOptions({count,paddingStart:padding});get(columnsVirtual).setOptions({count:columns})})
 // Si cambia la escala (otro número de filas, otra altura del visor) se conserva la posición lógica, no la física. Excepto al final: el navegador ya recortó `scrollTop`
 // al nuevo máximo y la posición lógica, calculada con la escala anterior, lo dejaría decenas de filas antes (el cociente de escalas no es 1).
 $effect(()=>{const total=$rowsVirtual.getTotalSize(),next=scrollScale(total,viewHeight);untrack(()=>{if(next===rowScale)return;const element=scrollElement,logical=get(rowsVirtual).scrollOffset??0;rowScale=next;if(!element)return;const end=scrollHeight(total)-element.clientHeight;element.scrollTo({top:end>0&&element.scrollTop>=end-1?end:toPhysical(logical,next)})})})
 // Con la barra escalada, una muesca de la rueda mueve filas reales (no `escala` veces más) y la barra se usa para los saltos grandes.
 function wheelRows(node:HTMLElement){const onwheel=(event:WheelEvent)=>{if(rowScale<=1||event.ctrlKey||Math.abs(event.deltaX)>Math.abs(event.deltaY))return;event.preventDefault();const lines=event.deltaMode===1?32:event.deltaMode===2?node.clientHeight:1,rows=get(rowsVirtual);rows.scrollToOffset((rows.scrollOffset??0)+event.deltaY*lines)};node.addEventListener('wheel',onwheel,{passive:false});return{destroy:()=>node.removeEventListener('wheel',onwheel)}}
 let pageQuery=$state<TableQuery>({offset:0,limit:200,requestId:0})
 let pendingSessionScroll=untrack(()=>initialScroll)
 export function sessionPosition(){return scrollElement?{scroll:{top:Math.max(0,scrollElement.scrollTop),left:Math.max(0,scrollElement.scrollLeft)}}:undefined}
 function sessionScrolled(){if(!pendingSessionScroll){const position=sessionPosition();if(position)onsession?.(position)}}
 $effect(()=>{
  page.rows.length;busy;viewHeight
  if(pendingSessionScroll&&!busy&&scrollElement&&viewHeight>0&&page.rows.length){const saved=pendingSessionScroll;void tick().then(()=>{if(pendingSessionScroll!==saved||!scrollElement)return;pendingSessionScroll=undefined;scrollElement.scrollTo(saved);sessionScrolled()})}
 })
 const cleanViewMeta=$derived({matched:page.matched,revision:page.revision,requestId:page.requestId,sample:page.sample,query:pageQuery})
 const cleanColumnContext=$derived(rangeDialog?.column?{...rangeDialog.column,hidden:rangeDialog.edit.range.revision===doc.revision&&csvAnalysisQueryReady(doc,query(),cleanViewMeta)?Math.max(rangeDialog.column.rows-page.matched,0):undefined}:undefined)
 const appliedSearch=$derived((large?largeView?.query.search??'':pageQuery.search??'').toLocaleLowerCase())
 const activeViewId=$derived(largeView&&largeView.status!=='invalidated'?largeView.requestId:undefined)
 const viewText=$derived(largeView?describeView(largeView):'')
 const number=(value:number)=>value.toLocaleString()
 function describeView(view:LargeViewState){
  const found=`${number(view.matched)} ${view.matched===1?'coincidencia':'coincidencias'}`,percent=Math.floor(view.fraction*100),seconds=(view.elapsedMs/1000).toFixed(1)
  if(view.status==='running')return `Buscando… ${percent} % · ${found} · ${seconds} s`
  if(view.status==='complete')return view.matched?`${found} de ${number(view.total)} filas · ${seconds} s`:`Sin coincidencias en ${number(view.total)} filas`
  if(view.status==='cancelled')return `Búsqueda cancelada: ${found} en ${number(view.scanned)} filas examinadas (${percent} %). No se examinó todo el archivo. Resultado parcial.`
  if(view.status==='limit')return `Se detuvo al llegar a ${view.limitReason==='memory'?'128 MiB de coincidencias':found}. Refina la búsqueda o usa Extraer… Resultado parcial.`
  if(view.status==='invalidated')return 'El archivo cambió desde la búsqueda. Vuelve a abrir el archivo antes de buscar otra vez.'
  return `Búsqueda detenida: ${view.error??'No se pudo completar.'} Resultado parcial.`
 }
 function receiveView(next:LargeViewState){
  if(next.revision!==doc.revision){settleContentView(null);return}
  const previous=largeView
  if(previous?.requestId===next.requestId&&(next.elapsedMs<previous.elapsedMs||previous.status!=='running'&&next.status==='running'))return
  largeView=next
  settleContentView(next)
  if(previous?.requestId!==next.requestId||previous.status!==next.status)viewAnnouncement=next.status==='running'?'Buscando en el archivo completo.':describeView(next)
  onstatus(`${describeView(next)} · archivo grande · búsqueda`,doc.id)
  if(next.status==='invalidated')page={...page,rows:[],matched:0}
 }
 function resetViewPosition(){rowStatsGeneration++;selectedRows=[];selectionStats=null;selection=null;context=null;rangeDialog=null;pendingCell=null;dragging=false;scrollElement?.scrollTo({top:0})}
 const hasViewPage=(view:LargeViewState)=>view.status!=='invalidated'&&(view.status!=='running'||view.matched>=200)
 function query(offset=0):TableQuery{return large?{viewId:activeViewId,offset,limit:200,requestId}:{search,conditions:$state.snapshot(conditions),filterMode,order:order.length?$state.snapshot(order):undefined,filters:$state.snapshot(filters),sort:sort?$state.snapshot(sort):undefined,offset,limit:200,requestId}}
 $effect(()=>{
  const id=doc.id,currentQuery=query(),viewMeta={matched:page.matched,revision:page.revision,requestId:page.requestId,sample:page.sample,query:$state.snapshot(pageQuery)}
  const snapshot={query:currentQuery,queryValid:!queryError&&!interpreting&&csvAnalysisQueryReady(doc,currentQuery,viewMeta),columns:$state.snapshot(selectedColumns),range:cellRange?$state.snapshot(cellRange):null,viewMeta}
  untrack(()=>csvAnalysisViews.set(id,snapshot))
 })
 async function load(offset=0){
  if(large&&(!viewReady||largeView?.status==='invalidated'))return
  const id=doc.id,revision=doc.revision,q={...query(offset),requestId:++requestId};busy=true
  try{
   const result=await window.freya.tablePage(id,q)
   if(result.requestId!==requestId||doc.id!==id||doc.revision!==revision||large&&q.viewId!==activeViewId)return
   queryError='';pageOffset=offset;page=result;pageQuery=q
   if(result.view){if(result.view.status!=='running'||result.view.status!==largeView?.status)receiveView(result.view)}
   else onstatus(plural('csv.status.rows',result.total,{matched:formatNumber(result.matched)})+(result.large?' · archivo grande':result.sample?' · muestra':''),id)
  }catch(error){if(q.requestId===requestId){queryError=String(error).replace(/^.*Error: /,'');onerror(queryError);if(large&&q.viewId){const next=await window.freya.tableViewState(id).catch(()=>null);if(q.requestId===requestId&&next?.requestId===q.viewId)receiveView(next)}}}finally{if(q.requestId===requestId)busy=false}
 }
 $effect(()=>{
  if(large)return
  const signature=JSON.stringify([doc.id,doc.revision,search,filters,sort,conditions,filterMode,order]);void signature
  if(firstLoad)firstLoad=false;else untrack(resetViewPosition)
  const timer=setTimeout(()=>void load(0),150);reloadTimer=timer
  return()=>clearTimeout(timer)
 })
 $effect(()=>{
  const id=doc.id,revision=doc.revision;if(!large)return
  const generation=++viewGeneration;requestId++;let alive=true
  untrack(()=>{viewReady=false;largeView=null;search='';showFilters=false;queryError='';busy=false;changingView=false;resetViewPosition();page={rows:[],total:doc.rowCount??0,matched:0,revision,requestId,sample:false,large:true}})
  viewInitialization=window.freya.tableViewState(id).then(async next=>{
   if(!alive||generation!==viewGeneration)return
   if(next){receiveView(next);search=next.query.search??''}
   viewReady=true
   if(!next||next.status!=='invalidated'&&hasViewPage(next))await load(0)
  }).catch(error=>{if(alive&&generation===viewGeneration){viewReady=true;queryError=String(error).replace(/^.*Error: /,'');onerror(queryError)}})
  return()=>{alive=false}
 })
 $effect(()=>{
  const key=largeView?.requestId,running=viewRunning;if(!large||!key||!running||!viewReady)return
  let alive=true,polling=false
  const timer=setInterval(async()=>{
   if(!alive||polling||changingView||busy)return
   const generation=viewGeneration,previous=largeView;polling=true
   try{
    const next=await window.freya.tableViewState(doc.id)
    if(!alive||generation!==viewGeneration||next?.requestId!==key)return
    receiveView(next)
    if(next.status!=='invalidated'&&hasViewPage(next)&&(next.matched!==previous?.matched||next.status!==previous?.status||!page.rows.length))await load(pageOffset)
   }catch(error){if(alive&&generation===viewGeneration&&largeView){queryError=String(error).replace(/^.*Error: /,'');receiveView({...largeView,status:'error',error:queryError});onerror(queryError)}}finally{polling=false}
  },250)
  return()=>{alive=false;clearInterval(timer)}
 })
 $effect(()=>{const items=$rowsVirtual.getVirtualItems(),first=items[0]?.index??0,last=items.at(-1)?.index??0;if(items.length&&!busy&&(!large||viewReady&&(!largeView||hasViewPage(largeView)))&&(first<pageOffset||last>=pageOffset+page.rows.length))untrack(()=>void load(Math.floor(first/100)*100))})
 onDestroy(()=>{rowStatsGeneration++;settleContentView(null);requestId++;viewGeneration++;sortMounted=false;if(sortProfileRequest)void window.freya.cancelAnalysis(sortProfileRequest.id,sortProfileRequest.requestId).catch(()=>{})}) // Switching tabs preserves the backend job; closing the document releases it there.
 async function startView(nextQuery:LargeViewQuery={search:search||undefined,conditions:$state.snapshot(largeView?.query.conditions),filterMode:largeView?.query.filterMode},fromFilters=false){
  if(!large||!viewReady||changingView||interpreting)return false
  if(!nextQuery.search&&!nextQuery.conditions?.length){const cleared=await clearView();if(cleared)showQuery=false;return cleared}
  const generation=++viewGeneration,revision=doc.revision;requestId++;busy=false;changingView=true;viewAnnouncement=''
  try{
   const next=await window.freya.tableViewStart(doc.id,{requestId:crypto.randomUUID(),revision,...nextQuery})
   if(generation!==viewGeneration)return false
   queryError='';filterError='';if(fromFilters)showQuery=false;resetViewPosition();pageOffset=0;page={...page,rows:[],matched:0};receiveView(next)
   if(next.status!=='invalidated'&&hasViewPage(next))await load(0)
   await tick();if(fromFilters)queryButton?.focus();else searchInput?.focus()
   return next.status!=='error'&&next.status!=='invalidated'
  }catch(error){if(generation===viewGeneration){const message=String(error).replace(/^.*Error: /,'');if(fromFilters)filterError=message;else{queryError=message;onerror(queryError)}}}finally{if(generation===viewGeneration)changingView=false}
  return false
 }
 async function cancelView(){
  const current=largeView;if(!current||!viewRunning||changingView)return
  const generation=++viewGeneration;changingView=true
  try{const next=await window.freya.tableViewCancel(doc.id,current.requestId);if(generation!==viewGeneration)return;if(next){receiveView(next);await load(pageOffset)}await tick();searchInput?.focus()}
  catch(error){if(generation===viewGeneration)onerror(String(error))}finally{if(generation===viewGeneration)changingView=false}
 }
 async function clearView(restoreFocus=true){
  if(changingView)return false
  settleContentView(null)
  const generation=++viewGeneration;requestId++;busy=false;changingView=true
  try{await window.freya.tableViewClear(doc.id);if(generation!==viewGeneration)return false;largeView=null;search='';queryError='';filterError='';showQuery=false;viewAnnouncement='Se quitó la búsqueda.';resetViewPosition();await load(0);if(restoreFocus){await tick();searchInput?.focus()}return true}
  catch(error){if(generation===viewGeneration)onerror(String(error));return false}finally{if(generation===viewGeneration)changingView=false}
 }
 async function revealRow(row:number){
  if(!await clearView(false))return
  await tick();centerRow(row-1);focusCell(row-1,0,false,'none');announcement=`Se quitó la búsqueda para ir a la fila ${number(row)}. Fila ${number(row)} de ${number(gotoTotal)}.`
 }
 function searchInputKey(event:KeyboardEvent){if(!large||event.isComposing)return;if(event.key==='Enter'){event.preventDefault();void startView()}else if(event.key==='Escape'){event.preventDefault();event.stopPropagation();if(viewRunning)void cancelView();else void clearView()}}
 // «Ir a la fila N»: la numeración es la de la columna #. Escribe el desplazamiento directamente en el elemento (centrando la fila) en lugar de pedírselo a
 // `scrollToIndex`: con el desplazamiento escalado de tablas de millones de filas su máquina de estados confunde la posición lógica con la física y se queda a medio camino.
 function centerRow(index:number){
  const element=scrollElement;if(!element)return
  const height=element.clientHeight,pad=showFilters?76:40,max=Math.max(get(rowsVirtual).getTotalSize()-height,0)
  const logical=Math.max(0,index*32-(height-pad-32)/2)
  // En el último tramo se pide el final físico (el navegador lo acota): la conversión lógica→física redondea y dejaría la última fila fuera de la vista.
  element.scrollTo({top:logical>=max?element.scrollHeight:toPhysical(logical,rowScale)})
 }
 async function openGoto(){pendingCell=null;showGoto=true;gotoError='';await tick();gotoInput?.focus();gotoInput?.select()}
 function closeGoto(){showGoto=false;gotoError='';void tick().then(()=>gotoButton?.focus())}
 async function goToRow(){
  const row=gotoValue
  if(row===null||!Number.isInteger(row)||row<1||row>gotoTotal){gotoError=`Escribe un número entre 1 y ${gotoTotal.toLocaleString()}.`;void tick().then(()=>gotoInput?.focus());return}
  showGoto=false;gotoError=''
  if(large&&largeView){await revealRow(row);return}
  centerRow(row-1);focusCell(row-1,0,false,'none');announcement=`Fila ${row.toLocaleString()} de ${page.matched.toLocaleString()}`
 }
 async function focusReplace(){pendingCell=null;showReplace=true;if(!replaceFind)replaceFind=search;await tick();replaceInput?.focus();replaceInput?.select()}
 // La búsqueda normal, la paleta e Ir a fila pertenecen al menú nativo.
 // Se conserva el atajo local ya existente para revelar la fila en el documento.
 function revealKey(event:KeyboardEvent){
  const target=event.target
  if(!(target instanceof HTMLElement)||event.defaultPrevented||!(event.metaKey||event.ctrlKey)||!event.shiftKey||event.altKey||event.key.toLowerCase()!=='g'||!target.closest('.csv-workspace')||target.closest('.cm-editor')||!large||!viewActive)return
  event.preventDefault();pendingCell=null
  const cell=target.closest<HTMLElement>('.csv-cell'),row=cell?page.rows[Number(cell.dataset.row)-pageOffset]:undefined,original=row?.id??(selectedRows.length===1?selectedRows[0]:undefined)
  if(original)void revealRow(Number(original))
 }
 function prepareReplacement(){
  if(locked||busy||!replaceFind||!doc.rowCount||!doc.headers?.length)return
  const left=selectedColumns.length===1?selectedColumns[0]:0,right=selectedColumns.length===1?left:doc.headers.length-1
  rangeDialog={documentScope:true,edit:{type:'range',operation:'replace',find:replaceFind,value:replaceWith,range:{top:0,bottom:doc.rowCount-1,left,right,revision:doc.revision,query:{offset:0,limit:200,requestId:0}}}}
 }
 function update(updated:DocumentInfo){if(updated.headers?.length!==doc.headers?.length){filters={};sort=undefined;conditions=[];order=[];showQuery=false;selectedColumns=[]}onchange(updated)}
 let pendingEdit:Promise<string|null>|null=null
 function edit(change:TableEdit|CalculateColumnEdit){const task=editNow(change);pendingEdit=task;void task.finally(()=>{if(pendingEdit===task)pendingEdit=null}).catch(()=>{});return task}
 async function editNow(change:TableEdit|CalculateColumnEdit){if(locked)return 'La vista no permite editar.';const selected=change.type==='cell'&&selection&&rangeCellCount>=2?$state.snapshot(selection):null;try{update(await window.freya.tableEdit(doc.id,$state.snapshot(change)));editing=null;
  // La revisión agenda otra carga; la lectura explícita siguiente ya la sustituye.
  await tick();clearTimeout(reloadTimer);await load(pageOffset);if(selected&&page.matched&&page.revision===doc.revision)selection={...selected,anchor:{row:Math.min(selected.anchor.row,page.matched-1),column:selected.anchor.column},end:{row:Math.min(selected.end.row,page.matched-1),column:selected.end.column},query:$state.snapshot(pageQuery),revision:page.revision};await stats();return null}catch(error){const message=String(error).replace(/^.*Error: /,'');if(!('operation'in change&&['calculate','fillEmpty','fillPrevious','deleteRowsWhere'].includes(change.operation)))onerror(message);return message}}
 async function stats(){
  const generation=++rowStatsGeneration,id=doc.id,revision=doc.revision
  if(large||!selectedRows.length){selectionStats=null;return}
  try{const result=await window.freya.stats(id,$state.snapshot(selectedRows),selectedColumns.length?$state.snapshot(selectedColumns):(doc.headers??[]).map((_,i)=>i))
   if(generation===rowStatsGeneration&&doc.id===id&&doc.revision===revision&&!selection&&selectedRows.length)selectionStats=result
  }catch(error){if(generation===rowStatsGeneration&&doc.id===id&&doc.revision===revision)onerror(String(error))}
 }
 function selectRow(id:string,add:boolean){selection=null;context=null;selectedRows=add?(selectedRows.includes(id)?selectedRows.filter(x=>x!==id):[...selectedRows,id]):[id];void stats()}
 function selectColumn(index:number,replace=false){selection=null;context=null;selectedColumns=replace?[index]:selectedColumns.includes(index)?selectedColumns.filter(x=>x!==index):[...selectedColumns,index];void stats()}
 function sortBy(column:number,append=false,descending?:boolean){
  if(large)return
  const id=doc.id,revision=doc.revision,name=menuColumnLabel(column),viewVersion=sortViewVersion
  // El motor perfila una columna a la vez; la cola conserva dos clics o un orden añadido con Mayús.
  sortQueue=sortQueue.then(async()=>{
   if(!sortMounted||doc.id!==id||doc.revision!==revision||viewVersion!==sortViewVersion)return
   const requestId=crypto.randomUUID(),preparing=t('csv.sort.preparing',{column:name})
   sortProfileRequest={id,requestId};sortingColumn=column;announcement=preparing
   try{
    const {profile}=await window.freya.analyzeColumn(id,{column,revision,requestId,frequencyOffset:0,duplicatesOnly:false,bins:1,profileOnly:true})
    if(!sortMounted||doc.id!==id||doc.revision!==revision||viewVersion!==sortViewVersion)return
    const current=activeOrder.find(item=>item.column===column),next={column,descending:descending??(current?!current.descending:false),numeric:profile.kind==='number'}
    if(append){order=current?activeOrder.map(item=>item.column===column?next:item):[...activeOrder,next];sort=undefined}else{sort=next;order=[]}
    announcement=t(next.numeric?'csv.sort.completeNumber':'csv.sort.completeText',{column:name})
   }catch{if(sortMounted&&doc.id===id&&doc.revision===revision&&viewVersion===sortViewVersion)onerror(t('csv.sort.error',{column:name}))}
   finally{
    if(sortMounted){sortingColumn=null;if(announcement===preparing)announcement=''}
    if(sortProfileRequest?.requestId===requestId)sortProfileRequest=undefined
   }
  })
  return sortQueue
 }
 function applyQuery(next:TableFilter[],sorts:TableSort[],mode:'all'|'any'){if(large){void startView({search:largeView?.query.search,conditions:next,filterMode:mode},true);return}sortViewVersion++;conditions=next;order=sorts;filterMode=mode;sort=undefined;showQuery=false;queryButton?.focus()}

 function setFilter(column:number,value:string){filters={...filters,[column]:value}}
 async function copyMarkdown(){const id=doc.id;try{await window.freya.tableCopy(id,{scope:cellRange||selectedRows.length?'selection':'filtered',range:cellRange?$state.snapshot(cellRange):undefined,rowIds:$state.snapshot(selectedRows),columns:selectedColumns.length?$state.snapshot(selectedColumns):undefined,query:query()},'markdown');onstatus('Tabla Markdown copiada',id)}catch(error){onerror(String(error))}}
 async function paste(event:ClipboardEvent,rowId:string,column:number){if(locked)return;const value=event.clipboardData?.getData('text/plain');if(value===undefined)return;if((event.target as HTMLElement).tagName==='INPUT'&&!value.includes('\t')&&!value.includes('\n'))return;event.preventDefault();if(cellRange&&(event.target as HTMLElement).tagName!=='INPUT'){preparePaste(value);return}try{const lines=parse(value,{delimiter:'\t',relax_column_count:true,skip_empty_lines:false}) as string[][];await edit({type:'paste',rowId,column,values:lines,view:{query:pageQuery,revision:page.revision}})}catch(error){onerror(String(error))}}
 async function copyCells(){const id=doc.id;try{await window.freya.tableCopy(id,{scope:'selection',rowIds:$state.snapshot(selectedRows),columns:selectedColumns.length?$state.snapshot(selectedColumns):undefined},'tsv');onstatus('Selección copiada',id)}catch(error){onerror(String(error))}}
 async function options(change:{encoding?:Encoding;delimiter?:string;header?:boolean}){if(interpreting)return;interpreting=true;editing=null;editingHeader=null;try{
  onchange(await window.freya.tableOptions(doc.id,change));await tick()
  // La revisión ya programó esa recarga; la lectura inmediata la sustituye.
  clearTimeout(reloadTimer);await load(0)
 }catch(error){onerror(String(error))}finally{interpreting=false}}
 // Los menús de la barra y de la barra de estado son <details>: se cierran al pulsar fuera y con Escape (el foco vuelve a su botón).
 const openMenus=()=>document.querySelectorAll<HTMLDetailsElement>('.csv-toolbar details[open],.statusbar details[open]')
 function closeMenus(target?:Node){for(const menu of openMenus())if(!target||!menu.contains(target))menu.removeAttribute('open')}
 function closeMenu(event:KeyboardEvent){if(event.key!=='Escape'||event.target instanceof HTMLElement&&event.target.closest('dialog'))return false;const menu=openMenus()[0];if(!menu)return false;event.preventDefault();menu.removeAttribute('open');menu.querySelector('summary')?.focus();return true}
 // También sirve a comandos/accesibilidad que activan Texto sin trasladar el foco.
 export async function flushEditing(){
  if(showTransform&&['fillEmpty','fillPrevious','deleteRowsWhere'].includes(transformStart??''))throw new Error(t('empty.error.dialog'))
  const waiting=await pendingEdit;if(waiting)throw new Error(waiting)
  const input=editing?scrollElement?.querySelector<HTMLInputElement>('.cell-input'):editingHeader?scrollElement?.querySelector<HTMLInputElement>('.column-filter:not([data-column-filter])'):null
  if(input){input.focus({preventScroll:true});input.blur();const failure=await pendingEdit;if(failure)throw new Error(failure)}
 }
 export function focusDocument(){if(selection)focusCell(selection.end.row,selection.end.column,true);else scrollElement?.querySelector<HTMLElement>('[role="gridcell"]')?.focus()}
 export async function searchContent(value:string){
  await flushEditing();await viewInitialization
  const id=doc.id,revision=doc.revision
  search=value;await tick()
  if(large){
   if(!await startView())return
   const view=largeView
   if(!view||view.query.search!==value)return
   const finished=view.status==='running'?await new Promise<LargeViewState|null>(resolve=>{settleContentView(null);contentViewWaiting={requestId:view.requestId,resolve}}):view
   if(finished?.status!=='complete')return
   await load(0)
  }else{clearTimeout(reloadTimer);await load(0)}
  if(doc.id!==id||doc.revision!==revision||busy||queryError||page.revision!==revision||analysisHidden||(large?largeView?.query.search:pageQuery.search)!==value)return
  searchInput?.focus();return page.matched>0
 }
 export function exportOptions(scope:'all'|'filtered'|'selection'='all'):TableExport{
  return{scope,range:scope==='selection'&&cellRange?$state.snapshot(cellRange):undefined,query:query(),rowIds:scope==='selection'?$state.snapshot(selectedRows):undefined,columns:scope==='selection'&&selectedColumns.length?$state.snapshot(selectedColumns):undefined}
 }
 export async function undoEdit(redo=false){try{update(await window.freya.undo(doc.id,redo));await load(pageOffset)}catch(error){onerror(String(error))}}
 function selectAllCells(){if(page.matched){selectCell(0,0);selectCell(page.matched-1,(doc.headers?.length??1)-1,true)}}
 export function menuEdit(id:import('../lib/application-editing').ApplicationEditCommand){
  if(id==='edit.undo'||id==='edit.redo'){if(!locked)void undoEdit(id==='edit.redo')}
  else if(id==='edit.copy')void(cellRange?rangeAction('copy'):selectedRows.length?copyCells():undefined)
  else if(id==='edit.cut'&&cellRange)void rangeAction('cut')
  else if(id==='edit.paste'&&cellRange)void rangeAction('paste')
  else if(id==='edit.selectAll')selectAllCells()
 }
 export function applicationCommand(id:'edit.commandPalette'|'search.document'|'search.replace'|'go.row'){
  if(id==='edit.commandPalette')openCommands()
  else void runCommand(id==='go.row'?'goToRow':id==='search.replace'?'replaceDocument':'search')
 }
</script>
<svelte:window onblur={()=>dragging=false} onpointerup={event=>{if(dragging&&selection&&event.target instanceof Element&&event.target.closest('.csv-cell'))pendingCell={...selection.end};dragging=false}} onpointercancel={()=>dragging=false} onkeydown={event=>{if(analysisHidden||closeMenu(event))return;if(event.key==='Escape'&&viewRunning&&!event.defaultPrevented&&event.target instanceof HTMLElement&&!event.target.closest('.cm-editor,.query-tools,.extract-tools,.goto-popover,dialog')){event.preventDefault();void cancelView();return}if(event.key==='Tab')pendingCell=null;revealKey(event)}} onpointermove={event=>{dragPoint={x:event.clientX,y:event.clientY}}} onpointerdown={event=>{pendingCell=null;closeMenus(event.target as Node);if(context&&!(event.target as HTMLElement).closest('.range-context,.header-menu'))context=null}}/>
{#snippet item(id:string)}{@const command=commands.find(command=>command.id===id)}<button {...(command?.disabledReason?{title:command.disabledReason,'aria-describedby':'csv-item-reason-'+doc.id+'-'+id}:controlHint(command?.disabled===false?null:doc.readonly?readonlyReason:doc.locked?'reading':busy||interpreting?'busy':'context',command?.detail))} disabled={command?.disabled??true}  onclick={event=>{event.currentTarget.closest('details')?.removeAttribute('open');void runCommand(id)}}>{command?.label}</button>{#if command?.disabledReason}<span class="sr-only" id={'csv-item-reason-'+doc.id+'-'+id}>{command.disabledReason}</span>{/if}{/snippet}
{#snippet rangeButtons(menu=false)}{#each rangeCommands as command}{@const reasonId='rel1-range-reason-'+doc.id+'-'+(menu?'menu':'footer')+'-'+command.id}<button {...(command.disabledReason?{title:command.disabledReason,'aria-describedby':reasonId}:controlHint(doc.readonly?readonlyReason:doc.locked&&command.disabled?'reading':busy||interpreting?'busy':command.disabled||!cellRange?'selection':null))} aria-label={command.label} role={menu?'menuitem':undefined} disabled={command.disabled||!cellRange} onclick={event=>{event.currentTarget.closest('details')?.removeAttribute('open');void runCommand(command.id)}}><span>{command.label}</span>{#if rangeShortcut(command.id)}<kbd>{rangeShortcut(command.id)}</kbd>{/if}</button>{#if command.disabledReason}<span class="sr-only" id={reasonId}>{command.disabledReason}</span>{/if}{/each}{/snippet}
{#snippet calculateMenuItem(column:number)}
 <button role="menuitem" tabindex="-1" aria-disabled={!!calculationDisabled} aria-describedby={calculationDisabled?'context-calculation-disabled':undefined} onclick={()=>openCalculation(column+1,contextReturn)}>{t('calculate.right')}</button>
 {#if calculationDisabled}<span class="dropdown-note" role="presentation" id="context-calculation-disabled">{calculationDisabled}</span>{/if}
{/snippet}
{#if showCommands}<CsvCommands {commands} context={doc.projectSource?t('ui.reason.'+readonlyReason):doc.readonly?page.sample?'Muestra de solo lectura: edición y copia tabular bloqueadas.':doc.warning??t('ui.reason.readonly'):interpreting?'Interpretando el archivo; edición bloqueada.':queryError?'Consulta no válida: corrige o quita los filtros antes de editar.':busy?'Cargando página; las acciones del rango esperan.':cellRange?`Rango: filas ${cellRange.top+1}–${cellRange.bottom+1}, columnas ${cellRange.left+1}–${cellRange.right+1}.`:`${selectedRows.length} filas marcadas por número · ${selectedColumns.length} columnas marcadas.`} onexecute={id=>void chooseCommand(id)} onclose={()=>void closeCommands()}/>{/if}
{#if showTransform}<CsvTransform {doc} initialOperation={transformStart} initialCalculationPosition={calculationPosition} initialEmptyColumn={emptyColumn} initialEmptyMarked={emptyMarked} initialRows={selectedRows} initialRange={cellRange} viewQuery={query()} viewMeta={cleanViewMeta} initialColumns={transformStart==='deduplicate'&&emptyColumn!==undefined?[emptyColumn]:selectedColumns.length?selectedColumns:cellRange?Array.from({length:cellRange.right-cellRange.left+1},(_,i)=>cellRange.left+i):[]} onapply={applyTransform} onclose={closeTransform} {onerror}/>{/if}
{#if rangeDialog}<CsvRangePreview id={doc.id} initial={rangeDialog.edit} typing={rangeDialog.typing} cut={rangeDialog.cut} documentScope={rangeDialog.documentScope} column={cleanColumnContext} onapply={applyRange} onclose={closeRangeDialog} {onerror}/>{/if}
{#snippet columnMenuItem(id:string)}
 {@const command=commands.find(command=>command.id===id)!}
 <button {...(command.disabledReason?{title:command.disabledReason,'aria-describedby':'csv-context-reason-'+command.id}:controlHint(!command.disabled?null:doc.readonly?readonlyReason:doc.locked?'reading':busy||interpreting?'busy':'context',command.detail))} role="menuitem" tabindex="-1" aria-disabled={command.disabled} class:column-menu-danger={id==='deleteColumn'} onclick={()=>void runCommand(id)}>{t('csv.columnMenu.'+id)}</button>
 {#if command.disabledReason}<span class="sr-only" id={'csv-context-reason-'+command.id}>{command.disabledReason}</span>{/if}
{/snippet}
{#snippet contextMenuItem(id:string,shortcut='')}
 {@const command=commands.find(command=>command.id===id)!}
 <button {...(command.disabledReason?{title:command.disabledReason,'aria-describedby':'csv-context-reason-'+id}:controlHint(!command.disabled?null:doc.readonly?readonlyReason:doc.locked?'reading':busy||interpreting?'busy':'context',command.detail))} role="menuitem" tabindex="-1" aria-disabled={command.disabled} class:column-menu-danger={id==='deleteRows'} onclick={()=>void runCommand(id)}><span>{contextLabel(id)}</span>{#if shortcut}<kbd aria-hidden="true">{shortcut}</kbd>{/if}</button>
 {#if command.disabledReason}<span class="sr-only" id={'csv-context-reason-'+id}>{command.disabledReason}</span>{/if}
{/snippet}
{#snippet contextClean()}
 <button bind:this={columnCleanButton} role="menuitem" tabindex="-1" aria-haspopup="menu" aria-expanded={cleanMenu} onclick={()=>cleanMenu=!cleanMenu} onkeydown={event=>{if(event.key==='ArrowRight'){event.preventDefault();event.stopPropagation();cleanMenu=true}}}>{t('csv.columnMenu.clean')}<Icon name="chevron-right" size={12}/></button>
{/snippet}
{#if context?.kind==='columns'&&menuColumn!==undefined}
 <ContextMenu x={context.x} y={context.y} label={t('csv.columnMenu.label')} onclose={closeColumnContext}>
  <div class="column-menu-items">
   <span class="dropdown-label column-menu-title" role="presentation">{menuColumnLabel(menuColumn)}</span>
   {#each ['sortAscending','sortDescending','columnFilter','emptyView'] as id}{@render columnMenuItem(id)}{/each}
   <div class="column-menu-separator" role="separator"></div>
   <button bind:this={columnCleanButton} role="menuitem" tabindex="-1" aria-haspopup="menu" aria-expanded={cleanMenu} onclick={()=>cleanMenu=!cleanMenu} onkeydown={event=>{if(event.key==='ArrowRight'){event.preventDefault();event.stopPropagation();cleanMenu=true}}}>{t('csv.columnMenu.clean')}<Icon name="chevron-right" size={12}/></button>
   {@render columnMenuItem('columnStats')}
   <div class="column-menu-separator" role="separator"></div>
   {#each ['insertColumnBefore','insertColumnAfter','duplicateColumn'] as id}{@render columnMenuItem(id)}{/each}
   {@render calculateMenuItem(menuColumn)}
   <div class="column-menu-separator" role="separator"></div>
   {@render columnMenuItem('deleteColumn')}
   {#if cleanMenu&&columnCleanButton}
    <ContextMenu x={context.x} y={context.y} parentItem={columnCleanButton} label={t('csv.columnMenu.cleanLabel',{column:menuColumnLabel(menuColumn)})} onclose={closeCleanMenu}>
     <div class="column-menu-items">{#each ['emptyFill','emptyDelete','columnDuplicates','column-trim','column-upper','column-lower'] as id}{@render columnMenuItem(id)}{/each}</div>
    </ContextMenu>
   {/if}
  </div>
 </ContextMenu>
{:else if context}
 <ContextMenu x={context.x} y={context.y} label={t(context.kind==='rows'?'csv.context.rowMenu':'csv.context.rangeMenu')} onclose={closeColumnContext}>
  <div class="column-menu-items">
   <span class="dropdown-label column-menu-title" role="presentation">{contextTitle}</span>
   {#if context.kind==='range'}
    {#each ['cut','copy','paste'] as id}{@render contextMenuItem(id,commandShortcut('edit.'+id))}{/each}
    <div class="column-menu-separator" role="separator"></div>
    {#each ['fill','fillDown','series','clear'] as id}{@render contextMenuItem(id,rangeShortcut(id))}{/each}
    {@render contextClean()}
    <div class="column-menu-separator" role="separator"></div>
    {@render contextMenuItem('rangeStatistics')}
   {:else}
    {#if large&&viewActive}{@render contextMenuItem('viewDocument')}<div class="column-menu-separator" role="separator"></div>{/if}
    {#each ['insertRowBefore','insertRowAfter','duplicateRows'] as id}{@render contextMenuItem(id)}{/each}
    <div class="column-menu-separator" role="separator"></div>
    {@render contextClean()}
    <div class="column-menu-separator" role="separator"></div>
    {@render contextMenuItem('deleteRows')}
   {/if}
   {#if cleanMenu&&columnCleanButton}
    <ContextMenu x={context.x} y={context.y} parentItem={columnCleanButton} label={t('csv.columnMenu.cleanLabel',{column:contextTitle})} onclose={closeCleanMenu}>
     <div class="column-menu-items">{#each context.kind==='range'?['trim','upper','lower','replace']:['rows-trim','rows-upper','rows-lower'] as id}{@render contextMenuItem(id)}{/each}</div>
    </ContextMenu>
   {/if}
  </div>
 </ContextMenu>
{/if}
<div class="csv-workspace">
 <div bind:this={toolbar} bind:clientWidth={toolbarWidth} class="csv-toolbar" class:compact={bodyWidth>0&&bodyWidth<(viewControls?1280:1000)} role="toolbar" aria-label="Herramientas de la tabla">
  {@render viewControls?.()}
  <div class="search-field"><Icon name="search" size={14}/><input bind:this={searchInput} aria-label="Buscar en tabla" aria-describedby={large?'large-search-help':undefined} title={large?'Buscar en el archivo completo (Enter)':'Buscar en tabla · Ctrl/⌘ + F · no distingue mayúsculas'} placeholder={large?'Buscar en el archivo completo (Enter)':'Buscar en la tabla…'} disabled={large&&(!viewReady||interpreting)} maxlength={large?1000:undefined} bind:value={search} onkeydown={searchInputKey}/>{#if search||largeView}<button {...controlHint(large&&changingView?'busy':null, (t('charts.toolbar.clearSearch')))} disabled={large&&changingView} onclick={()=>{if(large)void clearView();else search=''}} aria-label={t('charts.toolbar.clearSearch')} data-tooltip={t('charts.toolbar.clearSearch')}><Icon name="x" size={14}/></button>{/if}</div>
  <button {...controlHint(doc.locked?'reading':large?'largeUnsupported':null, (commandTitle('search.replace',t('charts.toolbar.replace'))))} class="keep-label" aria-label={t('charts.toolbar.replace')} data-tooltip={commandTitle('search.replace',t('charts.toolbar.replace'))} aria-expanded={showReplace} disabled={doc.locked||large}  onclick={()=>{if(showReplace)showReplace=false;else void runCommand('replaceDocument')}}><Icon name="replace" size={14}/><span class="tool-text">{t('charts.toolbar.replace')}</span></button>
  <details class="insert-menu"><summary bind:this={queryButton} class:active={showFilters||showQuery||viewActive} class="keep-label" data-tooltip={t('charts.toolbar.filter')} aria-label={t('charts.toolbar.filter')} aria-expanded={large?showQuery:undefined} aria-disabled={large&&(!viewReady||changingView)} class:disabled={large&&(!viewReady||changingView)} title={large?'Filtrar el archivo completo al pulsar Aplicar':undefined} onclick={event=>{if(large){event.preventDefault();if(showQuery)showQuery=false;else void openLargeFilters()}}}><Icon name="funnel" size={14}/><span class="tool-text adapt-label" class:hidden-label={hiddenToolbarLabels>0}>{t('charts.toolbar.filter')}</span><Icon name="chevron-down" size={12}/></summary><div class="dropdown">
   <button aria-pressed={showFilters} title={commands.find(command=>command.id==='filters')?.detail} onclick={event=>{event.currentTarget.closest('details')?.removeAttribute('open');void runCommand('filters')}}>Filtros por columna</button>
   {@render item('query')}
   {#if viewActive}{@render item('clearQuery')}{/if}
  </div></details>
  {#if viewActive}<button {...controlHint(large&&changingView?'busy':null, (large?'Quitar búsqueda y filtros':'Quitar filtros y orden'))} class="filter-chip" disabled={large&&changingView} aria-label={large?'Búsqueda activa. Quitar búsqueda y filtros':filterCount?`${filterCount} ${filterCount===1?'filtro activo':'filtros activos'}. Quitar filtros y orden`:'Orden activo. Quitar filtros y orden'}  onclick={()=>void runCommand('clearQuery')}>{filterCount?`${filterCount} ${filterCount===1?'filtro':'filtros'}`:'Orden'} <Icon name="x" size={12}/></button>{/if}
  <details class="insert-menu"><summary bind:this={cleanButton} data-tooltip={t('charts.toolbar.clean')} aria-label={t('charts.toolbar.clean')} aria-disabled={large} class:disabled={large} title={large?'La edición llega en una fase posterior (archivos grandes)':undefined} onclick={event=>{if(large)event.preventDefault()}}><Icon name="wrench" size={14}/><span class="tool-text adapt-label" class:hidden-label={hiddenToolbarLabels>1}>{t('charts.toolbar.clean')}</span><Icon name="chevron-down" size={12}/></summary><div class="dropdown">
   {#each toolbarCleanCommands as command}
    <button {...(command.disabledReason?{title:command.disabledReason,'aria-describedby':'csv-toolbar-reason-'+command.id}:controlHint(!command.disabled?null:doc.readonly?readonlyReason:doc.locked?'reading':busy||interpreting?'busy':'context',command.detail))} disabled={command.disabled} onclick={event=>{event.currentTarget.closest('details')?.removeAttribute('open');void executeCommand(command)}}>{command.label}</button>
    {#if command.disabledReason}<span class="sr-only" id={'csv-toolbar-reason-'+command.id}>{command.disabledReason}</span>{/if}
   {/each}
   <hr/>
   <span class="dropdown-label">Limpiar filas marcadas</span>
   {#each ['rows-trim','rows-upper','rows-lower'] as id}{@render item(id)}{/each}
   <span class="dropdown-note">{selectedRows.length?t('csv.status.markedScope',{rows:plural('filas',selectedRows.length),columns:plural('csv.status.columns',selectedColumns.length||doc.headers?.length||0)}):'Marca filas por su número (Ctrl/⌘ o Mayús añade más) y, si quieres limitarlo, columnas.'}</span>
   {@render item('transformations')}
  </div></details>
  <details class="insert-menu"><summary data-tooltip={t('charts.toolbar.structure')} aria-label={t('charts.toolbar.structure')} aria-disabled={large} class:disabled={large} title={large?'La edición llega en una fase posterior (archivos grandes)':undefined} onclick={event=>{if(large)event.preventDefault()}}><Icon name="table" size={14}/><span class="tool-text adapt-label" class:hidden-label={hiddenToolbarLabels>2}>{t('charts.toolbar.structure')}</span><Icon name="chevron-down" size={12}/></summary><div class="dropdown">
   <span class="dropdown-label">Filas</span>
   {#each ['insertRow','insertRowBefore','insertRowAfter','duplicateRows','deleteRows'] as id}{@render item(id)}{/each}
   <span class="dropdown-label">Columnas</span>
   {#each ['insertColumn','insertColumnBefore','insertColumnAfter','duplicateColumn','deleteColumn'] as id}{@render item(id)}{/each}
   {#each ['sortAscending','sortDescending'] as id}{@render item(id)}{/each}
   {#if !large}
    <button disabled={!!calculationDisabled} aria-describedby={calculationDisabled?'calculate-disabled':undefined} onclick={openToolbarCalculation}>{t('calculate.action')}</button>
    {#if calculationDisabled}<span class="dropdown-note" id="calculate-disabled">{calculationDisabled}</span>{/if}
   {/if}
   <span class="dropdown-label">Copiar</span>
   {@render item('copyMarkdown')}
  </div></details>
  {#if large}<button bind:this={extractButton} aria-label={t('charts.toolbar.extract')} data-tooltip={t('charts.toolbar.extract')} aria-expanded={showExtract} title="Crea un archivo nuevo con las filas que cumplan unas condiciones; el original no se modifica" onclick={()=>void runCommand('extract')}><Icon name="funnel" size={14}/><span class="tool-text">Extraer…</span></button>{/if}
  {#if project}<span title={subsetReason||undefined}><button bind:this={subsetButton} type="button" aria-label={t('subset.saveAs')} disabled={!!subsetReason} aria-describedby={subsetReason?'subset-disabled-'+doc.id:undefined} onclick={()=>openSubset()}><Icon name="funnel" size={14}/><span class="tool-text">{t('subset.saveAs')}</span></button>{#if subsetReason}<span class="sr-only" id={'subset-disabled-'+doc.id}>{subsetReason}</span>{/if}</span>{/if}
  <span class="spacer"></span>
  <span class="goto-wrap"><button {...controlHint(!gotoTotal?'noRows':null, (commandTitle('go.row',t('charts.toolbar.goToRow'))))} bind:this={gotoButton} data-tooltip={commandTitle('go.row',t('charts.toolbar.goToRow'))} aria-label={t('charts.toolbar.goToRow')} aria-expanded={showGoto}  disabled={!gotoTotal} onclick={()=>void runCommand('goToRow')}><Icon name="hash" size={14}/><span class="tool-text">{t('charts.toolbar.goToRow')}</span></button>{#if showGoto}<form class="goto-popover" novalidate onsubmit={event=>{event.preventDefault();void goToRow()}}><label>Ir a la fila <input bind:this={gotoInput} onkeydown={event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();closeGoto()}}} type="number" min="1" max={gotoTotal} step="1" inputmode="numeric" aria-label="Número de fila" aria-invalid={!!gotoError} bind:value={gotoValue} oninput={()=>gotoError=''}/></label><span class="muted">de {gotoTotal.toLocaleString()}</span><button type="submit">Ir</button><button type="button" onclick={closeGoto}>Cerrar</button>{#if gotoError}<span role="alert" class="goto-error">{gotoError}</span>{/if}</form>{/if}</span>
  <button bind:this={commandsButton} data-tooltip={paletteTitle} aria-label={t('charts.toolbar.findAction')} title={paletteTitle} onclick={openCommands}><span class="palette-shortcut" aria-hidden="true">{paletteShortcut}</span><span class="tool-text">{t('charts.toolbar.findAction')}</span></button>
  <button class="keep-label" type="button" aria-label={t('analysis.tab.open')} data-tooltip={t('analysis.tab.open')} onclick={()=>analyze()}><Icon name="chart-column" size={14}/><span class="tool-text">{t('analysis.tab.open')}</span></button>
 </div>
 {#if large}<div class="large-search-help large-csv-help">
  <span id="large-search-help">Enter para buscar en las {number(doc.rowCount??page.total)} filas. Esc cancela el recorrido o quita la búsqueda.</span>
  <span title={calculationDisabled}><button class="btn-ghost" disabled aria-describedby="calculate-disabled">{t('calculate.action')}</button><span class="sr-only" id="calculate-disabled">{calculationDisabled}</span></span>
 </div>{/if}
 {#if largeView}<section class="large-search-status" aria-label="Búsqueda en archivo grande">
  {#if largeView.query.conditions?.length}<p>Vista filtrada: {largeView.query.conditions.length} {largeView.query.conditions.length===1?'condición':'condiciones'} ({largeView.query.filterMode==='any'?'cualquiera':'todas'}) · {number(largeView.matched)} de {number(largeView.total)} filas <button {...controlHint(changingView?'busy':null)} disabled={changingView} onclick={()=>void openLargeFilters()}>Editar filtros</button></p>{/if}
  <p aria-live="off">{viewText}</p>
  {#if viewRunning}<progress max="1" value={largeView.fraction} aria-label="Avance de la búsqueda"></progress><button class="btn-ghost" {...controlHint(changingView?'busy':null)} disabled={changingView} onclick={()=>void cancelView()}>Cancelar búsqueda</button>{:else}<button {...controlHint(changingView?'busy':null)} disabled={changingView} onclick={()=>void clearView()}>Quitar búsqueda</button>{/if}
  {#if viewActive}<p class="large-search-scope">Analizar, SQL y Gráficos usan el documento completo, no esta vista. Extraer… recorre todo el archivo con la búsqueda y los filtros aplicados.</p>{/if}
 </section>{/if}
 {#if large}<p id="large-search-announcement" class="sr-only" role="status">{viewAnnouncement}</p>{/if}
 {#if showExtract&&large}<CsvExtract {doc} {onerror} initialQuery={largeView?.query} partial={!!largeView&&largeView.status!=='complete'} onclose={()=>{showExtract=false;extractButton?.focus()}}/>{/if}
 {#if subset&&project&&sourceInfo}{#key subset}<SubsetPanel bind:this={subsetPanel} {project} source={sourceInfo} {recipes} intent={subset} onexport={id=>{const recipe=recipes.find(recipe=>recipe.id===id);if(recipe)onexportsubset?.(recipe)}} ontry={(draft,requestId)=>window.freya.projectRecipeTry(project!.id,draft,requestId)} oncancel={requestId=>window.freya.projectRecipeCancel(requestId)} onsave={draft=>window.freya.projectSaveRecipe(project!.id,draft)} onclose={closeSubset}/>{/key}{/if}
 {#if showQuery}<CsvQueryTools {large} total={doc.rowCount??page.total} error={filterError} applying={large&&changingView} headers={doc.headers??[]} initialConditions={conditions} initialOrder={activeOrder} initialMode={filterMode} onapply={applyQuery} onclose={()=>{showQuery=false;queryButton?.focus()}}/>{/if}
 {#if queryError}<div class="warning-banner" role="alert">{#if large}{queryError} <button {...controlHint(busy||changingView?'busy':null)} disabled={busy||changingView} onclick={()=>void startView()}>Volver a buscar</button>{:else}Consulta no aplicada. Se conserva la última vista válida. {queryError} Corrige o limpia la consulta para editar. <button {...controlHint(busy?'busy':null)} disabled={busy} onclick={()=>void load(0)}>Reintentar consulta</button>{/if}</div>{/if}
 {#if doc.extract}<div class="warning-banner extract-banner" role="note"><strong>Extracto de «{doc.extract.sourceName}»</strong> · {doc.extract.matched.toLocaleString('es')} de {doc.extract.total.toLocaleString('es')} filas{#if doc.extract.conditions} · {doc.extract.conditions}{/if}{#if doc.extract.columns} · columnas: {doc.extract.columns.join(', ')}{/if} · {fidelityLabel[doc.extract.fidelity]}.{#each doc.extract.normalization as note} {note}{/each}{#if doc.extract.irregularRows} {doc.extract.irregularRows.toLocaleString('es')} filas con distinto número de campos que el encabezado se conservaron como estaban.{/if} El original no se modificó.</div>{/if}
 {#if doc.warning||doc.readonly}<div class="warning-banner">{doc.warning??'Solo lectura'}{#if page.sample} Los filtros y recuentos describen únicamente la muestra.{/if}</div>{/if}
 {#if showReplace}<form class="csv-toolbar" onsubmit={event=>{event.preventDefault();prepareReplacement()}}><input bind:this={replaceInput} aria-label="Buscar valor para reemplazar" placeholder="Buscar valor" bind:value={replaceFind}/><input aria-label="Nuevo valor" placeholder="Reemplazar por" bind:value={replaceWith}/><span class="muted">{selectedColumns.length===1?'Columna marcada':'Todas las columnas'} · documento completo, incluye filas ocultas · literal, distingue mayúsculas</span><button {...controlHint(doc.readonly?readonlyReason:doc.locked?'reading':busy||interpreting?'busy':queryError?'parameters':!replaceFind?'findText':!doc.rowCount?'noRows':!doc.headers?.length?'columns':null)} disabled={locked||busy||!replaceFind||!doc.rowCount||!doc.headers?.length} type="submit">Vista previa del reemplazo</button></form>{/if}
 <div class="csv-body" bind:clientWidth={bodyWidth}>
  <div class="csv-main">
 <div class="csv-scroll" onscroll={sessionScrolled} bind:this={scrollElement} bind:clientHeight={viewHeight} use:wheelRows role="grid" aria-readonly={locked} aria-label="Tabla de datos" aria-rowcount={page.matched+1} aria-colcount={(doc.headers?.length??0)+1} tabindex="0" aria-multiselectable="true" onkeydown={gridKey}>
  <div class="virtual-table" style:height={`${scrollHeight($rowsVirtual.getTotalSize())}px`} style:width={`${Math.max($columnsVirtual.getTotalSize(),scrollElement?.clientWidth??0)}px`}>
   <div class="csv-header" role="row" style:height={showFilters?'76px':'40px'}>
    <div class="row-number corner">#</div>
    {#each $columnsVirtual.getVirtualItems() as col (col.key)}
     <div class="column-header" role="columnheader" tabindex="-1" oncontextmenu={event=>structuralContext(event,'columns',col.index)} onkeydown={event=>structuralKey(event,'columns',col.index)} aria-sort={activeOrder.find(item=>item.column===col.index)?.descending===true?'descending':activeOrder.some(item=>item.column===col.index)?'ascending':'none'} style:left={`${col.start}px`} style:width={`${col.size}px`}>
      {#if editingHeader?.index===col.index}<input class="column-filter" aria-label="Nombre del encabezado" bind:value={editingHeader.value} use:focus onblur={async event=>{if(event.relatedTarget instanceof Element&&event.relatedTarget.matches('[data-application-edit]'))return;const draft=editingHeader;if(!draft)return;const name=draft.value;if(!await edit({type:'header',index:col.index,name})&&editingHeader===draft&&draft.value===name)editingHeader=null}} onkeydown={event=>{if(event.key==='Enter')event.currentTarget.blur();else if(event.key==='Escape')editingHeader=null}}/>{:else}<div class="column-title"><input class="column-select" type="checkbox" aria-label={`Seleccionar columna ${doc.headers?.[col.index]}`} checked={selectedColumns.includes(col.index)} onchange={()=>selectColumn(col.index)}/><button {...controlHint(large?'largeUnsupported':null, (large?'Ordenar llega con L5c (archivos grandes)':t('csv.sort.help')))} class="sort-button btn-ghost" aria-busy={sortingColumn===col.index} disabled={large} onclick={event=>sortBy(col.index,event.shiftKey)}>{doc.headers?.[col.index]||`Columna ${col.index+1}`} {#if activeOrder.some(item=>item.column===col.index)}<Icon name={activeOrder.find(item=>item.column===col.index)?.descending?'arrow-down':'arrow-up'} size={12}/>{/if}</button><button {...controlHint(!locked?null:doc.readonly?readonlyReason:doc.locked?'reading':interpreting?'busy':'parameters', "Editar encabezado")} class="header-edit"  aria-label={`Editar encabezado ${col.index+1}`} disabled={locked} onclick={()=>editingHeader={index:col.index,value:doc.headers?.[col.index]??''}}><Icon name="pencil" size={12}/></button><button class="header-menu" aria-label={t('csv.columnMenu.open',{column:menuColumnLabel(col.index)})} aria-haspopup="menu" aria-expanded={context?.kind==='columns'&&menuColumn===col.index} title={t('csv.columnMenu.openHint')} onclick={event=>columnMenu(event,col.index)}><Icon name="chevron-down" size={12}/></button></div>{/if}
      {#if showFilters}<input class="column-filter" data-column-filter={col.index} aria-label={`Filtrar ${doc.headers?.[col.index]}`} placeholder="Contiene…" value={filters[col.index]??''} oninput={e=>setFilter(col.index,e.currentTarget.value)}/>{/if}
     </div>
    {/each}
   </div>
   {#each $rowsVirtual.getVirtualItems() as virtualRow (virtualRow.key)}
    {@const row=renderedRows[virtualRow.index-pageOffset]}
    {#if row}<div class="csv-row" class:selected={selectedRows.includes(row.id)} role="row" aria-rowindex={virtualRow.index+2} style:transform={`translateY(${rowTop(virtualRow.start,$rowsVirtual.scrollOffset??0,rowScale)}px)`} style:height={`${virtualRow.size}px`}>
     <button class="row-number" oncontextmenu={event=>structuralContext(event,'rows',row.id,large?Number(row.id):virtualRow.index+1)} onkeydown={event=>structuralKey(event,'rows',row.id,large?Number(row.id):virtualRow.index+1)} aria-label={`Seleccionar fila ${large?row.id:virtualRow.index+1}`} onclick={event=>selectRow(row.id,event.metaKey||event.ctrlKey||event.shiftKey)}>{large?row.id:virtualRow.index+1}</button>
     {#each $columnsVirtual.getVirtualItems() as col (col.key)}
      {@const value=row.cells[col.index]??''}
      {@const matches=!!appliedSearch&&value.toLocaleLowerCase().includes(appliedSearch)}
      <div class="csv-cell" class:range-selected={inside(virtualRow.index,col.index)} aria-selected={inside(virtualRow.index,col.index)} data-row={virtualRow.index} data-column={col.index} onpointerdown={event=>beginSelection(event,virtualRow.index,col.index)} onpointerenter={()=>{if(dragging&&selection)selection={...selection,end:{row:virtualRow.index,column:col.index}}}} oncontextmenu={event=>{if((event.target as HTMLElement).closest('input,textarea'))return;event.preventDefault();event.stopPropagation();if(!inside(virtualRow.index,col.index))selectCell(virtualRow.index,col.index);openContext(event.clientX,event.clientY)}} class:column-selected={selectedColumns.includes(col.index)} role="gridcell" aria-colindex={col.index+2} tabindex="0" aria-label={`Fila ${large?row.id:virtualRow.index+1}, ${doc.headers?.[col.index]}`} style:left={`${col.start}px`} style:width={`${col.size}px`} ondblclick={()=>{if(!locked)editing={rowId:row.id,column:col.index,value:row.cells[col.index]??''}}} onkeydown={event=>{if(!locked&&!event.metaKey&&!event.ctrlKey&&(event.key==='Enter'||event.key==='F2')){event.preventDefault();editing={rowId:row.id,column:col.index,value:row.cells[col.index]??''}}}} onpaste={event=>void paste(event,row.id,col.index)}>
       {#if editing?.rowId===row.id&&editing?.column===col.index}<input class="cell-input" aria-label="Editar celda" bind:value={editing.value} use:focus={!editing.atEnd} onblur={event=>{if(event.relatedTarget instanceof Element&&event.relatedTarget.matches('[data-application-edit]'))return;if(editing)void edit({type:'cell',rowId:row.id,column:col.index,value:editing.value})}} onkeydown={event=>{if(event.isComposing||event.keyCode===229)return;if(event.key==='Enter'&&editing){event.preventDefault();event.currentTarget.blur()}else if(event.key==='Escape'){editing=null}}}/>{:else}<span title={value}>{#if matches}<mark>{value}</mark>{:else}{value}{/if}</span>{/if}
      </div>
     {/each}
    </div>{/if}
   {/each}
  </div>
  {#if !page.matched&&!busy&&!viewRunning}<div class="table-empty">{#if large&&largeView}{largeView.status==='complete'?`Sin coincidencias en ${number(largeView.total)} filas`:'No hay coincidencias disponibles en esta vista.'}{:else}No hay filas que coincidan. <button {...controlHint(!commandDisabled('insertRow')?null:doc.readonly?readonlyReason:doc.locked?'reading':busy||interpreting?'busy':'parameters')} onclick={()=>void runCommand('insertRow')} disabled={commandDisabled('insertRow')}>Añadir fila</button>{/if}</div>{/if}
 </div>
 <!-- Se mueve a la barra de estado de la ventana: así hay una sola barra inferior y la tabla conserva el alto. -->
 {#if !analysisHidden}<div class="csv-status" class:with-selection-summary={rangeSummary.status==='ready'} use:portal={'#document-status'}>
  {#if busy&&!large}<span role="status">Procesando…</span>{/if}
  {#if cellRange}<span role="status" class:rel1-range-summary={showRangeHint}>Rango: filas {cellRange.top+1}–{cellRange.bottom+1}, columnas {cellRange.left+1}–{cellRange.right+1}{#if !showRangeHint} · {plural('csv.status.cells',rangeCellCount)}{/if}</span>{#if showRangeHint}<span class="rel1-range-hint"><span class="rel1-hint-essential">{plural('csv.status.cells',rangeCellCount)} · {t('csv.range.hint.start')}</span><span class="rel1-hint-shortcuts">{'\u00a0· '}{rangeShortcut('fill')} {t('csv.range.hint.fill')} · {rangeShortcut('fillDown')} {t('csv.range.hint.fillDown')} · {rangeShortcut('clear')} {t('csv.range.hint.clear')}</span></span>{/if}<details class="insert-menu"><summary aria-label="Acciones del rango">Rango <Icon name="chevron-down" size={12}/></summary><div class="dropdown">{@render rangeButtons()}</div></details>{:else if selectedRows.length}<span>{plural('csv.status.selectedRows',selectedRows.length)}</span>{/if}
  {#if rangeSummary.status==='ready'&&rangeSummary.result}
   <button class="selection-summary" bind:this={summaryButton} aria-label={t('csv.selectionSummary.open')} title={summaryText} aria-haspopup="menu" aria-expanded={!!summaryMenu} onclick={showSummary}>{#if rangeSummary.result.sample}<span>{t('csv.selectionSummary.partial')} · </span>{/if}{summaryText}</button>
  {:else if rangeSummary.status==='manual'||rangeSummary.status==='error'}
   <button onclick={()=>void rangeCoordinator.calculate()} title={rangeSummary.error??t('csv.selectionSummary.manual')}>{t('csv.selectionSummary.calculate')}</button>
  {:else if rangeSummary.status==='loading'}<span>{t('csv.selectionSummary.loading')}</span>
  {:else if rangeSummary.status==='unavailable'}<span>{t('csv.selectionSummary.unavailable')}</span>{/if}
  <span class="sr-only" role="status" aria-live="polite">{rangeSummary.status==='ready'?summaryText:rangeSummary.status==='manual'?t('csv.selectionSummary.manual'):rangeSummary.status==='loading'?t('csv.selectionSummary.loading'):rangeSummary.status==='error'?rangeSummary.error??'':''}</span>
  {#if selectionStats&&selectedRows.length&&!cellRange}<span>Vacíos: {selectionStats.empty} · Únicos: {selectionStats.unique}</span>{#if selectionStats.numeric}<span class="truncate">Suma: {selectionStats.sum?.toLocaleString()} · Media: {selectionStats.average?.toLocaleString()} · Mín: {selectionStats.min?.toLocaleString()} · Máx: {selectionStats.max?.toLocaleString()}</span>{/if}{/if}
  <details class="insert-menu file-format"><summary aria-label={`${t('project.source.format')}: ${formatSummary}`}><span>{formatSummary}</span><Icon name="chevron-down" size={12}/></summary><div class="dropdown" role="group" aria-label={t('project.source.format')}>
   <span class="dropdown-label">{t('project.source.format')}</span>
   <label><span class="label-text">{t('project.source.encoding')}</span> <select aria-label={t('project.source.encoding')} value={doc.encoding} disabled={doc.locked||!!doc.projectSource||doc.dirty||interpreting} {...controlHint(doc.projectSource?readonlyReason:doc.locked?'reading':null)} onchange={e=>void options({encoding:e.currentTarget.value as Encoding})}><option value="utf8">{t('csvText.encoding.utf8')}</option><option value="utf16le">{t('csvText.encoding.utf16le')}</option><option value="win1252">{t('csvText.encoding.win1252')}</option></select></label>
   <label><span class="label-text">{t('csv.format.separator')}</span> <select aria-label={t('csv.format.separator')} value={doc.delimiter} disabled={doc.locked||!!doc.projectSource||doc.dirty||interpreting} {...controlHint(doc.projectSource?readonlyReason:doc.locked?'reading':null)} onchange={e=>void options({delimiter:e.currentTarget.value})}><option value=",">{t('project.source.comma')}</option><option value=";">{t('project.source.semicolon')}</option><option value={'\t'}>{t('project.source.tab')}</option><option value="|">{t('project.source.pipe')}</option></select></label>
   <label title={t('csv.format.firstRow')}><input type="checkbox" aria-label={t('csv.format.firstRow')} bind:checked={header} disabled={doc.locked||!!doc.projectSource||doc.dirty||interpreting} {...controlHint(doc.projectSource?readonlyReason:doc.locked?'reading':null)} onchange={()=>void options({header})}/><span class="label-text">{t('csv.format.header')}</span></label>
  </div></details>
 </div>{/if}
  </div>
 </div>
 {#if summaryMenu&&rangeSummary.result}
  <ContextMenu x={summaryMenu.x} y={summaryMenu.y} label={t('csv.selectionSummary.copyMenu')} onclose={closeSummary}>
   {#each summaryFields as key}{#if rangeSummary.result[key]!==null}<button role="menuitem" onclick={()=>void copySummary(key)}>{t('csv.selectionSummary.copy.'+key)}</button>{/if}{/each}
  </ContextMenu>
 {/if}
 <p id="dock-announcement" class="sr-only" role="status">{announcement}</p>
</div>
<script lang="ts" module>
 // Un cambio de pestaña desmonta la tabla, pero conserva la intención de su borrador en esta ventana.
 const subsetDrafts=new Map<string,import('./SubsetPanel.svelte').SubsetIntent>()
 function focus(node:HTMLInputElement,select=true){node.focus();if(select)node.select();else node.setSelectionRange(node.value.length,node.value.length)}
 // Lleva el nodo a otro lugar del documento (la barra de estado de la ventana) y lo retira al desmontarse.
 function portal(node:HTMLElement,selector:string){document.querySelector(selector)?.appendChild(node);return{destroy(){node.remove()}}}
</script>

<style>
 .selection-summary{min-width:0;max-width:100%;flex:0 1 auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:inherit;background:transparent;border-color:transparent;padding:2px 4px;text-align:left}.selection-summary:focus-visible{outline:2px solid var(--accent)}.with-selection-summary .rel1-hint-shortcuts{display:none}.with-selection-summary .rel1-range-summary{max-width:180px}.with-selection-summary .rel1-range-hint{flex:0 1 auto;min-width:0}

 .csv-status .rel1-range-hint{display:grid;grid-template-columns:max-content minmax(0,1fr);flex:1 1 auto;min-width:min-content;overflow:hidden;gap:0}.csv-status .rel1-range-summary{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis}.rel1-hint-essential{flex-shrink:0}.rel1-hint-shortcuts{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.range-context kbd,.csv-status kbd{margin-left:auto;font:inherit;color:var(--muted)}

 .csv-toolbar summary.disabled{opacity:.45;cursor:not-allowed}.large-search-help{margin:0;padding:4px 12px;font-size:var(--font-meta);color:var(--muted);border-bottom:1px solid var(--border)}.large-search-status{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 12px;border-bottom:1px solid var(--border);font-size:11px;background:var(--panel)}.large-search-status p{margin:0;line-height:1.5}.large-search-status button{font-size:11px;padding:3px 7px}.large-search-status progress{width:110px}.large-search-scope{flex-basis:100%;color:var(--muted)}
 .large-csv-help{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap}
 .csv-toolbar [data-tooltip]{position:relative;appearance:none;min-width:24px;min-height:24px}.csv-toolbar [data-tooltip]:hover::after,.csv-toolbar [data-tooltip]:focus::after{content:attr(data-tooltip);position:absolute;right:0;top:calc(100% + 7px);max-width:300px;padding:6px 9px;border-radius:var(--radius-control);background:var(--text);color:var(--panel);font-size:11px;white-space:normal;z-index:90;pointer-events:none;min-width:max-content}.csv-toolbar [data-tooltip]:focus-visible{outline:2px solid var(--accent)}
 @media(min-width:1280px){.csv-toolbar.compact .keep-label .tool-text{display:inline}}
 .csv-toolbar[role=toolbar] .tool-text.adapt-label{display:inline}
 .csv-toolbar[role=toolbar]>button{flex-shrink:0}
 .csv-toolbar[role=toolbar] .adapt-label.hidden-label{display:none}
 .csv-toolbar details[open]>summary[data-tooltip]::after{display:none}
 .csv-toolbar .palette-shortcut{white-space:nowrap}
 .csv-toolbar .dropdown hr{margin:3px 0;border:0;border-top:1px solid var(--border)}
 .file-format .dropdown{left:auto;right:0;max-width:calc(100vw - 24px)}
 .file-format .dropdown label{flex-direction:row}
 .file-format .dropdown .label-text{display:inline}
 .file-format select{max-width:none}
</style>

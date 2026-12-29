import { TableEngine } from './table-engine'
import {runRecipe,runRecipeAnalysis} from './recipe-operation'
import {RecipeOperationError,type RecipeOperationSource} from '../shared/recipe-operation'
import type {ProjectRecipeStep} from '../shared/project'
import {t} from '../shared/i18n'
const recipeJobs=new Map<string,{cancelled:boolean}>()
const allowed = new Set(['analysisStart','analysisNext','analysisClose','calculationStart','calculationPreview','calculationApply','open','cancelOpen','create','info','transformPreview','rangePreview','rangeClipboard','clipboard','page','viewStart','viewState','viewCancel','viewClear','edit','undo','stats','analyzeColumn','cancelAnalysis','operation','cancelOperation','markdown','contentSnapshot','serialize','snapshot','restore','markSaved','close','checkpoint'])
const port = process.parentPort
if (!port) throw new Error('El motor tabular necesita un proceso de datos Electron.')
// FREYALAB_LARGE_BYTES solo se atiende en las pruebas: fuerza el modo grande con archivos pequeños.
const forced = process.env.FREYALAB_TEST === '1' ? Number(process.env.FREYALAB_LARGE_BYTES) : 0
// Igual que FREYALAB_LARGE_BYTES: solo las pruebas fuerzan lotes pequeños y una pausa por lote para poder cancelar una extracción.
const testing = process.env.FREYALAB_TEST === '1'
const engine = new TableEngine(progress=>port.postMessage({progress}), {viewWorkerPath:new URL('./large-search-worker.js',import.meta.url),...(forced > 0 ? {largeBytes: forced} : {}), ...(testing ? {extractBatch: Number(process.env.FREYALAB_EXTRACT_BATCH) || undefined, extractDelayMs: Number(process.env.FREYALAB_EXTRACT_DELAY_MS) || undefined,viewWorkers:Number(process.env.FREYALAB_VIEW_WORKERS)||undefined,viewBatch:Number(process.env.FREYALAB_VIEW_BATCH)||undefined,viewChunk:Number(process.env.FREYALAB_VIEW_CHUNK)||undefined,viewDelayMs:Number(process.env.FREYALAB_VIEW_DELAY_MS)||undefined,viewLimit:Number(process.env.FREYALAB_VIEW_LIMIT)||undefined,viewBytes:Number(process.env.FREYALAB_VIEW_BYTES)||undefined} : {})})
port.on('message', async ({data}: {data:{requestId:number;method:string;args:unknown[]}}) => {
 const {requestId,method,args}=data
 try {
  if(!Number.isSafeInteger(requestId)||!Array.isArray(args))throw new Error('Solicitud de tabla no válida.')
  if(method==='recipeCancel'){
   const job=recipeJobs.get(String(args[0]));if(job)job.cancelled=true
   port.postMessage({requestId});return
  }
  if(['recipePreview','recipeAnalysis','recipeExtract'].includes(method)&&recipeJobs.has(String(args[0])))throw new Error(t('project.export.duplicateRequest'))
  if(method==='recipeExtract'){
   if(typeof args[4]!=='string')throw new Error(t('project.export.inside'))
   const key=String(args[0]),control={cancelled:false};recipeJobs.set(key,control)
   try{
    const result=await runRecipe(args[1] as RecipeOperationSource,args[2] as ProjectRecipeStep[],{cancelled:()=>control.cancelled,
     progress:progress=>port.postMessage({recipeProgress:{requestId:key,...progress}})},{operation:'recipe_extract',output:String(args[3]),projectRoot:args[4]})
    port.postMessage({requestId,result})
   }finally{recipeJobs.delete(key)}
   return
  }
  if(method==='recipePreview'){
   const key=String(args[0]),control={cancelled:false};recipeJobs.set(key,control)
   try{
    const result=await runRecipe(args[1] as RecipeOperationSource,args[2] as ProjectRecipeStep[],{cancelled:()=>control.cancelled,
     progress:progress=>port.postMessage({recipeProgress:{requestId:key,...progress}})})
    port.postMessage({requestId,result})
   }finally{recipeJobs.delete(key)}
   return
  }
  if(method==='recipeAnalysis'){
   const key=String(args[0]),snapshotId=String(args[1]),control={cancelled:false};recipeJobs.set(key,control)
   try{
    const source=args[2] as RecipeOperationSource,result=await runRecipeAnalysis(source,args[3] as ProjectRecipeStep[],{cancelled:()=>control.cancelled,progress:progress=>port.postMessage({recipeProgress:{requestId:key,...progress}})})
    if(result.complete&&!result.cancelled&&!control.cancelled){
     await engine.installSubset(snapshotId,result,source.format)
     if(control.cancelled)await engine.close(snapshotId)
    }
    const{rows,...coverage}=result
    port.postMessage({requestId,result:{coverage:control.cancelled?{...coverage,complete:false,cancelled:true,sha256:undefined}:coverage}})
   }finally{recipeJobs.delete(key)}
   return
  }
  if(!allowed.has(method))throw new Error('Solicitud de tabla no válida.')
  const result=method==='checkpoint'
   ? JSON.stringify({version:1,info:args[1],savedAt:new Date().toISOString(),snapshot:await engine.snapshot(String(args[0]))})
   : await (engine[method as keyof TableEngine] as (...values:unknown[])=>Promise<unknown>).apply(engine,args)
  port.postMessage({requestId,result})
 } catch(error){port.postMessage({requestId,error:error instanceof Error?error.message:String(error),...(error instanceof RecipeOperationError?{code:error.code,data:error.data}:{})})}
})

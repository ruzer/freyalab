import type {TableRange,TableStats} from '../../shared/types'

export interface SummaryInput {id:string;revision:number;range:TableRange|null;dragging:boolean;large:boolean}
export interface SummaryState {status:'idle'|'waiting'|'loading'|'manual'|'ready'|'unavailable'|'error';cells:number;result?:TableStats;error?:string}
export interface SummaryRequest {id:string;revision:number;range:TableRange;requestId:string;lane:'selection'}
interface Dependencies {run:(request:SummaryRequest)=>Promise<TableStats>;cancel:(id:string,requestId:string)=>Promise<void>;publish:(state:SummaryState)=>void}

// Solo coordina intenciones y respuestas: los valores se calculan exclusivamente en el motor.
export class SelectionSummary {
 private generation=0
 private timer?:ReturnType<typeof setTimeout>
 private input?:SummaryInput
 private active?:{id:string;requestId:string}
 private key=''
 private disposed=false
 constructor(private deps:Dependencies){}
 set(input:SummaryInput){
  if(this.disposed)return
  const key=JSON.stringify(input)
  if(key===this.key)return
  this.key=key;this.input=structuredClone(input);this.invalidate()
  const cells=this.count(input.range)
  if(!input.range||cells<2||input.dragging){this.deps.publish({status:'idle',cells});return}
  if(input.large){this.deps.publish({status:'unavailable',cells});return}
  if(cells>1_000_000){this.deps.publish({status:'manual',cells});return}
  this.deps.publish({status:'waiting',cells})
  this.timer=setTimeout(()=>{this.timer=undefined;void this.calculate()},150)
 }
 async calculate(){
  const input=this.input
  if(this.disposed||!input?.range||input.dragging||input.large||this.count(input.range)<2||this.active)return
  clearTimeout(this.timer);this.timer=undefined
  const generation=this.generation,cells=this.count(input.range),requestId=crypto.randomUUID()
  this.active={id:input.id,requestId};this.deps.publish({status:'loading',cells})
  try{
   const result=await this.deps.run({id:input.id,revision:input.revision,range:input.range,requestId,lane:'selection'})
   if(this.disposed||this.generation!==generation)return
   if(result.revision!==input.revision){this.deps.publish({status:'idle',cells});return}
   this.deps.publish({status:'ready',cells,result})
  }catch(error){
   if(!this.disposed&&this.generation===generation)this.deps.publish({status:'error',cells,error:error instanceof Error?error.message:String(error)})
  }finally{if(this.active?.requestId===requestId)this.active=undefined}
 }
 dispose(){this.disposed=true;this.invalidate()}
 private count(range:TableRange|null){return range?(range.bottom-range.top+1)*(range.right-range.left+1):0}
 private invalidate(){
  this.generation++;clearTimeout(this.timer);this.timer=undefined
  const active=this.active;this.active=undefined
  if(active)void this.deps.cancel(active.id,active.requestId).catch(()=>{})
 }
}

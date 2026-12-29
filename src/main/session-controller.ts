import {normalizeSession,sessionViewSchema,type SessionDocument,type SessionState} from '../shared/session'
import type {DocumentInfo} from '../shared/types'
import {t} from '../shared/i18n'
export class SessionReferenceError extends Error {readonly code='SESSION_REFERENCE';constructor(){super(t('session.reference'))}}

interface Store {
 read(enabled:boolean):Promise<SessionState|null>
 update(value:SessionState,enabled:boolean):void
 flush():Promise<void>
 clear():Promise<void>
}
interface Dependencies {
 enabled:()=>boolean
 documents:()=>DocumentInfo[]
 folderAllowed:(path:string)=>boolean
 project:()=>string|null
 restore:(state:SessionDocument)=>Promise<DocumentInfo>
 store:Store
}
export class SessionController {
 private plan:SessionState|null=null
 private accepting=false
 private views=new Map<string,SessionDocument>()
 private closedDocuments:SessionDocument[]=[]
 constructor(private deps:Dependencies){}
 async initial(){
  this.plan=this.deps.enabled()?await this.deps.store.read(true):null
  return this.plan
 }
 ready(){this.accepting=true}
 preferenceChanged(){if(!this.deps.enabled())this.deps.store.update({version:1,documents:[],activePath:null},false)}
 update(input:unknown){
  const view=sessionViewSchema.parse(input)
  if(!this.accepting)return
  const available=new Map(this.deps.documents().map(document=>[document.id,document])),documents:SessionDocument[]=[]
  this.views.clear()
  for(const item of view.documents){
   const document=available.get(item.id)
   if(!document?.path||document.quickView||document.analysisSubset)continue
   const {id,...position}=item
   const saved:SessionDocument={...position,path:document.path,locked:!!document.locked,
    ...(document.readonly?{readonly:true}:{}),...(document.kind==='csv'?{view:document.csvView??'table'}:{})}
   documents.push(saved);this.views.set(id,saved)
  }
  if(!this.deps.enabled()){this.deps.store.update({version:1,documents:[],activePath:null},false);return}
  const active=view.activeId?this.views.get(view.activeId)?.path:null
  const state=normalizeSession({version:1,documents,activePath:active??null,
   ...(view.folder&&this.deps.folderAllowed(view.folder)?{folder:view.folder}:{}),
   ...(view.project&&view.project===this.deps.project()?{project:view.project}:{})})
  this.deps.store.update(state,true)
 }
 async restore(index:number){
  if(!Number.isInteger(index)||index<0||!this.deps.enabled())throw new SessionReferenceError()
  const state=this.plan?.documents[index]
  if(!state)throw new SessionReferenceError()
  const document=await this.deps.restore(state)
  return{document,state}
 }
 closed(document:DocumentInfo){
  if(!document.path||document.quickView||document.analysisSubset)return
  const previous=this.views.get(document.id)
  const state:SessionDocument=previous??{path:document.path,locked:!!document.locked,
   ...(document.readonly?{readonly:true}:{}),...(document.kind==='csv'?{view:document.csvView??'table'}:{}),
   mode:document.kind==='markdown'?'split':'edit',lastUsed:Date.now()}
  this.closedDocuments.push(state)
  if(this.closedDocuments.length>10)this.closedDocuments.shift()
 }
 get closedCount(){return this.closedDocuments.length}
 async reopen(){
  const state=this.closedDocuments.pop()
  if(!state)return null
  try{return{document:await this.deps.restore(state),state}}
  catch(error){this.closedDocuments.push(state);throw error}
 }
 async clear(){this.plan=null;this.views.clear();this.closedDocuments=[];await this.deps.store.clear()}
 flush(){return this.deps.store.flush()}
}

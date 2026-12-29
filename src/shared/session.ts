import {z} from 'zod'
import type {DocumentInfo} from './types'
const path=z.string().min(1).max(32768),offset=z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER)
export const sessionDocumentSchema=z.strictObject({
 path,view:z.enum(['table','text']).optional(),locked:z.boolean(),readonly:z.boolean().optional(),mode:z.enum(['edit','split','preview']),lastUsed:offset,
 selection:z.strictObject({anchor:offset,head:offset}).optional(),scroll:z.strictObject({top:z.number().nonnegative(),left:z.number().nonnegative()}).optional(),previewScroll:z.number().min(0).max(1).optional(),
})
const base={version:z.literal(1),documents:z.array(sessionDocumentSchema),activePath:path.nullable(),folder:path.optional(),project:path.optional()}
export const sessionSchema=z.strictObject({...base,documents:base.documents.max(20)})
const sessionInputSchema=z.strictObject({...base,documents:base.documents.max(1000)})
export type SessionDocument=z.infer<typeof sessionDocumentSchema>
export type SessionState=z.infer<typeof sessionSchema>
export const sessionViewSchema=z.strictObject({
 documents:z.array(sessionDocumentSchema.omit({path:true,view:true,locked:true,readonly:true}).extend({id:z.uuid()})).max(1000),
 activeId:z.uuid().nullable(),folder:path.optional(),project:path.optional(),
})
export type SessionView=z.infer<typeof sessionViewSchema>
export interface SessionStartup {session:SessionState|null;systemOpening:boolean;failures:string[];closedCount:number}
export interface RestoredSessionDocument {document:DocumentInfo;state:SessionDocument}
export function normalizeSession(input:unknown):SessionState {
 const value=sessionInputSchema.parse(input),byPath=new Map<string,{document:SessionDocument;order:number}>()
 for(const [order,document] of value.documents.entries()){
  const previous=byPath.get(document.path)
  if(!previous)byPath.set(document.path,{document,order})
  else if(previous.document.lastUsed<=document.lastUsed)byPath.set(document.path,{document,order:previous.order})
 }
 const chosen=[...byPath.values()].sort((a,b)=>b.document.lastUsed-a.document.lastUsed||b.order-a.order).slice(0,20)
 const activePath=chosen.some(item=>item.document.path===value.activePath)?value.activePath:chosen[0]?.document.path??null
 const documents=chosen.sort((a,b)=>a.order-b.order).map(item=>item.document)
 return{...value,documents,activePath}
}

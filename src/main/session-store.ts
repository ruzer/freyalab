import {open,mkdir,unlink} from 'node:fs/promises'
import {constants} from 'node:fs'
import {dirname} from 'node:path'
import {createHash} from 'node:crypto'
import {atomicWrite} from './files'
import {t} from '../shared/i18n'
import {normalizeSession,sessionSchema,type SessionState} from '../shared/session'
const maxBytes=2*1024*1024
const sha=(bytes:Buffer|string)=>createHash('sha256').update(bytes).digest('hex')
export class SessionPersistenceError extends Error {readonly code='SESSION_PERSISTENCE';constructor(){super(t('session.saveFailed'))}}
export class SessionMetadataLimitError extends Error {readonly code='SESSION_METADATA_LIMIT';constructor(){super(t('session.metadataLimit'))}}

// Solo metadatos locales. No abre las rutas que contiene y nunca almacena texto.
export class SessionStore {
 private timer?:ReturnType<typeof setTimeout>
 private pending?:SessionState
 private writes:Promise<void>=Promise.resolve()
 private loaded=false
 private future=false
 private enabled=false
 private generation=0
 private expected:string|null=null
 constructor(private path:string,private onError:(error:unknown)=>void=()=>{}){}
 async read(enabled:boolean):Promise<SessionState|null>{
  if(!enabled){this.generation++;this.enabled=false;clearTimeout(this.timer);this.timer=undefined;this.pending=undefined;return null}
  this.enabled=true;this.loaded=true;this.future=false
  let handle:Awaited<ReturnType<typeof open>>|undefined
  try{
   handle=await open(this.path,process.platform==='win32'?'r':constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK)
   const before=await handle.stat();if(!before.isFile()||before.size>maxBytes)return null
   const bytes=Buffer.alloc(before.size+1);let offset=0
   while(offset<bytes.length){const read=await handle.read(bytes,offset,bytes.length-offset,offset);if(!read.bytesRead)break;offset+=read.bytesRead}
   const after=await handle.stat()
   if(offset!==before.size||after.size!==before.size||after.mtimeMs!==before.mtimeMs)return null
   const raw=bytes.subarray(0,offset);this.expected=sha(raw)
   const data:unknown=JSON.parse(raw.toString('utf8'))
   if(data&&typeof data==='object'&&!Array.isArray(data)&&'version'in data&&typeof data.version==='number'&&data.version>1){this.future=true;return null}
   const parsed=sessionSchema.safeParse(data)
   return parsed.success?normalizeSession(parsed.data):null
  }catch{return null}finally{await handle?.close()}
 }
 update(input:unknown,enabled:boolean){
  if(this.enabled!==enabled)this.generation++
  this.enabled=enabled;clearTimeout(this.timer);this.timer=undefined
  if(!enabled){this.pending=undefined;return}
  const value=normalizeSession(input)
  if(this.future)return
  this.pending=value
  this.timer=setTimeout(()=>{this.timer=undefined;void this.flush().catch(this.onError)},300)
  this.timer.unref?.()
 }
 flush():Promise<void>{
  clearTimeout(this.timer);this.timer=undefined
  const task=this.writes.catch(()=>{}).then(async()=>{
   if(!this.enabled||!this.pending)return
   if(!this.loaded)await this.read(true)
   if(this.future){this.pending=undefined;return}
   const state=this.pending;this.pending=undefined
   if(!state||!this.enabled)return
   const generation=this.generation,data=JSON.stringify(state,null,1)+'\n'
   if(Buffer.byteLength(data)>maxBytes)throw new SessionMetadataLimitError()
   try{
    await mkdir(dirname(this.path),{recursive:true,mode:0o700})
    if(!this.enabled||generation!==this.generation)return
    await atomicWrite(this.path,data,this.expected);this.expected=sha(data)
   }catch{throw new SessionPersistenceError()}
  })
  this.writes=task;return task
 }
 async clear(){
  this.generation++
  clearTimeout(this.timer);this.timer=undefined;this.pending=undefined
  await this.writes.catch(()=>{})
  await unlink(this.path).catch(error=>{if(error.code!=='ENOENT')throw new SessionPersistenceError()})
  this.expected=null;this.loaded=false;this.future=false
 }
}

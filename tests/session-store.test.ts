import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import {mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {SessionStore} from '../src/main/session-store'
import {normalizeSession,type SessionState} from '../src/shared/session'
import {defaultSettings,settingsSchema,settingsPatchSchema} from '../src/shared/settings'
const directoryGate=vi.hoisted(()=>({path:'',reached:false,until:undefined as Promise<void>|undefined,release:()=>{}}))
vi.mock('node:fs/promises',async original=>{
 const actual=await original<typeof import('node:fs/promises')>()
 return{...actual,mkdir:async(...args:Parameters<typeof actual.mkdir>)=>{if(args[0]===directoryGate.path&&directoryGate.until){directoryGate.reached=true;await directoryGate.until}return actual.mkdir(...args)}}
})
let folder:string,path:string,store:SessionStore
const state=(count=3):SessionState=>({version:1,documents:Array.from({length:count},(_,index)=>({path:`/datos/${index}.md`,mode:'split',locked:false,lastUsed:index,selection:{anchor:index,head:index},scroll:{top:index*20,left:0}})),activePath:`/datos/${count-1}.md`,folder:'/datos'})
beforeEach(async()=>{folder=await mkdtemp(join(tmpdir(),'freya-session-'));path=join(folder,'session.json');store=new SessionStore(path)})
afterEach(async()=>{directoryGate.release();directoryGate.path='';directoryGate.until=undefined;vi.useRealTimers();await store.flush();await rm(folder,{recursive:true,force:true})})
it('SES-1: ajuste activado por defecto y perfiles anteriores conservan ese valor',()=>{
 expect(defaultSettings().reabrirUltimo).toBe(true)
 const old={...defaultSettings()} as Record<string,unknown>;delete old.reabrirUltimo
 expect(settingsSchema.parse(old).reabrirUltimo).toBe(true)
 expect(settingsPatchSchema.parse({reabrirUltimo:false})).toEqual({reabrirUltimo:false})
})
it('SES-1: conserva solo las veinte pestañas más recientes en su orden original',()=>{
 const all=state(25);all.documents[2].lastUsed=100
 const result=normalizeSession(all)
 expect(result.documents).toHaveLength(20)
 expect(result.documents.map(doc=>doc.path)).toEqual(['/datos/2.md',...Array.from({length:19},(_,index)=>`/datos/${index+6}.md`)])
 expect(result.activePath).toBe('/datos/24.md')
})
it('SES-1: agrupa cambios y escribe el último estado de forma atómica',async()=>{
 vi.useFakeTimers();await store.read(true)
 store.update(state(1),true);store.update(state(2),true);store.update(state(3),true)
 expect(await readdir(folder)).toEqual([])
 await vi.advanceTimersByTimeAsync(400);await store.flush()
 expect(JSON.parse(await readFile(path,'utf8'))).toEqual(state())
 expect(await readdir(folder)).toEqual(['session.json'])
})
it('SES-1: con el ajuste desactivado no lee el archivo ni escribe cambios pendientes',async()=>{
 await writeFile(path,'{ROTO');expect(await store.read(false)).toBeNull()
 store.update(state(),false);await store.flush()
 expect(await readFile(path,'utf8')).toBe('{ROTO')
})
it('SES-1: desactivar antes del guardado agrupado cancela esa escritura',async()=>{
 vi.useFakeTimers();store.update(state(),true);store.update(state(1),false)
 await vi.advanceTimersByTimeAsync(400);await store.flush();expect(await readdir(folder)).toEqual([])
})
it('SES-1: desactivar mientras prepara la carpeta impide empezar la escritura',async()=>{
 await store.read(true);directoryGate.path=folder;directoryGate.reached=false;directoryGate.until=new Promise(resolve=>{directoryGate.release=resolve})
 store.update(state(),true);const writing=store.flush();await vi.waitFor(()=>expect(directoryGate.reached).toBe(true))
 store.update(state(1),false);directoryGate.release();await writing
 expect(await readdir(folder)).toEqual([])
})
it.each(['{','null','[]','{"version":1,"documents":[]}'])('SES-1: una sesión dañada se ignora sin error ni modificación inmediata (%s)',async raw=>{
 await writeFile(path,raw);expect(await store.read(true)).toBeNull();expect(await readFile(path,'utf8')).toBe(raw)
})
it('SES-1: conserva una sesión futura sin interpretarla ni sobrescribirla',async()=>{
 const raw=JSON.stringify({version:2,documents:['NO INTERPRETAR'],future:'conservar'})
 await writeFile(path,raw);expect(await store.read(true)).toBeNull();store.update(state(),true);await store.flush()
 expect(await readFile(path,'utf8')).toBe(raw)
})
it.each(['text','html','content','snapshot'])('SES-1: el contrato no acepta contenido %s',key=>{
 expect(()=>normalizeSession({...state(),[key]:'CANARIO'})).toThrow()
 expect(()=>normalizeSession({...state(),documents:[{...state().documents[0],[key]:'CANARIO'}]})).toThrow()
})
it('SES-1: deduplica rutas y conserva los metadatos de la última visita',()=>{
 const input=state(2);input.documents.push({...input.documents[0],mode:'preview',lastUsed:4})
 const value=normalizeSession(input)
 expect(value.documents).toHaveLength(2);expect(value.documents[0]).toMatchObject({path:'/datos/0.md',mode:'preview',lastUsed:4})
})
it('SES-1: borrar recientes cancela el guardado pendiente y elimina la sesión sin leerla',async()=>{
 vi.useFakeTimers();await writeFile(path,JSON.stringify(state()));store.update(state(2),true)
 await store.clear();await vi.advanceTimersByTimeAsync(400);await store.flush();expect(await readdir(folder)).toEqual([])
})
it('SES-1: posiciones inválidas y campos desconocidos no se persisten',()=>{
 for(const selection of [{anchor:-1,head:0},{anchor:0,head:Infinity}])expect(()=>normalizeSession({...state(),documents:[{...state().documents[0],selection}]})).toThrow()
 expect(()=>normalizeSession({...state(),documents:[{...state().documents[0],quickView:true}]})).toThrow()
})
it('SES-1: solo guarda rutas y posiciones, sin copiar los documentos de origen',async()=>{
 await store.read(true);store.update(state(),true);await store.flush()
 const saved=await readFile(path,'utf8');expect(saved).not.toMatch(/CANARIO|contenido|snapshot|html/)
 expect(await new SessionStore(path).read(true)).toEqual(state())
})

it('SES-1: leer con el ajuste apagado cancela una escritura agrupada anterior',async()=>{
 vi.useFakeTimers();store.update(state(),true);expect(await store.read(false)).toBeNull()
 await vi.advanceTimersByTimeAsync(400);await store.flush();expect(await readdir(folder)).toEqual([])
})
it('SES-1: no sobrescribe un archivo creado por otro proceso después de leer',async()=>{
 expect(await store.read(true)).toBeNull()
 const future='{"version":2,"future":"conservar"}';await writeFile(path,future)
 store.update(state(),true)
 await expect(store.flush()).rejects.toThrow()
 expect(await readFile(path,'utf8')).toBe(future)
})

import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import {mkdir,mkdtemp,readFile,readdir,realpath,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const native=vi.hoisted(()=>({root:'',watchers:new Map<string,{closed:boolean}>(),calls:[] as {method:string;id:string}[],hold:undefined as undefined|{path:string;entered:boolean;until:Promise<void>;release:()=>void}}))
vi.mock('electron',()=>({app:{getPath:()=>native.root},dialog:{showMessageBox:vi.fn()},BrowserWindow:{getFocusedWindow:()=>undefined,getAllWindows:()=>[]}}))
vi.mock('chokidar',()=>({watch:(path:string)=>{const state={closed:false};native.watchers.set(path,state);const watcher={on:()=>watcher,close:async()=>{state.closed=true}};return watcher}}))
vi.mock('../src/main/table-client',async()=>{const {TableEngine}=await import('../src/main/table-engine');return{TableClient:class{
 engine=new TableEngine()
 async call(method:string,...args:unknown[]){native.calls.push({method,id:String(args[0])});const hold=native.hold;if(method==='open'&&hold&&args[1]===hold.path){hold.entered=true;await hold.until}return (this.engine[method as keyof typeof this.engine] as (...args:unknown[])=>unknown).apply(this.engine,args)}
 stop(){}
}}})
import {Documents} from '../src/main/documents'
let docs:Documents,first:string,second:string,csv:string
beforeEach(async()=>{
 native.root=await realpath(await mkdtemp(join(tmpdir(),'freya-quick-')));native.watchers.clear();native.calls=[];native.hold=undefined
 vi.stubEnv('FREYALAB_TEST','1')
 first=join(native.root,'uno.md');second=join(native.root,'dos.txt');csv=join(native.root,'tabla.csv')
 await writeFile(first,'# Uno\n');await writeFile(second,'Dos\r\n');await writeFile(csv,'ID,Valor\r\n001,9\r\n')
 docs=new Documents(()=>{})
})
afterEach(async()=>{native.hold?.release();await docs.closeQuickView();await docs.shutdown();vi.unstubAllEnvs();await rm(native.root,{recursive:true,force:true})})

it('VIS-1 abre bloqueado sin recientes ni recuperación y rechaza escritura',async()=>{
 const doc=await docs.quickView(first)
 expect(doc).toMatchObject({quickView:true,locked:true,dirty:false,text:'# Uno\n'})
 await expect(docs.update(doc!.id,'No debe entrar')).rejects.toThrow(/lectura|locked/i)
 await docs.checkpoint(doc!.id)
 expect(await docs.recents()).toEqual([])
 expect((await readdir(native.root)).sort()).toEqual(['dos.txt','tabla.csv','uno.md'])
 expect(await readFile(first,'utf8')).toBe('# Uno\n')
})
it('VIS-1 sustituye la vista y libera su vigilante y tabla',async()=>{
 const old=await docs.quickView(csv),current=await docs.quickView(second)
 expect(current).toMatchObject({quickView:true,locked:true,text:'Dos\r\n'})
 expect(docs.records.size).toBe(1);expect(docs.records.has(old!.id)).toBe(false)
 expect(native.watchers.get(csv)?.closed).toBe(true)
 expect(native.calls).toContainEqual({method:'close',id:old!.id})
 await expect(docs.tableEdit(current!.id,{type:'cell',rowId:'1',column:0,value:'2'})).rejects.toThrow()
 expect(await docs.recents()).toEqual([])
})
it('VIS-1 editar convierte sin recargar, conserva id/revisión y añade el reciente',async()=>{
 const shown=await docs.quickView(first),watcher=native.watchers.get(first)
 const edited=await docs.promoteQuickView(shown!.id,true)
 expect(edited).toMatchObject({id:shown!.id,locked:false,revision:shown!.revision,text:'# Uno\n'})
 expect(edited.quickView).toBeUndefined();expect(native.watchers.get(first)).toBe(watcher)
 expect(await docs.recents()).toEqual([first]);await expect(docs.update(edited.id,'# Editado')).resolves.toMatchObject({dirty:true})
})
it('VIS-1 analizar fija la pestaña y conserva el bloqueo de lectura',async()=>{
 const shown=await docs.quickView(csv),pinned=await docs.promoteQuickView(shown!.id,false)
 expect(pinned).toMatchObject({id:shown!.id,locked:true,dirty:false})
 expect(pinned.quickView).toBeUndefined();expect(await docs.recents()).toEqual([csv])
 await expect(docs.tableEdit(pinned.id,{type:'cell',rowId:'1',column:0,value:'2'})).rejects.toThrow(/lectura|locked/i)
})
it('VIS-1 un archivo ya abierto sucio se devuelve intacto sin duplicar ni bloquear',async()=>{
 const original=await docs.open(first);await docs.update(original.id,'# Pendiente')
 const viewed=await docs.quickView(first)
 expect(viewed).toMatchObject({id:original.id,locked:false,dirty:true,text:'# Pendiente'})
 expect(viewed!.quickView).toBeUndefined();expect(docs.records.size).toBe(1)
})
it('VIS-1 un borrador recuperable no vuelve editable una vista rápida',async()=>{
 await mkdir(join(native.root,'recovery'))
 await writeFile(join(native.root,'recovery','a.json'),JSON.stringify({version:1,info:{path:first},snapshot:{text:'Borrador'}}))
 expect(await docs.quickView(first)).toMatchObject({locked:true,quickView:true})
 expect(await readdir(join(native.root,'recovery'))).toEqual(['a.json'])
})
it('VIS-1 una carga tardía libera su tabla y nunca sustituye el último archivo',async()=>{
 let release!:()=>void;const until=new Promise<void>(resolve=>{release=resolve});native.hold={path:csv,entered:false,until,release}
 const slow=docs.quickView(csv);await vi.waitFor(()=>expect(native.hold?.entered).toBe(true))
 const last=await docs.quickView(first);release()
 expect(await slow).toBeNull();expect(last).toMatchObject({path:first,quickView:true})
 expect([...docs.records.keys()]).toEqual([last!.id]);expect(native.calls.filter(call=>call.method==='close')).toHaveLength(1)
})
it('VIS-1 cerrar cancela una apertura en curso sin publicar otra pestaña después',async()=>{
 let release!:()=>void;const until=new Promise<void>(resolve=>{release=resolve});native.hold={path:csv,entered:false,until,release}
 const slow=docs.quickView(csv);await vi.waitFor(()=>expect(native.hold?.entered).toBe(true))
 await docs.closeQuickView();release()
 expect(await slow).toBeNull();expect(docs.records.size).toBe(0)
})
it('VIS-1 un error queda dentro de una vista transitoria y permite seguir',async()=>{
 const failed=await docs.quickView(join(native.root,'ausente.md'))
 expect(failed).toMatchObject({quickView:true,locked:true,dirty:false,name:'ausente.md'})
 expect(failed!.quickViewError).toBeTruthy();expect(await docs.recents()).toEqual([])
 expect(await docs.quickView(first)).toMatchObject({quickView:true,path:first,text:'# Uno\n'})
 expect(docs.records.size).toBe(1)
})

it('VIS-1 abrir para editar una vista existente la fija sin otra carga',async()=>{
 const viewed=await docs.quickView(first),watcher=native.watchers.get(first)
 const edited=await docs.open(first)
 expect(edited).toMatchObject({id:viewed!.id,locked:false,text:'# Uno\n'})
 expect(edited.quickView).toBeUndefined();expect(native.watchers.get(first)).toBe(watcher)
 expect(await docs.recents()).toEqual([first])
})
it('VIS-1 fijar la vista invalida la apertura tardía y conserva la pestaña fijada',async()=>{
 const old=await docs.quickView(first)
 let release!:()=>void;const until=new Promise<void>(resolve=>{release=resolve});native.hold={path:csv,entered:false,until,release}
 const slow=docs.quickView(csv);await vi.waitFor(()=>expect(native.hold?.entered).toBe(true))
 // Ya no se puede fijar una vista sustituida: este caso fija la recién publicada
 // mientras una petición posterior aún está leyendo otra fuente.
 const current=await docs.quickView(second)
 const pinned=await docs.promoteQuickView(current!.id,true);release()
 expect(await slow).toBeNull();expect(docs.info(pinned.id)).toMatchObject({locked:false})
 expect([...docs.records.keys()]).toEqual([pinned.id]);expect(docs.records.has(old!.id)).toBe(false)
})
it('VIS-1 alternar dos vistas sin esperar no crea una pestaña de error por un cierre duplicado',async()=>{
 await docs.quickView(first)
 const [stale,last]=await Promise.all([docs.quickView(second),docs.quickView(csv)])
 expect(stale).toBeNull();expect(last).toMatchObject({path:csv,kind:'csv',quickView:true})
 expect(last!.quickViewError).toBeUndefined();expect(docs.records.size).toBe(1)
})

it('VIS-1 el cierre de aplicación espera la lectura y no publica la vista pendiente',async()=>{
 let release!:()=>void;const until=new Promise<void>(resolve=>{release=resolve});native.hold={path:csv,entered:false,until,release}
 const slow=docs.quickView(csv);await vi.waitFor(()=>expect(native.hold?.entered).toBe(true))
 const barrier=docs.holdForApplicationClose();let ready=false;void barrier.ready.then(()=>{ready=true})
 try{await Promise.resolve();await Promise.resolve();expect(ready).toBe(false)
  release();expect(await slow).toBeNull();await barrier.ready
 }finally{release();barrier.release()}
 expect(docs.records.size).toBe(0)
})

it('VIS-1 activar un documento normal cierra la vista rápida anterior sin tocar el borrador',async()=>{
 const regular=await docs.open(first);await docs.update(regular.id,'# Pendiente')
 const quick=await docs.quickView(second)
 expect(await docs.quickView(first)).toMatchObject({id:regular.id,dirty:true,locked:false,text:'# Pendiente'})
 expect(docs.records.size).toBe(1);expect(docs.records.has(quick!.id)).toBe(false)
 expect(native.watchers.get(second)?.closed).toBe(true)
})

it('VIS-1 abrir para editar durante una lectura lenta invalida la vista pendiente sin duplicar la ruta',async()=>{
 let release!:()=>void;const until=new Promise<void>(resolve=>{release=resolve});native.hold={path:csv,entered:false,until,release}
 const slow=docs.quickView(csv);await vi.waitFor(()=>expect(native.hold?.entered).toBe(true))
 native.hold=undefined
 try{
  const regular=await docs.open(csv);release()
  expect(await slow).toBeNull()
  expect([...docs.records.keys()]).toEqual([regular.id])
  expect(docs.info(regular.id)).toMatchObject({locked:false,path:csv})
 }finally{release()}
})

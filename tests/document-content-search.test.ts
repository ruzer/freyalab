import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import {mkdtemp,realpath,mkdir,writeFile,readFile,rm,symlink,unlink,rename} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,basename} from 'node:path'
import iconv from 'iconv-lite'
import type {DocumentInfo} from '../src/shared/types'
const io=vi.hoisted(()=>({folder:'',reads:0,handles:0,closed:0,fail:new Set<string>(),failDirectories:new Set<string>(),serialized:Buffer.from(''),tableCalls:[] as unknown[][],onRead:undefined as undefined|((path:string)=>Promise<void>)}))
vi.mock('electron',()=>({app:{getPath:()=>io.folder},dialog:{},BrowserWindow:{getFocusedWindow:()=>undefined,getAllWindows:()=>[]}}))
vi.mock('chokidar',()=>({watch:()=>{const watcher={on:()=>watcher,close:async()=>{}};return watcher}}))
vi.mock('../src/main/table-client',()=>({TableClient:class{stop(){}async call(...args:unknown[]){io.tableCalls.push(args);if(args[0]==='contentSnapshot')return io.serialized.byteLength>10_000_000?{tooLarge:true}:{bytes:io.serialized}}}}))
vi.mock('node:fs/promises',async original=>{
 const actual=await original<typeof import('node:fs/promises')>()
 return{...actual,readdir:async(...args:Parameters<typeof actual.readdir>)=>{if(io.failDirectories.has(String(args[0])))throw Object.assign(new Error('denied'),{code:'EACCES'});return Reflect.apply(actual.readdir,actual,args)},open:async(path:Parameters<typeof actual.open>[0],flags:Parameters<typeof actual.open>[1])=>{
  const name=String(path);if(io.fail.has(name))throw Object.assign(new Error('denied'),{code:'EACCES'})
  const handle=await actual.open(path,flags);io.handles++;let closed=false
  return new Proxy(handle,{get(target,key){
   if(key==='read')return async(buffer:Buffer,offset:number,length:number,position:number)=>{io.reads++;await io.onRead?.(name);return target.read(buffer,offset,length,position)}
   if(key==='close')return async()=>{if(!closed){closed=true;await target.close();io.handles--;io.closed++}}
   const member=Reflect.get(target,key,target);return typeof member==='function'?member.bind(target):member
  }})
 }}
})
import {Documents} from '../src/main/documents'
let docs:Documents,root:string,events:unknown[],onEvent:undefined|((event:unknown)=>void)
const releases:(()=>void)[]=[]
const request=(query:string,generation=1)=>({root,query,exact:false,generation})
async function file(name:string,content:string|Buffer){const path=join(root,name);await mkdir(join(path,'..'),{recursive:true});await writeFile(path,content);return path}
beforeEach(async()=>{
 vi.stubEnv('FREYALAB_TEST','0');io.folder=await realpath(await mkdtemp(join(tmpdir(),'freya-bus1-')));root=join(io.folder,'root');await mkdir(root)
 Object.assign(io,{reads:0,handles:0,closed:0,fail:new Set<string>(),failDirectories:new Set<string>(),serialized:Buffer.from(''),tableCalls:[],onRead:undefined});events=[];onEvent=undefined;docs=new Documents(event=>{events.push(event);onEvent?.(event)});docs.roots.add(root)
})
afterEach(async()=>{for(const release of releases.splice(0))release();docs.records.clear();await docs.shutdown();vi.restoreAllMocks();await rm(io.folder,{recursive:true,force:true});vi.unstubAllEnvs()})
it('BUS-1: la ruta visible es relativa a la raíz canónica aunque la solicitud use otra forma',async()=>{
 const path=await file('sub/alfa.md','unicornio'),result=await docs.findContent({...request('unicornio'),root:root+'/.'})
 expect(result.files[0]).toMatchObject({path,relativePath:join('sub','alfa.md')})
})
it('BUS-1: usa scanFiles para todos los formatos y publica el primer resultado antes de terminar',async()=>{
 await file('alfa.md','El unicornio está aquí.');await file('sub/beta.txt','Unicornio');await file('diagrama.mmd','flowchart LR\n A[unicornio]');await file('datos.csv','a,b\n1,"unicornio\ndentro"');await file('datos.tsv','a\tb\n1\tunicornio');await file('.oculto.md','unicornio');await file('node_modules/oculto.md','unicornio');await file('binario.exe','unicornio')
 const result=await docs.findContent(request('unicornio'))
 expect(result.total).toBe(5);expect(result.files.map(file=>file.name).sort()).toEqual(['alfa.md','beta.txt','datos.csv','datos.tsv','diagrama.mmd']);expect(result.done).toBe(true);expect(result.cancelled).toBe(false)
 expect(events).toContainEqual(expect.objectContaining({type:'content-search',contentSearch:expect.objectContaining({generation:1,done:false,total:1})}));expect(io.handles).toBe(0)
})
it('BUS-1: decodifica UTF-16 LE/BE y Windows-1252 con posiciones CRLF y emoji originales',async()=>{
 await file('le.txt',iconv.encode('uno\r\nÍndice 😄','utf16le',{addBOM:true}));await file('be.md',iconv.encode('Índice','utf16be',{addBOM:true}));await file('western.txt',iconv.encode('Índice','win1252'))
 const result=await docs.findContent(request('indice'));expect(result.total).toBe(3)
 expect(result.files.find(file=>file.name==='le.txt')?.matches).toMatchObject([{line:2,from:5,to:11}]);expect(io.handles).toBe(0)
})
it('BUS-1: omite tamaño mayor de diez MB antes de leer y cuenta errores de lectura sin toast',async()=>{
 await file('grande.txt',Buffer.alloc(10_000_001,120));const denied=await file('denegado.md','unicornio');io.fail.add(denied)
 const result=await docs.findContent(request('unicornio'));expect(result.omittedSize).toBe(1);expect(result.omittedRead).toBe(1);expect(result.total).toBe(0);expect(io.reads).toBe(0);expect(events).not.toContainEqual(expect.objectContaining({type:'error'}))
})
it('BUS-1: nunca sigue un enlace externo ni presenta contenido binario como texto',async()=>{
 const outside=join(io.folder,'secreto.md');await writeFile(outside,'unicornio');await symlink(outside,join(root,'enlace.md'));await file('binario.md',Buffer.from('unicornio\0\0\0\x01'))
 const result=await docs.findContent(request('unicornio'));expect(result.total).toBe(0);expect(result.omittedRead).toBe(1);expect(io.handles).toBe(0)
})
it('BUS-1: borrado durante la lectura se cuenta omitido y cierra el descriptor',async()=>{
 const path=await file('borrado.md','unicornio');let removed=false;io.onRead=async current=>{if(current===path&&!removed){removed=true;await unlink(path)}}
 const result=await docs.findContent(request('unicornio'));expect(result.omittedRead).toBe(1);expect(result.total).toBe(0);expect(io.handles).toBe(0);expect(io.closed).toBe(1)
})
it('BUS-1: no mezcla consulta cancelada con una posterior y libera el descriptor antes del relevo',async()=>{
 await file('alfa.md','unicornio y dragón');let release!:()=>void;const pending=new Promise<void>(resolve=>{release=resolve});releases.push(release)
 let held=false;io.onRead=async()=>{if(!held){held=true;await pending}}
 const first=docs.findContent(request('unicornio'));await vi.waitFor(()=>expect(io.reads).toBe(1));const second=docs.findContent(request('dragón',2));release()
 expect((await first).cancelled).toBe(true);const result=await second;expect(result.total).toBe(1);expect(result.generation).toBe(2);expect(result.files[0].matches[0].preview).toContain('dragón');expect(io.handles).toBe(0)
})
it('BUS-1: cancelar explícitamente conserva el archivo y termina sin error público',async()=>{
 const path=await file('alfa.md','unicornio'),before=await readFile(path);io.onRead=async()=>{docs.cancelContentSearch()}
 const result=await docs.findContent(request('unicornio'));expect(result.cancelled).toBe(true);expect(events).not.toContainEqual(expect.objectContaining({type:'error'}));expect((await readFile(path)).equals(before)).toBe(true);expect(io.handles).toBe(0)
})
it('BUS-1: mil coincidencias son un límite explícito, sin continuar ni fingir recuento completo',async()=>{
 await file('muchas.txt','unicornio '.repeat(1001));const result=await docs.findContent(request('unicornio'))
 expect(result.total).toBe(1000);expect(result.limited).toBe(true);expect(result.files.reduce((total,file)=>total+file.matches.length,0)).toBe(1000);expect(io.handles).toBe(0)
})
function opened(path:string,kind:DocumentInfo['kind'],text:string,csvView?:'table'|'text'){
 const info={id:'open-document',path,name:basename(path),kind,text,dirty:true,readonly:false,revision:7,csvView,encoding:'utf8'} as DocumentInfo
 const record={info,text,undo:['anterior'],redo:[],root,saving:false,textFormat:{encoding:'utf8' as const,bom:false}}
 docs.records.set(info.id,record);return record
}
it.each(['markdown','text','mermaid'] as const)('BUS-1: busca el borrador %s y conserva original, revisión e historial',async kind=>{
 const extension=kind==='markdown'?'md':kind==='mermaid'?'mmd':'txt',path=await file('abierto.'+extension,'viejo en disco'),record=opened(path,kind,'unicornio sin guardar')
 expect((await docs.findContent(request('unicornio'))).total).toBe(1);expect((await docs.findContent(request('viejo',2))).total).toBe(0)
 expect(await readFile(path,'utf8')).toBe('viejo en disco');expect(record).toMatchObject({text:'unicornio sin guardar',undo:['anterior'],redo:[],info:{dirty:true,revision:7}})
})
it('BUS-1: CSV Tabla busca la serialización completa del worker sin pasar filtros ni selección',async()=>{
 const path=await file('datos.csv','id,valor\n1,viejo\n'),record=opened(path,'csv','', 'table');io.serialized=Buffer.from('id,valor\n1,"unicornio\ndentro"\n')
 const result=await docs.findContent(request('unicornio'));expect(result.total).toBe(1);expect(result.files[0].matches[0].line).toBe(2);expect(io.tableCalls).toEqual([['contentSnapshot',record.info.id]])
 expect(await readFile(path,'utf8')).toContain('viejo');expect(record.info).toMatchObject({dirty:true,revision:7})
})
it('BUS-1: CSV Texto busca su borrador sin arrancar una serialización de tabla',async()=>{
 const path=await file('datos.csv','id,valor\n1,viejo\n');opened(path,'csv','id,valor\n1,unicornio\n','text')
 expect((await docs.findContent(request('unicornio'))).total).toBe(1);expect(io.tableCalls).toEqual([])
})
it('BUS-1: un CSV editado que supera el tope se omite aunque el archivo original sea pequeño',async()=>{
 const path=await file('datos.csv','a\n1\n');opened(path,'csv','', 'table');io.serialized=Buffer.alloc(10_000_001,120)
 const result=await docs.findContent(request('unicornio'));expect(result.omittedSize).toBe(1);expect(result.total).toBe(0)
})
it('BUS-1: una subcarpeta sin permiso deja una omisión explícita, sin inventar archivos recorridos',async()=>{
 await file('forbidden/secreto.md','unicornio');io.failDirectories.add(join(root,'forbidden'));await file('visible.md','unicornio')
 const result=await docs.findContent(request('unicornio'));expect(result.total).toBe(1);expect(result.omittedDirectories).toBe(1);expect(result.limited).toBe(true);expect(result.scanned).toBe(1);expect(result.omittedRead).toBe(0)
})
it('BUS-1: cambiar la raíz antes de terminar no publica lotes de la búsqueda anterior',async()=>{
 await file('alfa.md','unicornio');const next=join(io.folder,'next');await mkdir(next);await writeFile(join(next,'beta.md'),'dragón');docs.roots.add(next)
 let release!:()=>void;const pending=new Promise<void>(resolve=>{release=resolve});releases.push(release);let held=false;io.onRead=async()=>{if(!held){held=true;await pending}}
 const first=docs.findContent(request('unicornio'));await vi.waitFor(()=>expect(io.reads).toBe(1));const second=docs.findContent({...request('dragón',2),root:next});release()
 expect((await first).cancelled).toBe(true);const result=await second;expect(result.root).toBe(next);expect(result.files.map(file=>file.name)).toEqual(['beta.md']);expect(io.handles).toBe(0)
})
it('BUS-1: cerrar la aplicación cancela y espera al lector antes de concluir shutdown',async()=>{
 await file('alfa.md','unicornio');let stop:Promise<void>|undefined;io.onRead=async()=>{stop??=docs.shutdown()}
 const result=await docs.findContent(request('unicornio'));await stop;expect(result.cancelled).toBe(true);expect(io.handles).toBe(0)
})
it('BUS-1: revocar autorización durante la lectura impide publicar su contenido',async()=>{
 await file('alfa.md','unicornio');io.onRead=async()=>{docs.roots.clear()}
 const result=await docs.findContent(request('unicornio'));expect(result.total).toBe(0);expect(result.cancelled).toBe(true);expect(result.limited).toBe(true);expect(io.handles).toBe(0)
})
it('BUS-1: si cambia un borrador retira también las coincidencias progresivas de su revisión vieja',async()=>{
 const path=await file('alfa.md','disco'),record=opened(path,'markdown','unicornio unicornio');let changed=false
 onEvent=event=>{const update=event as {type:string;contentSearch?:{total:number}};if(!changed&&update.type==='content-search'&&update.contentSearch?.total===1){changed=true;record.text='dragón';record.info.revision++}}
 const result=await docs.findContent(request('unicornio'));expect(result.total).toBe(0);expect(result.files).toEqual([]);expect(result.omittedRead).toBe(1)
 expect(events).toContainEqual(expect.objectContaining({type:'content-search',contentSearch:expect.objectContaining({removed:[path]})}))
})
it('BUS-1: sustituir el archivo por un symlink durante lectura no publica el destino exterior',async()=>{
 const path=await file('alfa.md','unicornio'),outside=join(io.folder,'secreto.md');await writeFile(outside,'unicornio SECRETO_EXTERIOR');let replaced=false
 io.onRead=async current=>{if(!replaced&&current===path){replaced=true;await unlink(path);await symlink(outside,path)}}
 const result=await docs.findContent(request('unicornio'));expect(result.total).toBe(0);expect(result.omittedRead).toBe(1);expect(io.handles).toBe(0)
 expect(JSON.stringify(events)).not.toContain('SECRETO_EXTERIOR')
})
it('BUS-1: sustituir la raíz retira todos los resultados asociados a esa ruta',async()=>{
 await file('alfa.md','unicornio');await file('beta.md','unicornio');const outside=join(io.folder,'outside');await mkdir(outside);await writeFile(join(outside,'beta.md'),'SECRETO_EXTERIOR');let replaced=false
 io.onRead=async path=>{if(!replaced&&basename(path)==='beta.md'){replaced=true;await rename(root,join(io.folder,'original'));await symlink(outside,root,process.platform==='win32'?'junction':'dir')}}
 const result=await docs.findContent(request('unicornio'));expect(result.files).toEqual([]);expect(result.total).toBe(0);expect(result.cancelled).toBe(true);expect(result.limited).toBe(true);expect(io.handles).toBe(0)
 expect(JSON.stringify(events)).not.toContain('SECRETO_EXTERIOR')
})
it('BUS-1: acepta exactamente diez MB sin ampliar la lectura y rechaza una raíz no autorizada',async()=>{
 const bytes=Buffer.alloc(10_000_000,120);Buffer.from('unicornio\n'.repeat(1000)).copy(bytes);await file('limite.txt',bytes)
 const result=await docs.findContent(request('unicornio'));expect(result.omittedSize).toBe(0);expect(result.total).toBe(1000);expect(io.handles).toBe(0)
 const outside=join(io.folder,'outside');await mkdir(outside);await writeFile(join(outside,'secreto.txt'),'unicornio');const reads=io.reads
 await expect(docs.findContent({...request('unicornio'),root:outside})).rejects.toThrow(/autorizada|authorized/);expect(io.reads).toBe(reads)
})
it('BUS-1: conserva el tope de mil carpetas de scanFiles sin declarar completa la lista',async()=>{
 await file('raiz.md','unicornio')
 for(let i=0;i<1001;i++)await file(`carpeta${String(i).padStart(4,'0')}/dato.txt`,'sin coincidencia')
 const result=await docs.findContent(request('unicornio'));expect(result.total).toBe(1);expect(result.limited).toBe(true);expect(result.scanned).toBe(1000);expect(result.omittedDirectories).toBe(0);expect(io.handles).toBe(0)
})

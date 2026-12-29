import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import {mkdtemp,realpath,writeFile,readFile,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import iconv from 'iconv-lite'
const state=vi.hoisted(()=>({folder:'',calls:[] as unknown[][],hold:undefined as undefined|{method:string;reached:boolean;until:Promise<void>},release:()=>{}}))
vi.mock('electron',()=>({app:{getPath:()=>state.folder},dialog:{},BrowserWindow:{getFocusedWindow:()=>undefined,getAllWindows:()=>[]}}))
vi.mock('chokidar',()=>({watch:()=>{const watcher={on:()=>watcher,close:async()=>{}};return watcher}}))
vi.mock('../src/main/table-client',async()=>{const {TableEngine}=await import('../src/main/table-engine');return{TableClient:class{
 engine=new TableEngine()
 async call(method:string,...args:unknown[]){
  state.calls.push([method,...args]);if(state.hold?.method===method){state.hold.reached=true;await state.hold.until}
  if(method==='checkpoint')return JSON.stringify({version:1,info:args[1],savedAt:new Date().toISOString(),snapshot:await this.engine.snapshot(String(args[0]))})
  return(this.engine as unknown as Record<string,(...values:unknown[])=>unknown>)[method](...args)
 }
 stop(){}
}}})
import {Documents} from '../src/main/documents'
import {TableEngine} from '../src/main/table-engine'
let docs:Documents,root:string,path:string
beforeEach(async()=>{state.folder=await realpath(await mkdtemp(join(tmpdir(),'freya-bus-table-')));root=join(state.folder,'root');await import('node:fs/promises').then(fs=>fs.mkdir(root));path=join(root,'datos.csv');state.calls=[];state.hold=undefined;state.release=()=>{};docs=new Documents(()=>{});docs.roots.add(root)})
afterEach(async()=>{state.release();state.hold=undefined;await docs.shutdown();vi.restoreAllMocks();await rm(state.folder,{recursive:true,force:true})})
const request=(query:string)=>({root,query,exact:false,generation:1})

it('BUS-1: un CSV editado y filtrado se busca completo sin cambiar valores, revisión ni original',async()=>{
 const original='id,valor\n1,viejo\n2,solo visible\n';await writeFile(path,original);const doc=await docs.open(path)
 await docs.tableEdit(doc.id,{type:'cell',rowId:'1',column:1,value:'unicornio oculto'})
 const page=await docs.table.call('page',doc.id,{search:'solo visible',offset:0,limit:10,requestId:1});expect(page.matched).toBe(1)
 const before=docs.info(doc.id),result=await docs.findContent(request('unicornio'))
 expect(result.total).toBe(1);expect(result.files[0].matches[0].preview).toContain('unicornio oculto');expect(docs.info(doc.id)).toEqual(before);expect(await readFile(path,'utf8')).toBe(original)
 expect(state.calls).toContainEqual(['contentSnapshot',doc.id]);expect(state.calls.filter(call=>call[0]==='serialize')).toEqual([])
 await docs.undo(doc.id);expect((await docs.findContent(request('unicornio'))).total).toBe(0)
})
it('BUS-1: snapshot conserva códec UTF-16 y celda multilínea también en modo lectura',async()=>{
 const original=iconv.encode('id,valor\r\n1,viejo\r\n','utf16le',{addBOM:true});await writeFile(path,original);const doc=await docs.open(path)
 await docs.tableEdit(doc.id,{type:'cell',rowId:'1',column:1,value:'unicornio\r\nÍNDICE'});await docs.setLocked(doc.id,true)
 const result=await docs.findContent(request('indice'));expect(result.total).toBe(1);expect(result.files[0].matches[0].line).toBe(3);expect(result.files[0].matches[0].preview).toContain('ÍNDICE');expect((await readFile(path)).equals(original)).toBe(true)
})
it('BUS-1: espera una edición encolada antes de capturar la revisión del snapshot',async()=>{
 await writeFile(path,'id,valor\n1,viejo\n');const doc=await docs.open(path);await docs.tableEdit(doc.id,{type:'cell',rowId:'1',column:1,value:'borrador previo'})
 let release!:()=>void;const until=new Promise<void>(resolve=>{release=resolve});state.release=release;state.hold={method:'edit',reached:false,until}
 const edit=docs.tableEdit(doc.id,{type:'cell',rowId:'1',column:1,value:'unicornio final'});await vi.waitFor(()=>expect(state.hold?.reached).toBe(true))
 const values=docs.records.values.bind(docs.records);vi.spyOn(docs.records,'values').mockImplementation(()=>{queueMicrotask(release);return values()})
 const result=await docs.findContent(request('unicornio'));await edit
 expect(result.total).toBe(1);expect(result.omittedRead).toBe(0);expect(result.files[0].matches[0].preview).toContain('unicornio final')
})
it('BUS-1: el motor no transfiere un snapshot que supera diez MB y conserva la exportación normal',async()=>{
 await writeFile(path,'id,valor\n'+Array.from({length:11},(_,i)=>`${i+1},x`).join('\n')+'\n');const engine=new TableEngine();await engine.open('tabla',path)
 await engine.edit('tabla',{type:'paste',rowId:'1',column:1,values:Array.from({length:11},()=>['x'.repeat(999_000)])})
 const result=await engine.contentSnapshot('tabla');expect('tooLarge'in result).toBe(true);expect(Object.keys(result)).toEqual(['tooLarge'])
 const normal=await engine.serialize('tabla');expect(normal.byteLength).toBeGreaterThan(10_000_000);await engine.close('tabla')
})

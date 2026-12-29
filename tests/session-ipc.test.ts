import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import {mkdtemp,mkdir,readdir,readFile,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import type {DocumentInfo,SaveOutcome} from '../src/shared/types'
const sessionWriteGate=vi.hoisted(()=>({reached:false,until:undefined as Promise<void>|undefined,error:undefined as Error|undefined,release:()=>{}}))
vi.mock('../src/main/files',async original=>{
 const actual=await original<typeof import('../src/main/files')>()
 return{...actual,atomicWrite:async(...args:Parameters<typeof actual.atomicWrite>)=>{if(args[0].endsWith('session.json')){if(sessionWriteGate.error)throw sessionWriteGate.error;if(sessionWriteGate.until){sessionWriteGate.reached=true;await sessionWriteGate.until}}return actual.atomicWrite(...args)}}
})

const native=vi.hoisted(()=>({profile:'',ready:async()=>{},handle:vi.fn(),contents:{id:1,mainFrame:{},send:vi.fn(),on:vi.fn(),setWindowOpenHandler:vi.fn(),session:{setPermissionRequestHandler:vi.fn(),webRequest:{onBeforeRequest:vi.fn()}}}}))
vi.mock('electron',()=>({
 app:{on:vi.fn(),setPath:vi.fn(),setName:vi.fn(),getPath:()=>native.profile,getVersion:()=> '0.1.0-alpha.5',getPreferredSystemLanguages:()=>['es'],requestSingleInstanceLock:()=>true,isPackaged:true,whenReady:()=>({then:(ready:()=>Promise<void>)=>{native.ready=ready;return{catch:vi.fn()}}})},
 BrowserWindow:class{webContents=native.contents;on=vi.fn();isDestroyed=()=>false;setMenuBarVisibility=vi.fn();loadFile=async()=>{}},
 dialog:{showOpenDialog:async()=>({canceled:true,filePaths:[]})},ipcMain:{handle:native.handle,on:vi.fn()},shell:{},clipboard:{},Menu:{buildFromTemplate:vi.fn(),setApplicationMenu:vi.fn()},utilityProcess:{},
}))
vi.mock('chokidar',()=>({watch:()=>{const watcher={on:()=>watcher,close:async()=>{}};return watcher}}))
vi.mock('../build/icon.png?asset',()=>({default:'icon.png'}))
vi.mock('../src/main/sql-service',()=>({SqlService:class{forget=()=>{}}}))
vi.mock('../src/main/pandoc',async original=>({...await original<typeof import('../src/main/pandoc')>(),detectPandoc:async()=>({available:false,reason:'Prueba sin Pandoc'})}))
vi.mock('../src/main/updates',async original=>({...await original<typeof import('../src/main/updates')>(),UpdatesService:class{startup=async()=>null}}))

type Handler=(event:unknown,operation:string,...args:unknown[])=>Promise<unknown>
const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==','base64')
const request=()=>({revision:0,from:0,to:0,mime:'image/png',data:PNG})
const sender=()=>({sender:native.contents,senderFrame:native.contents.mainFrame})
let handler:Handler,root:string,document:DocumentInfo
const invoke=(operation:string,...args:unknown[])=>handler(sender(),operation,...args)
beforeEach(async()=>{
 vi.resetModules();vi.clearAllMocks()
 sessionWriteGate.error=undefined
 root=await mkdtemp(join(tmpdir(),'freya-image-ipc-'));native.profile=join(root,'perfil')
 const path=join(root,'nota.md');await writeFile(path,'texto')
 vi.stubEnv('FREYALAB_TEST','1');vi.stubEnv('FREYALAB_TEST_OPEN',JSON.stringify([path]));vi.stubEnv('FREYALAB_USER_DATA',native.profile)
 await mkdir(native.profile,{recursive:true});await writeFile(join(native.profile,'session.json'),JSON.stringify({version:1,documents:[{path,mode:'preview',locked:true,lastUsed:1}],activePath:path}))
 await import('../src/main/index');await native.ready()
 handler=native.handle.mock.calls.find(([channel])=>channel==='freya')![1] as Handler
 document=((await invoke('documents')) as DocumentInfo[])[0]
})
afterEach(async()=>{sessionWriteGate.release();sessionWriteGate.until=undefined;sessionWriteGate.error=undefined;if(document){await invoke('save',document.id);await invoke('close',document.id)}vi.unstubAllEnvs();await rm(root,{recursive:true,force:true})})

it('SES-1: el renderer restaura solo índices del plan local validado',async()=>{
 const start=await invoke('session:initial') as {session:{documents:unknown[]};systemOpening:boolean}
 expect(start.session.documents).toHaveLength(1);expect(start.systemOpening).toBe(true)
 expect(await invoke('session:restore',0)).toMatchObject({document:{id:document.id,path:document.path},state:{locked:true,mode:'preview'}})
 for(const args of [[-1],[1],['/AJENO'],[0,'extra']])await expect(invoke('session:restore',...args)).rejects.toThrow()
})
it('SES-1: contratos cerrados y autoridad de las rutas en main',async()=>{
 await invoke('session:initial');await invoke('session:ready')
 for(const [operation,args] of [
  ['session:initial',['extra']],['session:ready',['extra']],['session:update',[{documents:[],activeId:null,text:'CANARIO'}]],
  ['session:update',[{documents:[{id:document.id,path:'/AJENO',mode:'edit',lastUsed:1}],activeId:document.id}]],['session:reopen',['extra']],
 ] as [string,unknown[]][])await expect(invoke(operation,...args)).rejects.toThrow()
 await invoke('session:update',{documents:[{id:document.id,mode:'split',lastUsed:2,selection:{anchor:1,head:2}}],activeId:document.id})
 await invoke('session:flush')
 const raw=JSON.parse(await readFile(join(native.profile,'session.json'),'utf8'))
 expect(raw).toMatchObject({documents:[{path:document.path,mode:'split',locked:false,selection:{anchor:1,head:2}}]})
 expect(JSON.stringify(raw)).not.toContain('CANARIO');expect(JSON.stringify(raw)).not.toContain('texto')
})
it('SES-1: cerrar alimenta la lista efímera y reabrir no inventa un atajo',async()=>{
 await invoke('session:initial');await invoke('session:ready')
 expect(await invoke('close',document.id)).toBe(true)
 expect(await invoke('session:reopen')).toMatchObject({document:{path:document.path}})
 document=((await invoke('documents')) as DocumentInfo[])[0]
})
it('SES-1: desactivar espera una escritura ya emitida antes de confirmar el ajuste',async()=>{
 await invoke('session:initial');await invoke('session:ready')
 await invoke('session:update',{documents:[{id:document.id,mode:'edit',lastUsed:2}],activeId:document.id})
 sessionWriteGate.reached=false;sessionWriteGate.until=new Promise(resolve=>{sessionWriteGate.release=resolve})
 const writing=invoke('session:flush');await vi.waitFor(()=>expect(sessionWriteGate.reached).toBe(true))
 let acknowledged=false;const disabling=invoke('settings:set',{reabrirUltimo:false}).then(value=>{acknowledged=true;return value})
 await vi.waitFor(async()=>expect((await invoke('settings:get') as {values:{reabrirUltimo:boolean}}).values.reabrirUltimo).toBe(false))
 expect(acknowledged).toBe(false)
 sessionWriteGate.release();await Promise.all([writing,disabling])
 expect(acknowledged).toBe(true)
 const before=await readFile(join(native.profile,'session.json'),'utf8')
 await invoke('session:update',{documents:[{id:document.id,mode:'edit',lastUsed:3}],activeId:document.id});await invoke('session:flush')
 expect(await readFile(join(native.profile,'session.json'),'utf8')).toBe(before)
})
it('SES-1: un fallo al guardar por IPC no expone la ruta del perfil',async()=>{
 await invoke('session:initial');await invoke('session:ready')
 const previous=await readFile(join(native.profile,'session.json'),'utf8')
 await invoke('session:update',{documents:[{id:document.id,mode:'edit',lastUsed:2}],activeId:document.id})
 sessionWriteGate.error=Object.assign(new Error('EACCES: /PERFIL_PRIVADO/session.json'),{code:'EACCES'})
 await expect(invoke('session:flush')).rejects.toThrow('No se pudo guardar la sesión. Tus documentos siguen abiertos.')
 expect(await invoke('documents')).toMatchObject([{id:document.id,path:document.path}])
 expect(await readFile(join(native.profile,'session.json'),'utf8')).toBe(previous)
})

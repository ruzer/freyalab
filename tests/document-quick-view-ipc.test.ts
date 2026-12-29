import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import {mkdtemp,readdir,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import type {DocumentInfo,SaveOutcome} from '../src/shared/types'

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
 root=await mkdtemp(join(tmpdir(),'freya-image-ipc-'));native.profile=join(root,'perfil')
 const path=join(root,'nota.md');await writeFile(path,'texto')
 vi.stubEnv('FREYALAB_TEST','1');vi.stubEnv('FREYALAB_TEST_OPEN',JSON.stringify([path]));vi.stubEnv('FREYALAB_USER_DATA',native.profile)
 await import('../src/main/index');await native.ready()
 handler=native.handle.mock.calls.find(([channel])=>channel==='freya')![1] as Handler
 document=((await invoke('documents')) as DocumentInfo[])[0]
})
afterEach(async()=>{if(document){await invoke('save',document.id);await invoke('close',document.id)}vi.unstubAllEnvs();await rm(root,{recursive:true,force:true})})

it('VIS-1: la apertura, fijado y cierre por IPC usan un remitente autorizado',async()=>{
 const quick=await invoke('quickView',join(root,'otro.txt')) as DocumentInfo
 expect(quick).toMatchObject({quickView:true,locked:true,quickViewError:expect.any(String)})
 const doc=await invoke('quickView',join(root,'nota.md')) as DocumentInfo
 // Ya abierto: no se crea una copia ni se fuerza lectura.
 expect(doc).toMatchObject({id:document.id,locked:false})
 await invoke('closeQuickView');expect((await invoke('documents')) as DocumentInfo[]).toHaveLength(1)
})
it.each([
 ['quickView',[]],['quickView',['']],['quickView',['/x','extra']],
 ['promoteQuickView',['ajeno',true]],['promoteQuickView',[()=>document.id,'true']],
 ['closeQuickView',['extra']],
])('VIS-1: rechaza argumentos fuera de contrato %s %j',async(operation,args)=>{
 const values=(args as unknown[]).map(value=>typeof value==='function'?value():value)
 await expect(invoke(operation,...values)).rejects.toThrow('Datos de operación no válidos.')
})
it('VIS-1: no acepta otro remitente ni subframe',async()=>{
 for(const event of [{sender:{},senderFrame:native.contents.mainFrame},{sender:native.contents,senderFrame:{}}]){
  await expect(handler(event,'quickView',join(root,'nota.md'))).rejects.toThrow('Origen no autorizado.')
 }
})

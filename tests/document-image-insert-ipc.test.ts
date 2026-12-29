import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import {mkdtemp,readdir,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import type {DocumentInfo,SaveOutcome} from '../src/shared/types'

const native=vi.hoisted(()=>({profile:'',ready:async()=>{},handle:vi.fn(),contents:{id:1,mainFrame:{},send:vi.fn(),on:vi.fn(),setWindowOpenHandler:vi.fn(),session:{setPermissionRequestHandler:vi.fn(),webRequest:{onBeforeRequest:vi.fn()}}}}))
vi.mock('electron',()=>({
 app:{on:vi.fn(),setPath:vi.fn(),setName:vi.fn(),getPath:()=>native.profile,getVersion:()=> '0.1.0-alpha.5',getPreferredSystemLanguages:()=>['es'],requestSingleInstanceLock:()=>true,isPackaged:true,whenReady:()=>({then:(ready:()=>Promise<void>)=>{native.ready=ready;return{catch:vi.fn()}}})},
 BrowserWindow:class{static getFocusedWindow=()=>undefined;static getAllWindows=()=>[];webContents=native.contents;on=vi.fn();isDestroyed=()=>false;setMenuBarVisibility=vi.fn();loadFile=async()=>{}},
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

it('inserta por el IPC público con un remitente autorizado',async()=>{
 expect(await invoke('insertImage',document.id,request()) as SaveOutcome).toMatchObject({dirty:true,revision:1,assets:{copied:1,warnings:[]}})
 expect(await readdir(root)).toContain('nota.assets')
})

it.each([
 ()=>[document.id,{...request(),revision:-1}],
 ()=>[document.id,{...request(),from:0.5}],
 ()=>[document.id,{...request(),data:[1,2,3]}],
 ()=>[document.id,{...request(),path:'/AJENO'}],
 ()=>[document.id,request(),'/AJENO'],
 ()=>['otro',request()]
])('rechaza argumentos ajenos al contrato sin escribir activos',async args=>{
 await expect(invoke('insertImage',...args())).rejects.toThrow('Datos de operación no válidos.')
 expect(await readdir(root)).not.toContain('nota.assets')
})

it('rechaza otro remitente y subframes antes de crear activos',async()=>{
 await expect(handler({sender:{},senderFrame:native.contents.mainFrame},'insertImage',document.id,request())).rejects.toThrow('Origen no autorizado.')
 await expect(handler({sender:native.contents,senderFrame:{}},'insertImage',document.id,request())).rejects.toThrow('Origen no autorizado.')
 expect(await readdir(root)).not.toContain('nota.assets')
})

it('FMT1 selector acepta solo id/revisión/rango y cancelar conserva el documento',async()=>{
 expect(await invoke('chooseImage',document.id,{revision:0,from:0,to:0})).toBeNull()
 expect(await readdir(root)).not.toContain('nota.assets')
})
it.each([
 {revision:0,from:0,to:0,path:'/AJENO'},
 {revision:0,from:0,to:0,data:new Uint8Array()},
 {revision:-1,from:0,to:0},
 {revision:0,from:0.5,to:0}
])('FMT1 selector rechaza propiedades y rangos fuera del contrato: %j',async request=>{
 await expect(invoke('chooseImage',document.id,request)).rejects.toThrow('Datos de operación no válidos.')
 expect(await readdir(root)).not.toContain('nota.assets')
})
it('FMT1 Emoji no admite argumentos y no expone una ruta genérica de comandos',async()=>{
 await expect(invoke('application:emoji','file.open')).rejects.toThrow('Datos de operación no válidos.')
 expect(await invoke('application:emoji')).toBeUndefined()
})

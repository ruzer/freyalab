import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import {mkdtemp,mkdir,readdir,readFile,rm,writeFile} from 'node:fs/promises'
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
 await mkdir(native.profile,{recursive:true});await writeFile(join(native.profile,'session.json'),JSON.stringify({version:1,documents:[{path,mode:'preview',locked:true,lastUsed:1}],activePath:path}))
 await import('../src/main/index');await native.ready()
 handler=native.handle.mock.calls.find(([channel])=>channel==='freya')![1] as Handler
 document=((await invoke('documents')) as DocumentInfo[])[0]
})
afterEach(async()=>{if(document){await invoke('save',document.id);await invoke('close',document.id)}vi.unstubAllEnvs();await rm(root,{recursive:true,force:true})})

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

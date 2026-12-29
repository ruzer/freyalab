import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import {mkdtemp,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import type {ContentSearchUpdate} from '../src/shared/content-search'

const native=vi.hoisted(()=>({profile:'',ready:async()=>{},handle:vi.fn(),contents:{id:1,mainFrame:{},send:vi.fn(),on:vi.fn(),setWindowOpenHandler:vi.fn(),session:{setPermissionRequestHandler:vi.fn(),webRequest:{onBeforeRequest:vi.fn()}}}}))
vi.mock('electron',()=>({
 app:{on:vi.fn(),setPath:vi.fn(),setName:vi.fn(),getPath:()=>native.profile,getVersion:()=> '0.1.0-alpha.5',getPreferredSystemLanguages:()=>['es'],requestSingleInstanceLock:()=>true,isPackaged:true,whenReady:()=>({then:(ready:()=>Promise<void>)=>{native.ready=ready;return{catch:vi.fn()}}})},
 BrowserWindow:class{webContents=native.contents;on=vi.fn();isDestroyed=()=>false;setMenuBarVisibility=vi.fn();loadFile=async()=>{}},
 dialog:{showOpenDialog:async()=>({canceled:true,filePaths:[]})},ipcMain:{handle:native.handle,on:vi.fn()},shell:{},clipboard:{},Menu:{buildFromTemplate:vi.fn(),setApplicationMenu:vi.fn()},utilityProcess:{},
}))
vi.mock('../build/icon.png?asset',()=>({default:'icon.png'}))
vi.mock('../src/main/sql-service',()=>({SqlService:class{forget=()=>{}}}))
vi.mock('../src/main/pandoc',async original=>({...await original<typeof import('../src/main/pandoc')>(),detectPandoc:async()=>({available:false,reason:'Prueba sin Pandoc'})}))
vi.mock('../src/main/updates',async original=>({...await original<typeof import('../src/main/updates')>(),UpdatesService:class{startup=async()=>null}}))

type Handler=(event:unknown,operation:string,...args:unknown[])=>Promise<unknown>
const sender=()=>({sender:native.contents,senderFrame:native.contents.mainFrame})
let handler:Handler,root:string,find:ReturnType<typeof vi.spyOn>,cancel:ReturnType<typeof vi.spyOn>
const invoke=(operation:string,...args:unknown[])=>handler(sender(),operation,...args)
const request=()=>({root,query:'unicornio',exact:false,generation:5})
beforeEach(async()=>{
 vi.resetModules();vi.clearAllMocks();root=await mkdtemp(join(tmpdir(),'freya-content-ipc-'));native.profile=join(root,'perfil')
 await writeFile(join(root,'alfa.md'),'# ÍNDICE\r\nUnicornio 🦄\r\n')
 vi.stubEnv('FREYALAB_TEST','1');vi.stubEnv('FREYALAB_TEST_OPEN','[]');vi.stubEnv('FREYALAB_USER_DATA',native.profile)
 const {Documents}=await import('../src/main/documents');find=vi.spyOn(Documents.prototype,'findContent');cancel=vi.spyOn(Documents.prototype,'cancelContentSearch')
 await import('../src/main/index');await native.ready();handler=native.handle.mock.calls.find(([channel])=>channel==='freya')![1] as Handler
 native.contents.send.mockClear()
})
afterEach(async()=>{vi.restoreAllMocks();vi.unstubAllEnvs();await rm(root,{recursive:true,force:true})})

it('BUS-1: busca por IPC y publica lotes con la misma raíz y generación',async()=>{
 const result=await invoke('findContent',request()) as ContentSearchUpdate
 expect(result).toMatchObject({root,generation:5,total:1,done:true,cancelled:false});expect(result.files[0].matches[0]).toMatchObject({line:2,from:10,to:19})
 expect(find).toHaveBeenCalledExactlyOnceWith(request())
 expect(native.contents.send.mock.calls).toContainEqual(['freya:event',{type:'content-search',contentSearch:expect.objectContaining({root,generation:5,total:1,done:false})}])
})
it('BUS-1: cancelar usa una operación sin argumentos',async()=>{
 await invoke('cancelContentSearch');expect(cancel).toHaveBeenCalledExactlyOnceWith()
 await expect(invoke('cancelContentSearch','extra')).rejects.toThrow('Datos de operación no válidos.');expect(cancel).toHaveBeenCalledTimes(1)
})
it.each([
 ()=>[],()=>[{...request(),root:''}],()=>[{...request(),root:42}],()=>[{...request(),query:'x'.repeat(501)}],
 ()=>[{...request(),exact:'false'}],()=>[{...request(),generation:-1}],()=>[{...request(),generation:0.5}],
 ()=>[{...request(),path:'/AJENO'}],()=>[{...request(),query:undefined}],()=>[request(),'extra'],
])('BUS-1: rechaza solicitudes fuera de contrato antes de recorrer',async args=>{
 await expect(invoke('findContent',...args())).rejects.toThrow('Datos de operación no válidos.');expect(find).not.toHaveBeenCalled()
})
it('BUS-1: rechaza otro remitente y subframes antes de buscar o cancelar',async()=>{
 for(const event of [{sender:{},senderFrame:native.contents.mainFrame},{sender:native.contents,senderFrame:{}}])for(const [operation,args] of [['findContent',[request()]],['cancelContentSearch',[]]] as const){
  await expect(handler(event,operation,...args)).rejects.toThrow('Origen no autorizado.')
 }
 expect(find).not.toHaveBeenCalled();expect(cancel).not.toHaveBeenCalled()
})

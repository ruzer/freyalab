import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import type {FreyaAPI} from '../src/shared/types'

const native=vi.hoisted(()=>({invoke:vi.fn(),expose:vi.fn()}))
vi.mock('electron',()=>({contextBridge:{exposeInMainWorld:native.expose},ipcRenderer:{invoke:native.invoke,on:vi.fn(),removeListener:vi.fn()},webUtils:{getPathForFile:vi.fn()}}))
let api:FreyaAPI
beforeEach(async()=>{vi.resetModules();vi.clearAllMocks();vi.stubGlobal('window',{addEventListener:vi.fn()});await import('../src/preload/index');api=native.expose.mock.calls.find(([name])=>name==='freya')![1] as FreyaAPI})
afterEach(()=>vi.unstubAllGlobals())

it('el puente de inserción transmite sólo id, revisión, rango y bytes por la operación fija',async()=>{
 const id='12345678-1234-4234-8234-123456789abc',request={revision:4,from:3,to:3,mime:'image/png',data:Uint8Array.from([1,2,3])},result={id,revision:5,dirty:true}
 native.invoke.mockResolvedValueOnce(result)
 expect(await api.insertImage(id,request)).toBe(result)
 expect(native.invoke).toHaveBeenCalledExactlyOnceWith('freya','insertImage',id,request)
 for(const key of ['invoke','writeFile','clipboard','assetPath'])expect(api).not.toHaveProperty(key)
})

it('el error de inserción conserva el aviso de main sin el prefijo técnico de Electron',async()=>{
 native.invoke.mockRejectedValueOnce(new Error("Error invoking remote method 'freya': Error: No queda espacio para guardar la imagen."))
 await expect(api.insertImage('12345678-1234-4234-8234-123456789abc',{revision:0,from:0,to:0,mime:'image/png',data:new Uint8Array()})).rejects.toThrow(/^No queda espacio para guardar la imagen\.$/)
})

it('FMT1 selector y Emoji usan operaciones fijas sin recibir una ruta de archivo',async()=>{
 const request={revision:0,from:0,to:0};native.invoke.mockResolvedValue(null)
 expect(await api.chooseImage('12345678-1234-4234-8234-123456789abc',request)).toBeNull()
 expect(native.invoke).toHaveBeenLastCalledWith('freya','chooseImage','12345678-1234-4234-8234-123456789abc',request)
 await api.showEmojiPanel();expect(native.invoke).toHaveBeenLastCalledWith('freya','application:emoji')
})

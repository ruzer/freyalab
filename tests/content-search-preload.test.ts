import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import type {FreyaAPI} from '../src/shared/types'

const native=vi.hoisted(()=>({invoke:vi.fn(),expose:vi.fn(),on:vi.fn(),removeListener:vi.fn()}))
vi.mock('electron',()=>({contextBridge:{exposeInMainWorld:native.expose},ipcRenderer:{invoke:native.invoke,on:native.on,removeListener:native.removeListener},webUtils:{getPathForFile:vi.fn()}}))
let api:FreyaAPI
beforeEach(async()=>{vi.resetModules();vi.clearAllMocks();vi.stubGlobal('window',{addEventListener:vi.fn()});await import('../src/preload/index');api=native.expose.mock.calls.find(([name])=>name==='freya')![1] as FreyaAPI})
afterEach(()=>vi.unstubAllGlobals())

it('BUS-1: el puente busca y cancela con operaciones fijas, sin lectura genérica',async()=>{
 const request={root:'/ejemplo',query:'Índice',exact:false,generation:7},result={generation:7,files:[],done:true}
 native.invoke.mockResolvedValueOnce(result)
 expect(await api.findContent(request)).toBe(result);expect(native.invoke).toHaveBeenLastCalledWith('freya','findContent',request)
 await api.cancelContentSearch();expect(native.invoke).toHaveBeenLastCalledWith('freya','cancelContentSearch')
 for(const key of ['invoke','readFile','writeFile','scanFiles'])expect(api).not.toHaveProperty(key)
})
it('BUS-1: entrega lotes por la suscripción existente y la retira al salir',()=>{
 const callback=vi.fn(),event={type:'content-search',contentSearch:{root:'/ejemplo',generation:7,files:[],total:0,done:false}},unsubscribe=api.onEvent(callback)
 const [channel,listener]=native.on.mock.calls[0];expect(channel).toBe('freya:event');listener({},event);expect(callback).toHaveBeenCalledExactlyOnceWith(event)
 unsubscribe();expect(native.removeListener).toHaveBeenCalledExactlyOnceWith('freya:event',listener)
})
it('BUS-1: conserva el mensaje de main sin el prefijo técnico de Electron',async()=>{
 native.invoke.mockRejectedValueOnce(new Error("Error invoking remote method 'freya': Error: Carpeta no autorizada."))
 await expect(api.findContent({root:'/ejemplo',query:'x',exact:true,generation:0})).rejects.toThrow(/^Carpeta no autorizada\.$/)
})

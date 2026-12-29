import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import type {FreyaAPI} from '../src/shared/types'

const native=vi.hoisted(()=>({invoke:vi.fn(),expose:vi.fn()}))
vi.mock('electron',()=>({contextBridge:{exposeInMainWorld:native.expose},ipcRenderer:{invoke:native.invoke,on:vi.fn(),removeListener:vi.fn()},webUtils:{getPathForFile:vi.fn()}}))
let api:FreyaAPI
beforeEach(async()=>{vi.resetModules();vi.clearAllMocks();vi.stubGlobal('window',{addEventListener:vi.fn()});await import('../src/preload/index');api=native.expose.mock.calls.find(([name])=>name==='freya')![1] as FreyaAPI})
afterEach(()=>vi.unstubAllGlobals())

it('VIS-1: el puente expone solo tres operaciones limitadas de vista rápida',async()=>{
 const id='12345678-1234-4234-8234-123456789abc',path='/ejemplo/nota.md'
 native.invoke.mockResolvedValueOnce({id,quickView:true})
 expect(await api.quickView(path)).toMatchObject({id,quickView:true})
 expect(native.invoke).toHaveBeenLastCalledWith('freya','quickView',path)
 await api.promoteQuickView(id,false);expect(native.invoke).toHaveBeenLastCalledWith('freya','promoteQuickView',id,false)
 await api.closeQuickView();expect(native.invoke).toHaveBeenLastCalledWith('freya','closeQuickView')
 for(const key of ['invoke','readFile','writeFile'])expect(api).not.toHaveProperty(key)
})

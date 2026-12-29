import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import type {FreyaAPI} from '../src/shared/types'

const native=vi.hoisted(()=>({invoke:vi.fn(),expose:vi.fn()}))
vi.mock('electron',()=>({contextBridge:{exposeInMainWorld:native.expose},ipcRenderer:{invoke:native.invoke,on:vi.fn(),removeListener:vi.fn()},webUtils:{getPathForFile:vi.fn()}}))
let api:FreyaAPI
beforeEach(async()=>{vi.resetModules();vi.clearAllMocks();vi.stubGlobal('window',{addEventListener:vi.fn()});await import('../src/preload/index');api=native.expose.mock.calls.find(([name])=>name==='freya')![1] as FreyaAPI})
afterEach(()=>vi.unstubAllGlobals())

it('SES-1: expone solo las seis operaciones fijas de sesión',async()=>{
 const view={documents:[],activeId:null}
 await api.sessionInitial();await api.sessionRestore(2);await api.sessionReady();await api.sessionUpdate(view);await api.sessionFlush();await api.reopenClosed()
 expect(native.invoke.mock.calls).toEqual([
  ['freya','session:initial'],['freya','session:restore',2],['freya','session:ready'],['freya','session:update',view],['freya','session:flush'],['freya','session:reopen'],
 ])
 for(const key of ['invoke','readFile','writeFile','sessionPath','grant'])expect(api).not.toHaveProperty(key)
})

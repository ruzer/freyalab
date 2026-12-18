import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest'
import type {FreyaAPI} from '../src/shared/types'

const native=vi.hoisted(()=>({invoke:vi.fn(),expose:vi.fn()}))
vi.mock('electron',()=>({contextBridge:{exposeInMainWorld:native.expose},ipcRenderer:{invoke:native.invoke,on:vi.fn(),removeListener:vi.fn()},webUtils:{getPathForFile:vi.fn()}}))
let api:FreyaAPI
beforeEach(async()=>{vi.resetModules();vi.clearAllMocks();vi.stubGlobal('window',{addEventListener:vi.fn()});await import('../src/preload/index');api=native.expose.mock.calls.find(([name])=>name==='freya')![1] as FreyaAPI})
afterEach(()=>vi.unstubAllGlobals())

describe('LEC-1 · puente cerrado de lectura y procedencia de apertura',()=>{
 it('cambia el bloqueo por una operación fija con id y booleano, conservando la respuesta',async()=>{
  const id='12345678-1234-4234-8234-123456789abc',document={id,locked:true};native.invoke.mockResolvedValueOnce(document)
  expect(await api.setLocked(id,true)).toBe(document)
  expect(native.invoke).toHaveBeenCalledExactlyOnceWith('freya','setLocked',id,true)
  native.invoke.mockClear();native.invoke.mockResolvedValueOnce({...document,locked:false})
  expect(await api.setLocked(id,false)).toMatchObject({id,locked:false})
  expect(native.invoke).toHaveBeenCalledExactlyOnceWith('freya','setLocked',id,false)
 })
 it('conserva el error de main sin exponer el prefijo técnico de Electron',async()=>{
  native.invoke.mockRejectedValueOnce(new Error("Error invoking remote method 'freya': Error: El documento está en modo lectura."))
  await expect(api.setLocked('12345678-1234-4234-8234-123456789abc',false)).rejects.toThrow(/^El documento está en modo lectura\.$/)
 })
 it('una apertura del renderer no puede declararse procedente del sistema',async()=>{
  const paths=Object.freeze(['/ejemplo/lectura.md']);native.invoke.mockResolvedValueOnce([])
  const open=api.openPaths as unknown as (paths:readonly string[],fromSystem:boolean)=>Promise<unknown>
  await open(paths,true)
  expect(native.invoke).toHaveBeenCalledExactlyOnceWith('freya','openPaths',paths)
  for(const key of ['invoke','openSystemPaths','openFromSystem','setReadingDefault'])expect(api).not.toHaveProperty(key)
 })
})

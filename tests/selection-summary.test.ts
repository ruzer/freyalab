import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import {SelectionSummary,type SummaryRequest,type SummaryState} from '../src/renderer/lib/selection-summary'
import type {TableStats} from '../src/shared/types'
const result={revision:0,cells:2,numeric:2,sum:9,average:4.5,min:2,max:7,sample:false} as TableStats
const range={top:0,bottom:1,left:0,right:0,revision:0,query:{offset:0,limit:200,requestId:1}}
const input={id:'a',revision:0,range,dragging:false,large:false}
let run=vi.fn<(request:SummaryRequest)=>Promise<TableStats>>(),cancel=vi.fn<(id:string,requestId:string)=>Promise<void>>(),publish=vi.fn<(state:SummaryState)=>void>(),summary:SelectionSummary
beforeEach(()=>{vi.useFakeTimers();run=vi.fn(async(_request:SummaryRequest)=>result);cancel=vi.fn(async(_id:string,_requestId:string)=>{});publish=vi.fn((_state:SummaryState)=>{});summary=new SelectionSummary({run,cancel,publish})})
afterEach(()=>{summary.dispose();vi.useRealTimers()})
it('CEL-1: espera 150 ms desde la última selección, no desde la primera',async()=>{
 summary.set(input);await vi.advanceTimersByTimeAsync(100);expect(run).not.toHaveBeenCalled()
 summary.set({...input,range:{...range,bottom:2}});await vi.advanceTimersByTimeAsync(149);expect(run).not.toHaveBeenCalled()
 await vi.advanceTimersByTimeAsync(1);expect(run).toHaveBeenCalledTimes(1);expect(run.mock.calls[0][0]).toMatchObject({id:'a',range:{bottom:2},lane:'selection'})
})
it('CEL-1: mientras arrastra no calcula y al soltar comienza la espera',async()=>{
 summary.set({...input,dragging:true});await vi.advanceTimersByTimeAsync(1000);expect(run).not.toHaveBeenCalled()
 summary.set(input);await vi.advanceTimersByTimeAsync(150);expect(run).toHaveBeenCalledTimes(1)
})
it.each([1,1_000_001])('CEL-1: %i celdas no dispara cálculo automático',async cells=>{
 summary.set({...input,range:{...range,bottom:cells-1}});await vi.advanceTimersByTimeAsync(1000);expect(run).not.toHaveBeenCalled()
 expect(publish).toHaveBeenLastCalledWith(expect.objectContaining({status:cells===1?'idle':'manual'}))
 if(cells>1){summary.calculate();await vi.advanceTimersByTimeAsync(0);expect(run).toHaveBeenCalledTimes(1)}
})
it('CEL-1: un millón exacto sí permite actualización automática',async()=>{
 summary.set({...input,range:{...range,bottom:999_999}});await vi.advanceTimersByTimeAsync(150);expect(run).toHaveBeenCalledTimes(1)
})
it('CEL-1: descarta respuesta vieja y cancela solo su UUID',async()=>{
 let release!:(value:TableStats)=>void;run.mockImplementationOnce(()=>new Promise<TableStats>(resolve=>{release=resolve}))
 summary.set(input);await vi.advanceTimersByTimeAsync(150);const old=run.mock.calls[0][0].requestId
 summary.set({...input,range:{...range,bottom:2}});await vi.advanceTimersByTimeAsync(150)
 expect(cancel).toHaveBeenCalledExactlyOnceWith('a',old)
 release({...result,sum:999});await vi.advanceTimersByTimeAsync(0)
 expect(publish).toHaveBeenLastCalledWith(expect.objectContaining({status:'ready',result:expect.objectContaining({sum:9})}))
})
it('CEL-1: una revisión distinta y los archivos grandes no publican totales aparentes',async()=>{
 run.mockResolvedValue({...result,revision:2});summary.set(input);await vi.advanceTimersByTimeAsync(150)
 expect(publish.mock.calls.some(([value])=>value.status==='ready')).toBe(false)
 summary.set({...input,large:true});await vi.advanceTimersByTimeAsync(1000);expect(publish).toHaveBeenLastCalledWith(expect.objectContaining({status:'unavailable'}))
})
it('CEL-1: repetir la misma intención no retrasa el cálculo ni borra un resultado',async()=>{
 summary.set(input);await vi.advanceTimersByTimeAsync(100);summary.set(structuredClone(input));await vi.advanceTimersByTimeAsync(50);expect(run).toHaveBeenCalledTimes(1)
 summary.set(structuredClone(input));expect(publish).toHaveBeenLastCalledWith(expect.objectContaining({status:'ready'}))
})
it('CEL-1: desmontar impide publicar respuestas o temporizadores tardíos',async()=>{
 summary.set(input);summary.dispose();await vi.advanceTimersByTimeAsync(1000);expect(run).not.toHaveBeenCalled()
})

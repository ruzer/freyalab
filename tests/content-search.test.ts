import {expect,it,vi} from 'vitest'
import {contentMatches} from '../src/main/content-search'

const collect=async(text:string,query:string,exact=false,options:Parameters<typeof contentMatches>[3]={})=>{
 const found=[];for await(const match of contentMatches(text,query,exact,options))found.push(match);return found
}
it('BUS-1: encuentra literal unicornio y conserva línea y rango UTF-16 de CRLF',async()=>{
 const matches=await collect('uno\r\nÍndice unicornio 😄\r\nfin','UNICORNIO')
 expect(matches).toEqual([{from:12,to:21,line:2,preview:'Índice unicornio 😄',highlightFrom:7,highlightTo:16}])
})
it('BUS-1: ignora mayúsculas y acentos por omisión y la opción exacta conserva ambos',async()=>{
 const text='Índice indice ÍNDICE'
 expect((await collect(text,'indice')).map(({from,to})=>[from,to])).toEqual([[0,6],[7,13],[14,20]])
 expect((await collect(text,'Índice',true)).map(({from,to})=>[from,to])).toEqual([[0,6]])
})
it('BUS-1: la equivalencia Unicode conserva la selección del acento combinado completo',async()=>{
 const text='Cafe\u0301'
 expect(await collect(text,'cafe')).toMatchObject([{from:0,to:5,highlightFrom:0,highlightTo:5}])
 expect(await collect(text,'Café',true)).toHaveLength(1);expect(await collect(text,'Cafe',true)).toEqual([])
})
it('BUS-1: emoji y espacios siguen siendo literales, sin cortar sustitutos',async()=>{
 expect(await collect('A 😄 B','😄',true)).toMatchObject([{from:2,to:4,highlightFrom:2,highlightTo:4}])
 expect(await collect('a  b','  ',true)).toMatchObject([{from:1,to:3}])
 expect(await collect('a.b aXb','a.b')).toHaveLength(1)
})
it('BUS-1: recorta una línea larga alrededor del hallazgo y preserva el rango de origen',async()=>{
 const text='x'.repeat(1000)+'unicornio'+'y'.repeat(1000),[match]=await collect(text,'unicornio')
 expect(match.from).toBe(1000);expect(match.to).toBe(1009);expect(match.preview.startsWith('…')).toBe(true);expect(match.preview.endsWith('…')).toBe(true)
 expect(match.preview.length).toBeLessThanOrEqual(200);expect(match.preview.slice(match.highlightFrom,match.highlightTo)).toBe('unicornio')
})
it('BUS-1: el borde del contexto conserva un emoji compuesto entero',async()=>{
 const text='x'.repeat(70)+'👩🏽‍💻'+'x'.repeat(66)+'unicornio'+'y'.repeat(200),[match]=await collect(text,'unicornio')
 expect(match.preview.startsWith('…👩🏽‍💻')).toBe(true);expect(match.preview.slice(match.highlightFrom,match.highlightTo)).toBe('unicornio')
})
it('BUS-1: limita coincidencias no solapadas y no recorre una consulta vacía',async()=>{
 expect((await collect('aaaa','aa')).map(({from,to})=>[from,to])).toEqual([[0,2],[2,4]])
 expect(await collect('aaaa','aa',false,{limit:1})).toHaveLength(1)
 const check=vi.fn();expect(await collect('texto','',false,{check})).toEqual([]);expect(check).not.toHaveBeenCalled()
})
it('BUS-1: cede el turno aun sin resultados y atiende cancelación antes de seguir',async()=>{
 let cancelled=false;const pause=vi.fn(async()=>{cancelled=true}),check=()=>{if(cancelled)throw new Error('cancelled')}
 await expect(collect('x'.repeat(100000)+'unicornio','unicornio',false,{pause,check})).rejects.toThrow('cancelled');expect(pause).toHaveBeenCalledTimes(1)
})
it('BUS-1: una línea sin hallazgos deja ejecutar la cola de eventos',async()=>{
 let turn=false;setImmediate(()=>{turn=true});expect(await collect('x'.repeat(6000),'unicornio')).toEqual([]);expect(turn).toBe(true)
})

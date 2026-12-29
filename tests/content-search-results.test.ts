import {expect,it} from 'vitest'
import {contentSearchState,receiveContentSearch} from '../src/renderer/lib/content-search-results'
import type {ContentSearchFile,ContentSearchUpdate} from '../src/shared/content-search'

const request={root:'/carpeta',query:'unicornio',exact:false,generation:4}
const file=(path='/carpeta/alfa.md',from=0):ContentSearchFile=>({path,name:path.split('/').at(-1)!,kind:'markdown',matches:[{from,to:from+9,line:1,preview:'unicornio',highlightFrom:0,highlightTo:9}]})
const update=(value:Partial<ContentSearchUpdate>={}):ContentSearchUpdate=>({...contentSearchState(request),files:[file()],total:1,scanned:1,...value})

it('BUS-1: una búsqueda empieza sin resultados ni cifras de otra generación',()=>{
 expect(contentSearchState(request)).toEqual({root:request.root,generation:4,files:[],total:0,scanned:0,omittedSize:0,omittedRead:0,omittedDirectories:0,limited:false,done:false,cancelled:false})
})
it('BUS-1: los lotes se agrupan en orden por archivo sin mutar el estado anterior',()=>{
 const first=receiveContentSearch(contentSearchState(request),update()),before=structuredClone(first)
 const next=receiveContentSearch(first,update({files:[file('/carpeta/beta.md'),file('/carpeta/alfa.md',20)],total:3,scanned:2}))
 expect(next.files.map(item=>[item.name,item.matches.map(match=>match.from)])).toEqual([['alfa.md',[0,20]],['beta.md',[0]]]);expect(next.total).toBe(3);expect(next.scanned).toBe(2);expect(first).toEqual(before)
})
it.each([{generation:3},{root:'/otra'}])('BUS-1: ignora lotes de otra petición %j',change=>{
 const first=receiveContentSearch(contentSearchState(request),update())
 expect(receiveContentSearch(first,update(change))).toBe(first)
})
it('BUS-1: un archivo retirado desaparece junto con sus coincidencias parciales',()=>{
 const first=receiveContentSearch(contentSearchState(request),update({files:[file(),file('/carpeta/beta.md')],total:2}))
 const next=receiveContentSearch(first,update({files:[],removed:['/carpeta/alfa.md'],total:1,omittedRead:1}))
 expect(next.files.map(item=>item.name)).toEqual(['beta.md']);expect(next).toMatchObject({total:1,omittedRead:1})
})
it('BUS-1: el resultado final reemplaza los lotes, sin duplicar coincidencias',()=>{
 const first=receiveContentSearch(contentSearchState(request),update())
 const final=update({files:[{...file(),matches:[...file().matches,...file('/carpeta/alfa.md',20).matches]}],total:2,done:true})
 const next=receiveContentSearch(first,final);expect(next.files[0].matches).toHaveLength(2);expect(next).toEqual(final)
 expect(receiveContentSearch(next,update({total:50}))).toBe(next)
})
it('BUS-1: una raíz invalidada vacía los resultados progresivos al finalizar',()=>{
 const first=receiveContentSearch(contentSearchState(request),update())
 expect(receiveContentSearch(first,update({files:[],total:0,done:true,cancelled:true,limited:true,omittedDirectories:1}))).toMatchObject({files:[],total:0,done:true,cancelled:true,limited:true,omittedDirectories:1})
})

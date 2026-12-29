import {expect,it} from 'vitest'
import {contentMatchSelection} from '../src/renderer/lib/content-search-navigation'
import type {ContentMatch} from '../src/shared/content-search'
const match=(from:number,to:number,text:string):ContentMatch=>({from,to,line:2,preview:'…'+text+'…',highlightFrom:1,highlightTo:1+text.length})
it('BUS-1: convierte offsets originales CRLF a la selección del editor sin cambiar el texto',()=>{
 const source='Alfa\r\nÍNDICE 🦄\r\nfin',from=source.indexOf('🦄');expect(contentMatchSelection(source,match(from,from+2,'🦄'))).toEqual({anchor:from-1,head:from+1})
})
it('BUS-1: acepta combinaciones y finales CR o LF con sus posiciones actuales',()=>{
 const source='a\rb\ne\u0301',from=source.indexOf('e');expect(contentMatchSelection(source,match(from,source.length,'e\u0301'))).toEqual({anchor:from,head:source.length})
})
it('BUS-1: una coincidencia desplazada o cambiada se invalida antes de seleccionar',()=>{
 expect(contentMatchSelection('antes unicornio',match(0,9,'unicornio'))).toBeNull();expect(contentMatchSelection('diferente',match(0,9,'unicornio'))).toBeNull()
})
it.each([[NaN,1],[0,100],[-1,1],[1,0],[0.5,1],[1,2],[4,5]])('BUS-1: rechaza rango inválido o que corta CRLF/emoji (%s,%s)',(from,to)=>{
 expect(contentMatchSelection('a\r\n🦄z',match(from,to,'x'))).toBeNull()
})
it('BUS-1: no corta CRLF ni pares sustitutos aunque el fragmento coincida',()=>{
 expect(contentMatchSelection('a\r\n🦄z',match(1,2,'\r'))).toBeNull();expect(contentMatchSelection('a\r\n🦄z',match(4,5,'\udd84'))).toBeNull()
})

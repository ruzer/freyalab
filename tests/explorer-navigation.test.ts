import {expect,it} from 'vitest'
import {explorerRows,explorerDestination} from '../src/renderer/lib/explorer-navigation'
const entries=[{path:'/a',name:'Carpeta',directory:true},{path:'/b',name:'Árbol "uno".md',directory:false},{path:'/c',name:'最後.txt',directory:false}]
const child={path:'/a/uno',name:'Uno.csv',directory:false}
it('VIS-1: las filas visibles conservan nivel, padre y posición entre hermanos',()=>{
 expect(explorerRows(entries,{'/a':[child]})).toEqual([
  {entry:entries[0],level:1,parent:undefined,position:1,size:3},
  {entry:child,level:2,parent:'/a',position:1,size:1},
  {entry:entries[1],level:1,parent:undefined,position:2,size:3},
  {entry:entries[2],level:1,parent:undefined,position:3,size:3},
 ])
 expect(explorerRows(entries,{})).toHaveLength(3)
})
it.each([
 ['/a','ArrowDown','/a/uno'],['/a/uno','ArrowDown','/b'],['/c','ArrowDown','/c'],
 ['/b','ArrowUp','/a/uno'],['/a','ArrowUp','/a'],['/b','Home','/a'],['/a','End','/c'],
 ['/a/uno','ArrowLeft','/a'],['/a','ArrowRight','/a/uno'],['/b','ArrowRight',undefined],
 ['/b','Escape',undefined],
])('VIS-1: %s + %s alcanza %s sin alterar el árbol',(path,key,wanted)=>{
 const rows=explorerRows(entries,{'/a':[child]});expect(explorerDestination(rows,path,key)).toBe(wanted)
})
it('VIS-1: filtro y árbol vacío no inventan un destino ni pierden nombres',()=>{
 expect(explorerDestination([],undefined,'Home')).toBeUndefined()
 expect(explorerRows(entries,{},'último')).toEqual([{entry:entries[0],level:1,parent:undefined,position:1,size:1}])
 expect(explorerRows(entries,{},'Árbol')).toEqual([
  {entry:entries[0],level:1,parent:undefined,position:1,size:2},
  {entry:entries[1],level:1,parent:undefined,position:2,size:2},
 ])
})

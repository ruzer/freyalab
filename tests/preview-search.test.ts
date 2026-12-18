import {describe,expect,it} from 'vitest'
import {previewLiteralMatches} from '../src/renderer/lib/preview-search'

describe('LEC-1 · búsqueda literal acotada a bloques de la vista previa',()=>{
 it.each([
  {blocks:['Oaxaca y Oaxaca'],query:'Oaxaca',matches:[{block:0,from:0,to:6},{block:0,from:9,to:15}]},
  {blocks:['uno','dos'],query:'unod',matches:[]},
  {blocks:['texto'],query:'',matches:[]},
  {blocks:[],query:'Oaxaca',matches:[]},
  {blocks:['a.*b y a.*b'],query:'a.*b',matches:[{block:0,from:0,to:4},{block:0,from:7,to:11}]},
  {blocks:['á 🐕 á'],query:'🐕',matches:[{block:0,from:2,to:4}]},
  {blocks:['aaaa'],query:'aa',matches:[{block:0,from:0,to:2},{block:0,from:2,to:4}]},
  {blocks:['Oaxaca','Oaxaca'],query:'Oaxaca',matches:[{block:0,from:0,to:6},{block:1,from:0,to:6}]},
  {blocks:['Oaxaca'],query:'oaxaca',matches:[]},
  {blocks:['fin'],query:'fin',matches:[{block:0,from:0,to:3}]},
  {blocks:['A\nB'],query:'AB',matches:[]}
 ])('$blocks / $query',({blocks,query,matches})=>expect(Array.from(previewLiteralMatches(blocks,query))).toEqual(matches))
})

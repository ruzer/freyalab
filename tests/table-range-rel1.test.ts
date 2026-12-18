import {beforeEach,afterEach,it,expect} from 'vitest'
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {TableEngine} from '../src/main/table-engine'
import type {TableRange,TableRangeEdit,TableQuery} from '../src/shared/types'
let engine:TableEngine,folder:string
const query:TableQuery={offset:0,limit:1000,requestId:1}
beforeEach(async()=>{engine=new TableEngine();folder=await mkdtemp(join(tmpdir(),'freya-rel1-'))})
afterEach(async()=>{await rm(folder,{recursive:true,force:true})})
async function open(text:string){const path=join(folder,'datos.csv');await writeFile(path,text);await engine.open('a',path);return path}
async function range(top:number,bottom:number,left=0,right=left,view=query):Promise<TableRange>{return{top,bottom,left,right,query:view,revision:(await engine.info('a')).revision}}
it('rellena hacia abajo cada columna visible, conserva filas ocultas y deshace en un paso',async()=>{
 const source='Grupo,A,B\r\nvisible,001,á\r\noculto,x,y\r\nvisible,002,z\r\nvisible,003,w\r\n'
 const path=await open(source),before=await engine.snapshot('a')
 const change:TableRangeEdit={type:'range',operation:'fillDown',range:await range(0,2,1,2,{...query,filters:{'0':'visible'}})}
 const preview=await engine.rangePreview('a',change)
 expect(preview).toMatchObject({cells:6,changed:4})
 expect(await engine.snapshot('a')).toEqual(before)
 await engine.edit('a',change)
 expect((await engine.page('a',query)).rows.map(row=>row.cells)).toEqual([['visible','001','á'],['oculto','x','y'],['visible','001','á'],['visible','001','á']])
 expect(await readFile(path,'utf8')).toBe(source)
 await engine.undo('a');expect((await engine.serialize('a')).toString()).toBe(source)
})
it('usa la primera fila del orden visible y conserva el formato de filas irregulares al deshacer',async()=>{
 const source='A,B\n1,primero\n2\n3,último\n'
 await open(source)
 await engine.edit('a',{type:'range',operation:'fillDown',range:await range(0,2,1,1,{...query,sort:{column:0,numeric:true,descending:true}})})
 expect((await engine.page('a',query)).rows.map(row=>row.cells[1])).toEqual(['último','último','último'])
 await engine.undo('a');expect((await engine.serialize('a')).toString()).toBe(source)
})
it.each([
 ['001','1',undefined,['001','002','003']],
 ['099','1',undefined,['099','100','101']],
 ['1.50','0.50',undefined,['1.50','2.00','2.50']],
 ['1,5','0,5',undefined,['1,5','2,0','2,5']],
 ['2026-01-31','1','months',['2026-01-31','2026-02-28','2026-03-31']],
 ['2024-02-28','1','days',['2024-02-28','2024-02-29','2024-03-01']],
] as const)('serie %s + %s, vista previa no muta y un paso deshace',(async(start,increment,unit,expected)=>{
 const source='A,B\noriginal,oculto\nx,y\nz,w\n';await open(source)
 const before=await engine.snapshot('a')
 const edit:TableRangeEdit={type:'range',operation:'series',range:await range(0,2),value:start,increment,unit}
 expect((await engine.rangePreview('a',edit)).samples.map(cell=>cell.after)).toEqual(expected)
 expect(await engine.snapshot('a')).toEqual(before)
 await engine.edit('a',edit)
 expect((await engine.page('a',query)).rows.map(row=>row.cells[0])).toEqual(expected)
 expect((await engine.page('a',query)).rows.map(row=>row.cells[1])).toEqual(['oculto','y','w'])
 await engine.undo('a');expect((await engine.serialize('a')).toString()).toBe(source)
}))
it('serie avanza solo por las filas filtradas y previsualiza primeras y últimas',async()=>{
 await open('Grupo,A\n'+Array.from({length:24},(_,i)=>(i%2?'oculto':'visible')+',x').join('\n')+'\n')
 const edit:TableRangeEdit={type:'range',operation:'series',range:await range(0,11,1,1,{...query,filters:{'0':'visible'}}),value:'001',increment:'1'}
 const preview=await engine.rangePreview('a',edit)
 expect(preview.samples.map(cell=>cell.row)).toEqual([0,1,2,3,8,9,10,11])
 expect(preview.samples.at(-1)?.after).toBe('012')
 await engine.edit('a',edit)
 expect((await engine.page('a',query)).rows.filter(row=>row.cells[0]==='oculto').map(row=>row.cells[1])).toEqual(Array(12).fill('x'))
})
it('rechaza series inválidas, multicolumna, fila única y fillDown de una fila sin cambios parciales',async()=>{
 await open('A,B\nx,y\nz,w\n');const before=await engine.snapshot('a')
 for(const change of [
 {operation:'series',value:'texto',range:await range(0,1)},
 {operation:'series',value:'1',range:await range(0,1,0,1)},
 {operation:'series',value:'1',range:await range(0,0)},
 {operation:'fillDown',range:await range(0,0,0,1)},
 {operation:'series',value:'9999-12-31',increment:'1',unit:'days',range:await range(0,1)}
 ] as const){await expect(engine.edit('a',{type:'range',...change})).rejects.toThrow();expect(await engine.snapshot('a')).toEqual(before)}
})
it('rechaza series y fillDown en una muestra desde el motor principal',async()=>{
 const path=join(folder,'muestra.csv');await writeFile(path,'A\n'+('x'.repeat(1024*1024+1))+'\nx\n');await engine.open('a',path)
 expect((await engine.info('a')).readonly).toBe(true)
 for(const operation of ['fillDown','series'] as const){const change:TableRangeEdit={type:'range',operation,value:'1',range:{top:0,bottom:1,left:0,right:0,query,revision:(await engine.info('a')).revision}};await expect(engine.rangePreview('a',change)).rejects.toThrow(/lectura/);await expect(engine.edit('a',change)).rejects.toThrow(/lectura/)}
})

it('previsualiza el inicio y el final de una serie aunque el inicio no cambie',async()=>{
 await open('A\n001\nx\ny\nz\nw\nv\nu\nt\ns\nr\n')
 const preview=await engine.rangePreview('a',{type:'range',operation:'series',value:'001',increment:'1',range:await range(0,9)})
 expect(preview.changed).toBe(9)
 expect(preview.samples.map(cell=>cell.row)).toEqual([0,1,2,3,6,7,8,9])
 expect(preview.samples[0]).toMatchObject({before:'001',after:'001'})
})

it.each(['series','fillDown'] as const)('rechaza %s al alcanzar el presupuesto existente sin generar el rango entero',async operation=>{
 let processed=0;engine=new TableEngine(event=>{if(event.phase==='Preparando rango')processed=event.rows})
 const total=8000,source='A\n'+(operation==='fillDown'?'a'.repeat(4096):'x')+'\n'+'x\n'.repeat(total-1)
 await open(source);const before=await engine.snapshot('a')
 await expect(engine.edit('a',{type:'range',operation,range:await range(0,total-1),value:'1e-4095',increment:'0'})).rejects.toThrow()
 // No mide velocidad: el antiguo plan agota 8.000 filas y anuncia 7.680 antes de rechazarlo.
 // El plan sobrepasa 20 MiB en torno a la fila 5.000; se rechaza allí sin reservar el resto.
 expect(processed).toBeLessThan(7500)
 expect(await engine.snapshot('a')).toEqual(before)
})

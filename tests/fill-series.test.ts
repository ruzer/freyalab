import {it,expect,vi} from 'vitest'
import Decimal from 'decimal.js'
import {t} from '../src/shared/i18n'
import {createFillSeries,inferFillSeries} from '../src/shared/fill-series'

it.each([
 ['1.5','0.5',['1.5','2.0','2.5']],
 ['1,5','0,5',['1,5','2,0','2,5']],
 ['0.10','0.20',['0.10','0.30','0.50']],
 ['007','1',['007','008','009']],
 ['099','1',['099','100','101']],
 ['009','-5',['009','004','-001']],
 ['9007199254740993','1',['9007199254740993','9007199254740994','9007199254740995']],
 ['1e-2','0.01',['0.01','0.02','0.03']],
 ['1','0.0001',['1.0000','1.0001','1.0002']],
 ['-0.1','0.1',['-0.1','0.0','0.1']],
] as const)('serie exacta de %s con incremento %s',(start,step,expected)=>{
 const series=createFillSeries(start,step)
 expect([series(0),series(1),series(2)]).toEqual(expected)
})
it.each([
 ['2026-01-31','1','months',['2026-01-31','2026-02-28','2026-03-31']],
 ['2024-01-31','1','months',['2024-01-31','2024-02-29','2024-03-31']],
 ['2026-03-31','-1','months',['2026-03-31','2026-02-28','2026-01-31']],
 ['2026-02-28','1','days',['2026-02-28','2026-03-01','2026-03-02']],
 ['2024-02-28','1','days',['2024-02-28','2024-02-29','2024-03-01']],
] as const)('fecha %s + %s %s',(start,step,unit,expected)=>{
 const series=createFillSeries(start,step,unit)
 expect([series(0),series(1),series(2)]).toEqual(expected)
})
it.each(['hola','',' ','2026-02-30','0000-01-01','1,234.5','NaN','Infinity','0x10'])('rechaza inicio inválido %j',start=>expect(()=>createFillSeries(start,'1')).toThrow())
it.each(['','hola','1,2.3'])('rechaza incremento inválido %j',step=>expect(()=>createFillSeries('1',step)).toThrow())
it('rechaza fracciones de días y fechas fuera de 0001–9999',()=>{
 expect(()=>createFillSeries('2026-01-01','0.5','days')).toThrow()
 expect(()=>createFillSeries('9999-12-31','1','days')(1)).toThrow()
 expect(()=>createFillSeries('0001-01-01','-1','months')(1)).toThrow()
})
it.each([
 ['1.50','2.00',{value:'1.50',increment:'0.50',unit:'days'}],
 ['1,5','2,0',{value:'1,5',increment:'0,5',unit:'days'}],
 ['007','009',{value:'007',increment:'2',unit:'days'}],
 ['1','1,5',{value:'1',increment:'0,5',unit:'days'}],
 ['2026-01-01','2026-01-04',{value:'2026-01-01',increment:'3',unit:'days'}],
 ['2026-01-01','x',{value:'2026-01-01',increment:'1',unit:'days'}],
 ['texto','otro',{value:'texto',increment:'1',unit:'days'}],
] as const)('deduce incremento de %s y %s',(first,second,expected)=>expect(inferFillSeries(first,second)).toEqual(expected))

it('rechaza un exponente que superaría el límite de registro antes de reservar su texto',()=>{
 const format=vi.spyOn(Decimal.prototype,'toFixed')
 try{
  expect(()=>createFillSeries('1e-1000000001','1')).toThrow(t('csv.range.series.tooLarge'))
  expect(format).not.toHaveBeenCalled()
 }finally{format.mockRestore()}
})

it('conserva incrementos exactos aunque su escala sea mucho menor que el inicio',()=>{
 const next=createFillSeries('1','1e-50')
 expect(next(1)).toBe('1.'+'0'.repeat(49)+'1')
 expect(inferFillSeries('1','1.'+'0'.repeat(49)+'1').increment).toBe('0.'+'0'.repeat(49)+'1')
})

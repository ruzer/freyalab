import Decimal from 'decimal.js'
import {numeric} from './numeric'
import {t} from './i18n'

export type FillSeriesUnit='days'|'months'
export interface FillSeriesSettings {value:string;increment:string;unit:FillSeriesUnit}
// El mismo límite de registro de TABLE_LIMITS.record; comprobar ANTES de expandir exponentes.
const recordBytes=1024*1024
const day=86_400_000
export function isFillSeriesDate(value:string):boolean{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||value.startsWith('0000-'))return false
 const date=new Date(value+'T00:00:00Z')
 return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value
}
function decimalText(value:string){
 const trimmed=value.trim()
 // La coma explícita se interpreta como separador decimal de la serie, nunca de miles.
 // El reconocimiento sigue siendo el mismo que el de Información y las estadísticas.
 const normalized=trimmed.includes(',')&&!trimmed.includes('.')?trimmed.replace(',','.'):trimmed
 return numeric(normalized)===null?null:normalized
}
function places(text:string){
 const [mantissa,exponent='0']=text.toLowerCase().split('e')
 return Math.max(0,(mantissa.split('.')[1]?.length??0)-Number(exponent))
}
function decimalPair(start:string,increment:string){
 const a=decimalText(start),b=decimalText(increment)
 if(a===null)throw new Error(t('csv.range.series.invalid'))
 if(b===null)throw new Error(t('csv.range.series.increment'))
 const decimals=Math.max(places(a),places(b))
 if(decimals>recordBytes-2)throw new Error(t('csv.range.series.tooLarge'))
 // Sumar escalas distintas necesita también los ceros intermedios, no solo los dígitos escritos.
 const integerDigits=Math.max(1,new Decimal(a).e+1,new Decimal(b).e+1)
 const DecimalExact=Decimal.clone({precision:Math.max(40,a.length+b.length+16,integerDigits+decimals+16)})
 return {start:new DecimalExact(a),step:new DecimalExact(b),places:decimals}
}
export function createFillSeries(value:string,increment='1',unit:FillSeriesUnit='days'):(index:number)=>string{
 if(isFillSeriesDate(value)){
  const text=decimalText(increment)
  if(text===null)throw new Error(t('csv.range.series.increment'))
  const step=new Decimal(text)
  if(!step.isInteger())throw new Error(t('csv.range.series.dateIncrement'))
  const beginning=new Date(value+'T00:00:00Z'),amount=step.toNumber()
  return index=>{
   if(!Number.isSafeInteger(index)||index<0)throw new Error(t('csv.range.series.dateBounds'))
   let result:Date
   if(unit==='months'){
    const month=beginning.getUTCFullYear()*12+beginning.getUTCMonth()+amount*index
    const year=Math.floor(month/12),within=month-year*12
    if(!Number.isSafeInteger(month)||year<1||year>9999)throw new Error(t('csv.range.series.dateBounds'))
    const last=new Date(0);last.setUTCFullYear(year,within+1,0)
    result=new Date(0);result.setUTCFullYear(year,within,Math.min(beginning.getUTCDate(),last.getUTCDate()))
   }else result=new Date(beginning.getTime()+amount*index*day)
   if(!Number.isFinite(result.getTime())||result.getUTCFullYear()<1||result.getUTCFullYear()>9999)throw new Error(t('csv.range.series.dateBounds'))
   return result.toISOString().slice(0,10)
  }
 }
 const parsed=decimalPair(value,increment),comma=value.includes(',')||!value.includes('.')&&increment.includes(',')
 const digits=value.trim().replace(/^[+-]/,'').split(/[.,eE]/)[0]
 const width=digits.startsWith('0')?digits.length:0
 return index=>{
  if(!Number.isSafeInteger(index)||index<0)throw new Error(t('csv.range.series.increment'))
  const result=parsed.start.plus(parsed.step.times(index))
  const bytes=Math.max(width,result.e+1,1)+(parsed.places?parsed.places+1:0)+(result.isNeg()?1:0)
  if(bytes>recordBytes)throw new Error(t('csv.range.series.tooLarge'))
  const fixed=result.toFixed(parsed.places),negative=fixed.startsWith('-'),unsigned=negative?fixed.slice(1):fixed
  const [integer,fraction]=unsigned.split('.')
  return (negative?'-':'')+integer.padStart(width,'0')+(fraction===undefined?'':(comma?',':'.')+fraction)
 }
}
export function inferFillSeries(first:string,second:string):FillSeriesSettings{
 const settings:FillSeriesSettings={value:first,increment:'1',unit:'days'}
 if(isFillSeriesDate(first)&&isFillSeriesDate(second))return {...settings,increment:String((Date.parse(second+'T00:00:00Z')-Date.parse(first+'T00:00:00Z'))/day)}
 try{
  const pair=decimalPair(first,second),difference=pair.step.minus(pair.start).toFixed(pair.places)
  const comma=first.includes(',')||!first.includes('.')&&second.includes(',')
  settings.increment=comma?difference.replace('.',','):difference
 }catch{/* Un comienzo no numérico sigue visible para que la persona lo corrija. */}
 return settings
}

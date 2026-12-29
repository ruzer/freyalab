import type {ContentMatch} from '../../shared/content-search'

export function contentMatchText(match:ContentMatch):string|null {
 const{preview,highlightFrom:from,highlightTo:to}=match
 return Number.isSafeInteger(from)&&Number.isSafeInteger(to)&&from>=0&&to>from&&to<=preview.length?preview.slice(from,to):null
}

export function contentMatchSelection(source:string,match:ContentMatch):{anchor:number;head:number}|null {
 const{from,to,preview,highlightFrom,highlightTo}=match
 if(![from,to,highlightFrom,highlightTo].every(Number.isSafeInteger)||from<0||to<=from||to>source.length||highlightFrom<0||highlightTo<=highlightFrom||highlightTo>preview.length)return null
 const boundary=(position:number)=>{
  if(!position||position===source.length)return true
  const left=source.charCodeAt(position-1),right=source.charCodeAt(position)
  return!(left===13&&right===10||left>=0xd800&&left<=0xdbff&&right>=0xdc00&&right<=0xdfff)
 }
 if(!boundary(from)||!boundary(to)||source.slice(from,to)!==preview.slice(highlightFrom,highlightTo))return null
 const anchor=source.slice(0,from).replace(/\r\n/g,'\n').length
 return{anchor,head:anchor+source.slice(from,to).replace(/\r\n/g,'\n').length}
}

import {setImmediate as yieldTurn} from 'node:timers/promises'

export interface ContentMatch {from:number;to:number;line:number;preview:string;highlightFrom:number;highlightTo:number}
interface Position {from:number;to:number;line:number;lineStart:number}
interface Options {limit?:number;check?:()=>void;pause?:()=>Promise<void>}
const normalize=(text:string,exact:boolean)=>exact?text.normalize('NFC'):text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()

function context(text:string,from:number,to:number,line:number,lineStart:number,segments:Intl.Segments):ContentMatch {
 const breaks=[text.indexOf('\r',to),text.indexOf('\n',to)].filter(index=>index!==-1),lineEnd=breaks.length?Math.min(...breaks):text.length
 const left=Math.max(lineStart,from-70),right=Math.min(lineEnd,to+70)
 const first=segments.containing(left),last=segments.containing(right-1)
 const start=Math.max(lineStart,first?.index??left),end=Math.min(lineEnd,last?last.index+last.segment.length:right)
 const prefix=start>lineStart?'…':'',suffix=end<lineEnd?'…':''
 return{from,to,line,preview:prefix+text.slice(start,end)+suffix,highlightFrom:prefix.length+from-start,highlightTo:prefix.length+to-start}
}

// La ventana de posiciones solo ocupa lo que mide la consulta. El texto original
// conserva CRLF y grafemas; no se crea un mapa proporcional al archivo completo.
export async function* contentMatches(text:string,query:string,exact=false,options:Options={}):AsyncGenerator<ContentMatch>{
 const limit=Math.max(0,Math.min(options.limit??1000,1000))
 if(!query||!limit)return
 const pattern=[...normalize(query,exact)]
 if(!pattern.length)return
 const prefix=pattern.map(()=>0)
 for(let index=1,matched=0;index<pattern.length;index++){
  while(matched&&pattern[index]!==pattern[matched])matched=prefix[matched-1]
  if(pattern[index]===pattern[matched])matched++
  prefix[index]=matched
 }
 const check=options.check??(()=>{}),pause=options.pause??yieldTurn
 const segments=new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(text),positions:Position[]=[]
 let matched=0,seen=0,found=0,line=1,lineStart=0,processed=0,lastEnd=-1
 check()
 for(const part of segments){
  check()
  const position={from:part.index,to:part.index+part.segment.length,line,lineStart}
  for(const unit of normalize(part.segment,exact)){
   positions[seen++%pattern.length]=position
   while(matched&&unit!==pattern[matched])matched=prefix[matched-1]
   if(unit===pattern[matched])matched++
   if(matched===pattern.length){
    const first=positions[(seen-pattern.length)%pattern.length]
    if(first.from>=lastEnd){
     lastEnd=position.to;yield context(text,first.from,position.to,first.line,first.lineStart,segments)
     if(++found===limit)return
    }
    matched=0
   }
  }
  if(part.segment==='\r'||part.segment==='\n'||part.segment==='\r\n'){line++;lineStart=position.to}
  processed+=part.segment.length
  if(processed>=2048){processed=0;check();await pause();check()}
 }
 check()
}

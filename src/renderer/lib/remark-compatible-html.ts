type Point={line?:number;column?:number;offset?:number}
export type CompatibleNode={type:string;value?:string;url?:string;alt?:string;title?:string|null;children?:CompatibleNode[];position?:{start:Point;end:Point};data?:{hName?:string;hProperties?:Record<string,unknown>;openEnd?:number;closeStart?:number;compatibleHtmlDiscard?:boolean;alert?:{kind:string;title:string;from:number;to:number}}}
type Frame={tag:string;open:CompatibleNode;children:CompatibleNode[];broken?:boolean}
const paired=new Set(['kbd','mark','sub','sup','ins','u'])
const allowed=/^\s*<\/?(?:br|kbd|mark|sub|sup|ins|u|img)(?=[\t\n\f\r />])/i
const opaque=/^<(script|style|pre|code|textarea|xmp|iframe|title|noembed|noframes|plaintext)\b/i
const alertKinds=['note','tip','important','warning','caution'] as const
const alertLabels:Record<string,readonly string[]>={es:['Nota','Consejo','Importante','Advertencia','Precaución'],en:['Note','Tip','Important','Warning','Caution'],fr:['Note','Conseil','Important','Avertissement','Prudence'],pt:['Nota','Dica','Importante','Aviso','Cuidado'],de:['Hinweis','Tipp','Wichtig','Warnung','Vorsicht'],it:['Nota','Suggerimento','Importante','Avvertenza','Attenzione']}

/** Convert only the closed list of HTML tags; raw HTML never reaches rehype. */
export default function remarkCompatibleHtml(this:{parse:(value:string)=>CompatibleNode},options:{language?:string}={}) {
 const parse=(value:string)=>this.parse(value)
 return(tree:CompatibleNode,file?:{value?:unknown})=>{
  const source=typeof file?.value==='string'?file.value:''
  const lineStarts=[0];for(let index=source.indexOf('\n');index>=0;index=source.indexOf('\n',index+1))lineStarts.push(index+1)
  const point=(offset:number):Point=>{
   let low=0,high=lineStarts.length
   while(low<high){const middle=(low+high)>>>1;if(lineStarts[middle]<=offset)low=middle+1;else high=middle}
   return{line:low,column:offset-lineStarts[low-1]+1,offset}
  }
  const decode=(value:string):string=>{
   const nodes=parse('x '+value.replace(/[\\`*_[\]<>]/g,'\\$&')).children?.[0]?.children??[]
   return nodes.map(node=>node.value??'').join('').slice(2)
  }
  const discard=(node:CompatibleNode):CompatibleNode=>({type:'text',value:'',position:node.position,data:{compatibleHtmlDiscard:true}})
  function unformat(node:CompatibleNode):CompatibleNode[]{
   if(node.type==='freyaInline'&&node.position&&node.data?.openEnd!==undefined&&node.data.closeStart!==undefined){
    return[discard({type:'html',position:{start:node.position.start,end:point(node.data.openEnd)}}),...(node.children??[]).flatMap(unformat),discard({type:'html',position:{start:point(node.data.closeStart),end:node.position.end}})]
   }
   return[node]
  }
  function inline(nodes:CompatibleNode[]):CompatibleNode[]{
   const output:CompatibleNode[]=[],stack:Frame[]=[]
   const add=(node:CompatibleNode)=>{(stack.at(-1)?.children??output).push(node)}
   const unwrap=(frame:Frame)=>{add(discard(frame.open));for(const node of frame.children.flatMap(unformat))add(node)}
   let protectedTag:string|undefined
   for(const node of nodes){
    if(node.type!=='html'){
     if(!protectedTag&&node.children)node.children=inline(node.children)
     add(node);continue
    }
    const raw=node.value??''
    if(protectedTag){add(node);if(new RegExp(`</${protectedTag}\\s*>`,'i').test(raw))protectedTag=undefined;continue}
    const protectedOpen=opaque.exec(raw)
    if(protectedOpen){add(node);if(!new RegExp(`</${protectedOpen[1]}\\s*>`,'i').test(raw))protectedTag=protectedOpen[1];continue}
    const token=/^<(\/)?(br|kbd|mark|sub|sup|ins|u|img)(?=[\t\n\f\r />])(?:[^>"']|"[^"]*"|'[^']*')*>$/i.exec(raw)
    if(!token){add(node);continue}
    const tag=token[2].toLowerCase(),close=!!token[1]
    if(tag==='br'||tag==='img'){
     if(close){add(discard(node));continue}
     if(tag==='br'){add({type:'break',position:node.position});continue}
     const attributes=new Map<string,string>()
     const content=raw.slice(token[0].indexOf(token[2])+token[2].length,-1)
     for(const attribute of content.matchAll(/([^\s=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s<>`]+)))?/g)){
      const key=attribute[1].toLowerCase();if(['src','alt','title','width','height'].includes(key)&&!attributes.has(key))attributes.set(key,decode(attribute[2]??attribute[3]??attribute[4]??''))
     }
     const dimensions:Record<string,number>={}
     for(const key of ['width','height']){const value=attributes.get(key);if(value&&/^\d+$/.test(value)&&Number(value)>=1&&Number(value)<=4096)dimensions[key]=Number(value)}
     add({type:'image',url:attributes.get('src')??'',alt:attributes.get('alt')??'',title:attributes.get('title')??null,position:node.position,data:{hProperties:dimensions}});continue
    }
    if(!paired.has(tag)){add(node);continue}
    if(!close){stack.push({tag,open:node,children:[]});continue}
    const frame=stack.at(-1)
    if(frame?.tag!==tag){
     for(const pending of stack)pending.broken=true
     const match=stack.findLastIndex(pending=>pending.tag===tag)
     if(match>=0)while(stack.length>match)unwrap(stack.pop()!)
     add(discard(node));continue
    }
    stack.pop()
    if(frame.broken){unwrap(frame);add(discard(node));continue}
    add({type:'freyaInline',position:frame.open.position&&node.position?{start:frame.open.position.start,end:node.position.end}:undefined,data:{hName:tag,openEnd:frame.open.position?.end.offset,closeStart:node.position?.start.offset},children:frame.children})
   }
   while(stack.length)unwrap(stack.pop()!)
   return output
  }
  function rawBlock(node:CompatibleNode):CompatibleNode[]{
   const value=node.value??'',origin=node.position?.start
   // Prefixing makes an inline HTML block parse as Markdown, retaining code boundaries.
   const parsed=parse('x '+value).children??[],localLines=('x '+value).split('\n')
   const first=parsed[0]?.children?.[0]
   if(first?.type==='text'){first.value=first.value?.slice(2);if(first.position?.start.offset!==undefined)first.position.start.offset+=2}
   function rebase(child:CompatibleNode){
    if(child.position&&origin?.offset!==undefined&&origin.line!==undefined){
     for(const end of ['start','end'] as const){
      const local=child.position[end],number=origin.line+(local.line??1)-1,rowStart=lineStarts[number-1]
      if(rowStart===undefined){delete child.position;break}
      const content=localLines[(local.line??1)-1].replace(/\r$/,'')
      const rowEnd=source.indexOf('\n',rowStart),raw=source.slice(rowStart,rowEnd<0?source.length:rowEnd).replace(/\r$/,'')
      const text=(local.line??1)===1?content.slice(2):content
      const from=(local.line??1)===1?origin.offset:rowStart+Math.max(0,raw.length-text.length)
      child.position[end]=point(from+Math.max(0,(local.column??1)-1-((local.line??1)===1?2:0)))
     }
    }
    for(const nested of child.children??[])rebase(nested)
   }
   for(const child of parsed)rebase(child)
   return parsed
  }
  function visit(parent:CompatibleNode){
   if(!parent.children||['code','inlineCode','html'].includes(parent.type))return
   if(['paragraph','heading','tableCell','freyaInline'].includes(parent.type)||parent.data?.hName==='summary'){parent.children=inline(parent.children);return}
   parent.children=parent.children.flatMap(node=>{
    if(node.type==='html'&&allowed.test(node.value??''))return rawBlock(node)
    const content=node.children?.filter(child=>child.type!=='text'||!!child.value?.trim())
    const formula=content?.length===1&&content[0].type==='inlineMath'?content[0]:undefined
    if(node.type==='paragraph'&&formula&&/^\$\$[^\r\n]*\$\$$/.test(source.slice(formula.position?.start.offset??0,formula.position?.end.offset??0))){
     return[{...parse(`$$\n${formula.value}\n$$`).children![0],position:node.position}]
    }
    return[node]
   })
   for(const node of parent.children)visit(node)
   if(parent.type==='blockquote'){
    const paragraph=parent.children[0],first=paragraph?.children?.[0]
    const match=first?.type==='text'&&/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\][ \t]*(?:\r?\n|$)/i.exec(first.value??'')
    if(match&&first&&paragraph?.type==='paragraph'){
     const kind=match[1].toLowerCase(),index=alertKinds.indexOf(kind as typeof alertKinds[number])
     const title=(alertLabels[(options.language??'es').split(/[-_]/)[0].toLowerCase()]??alertLabels.es)[index]
     const from=first.position?.start.offset??-1
     parent.data={...parent.data,hProperties:{className:['markdown-alert',`markdown-alert-${kind}`]},alert:{kind,title,from,to:from+match[1].length+3}}
     first.value=(first.value??'').slice(match[0].length)
     const body=paragraph.children??[]
     paragraph.children=[{type:'freyaAlertIcon',data:{hName:'span',hProperties:{className:['markdown-alert-icon'],ariaHidden:'true'}},children:[{type:'text',value:['ⓘ','◇','!','⚠','!'][index]}]},{type:'strong',children:[{type:'text',value:title}]},...(body.some(node=>node.type!=='text'||!!node.value)?[{type:'break'},...body]:[])]
    }
   }
  }
  visit(tree)
 }
}

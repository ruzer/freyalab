import {loadGemoji} from '../../shared/gemoji'
import type {CompatibleNode} from './remark-compatible-html'
type Point={line?:number;column?:number;offset?:number}
export type ExtendedNode=Omit<CompatibleNode,'children'|'data'>&{identifier?:string;children?:ExtendedNode[];data?:CompatibleNode['data']&{mdr2?:boolean;emojiValue?:string}}
export interface ExtendedContext {toc?:{from:number;to:number};definitions:{from:number;to:number;term:boolean}[];headingLabels:Map<number,string>;emojis:{node:ExtendedNode;from:number;to:number;raw:string}[]}
export const extendedContext=():ExtendedContext=>({headingLabels:new Map(),emojis:[],definitions:[]})
const opaque=new Set(['code','inlineCode','math','inlineMath','html','definition','citation','footnoteReference','freyaDetails'])
export default function remarkExtended(this:{parse:(source:string)=>ExtendedNode},context:ExtendedContext){
 return(tree:ExtendedNode,file:{value?:unknown})=>{
  const source=String(file.value??'')
  if(!/==|\^|:[\w+-]+:/.test(source))return
  const starts=[0];for(let i=source.indexOf('\n');i>=0;i=source.indexOf('\n',i+1))starts.push(i+1)
  const point=(offset:number):Point=>{let low=0,high=starts.length;while(low<high){const mid=(low+high)>>>1;if(starts[mid]<=offset)low=mid+1;else high=mid}return{offset,line:low,column:offset-starts[low-1]+1}}
  const text=(node:ExtendedNode):string=>node.type==='html'?'':node.value??(node.children??[]).map(text).join('')
  const decode=(raw:string)=>{const nodes=this.parse('x '+raw+' y').children?.[0]?.children??[];return nodes.map(text).join('').slice(2,-2)}
  const leaf=(from:number,to:number):ExtendedNode=>({type:'text',value:decode(source.slice(from,to)),position:{start:point(from),end:point(to)}})
  function visit(parent:ExtendedNode){
   if(!parent.children||opaque.has(parent.type)||parent.type==='freyaInline'&&!parent.data?.mdr2)return
   const output:ExtendedNode[]=[],stack:{kind:string;open:ExtendedNode;children:ExtendedNode[]}[]=[]
   const add=(node:ExtendedNode)=>(stack.at(-1)?.children??output).push(node)
   let htmlDepth=0
   for(const node of parent.children){
    if(node.type==='html'){
     const raw=node.value??'',close=/^<\//.test(raw),open=/^<([a-z][\w-]*)\b/i.exec(raw)
     if(close)htmlDepth=Math.max(0,htmlDepth-1)
     else if(open&&!new RegExp(`</${open[1]}\\s*>`,'i').test(raw)&&!/\/$/.test(raw.slice(0,-1))&&!/^(?:br|img|hr|input|meta|link|wbr)$/i.test(open[1]))htmlDepth++
     add(node);continue
    }
    if(!htmlDepth)visit(node)
    const from=node.position?.start.offset,to=node.position?.end.offset
    if(htmlDepth||node.type!=='text'||from===undefined||to===undefined){add(node);continue}
    const raw=source.slice(from,to);let cursor=from
    for(const match of raw.matchAll(/==|\^|:[\w+-]+:/g)){
     const start=from+match.index,end=start+match[0].length,kind=match[0],before=source[start-1],after=source[end]
     let slashes=0;for(let p=start-1;p>=from&&source[p]==='\\';p--)slashes++
     if(slashes%2||kind==='^'&&before==='['||kind==='=='&&(before==='='||after==='=')||kind==='^'&&(before==='^'||after==='^'))continue
     if(kind.startsWith(':')){
      if(start>cursor)add(leaf(cursor,start))
      const token=leaf(start,end);context.emojis.push({node:token,from:start,to:end,raw:kind});add(token);cursor=end;continue
     }
     const canOpen=!!after&&!/\s/.test(after),canClose=start>0&&!/\s/.test(before)
     if(!canOpen&&!canClose)continue
     if(start>cursor)add(leaf(cursor,start))
     const token=leaf(start,end),frame=stack.at(-1)
     if(frame?.kind===kind&&canClose){stack.pop();add({type:'freyaInline',position:{start:frame.open.position!.start,end:point(end)},data:{hName:kind==='=='?'mark':'sup',openEnd:frame.open.position!.end.offset,closeStart:start,mdr2:true},children:frame.children})}
     else if(canOpen)stack.push({kind,open:token,children:[]})
     else add(token)
     cursor=end
    }
    if(cursor===from)add(node);else if(cursor<to)add(leaf(cursor,to))
   }
   while(stack.length){const frame=stack.pop()!;add(frame.open);for(const child of frame.children)add(child)}
   parent.children=output
   if(parent.type==='heading'&&parent.position?.start.offset!==undefined)context.headingLabels.set(parent.position.start.offset,text(parent))
  }
  visit(tree)
 }
}

export async function resolveExtended(context:ExtendedContext):Promise<void>{
 if(!context.emojis.length)return
 const catalog=await loadGemoji()
 for(const candidate of context.emojis){
  const alias=candidate.raw.slice(1,-1)
  if(!Object.hasOwn(catalog,alias))continue
  candidate.node.value=catalog[alias];candidate.node.data={...candidate.node.data,emojiValue:catalog[alias]}
 }
}

export function remarkExtendedBlocks(this:{parse:(source:string)=>ExtendedNode},context:ExtendedContext){
 return(tree:ExtendedNode,file:{value?:unknown})=>{
  const source=String(file.value??'')
  if(!/\n:[ \t]|\[toc\]/i.test(source))return
  const starts=[0];for(let i=source.indexOf('\n');i>=0;i=source.indexOf('\n',i+1))starts.push(i+1)
  const point=(offset:number):Point=>{let low=0,high=starts.length;while(low<high){const mid=(low+high)>>>1;if(starts[mid]<=offset)low=mid+1;else high=mid}return{offset,line:low,column:offset-starts[low-1]+1}}
  const inline=(raw:string,offset:number)=>{
   const children=this.parse('x '+raw+' y').children?.[0]?.children??[]
   if(children[0]?.type==='text'){children[0].value=children[0].value!.slice(2);children[0].position!.start.offset!+=2}
   const last=children.at(-1);if(last?.type==='text'){last.value=last.value!.slice(0,-2);last.position!.end.offset!-=2}
   function rebase(node:ExtendedNode){if(node.position)for(const key of ['start','end'] as const)node.position[key]=point(offset+(node.position[key].offset??2)-2);for(const child of node.children??[])rebase(child)}
   for(const child of children)rebase(child)
   return children.filter(child=>child.type!=='text'||!!child.value)
  }
  function blocks(parent:ExtendedNode){
   if(!parent.children||opaque.has(parent.type)||parent.type==='freyaInline')return
   parent.children=parent.children.map(node=>{
    const from=node.position?.start.offset,to=node.position?.end.offset
    if(node.type==='paragraph'&&from!==undefined&&to!==undefined){
     const raw=source.slice(from,to)
     if(!context.toc&&node.children?.length===1&&node.children[0].type==='text'&&/^\[toc\]$/i.test(raw.trim())){context.toc={from,to};return{type:'extendedTOC',position:node.position,data:{hName:'p',hProperties:{id:'freya-mdr2-toc'}},children:[]}}
     const rows=[...raw.matchAll(/[^\r\n]+/g)]
     if(rows.length>=2&&!/^:[ \t]/.test(rows[0][0])&&/^:[ \t]+\S/.test(rows[1][0])){
      const term=rows[0],termTo=from+term[0].length
      const children:ExtendedNode[]=[{type:'extendedTerm',data:{hName:'dt'},children:[{type:'strong',children:inline(term[0],from)}]}]
      context.definitions.push({from,to:termTo,term:true})
      for(let index=1;index<rows.length;index++){
       const row=rows[index]
       let end=from+row.index+row[0].length
       while(index+1<rows.length&&!/^:[ \t]+/.test(rows[index+1][0])){index++;end=from+rows[index].index+rows[index][0].length}
       const prefix=/^:[ \t]+/.exec(row[0])![0],start=from+row.index
       context.definitions.push({from:start,to:start+prefix.length,term:false})
       children.push({type:'extendedDefinition',data:{hName:'dd'},children:inline(source.slice(start+prefix.length,end),start+prefix.length)})
      }
      return{type:'extendedDefinitions',position:node.position,data:{hName:'dl',mdr2:true},children}
     }
    }
    blocks(node);return node
   })
  }
  blocks(tree)
 }
}

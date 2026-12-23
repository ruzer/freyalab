import {unified} from 'unified'
import {win32} from 'node:path'
import remarkParse from 'remark-parse'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import remarkDetails from '../renderer/lib/remark-details'
import remarkCompatibleHtml,{type CompatibleNode} from '../renderer/lib/remark-compatible-html'
import remarkNumbering,{numberingFor} from '../renderer/lib/remark-numbering'
import {frontMatterOf} from '../shared/front-matter'
import {markdownImageReferences} from './document-assets'
import {t} from '../shared/i18n'
import remarkCitations,{type CitationContext} from '../renderer/lib/remark-citations'
import {bibliographyPath} from '../shared/bibliography-source'

type Change={from:number;to:number;insert:string}
type Node=CompatibleNode&{lang?:string;data?:NonNullable<CompatibleNode['data']>&{numberedLabel?:string}}
const wordDelimiters=new Map<string,readonly[string,string]>([
 ['kbd',['[',']{custom-style=VerbatimChar}']],['mark',['[',']{.mark}']],
 ['sub',['~','~']],['sup',['^','^']],['ins',['[',']{.underline}']],['u',['[',']{.underline}']],
])
function applyChanges(source:string,changes:Change[]):string {
 let end=source.length,result=source
 for(const change of [...changes].sort((a,b)=>b.from-a.from||b.to-a.to)){
  if(!Number.isSafeInteger(change.from)||!Number.isSafeInteger(change.to)||change.from<0||change.to<change.from||change.to>end)throw new Error(t('report.invalidPositions'))
  result=result.slice(0,change.from)+change.insert+result.slice(change.to);end=change.from
 }
 return result
}
function reportSource(source:string){
 const{body,frontMatter}=frontMatterOf(source),input=body.charCodeAt(0)===0xfeff?body.slice(1):body,numbering=numberingFor(frontMatter)
 numbering.changes=[]
 const citations:CitationContext={enabled:!!bibliographyPath(frontMatter),groups:[],targets:new Map(),warnings:[]}
 const parser=unified().use(remarkParse).use(remarkGfm).use(remarkMath).use(remarkDetails).use(remarkCompatibleHtml,{language:numbering.language}).use(remarkNumbering,numbering).use(remarkCitations,citations)
 const tree=parser.runSync(parser.parse(input),{value:input}) as Node,diagrams:Node[]=[]
 function visit(node:Node){if(node.type==='code'&&node.lang==='mermaid')diagrams.push(node);for(const child of node.children??[])visit(child)}
 visit(tree)
 for(const citation of citations.groups){
  if(citation.from===undefined||citation.to===undefined)throw new Error(t('report.invalidPositions'))
  numbering.changes.push({from:citation.from,to:citation.to,insert:`[${citation.raw}]{#freya-export-${citation.id} .freya-export-citation}`})
 }
 return{input,tree,changes:numbering.changes,diagrams,citations:citations.groups}
}
// El YAML ya se apartó: una frontera inicial del cuerpo no es un segundo metadato.
function pandocBody(body:string){return /^---[ \t]*\r?\n/.test(body)?'\n'+body:body}
export function reportCitationGroups(source:string){return reportSource(source).citations}
export function citationMarkdown(source:string):string {const report=reportSource(source);return pandocBody(applyChanges(report.input,report.changes))}
export async function prepareReportMarkdown(source:string,resources:{image:(url:string)=>Promise<string|null>;diagrams:string[]}):Promise<string>{
 const{input,tree,changes:resolved,diagrams}=reportSource(source)
 function translate(node:Node,script=false){
  const from=node.position?.start.offset,to=node.position?.end.offset
  if(node.type==='break'&&from!==undefined&&to!==undefined&&/^<br\b/i.test(input.slice(from,to)))resolved.push({from,to,insert:'\\\n'})
  if(node.data?.compatibleHtmlDiscard&&from!==undefined&&to!==undefined)resolved.push({from,to,insert:''})
  const delimiters=node.type==='freyaInline'?wordDelimiters.get(node.data?.hName??''):undefined
  if(delimiters&&from!==undefined&&to!==undefined&&node.data?.openEnd!==undefined&&node.data.closeStart!==undefined){
   resolved.push({from,to:node.data.openEnd,insert:delimiters[0]},{from:node.data.closeStart,to,insert:delimiters[1]})
  }
  if(node.type==='delete'&&from!==undefined&&to!==undefined&&input[from]==='~'&&input[from+1]!=='~')resolved.push({from,to:from+1,insert:'~~'},{from:to-1,to,insert:'~~'})
  if(node.type==='image'&&from!==undefined&&to!==undefined&&/^<img\b/i.test(input.slice(from,to))){
   const alt=(node.data?.numberedLabel?`${node.data.numberedLabel}. `:'')+(node.alt??'').replace(/[\\[\]]/g,'\\$&').replace(/[\r\n]/g,' '),url=(node.url??'').replace(/[<>\r\n]/g,encodeURIComponent)
   const title=node.title?` "${node.title.replace(/[\\"]/g,'\\$&').replace(/[\r\n]/g,' ')}"`:''
   const sizes=['width','height'].flatMap(key=>{const value=node.data?.hProperties?.[key];return typeof value==='number'&&Number.isInteger(value)&&value>=1&&value<=4096?[`${key}=${value}px`]:[]})
   resolved.push({from,to,insert:`![${alt}](<${url}>${title})${sizes.length?`{${sizes.join(' ')}}`:''}`})
  }
  if(node.data?.alert){const alert=node.data.alert;resolved.push({from:alert.from,to:alert.to,insert:`**${alert.title}**  `})}
  if(node.type==='inlineMath'&&from!==undefined&&to!==undefined&&input.slice(from,from+2)==='$$')resolved.push({from,to:from+2,insert:'$'},{from:to-2,to,insert:'$'})
  if(script&&node.type==='text'&&!node.data?.compatibleHtmlDiscard&&from!==undefined&&to!==undefined){
   // Pandoc exige espacios escapados dentro de sub/superíndices; la fuente no cambia.
   const raw=input.slice(from,to)
   for(const match of raw.matchAll(/[~^]|[ \t]+|\r?\n(?:[ \t]*>[ \t]?)*[ \t]*/g)){
    const start=from+match.index,end=start+match[0].length
    let slashes=0;for(let cursor=start-1;cursor>=from&&input[cursor]==='\\';cursor--)slashes++
    if(slashes%2||resolved.some(change=>change.from<end&&change.to>start))continue
    resolved.push({from:start,to:end,insert:match[0]==='~'||match[0]==='^'?'\\'+match[0]:'\\ '})
   }
  }
  for(const child of node.children??[])translate(child,script||node.type==='freyaInline'&&['sub','sup'].includes(node.data?.hName??''))
 }
 translate(tree)
 if(diagrams.length!==resources.diagrams.length)throw new Error(t('report.diagramPending'))
 for(const[index,node]of diagrams.entries()){
  const image=resources.diagrams[index]
  if(!image?.startsWith('data:image/'))throw new Error(t('report.diagramPending'))
  resolved.push({from:node.position?.start.offset??-1,to:node.position?.end.offset??-1,insert:`![](${image})`})
 }
 let result=applyChanges(input,resolved)
 const changes:Change[]=[],loaded=new Map<string,string>()
 for(const reference of markdownImageReferences(result)){
  let image=loaded.get(reference.url)
  if(!image){
   const data=reference.url.startsWith('data:image/')?reference.url:await resources.image(reference.url)
   if(!data?.startsWith('data:image/')){
    let name=reference.url.split(/[?#]/,1)[0]
    if(/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(name))try{name=new URL(name,'file:///').pathname}catch{name=''}
    name=name.replace(/%(?:2f|5c)/gi,'/');try{name=decodeURIComponent(name)}catch{}
    // Las referencias pueden usar ambos separadores, independientemente del SO.
    name=win32.basename(name)
    throw new Error(name?t('report.imageUnavailable',{nombre:name}):t('report.imageUnavailableUnnamed'))
   }
   image=data.replace(/[()<>\s"\\]/g,encodeURIComponent);loaded.set(reference.url,image)
  }
  changes.push({...reference,insert:image})
 }
 result=applyChanges(result,changes)
 return pandocBody(result)
}

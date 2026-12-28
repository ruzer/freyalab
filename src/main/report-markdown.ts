import {reportMetadataOf} from '../renderer/lib/report-metadata'
import remarkExtended,{extendedContext,resolveExtended,remarkExtendedBlocks} from '../renderer/lib/remark-mdr2'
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
 ['sub',['','']],['sup',['','']],['ins',['[',']{.underline}']],['u',['[',']{.underline}']],
])
type Script='sub'|'sup'
function scriptText(text:string,kind:Script):string {
 if(!text)return''
 // Pandoc vuelve a parsear el interior de ~…~/^…^: dos capas mantienen cada carácter literal.
 const value=text.replace(/\r\n|\r|\n/g,' ').replace(/[!-/:-@[-`{-~\s]/gu,character=>`&amp;#${character.codePointAt(0)};`),marker=kind==='sub'?'~':'^'
 return`[${marker}${value}${marker}]{}`
}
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
 const extended=extendedContext()
 const parser=unified().use(remarkParse).use(remarkGfm).use(remarkMath).use(remarkDetails).use(remarkExtendedBlocks,extended).use(remarkCompatibleHtml,{language:numbering.language}).use(remarkNumbering,numbering).use(remarkCitations,citations).use(remarkExtended,extended)
 const tree=parser.runSync(parser.parse(input),{value:input}) as Node,diagrams:Node[]=[]
 function visit(node:Node){if(node.type==='code'&&node.lang==='mermaid')diagrams.push(node);for(const child of node.children??[])visit(child)}
 visit(tree)
 for(const citation of citations.groups){
  if(citation.from===undefined||citation.to===undefined)throw new Error(t('report.invalidPositions'))
  numbering.changes.push({from:citation.from,to:citation.to,insert:`[${citation.raw}]{#freya-export-${citation.id} .freya-export-citation}`})
 }
 return{input,tree,extended,changes:numbering.changes,diagrams,citations:citations.groups}
}
// El YAML ya se apartó: una frontera inicial del cuerpo no es un segundo metadato.
function pandocBody(body:string){return /^---[ \t]*\r?\n/.test(body)?'\n'+body:body}
export function reportCitationGroups(source:string){return reportSource(source).citations}
export function citationMarkdown(source:string):string {const report=reportSource(source);return pandocBody(applyChanges(report.input,report.changes))}
export async function prepareReport(source:string,resources:{image:(url:string)=>Promise<string|null>;diagrams:string[]}):Promise<{markdown:string;toc:boolean}>{
 const{input,tree,extended,changes:resolved,diagrams,citations}=reportSource(source)
 await resolveExtended(extended)
 if(extended.toc)resolved.push({...extended.toc,insert:''})
 for(const definition of extended.definitions){
  if(!definition.term)resolved.push({from:definition.from,to:definition.to,insert:':   '})
 }
 const references=[...resolved],scripts:{from:number;to:number;kind:Script}[]=[],citationPositions=new Map(citations.map(citation=>[citation.from,citation]))
 function translate(node:Node,script?:Script){
  const from=node.position?.start.offset,to=node.position?.end.offset
  if(node.type==='break'&&from!==undefined&&to!==undefined&&/^<br\b/i.test(input.slice(from,to)))resolved.push({from,to,insert:'\\\n'})
  if(node.data?.compatibleHtmlDiscard&&from!==undefined&&to!==undefined)resolved.push({from,to,insert:''})
  const delimiters=node.type==='freyaInline'?wordDelimiters.get(node.data?.hName??''):undefined
  if(delimiters&&from!==undefined&&to!==undefined&&node.data?.openEnd!==undefined&&node.data.closeStart!==undefined){
   resolved.push({from,to:node.data.openEnd,insert:delimiters[0]},{from:node.data.closeStart,to,insert:delimiters[1]})
   if(node.data.hName==='sub'||node.data.hName==='sup'){
    script=node.data.hName
    scripts.push({from:node.data.openEnd,to:node.data.closeStart,kind:script})
   }
  }
  if(node.type==='text'&&!script&&!node.data?.compatibleHtmlDiscard&&from!==undefined&&to!==undefined){
   const raw=input.slice(from,to)
   for(const match of raw.matchAll(/(?:^|\r?\n)[ \t]*(:)[ \t]+/g)){
    const position=from+match.index+match[0].indexOf(':')
    if(!extended.definitions.some(definition=>!definition.term&&definition.from===position))resolved.push({from:position,to:position+1,insert:'&#58;'})
   }
   for(const match of raw.matchAll(/\^/g)){
    let slashes=0;for(let index=match.index-1;index>=0&&raw[index]==='\\';index--)slashes++
    if(!slashes||slashes%2===0)resolved.push({from:from+match.index,to:from+match.index+1,insert:'&#94;'})
   }
  }
  if(node.type==='text'&&!script&&from!==undefined&&to!==undefined){const emoji=extended.emojis.find(candidate=>candidate.node===node);if(emoji?.node.data?.emojiValue)resolved.push({from,to,insert:emoji.node.data.emojiValue})}
  if(node.type==='delete'&&from!==undefined&&to!==undefined&&input[from]==='~'&&input[from+1]!=='~')resolved.push({from,to:from+1,insert:'~~'},{from:to-1,to,insert:'~~'})
  if(node.type==='image'&&from!==undefined&&to!==undefined&&/^<img\b/i.test(input.slice(from,to))){
   const alt=(node.data?.numberedLabel?`${node.data.numberedLabel}. `:'')+(node.alt??'').replace(/[\\[\]]/g,'\\$&').replace(/[\r\n]/g,' '),url=(node.url??'').replace(/[<>\r\n]/g,encodeURIComponent)
   const title=node.title?` "${node.title.replace(/[\\"]/g,'\\$&').replace(/[\r\n]/g,' ')}"`:''
   const sizes=['width','height'].flatMap(key=>{const value=node.data?.hProperties?.[key];return typeof value==='number'&&Number.isInteger(value)&&value>=1&&value<=4096?[`${key}=${value}px`]:[]})
   resolved.push({from,to,insert:`![${alt}](<${url}>${title})${sizes.length?`{${sizes.join(' ')}}`:''}`})
  }
  if(node.data?.alert){const alert=node.data.alert;resolved.push({from:alert.from,to:alert.to,insert:`**${alert.title}**  `})}
  if(node.type==='inlineMath'&&from!==undefined&&to!==undefined&&input.slice(from,from+2)==='$$')resolved.push({from,to:from+2,insert:'$'},{from:to-2,to,insert:'$'})
  if(script&&from!==undefined&&to!==undefined&&!references.some(change=>change.from<to&&change.to>from)){
   if(node.type==='text'&&!node.data?.compatibleHtmlDiscard)resolved.push({from,to,insert:scriptText(node.value??'',script)})
   if(node.type==='inlineCode')resolved.push({from,to,insert:`[${scriptText(node.value??'',script)}]{custom-style=VerbatimChar}`})
  }
  for(const child of node.children??[])translate(child,script)
 }
 translate(tree)
 for(const change of references){
  const script=scripts.filter(scope=>scope.from<=change.from&&change.to<=scope.to).at(-1)
  if(!script)continue
  // Sólo el enlace interno que genera remark-numbering; su destino no se reinterpreta.
  const reference=/^\[([^\]\r\n]+)\]\((#(?:figure|table)-[1-9]\d*)\)$/.exec(change.insert)
  if(reference){change.insert=`[${scriptText(reference[1],script.kind)}](${reference[2]})`;continue}
  const missing=/^\[\\@((?:fig|tbl):[\p{L}\p{N}][\p{L}\p{N}_.:-]*)\]$/u.exec(change.insert)
  if(missing){change.insert=scriptText(`[@${missing[1]}]`,script.kind);continue}
  const citation=citationPositions.get(change.from)
  if(citation?.to===change.to){
   // Una capa conserva la cita nativa y evita que ^[ se interprete como nota al pie.
   const marker=script.kind==='sub'?'~':'^',raw=citation.raw.replace(/[ \t[\]]/g,character=>`&#${character.codePointAt(0)};`)
   change.insert=`[${marker}${raw}${marker}`+change.insert.slice(citation.raw.length+1)
  }
 }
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
 const headings=(node:Node):boolean=>node.type==='footnoteDefinition'?false:node.type==='heading'||!!node.children?.some(headings)
 return{markdown:pandocBody(result),toc:(!!extended.toc||reportMetadataOf(frontMatterOf(source).frontMatter??'').get('toc')==='true')&&headings(tree)}
}

export async function prepareReportMarkdown(source:string,resources:{image:(url:string)=>Promise<string|null>;diagrams:string[]}):Promise<string>{return(await prepareReport(source,resources)).markdown}

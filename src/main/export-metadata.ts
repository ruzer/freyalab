import {basename,extname} from 'node:path'
import {unified} from 'unified'
import remarkParse from 'remark-parse'
import {frontMatterOf} from '../shared/front-matter'
import {escapeDocumentText,reportMetadataOf} from '../renderer/lib/report-metadata'

type Node={type:string;depth?:number;value?:string;children?:Node[]}
export interface ExportPageMetadata {title:string;lang:string}
export function exportPageMetadata(source:string,name:string,kind:string):ExportPageMetadata {
 const fallback=basename(name,extname(name))
 if(kind!=='markdown'&&kind!=='mermaid')return{title:fallback,lang:'es'}
 const {frontMatter,body}=frontMatterOf(source),values=reportMetadataOf(frontMatter??'')
 const title=values.get('title'),lang=values.get('lang')
 let heading=''
 if(kind==='markdown'&&(typeof title!=='string'||!title.trim())){
  const tree=unified().use(remarkParse).parse(body) as Node
  const text=(node:Node):string=>node.type==='html'?'':node.value??node.children?.map(text).join('')??''
  // Solo el primer título real del documento: ni código ni etiquetas YAML.
  const first=tree.children?.find(node=>node.type==='heading'&&node.depth===1)
  if(first)heading=text(first)
 }
 return{title:typeof title==='string'&&title.trim()?title:heading||fallback,lang:typeof lang==='string'&&lang.trim()?lang:'es'}
}
export function plainTextHTML(text:string):string {
 return `<article class="plain-text-export"><pre>${escapeDocumentText(text)}</pre></article>`
}

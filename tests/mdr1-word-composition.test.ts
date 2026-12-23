import './pandoc-assets'
import {describe,expect,it} from 'vitest'
import {createHash} from 'node:crypto'
import {prepareReportMarkdown} from '../src/main/report-markdown'
import {detectPandoc,pandocToDocx,type PandocReportOptions} from '../src/main/pandoc'
import {zipFiles} from './docx'
import {citationMarkdown,reportCitationGroups} from '../src/main/report-markdown'
import {markdownHTML} from '../src/renderer/lib/render'

const pandoc=await detectPandoc(process.env.FREYALAB_PANDOC_TEST_PATH)
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jfGQAAAAASUVORK5CYII='
const figure=`\n\n![Figura](<${png}>){#fig:uno}`
type Format='sub'|'sup'|'strike'|'bold'|'italic'|'code'|'link'|'highlight'
type Check={text:string;required:Format[];forbidden?:Format[]}
const vectors:{name:string;source:string;text:string;formats:Check[]}[]=[
 {name:'solo tachado',source:'<sub>~texto~</sub>',text:'texto',formats:[{text:'texto',required:['sub','strike']}]},
 {name:'tachado parcial',source:'<sub>antes ~texto~ después</sub>',text:'antes texto después',formats:[{text:'antes',required:['sub'],forbidden:['strike']},{text:'texto',required:['sub','strike']},{text:'después',required:['sub'],forbidden:['strike']}]},
 {name:'negrita dentro del tachado',source:'<sub>~**fuerte**~</sub>',text:'fuerte',formats:[{text:'fuerte',required:['sub','strike','bold']}]},
 {name:'tachado dentro de negrita',source:'<sub>**~fuerte~**</sub>',text:'fuerte',formats:[{text:'fuerte',required:['sub','strike','bold']}]},
 {name:'cursiva dentro del tachado',source:'<sub>~*énfasis*~</sub>',text:'énfasis',formats:[{text:'énfasis',required:['sub','strike','italic']}]},
 {name:'tachado parcial dentro de cursiva',source:'<sub>*antes ~énfasis~ después*</sub>',text:'antes énfasis después',formats:[{text:'antes',required:['sub','italic'],forbidden:['strike']},{text:'énfasis',required:['sub','strike','italic']},{text:'después',required:['sub','italic'],forbidden:['strike']}]},
 {name:'código literal',source:'<sub>~`a*b`~</sub>',text:'a*b',formats:[{text:'a*b',required:['sub','strike','code'],forbidden:['bold','italic']}]},
 {name:'código con dos espacios',source:'<sub>~`a  b`~</sub>',text:'a  b',formats:[{text:'a  b',required:['sub','strike','code']}]},
 {name:'enlace dentro del tachado',source:'<sub>~[abrir](https://example.invalid)~</sub>',text:'abrir',formats:[{text:'abrir',required:['sub','strike','link']}]},
 {name:'enlace con espacios',source:'<sub>~[abrir aquí](https://example.invalid)~</sub>',text:'abrir aquí',formats:[{text:'abrir aquí',required:['sub','strike','link']}]},
 {name:'referencia numérica generada',source:'<sub>[@fig:uno]</sub>'+figure,text:'Figura 1Figura 1. Figura',formats:[{text:'Figura 1',required:['sub','link']}]},
 {name:'resaltado, negrita y tachado parcial',source:'<sub><mark>antes **~fuerte~** después</mark></sub>',text:'antes fuerte después',formats:[{text:'antes',required:['sub','highlight'],forbidden:['strike','bold']},{text:'fuerte',required:['sub','strike','bold','highlight']},{text:'después',required:['sub','highlight'],forbidden:['strike','bold']}]},
 {name:'superíndice con código, negrita y enlace',source:'<sup>~[**`a b`**](https://example.invalid)~</sup>',text:'a b',formats:[{text:'a b',required:['sup','strike','bold','code','link'],forbidden:['sub']}]},
 {name:'referencia, código y tachado parcial',source:'<sub>antes ~**[Figura `x y`](#figure-1)**~ después [@fig:uno]</sub>'+figure,text:'antes Figura x y después Figura 1Figura 1. Figura',formats:[{text:'antes',required:['sub'],forbidden:['strike','bold']},{text:'Figura x y',required:['sub','strike','bold','link']},{text:'x y',required:['sub','strike','bold','link','code']},{text:'después',required:['sub'],forbidden:['strike','bold']}]},
 {name:'delimitadores literales',source:'H<sub>a~b ^ c</sub>O',text:'Ha~b ^ cO',formats:[{text:'a~b ^ c',required:['sub'],forbidden:['sup','strike']},{text:'H',required:[],forbidden:['sub']},{text:'O',required:[],forbidden:['sub']}]},
 {name:'comillas, entidades y puntuación literal de código',source:'<sub>~`<a>&copy; "x" -- ...`~</sub>',text:'<a>&copy; "x" -- ...',formats:[{text:'<a>&copy; "x" -- ...',required:['sub','strike','code']}]},
 {name:'código con acentos, emoji y comilla invertida',source:'<sub>~``á🐕`b``~</sub>',text:'á🐕`b',formats:[{text:'á🐕`b',required:['sub','strike','code']}]},
 {name:'salto CRLF en prosa',source:'<sub>antes\r\ndespués</sub>',text:'antes después',formats:[{text:'antes después',required:['sub']}]},
 {name:'salto en código en línea',source:'<sub>~`a\r\nb`~</sub>',text:'a b',formats:[{text:'a b',required:['sub','strike','code']}]},
 {name:'contexto de script más próximo',source:'<sub>a <sup>b</sup> c</sub>',text:'a b c',formats:[{text:'a',required:['sub'],forbidden:['sup']},{text:'b',required:['sup'],forbidden:['sub']},{text:'c',required:['sub'],forbidden:['sup']}]},
 {name:'contexto vacío',source:'antes<sub></sub><sup></sup>después',text:'antesdespués',formats:[{text:'antes',required:[],forbidden:['sub','sup']},{text:'después',required:[],forbidden:['sub','sup']}]},
]

const unescapeXML=(text:string)=>text.replace(/&(amp|lt|gt|quot|apos|#(?:\d+|x[\da-f]+));/gi,(entity:string,key:string)=>key[0]==='#'?String.fromCodePoint(Number.parseInt(key.slice(key[1].toLowerCase()==='x'?2:1),key[1].toLowerCase()==='x'?16:10)):({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'"}[entity]!))
// Solo se inspecciona el XML generado por Pandoc para estos fixtures sintéticos.
function documentValues(xml:string){
 const characters:{value:string;formats:Set<Format>}[]=[],tokens=/<w:hyperlink\b[^>]*>|<\/w:hyperlink>|<w:r\b[^>]*>[\s\S]*?<\/w:r>/g
 let link=false
 for(const token of xml.matchAll(tokens)){
  if(token[0].startsWith('<w:hyperlink')){link=true;continue}
  if(token[0]==='</w:hyperlink>'){link=false;continue}
  const run=token[0],formats=new Set<Format>()
  for(const [name,expression]of [['sub',/w:vertAlign\b[^>]*w:val="subscript"/],['sup',/w:vertAlign\b[^>]*w:val="superscript"/],['strike',/<w:strike\b/],['bold',/<w:b\b/],['italic',/<w:i\b/],['code',/w:rStyle\b[^>]*w:val="VerbatimChar"/],['highlight',/<w:highlight\b/]] as const)if(expression.test(run))formats.add(name)
  if(link)formats.add('link')
  for(const text of run.matchAll(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g))for(const value of unescapeXML(text[1]))characters.push({value,formats})
 }
 return{text:characters.map(item=>item.value).join(''),characters}
}
async function output(source:string,options?:PandocReportOptions){
 const prepared=await prepareReportMarkdown(source,{diagrams:[],image:async()=>null})
 const files=zipFiles(await pandocToDocx(pandoc.available?pandoc.path:'',prepared,options))
 const xml=files.get('word/document.xml')!.toString('utf8')
 return{...documentValues(xml),paragraph:documentValues(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/.exec(xml)?.[0]??''),footnoteReferences:(xml.match(/<w:footnoteReference\b/g)??[]).length,footnotes:files.get('word/footnotes.xml')?.toString('utf8')??''}
}

describe.skipIf(!pandoc.available)('MDR-1 · Composición Word con Pandoc real',()=>{
 it.each(vectors)('$name conserva texto completo y el formato de cada tramo',async vector=>{
  const result=await output(vector.source)
  expect(result.text).toBe(vector.text)
  for(const check of vector.formats){
   const from=result.text.indexOf(check.text)
   expect(from,check.text).toBeGreaterThanOrEqual(0)
   const characters=result.characters.slice([...result.text.slice(0,from)].length,[...result.text.slice(0,from+check.text.length)].length)
   for(const character of characters){
    for(const format of check.required)expect(character.formats.has(format),`${check.text}: ${character.value} ${format}`).toBe(true)
    for(const format of check.forbidden??[])expect(character.formats.has(format),`${check.text}: ${character.value} sin ${format}`).toBe(false)
   }
  }
 })
 it('una referencia escapada sigue literal incluso con citeproc y fuente bibliográfica del mismo ID',async()=>{
  const content=Buffer.from('[{"id":"doe","type":"book","title":"Título canario","author":[{"family":"Autora"}],"issued":{"date-parts":[[2026]]}}]')
  const result=await output('---\nbibliography: refs.json\n---\n\n<sub>\\[@doe]</sub>',{style:'apa',bibliography:{format:'csl-json',content,sha256:createHash('sha256').update(content).digest('hex')}})
  expect(result.text).toBe('[@doe]')
  expect(result.characters.every(character=>character.formats.has('sub'))).toBe(true)
 })
 it.each(['sub','sup'] as const)('%s: una referencia de figura ausente sigue literal y conserva su formato',async kind=>{
  const content=Buffer.from('[{"id":"fig:ausente","type":"book","title":"No debe citarse","author":[{"family":"Canario"}],"issued":{"date-parts":[[2026]]}}]')
  const result=await output(`---\nbibliography: refs.json\n---\n\n<${kind}>antes [@fig:ausente] después</${kind}>`,{style:'apa',bibliography:{format:'csl-json',content,sha256:createHash('sha256').update(content).digest('hex')}})
  expect(result.text).toBe('antes [@fig:ausente] después')
  expect(result.characters.every(character=>character.formats.has(kind))).toBe(true)
  expect(result.characters.some(character=>character.formats.has('link'))).toBe(false)
  expect(result.footnoteReferences).toBe(0)
 })
 for(const kind of ['sub','sup'] as const)it.each([
  ['[@doe]','(Autora, 2026)'],['[@doe, p. 10]','(Autora, 2026, p. 10)'],
  ['[@doe; @roe, p. 8]','(Autora, 2026; Otra, 2025, p. 8)'],['@doe','Autora (2026)'],
 ])(`${kind}: cita real %s conserva el formato y los tramos que la rodean`,async(raw,expected)=>{
  const content=Buffer.from('[{"id":"doe","type":"book","title":"Fuente Uno","author":[{"family":"Autora"}],"issued":{"date-parts":[[2026]]}},{"id":"roe","type":"book","title":"Fuente Dos","author":[{"family":"Otra"}],"issued":{"date-parts":[[2025]]}}]')
  const result=await output(`---\nbibliography: refs.json\n---\n\n<${kind}>antes ${raw} después</${kind}>`,{style:'apa',bibliography:{format:'csl-json',content,sha256:createHash('sha256').update(content).digest('hex')}})
  expect(result.paragraph.text).toBe(`antes ${expected} después`)
  expect(result.paragraph.characters.every(character=>character.formats.has(kind))).toBe(true)
  expect(result.paragraph.characters.some(character=>character.formats.has(kind==='sub'?'sup':'sub'))).toBe(false)
  expect(result.footnoteReferences).toBe(0)
  expect(result.footnotes.match(/<w:footnote\b[^>]*w:id="[1-9]\d*"/g)??[]).toHaveLength(0)
 })
})
it('conservar las posiciones no cambia citas HTML ni la copia usada para darles formato',async()=>{
 const source='---\nbibliography: refs.json\n---\n\n<sub>antes [@doe, p. 10] después</sub>'
 expect(citationMarkdown(source)).toBe('\n<sub>antes [[@doe, p. 10]]{#freya-export-citation-1 .freya-export-citation} después</sub>')
 const rendered=await markdownHTML(source,{bibliography:[{id:'doe',type:'book',title:'Fuente Uno',author:[{family:'Autora'}],issued:{'date-parts':[[2026]]}}]})
 expect(rendered.html).toMatch(/<sub>antes <a[^>]*>\(Autora, 2026, p\. 10\)<\/a> después<\/sub>/)
 expect(source).toContain('<sub>antes [@doe, p. 10] después</sub>')
})
it('los grupos conservan claves, localizadores, forma narrativa y posiciones originales con Unicode',()=>{
 const body='<sub>á🐕 \\[@literal] antes [@doe, p. 10]; luego [@doe; @roe, p. 8] y @doe después</sub>',source='---\nbibliography: refs.json\n---\n'+body
 const groups=reportCitationGroups(source)
 expect(groups.map(group=>({raw:group.raw,narrative:group.narrative,items:group.items}))).toEqual([
  {raw:'[@doe, p. 10]',narrative:false,items:[{key:'doe',locator:', p. 10'}]},
  {raw:'[@doe; @roe, p. 8]',narrative:false,items:[{key:'doe',locator:''},{key:'roe',locator:', p. 8'}]},
  {raw:'@doe',narrative:true,items:[{key:'doe',locator:''}]},
 ])
 for(const group of groups)expect(body.slice(group.from,group.to)).toBe(group.raw)
})

import './pandoc-assets'
import {describe,expect,it} from 'vitest'
import {createHash} from 'node:crypto'
import {prepareReportMarkdown} from '../src/main/report-markdown'
import {detectPandoc,pandocToDocx,type PandocReportOptions} from '../src/main/pandoc'
import {zipFiles} from './docx'

const pandoc=await detectPandoc(process.env.FREYALAB_PANDOC_TEST_PATH)

type Format='sub'|'sup'|'strike'|'bold'|'code'|'link'|'highlight'
type Values={text:string;characters:{value:string;formats:Set<Format>}[]}
const unescapeXML=(text:string)=>text.replace(/&(amp|lt|gt|quot|apos|#(?:\d+|x[\da-f]+));/gi,(entity:string,key:string)=>key[0]==='#'?String.fromCodePoint(Number.parseInt(key.slice(key[1].toLowerCase()==='x'?2:1),key[1].toLowerCase()==='x'?16:10)):({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'"}[entity]!))
// Se inspecciona únicamente XML producido por Pandoc con fuentes sintéticas.
function documentValues(xml:string):Values{
 const characters:Values['characters']=[];let link=false
 for(const token of xml.matchAll(/<w:hyperlink\b[^>]*>|<\/w:hyperlink>|<w:r\b[^>]*>[\s\S]*?<\/w:r>/g)){
  if(token[0].startsWith('<w:hyperlink')){link=true;continue}
  if(token[0]==='</w:hyperlink>'){link=false;continue}
  const run=token[0],formats=new Set<Format>()
  const enabled=(tag:string)=>{const element=new RegExp(`<w:${tag}\\b[^>]*>`).exec(run)?.[0];return!!element&&!/\bw:val="(?:0|false|off)"/.test(element)}
  if(enabled('b'))formats.add('bold')
  if(enabled('strike'))formats.add('strike')
  if(/<w:vertAlign\b[^>]*w:val="superscript"/.test(run))formats.add('sup')
  if(/<w:vertAlign\b[^>]*w:val="subscript"/.test(run))formats.add('sub')
  if(/<w:rStyle\b[^>]*w:val="VerbatimChar"/.test(run))formats.add('code')
  if(/<w:highlight\b[^>]*w:val="yellow"/.test(run))formats.add('highlight')
  if(link)formats.add('link')
  for(const text of run.matchAll(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g))for(const value of unescapeXML(text[1]))characters.push({value,formats})
 }
 return{text:characters.map(character=>character.value).join(''),characters}
}
function span(result:Values,text:string,required:Format[],forbidden:Format[]=[]){
 const from=result.text.indexOf(text);expect(from,text).toBeGreaterThanOrEqual(0)
 const start=[...result.text.slice(0,from)].length,characters=result.characters.slice(start,start+[...text].length)
 expect(characters,text).toHaveLength([...text].length)
 for(const character of characters){
  for(const format of required)expect(character.formats.has(format),`${text}: ${character.value} requiere ${format}`).toBe(true)
  for(const format of forbidden)expect(character.formats.has(format),`${text}: ${character.value} sin ${format}`).toBe(false)
 }
}
async function output(source:string,options?:PandocReportOptions){
 const prepared=await prepareReportMarkdown(source,{diagrams:[],image:async()=>null})
 const files=zipFiles(await pandocToDocx(pandoc.available?pandoc.path:'',prepared,options))
 const xml=files.get('word/document.xml')!.toString('utf8')
 return{...documentValues(xml),xml,prepared,paragraphs:[...xml.matchAll(/<w:p\b[^>]*>[\s\S]*?<\/w:p>/g)].map(match=>documentValues(match[0])),footnotes:files.get('word/footnotes.xml')?.toString('utf8')??'',relationships:files.get('word/_rels/document.xml.rels')?.toString('utf8')??''}
}

describe.skipIf(!pandoc.available)('MDR-2 · Composición Word con Pandoc real',()=>{
it('MDR2: mark y negrita se conservan en cada carácter sin extenderse a los tramos vecinos',async()=>{
 const result=await output('Antes ==**texto**== después')
 expect(result.text).toBe('Antes texto después')
 span(result,'texto',['bold','highlight'],['sup','sub'])
 span(result,'Antes ',[],['bold','highlight','sup','sub'])
 span(result,' después',[],['bold','highlight','sup','sub'])
})

it('MDR2: x^2^ conserva el superíndice sólo en el exponente',async()=>{
 const result=await output('x^2^')
 expect(result.text).toBe('x2')
 span(result,'x',[],['sup','sub','highlight'])
 span(result,'2',['sup'],['sub','highlight'])
})

it('MDR2: un espacio interior de ^a b^ permanece dentro del superíndice',async()=>{
 const result=await output('^a b^')
 expect(result.text).toBe('a b')
 span(result,'a b',['sup'],['sub','strike','highlight'])
})

it('MDR2: ^~texto~^ conserva superíndice y tachado en cada carácter',async()=>{
 const result=await output('^~texto~^')
 expect(result.text).toBe('texto')
 span(result,'texto',['sup','strike'],['sub','highlight'])
})

it('MDR2: ^[nota literal] no se transforma en una nota nativa ni en superíndice',async()=>{
 const result=await output('^[nota literal]')
 expect(result.text).toBe('^[nota literal]')
 span(result,'^[nota literal]',[],['sup','sub','highlight'])
 expect(result.xml).not.toContain('<w:footnoteReference')
 expect(result.footnotes.match(/<w:footnote\b[^>]*w:id="[1-9]\d*"/g)??[]).toHaveLength(0)
})

it('MDR2: HTML mark conserva ==literal== sin reinterpretar sus marcas',async()=>{
 const result=await output('<mark>==literal==</mark>')
 expect(result.text).toBe('==literal==')
 span(result,'==literal==',['highlight'],['sup','sub','bold'])
})

it('MDR2: HTML sup conserva los carets interiores como texto literal del script original',async()=>{
 const result=await output('<sup>^literal^</sup>')
 expect(result.text).toBe('^literal^')
 span(result,'^literal^',['sup'],['sub','highlight'])
})

it('MDR2: el destino de enlace mantiene carets y resaltado literales',async()=>{
 const target='https://example.invalid/^literal^/==raw==',source=`[destino](${target})`,result=await output(source)
 expect(result.prepared).toBe(source)
 expect(result.text).toBe('destino')
 span(result,'destino',['link'],['sup','sub','highlight'])
 const targets=[...result.relationships.matchAll(/\bTarget="([^"]+)"/g)].map(match=>decodeURIComponent(unescapeXML(match[1])))
 expect(targets).toContain(target)
})

it('MDR2: el código conserva las marcas sin formato nuevo',async()=>{
 const source='`^literal^ ==literal==`',result=await output(source)
 expect(result.prepared).toBe(source)
 expect(result.text).toBe('^literal^ ==literal==')
 span(result,'^literal^ ==literal==',['code'],['sup','sub','highlight'])
})

it('MDR2: las fórmulas conservan TeX y generan matemáticas nativas sin mark nuevo',async()=>{
 const source='$x^2 + a==b$',result=await output(source)
 expect(result.prepared).toBe(source)
 expect(result.xml).toContain('<m:oMath>')
 expect(result.xml).toContain('<m:sSup>')
 expect(result.xml).not.toContain('<w:highlight')
 expect(result.xml).not.toContain('<w:vertAlign')
})

it('MDR2: [^1] sigue siendo una única nota GFM con su texto intacto',async()=>{
 const source='Antes[^1].\n\n[^1]: Nota intacta.',result=await output(source)
 expect(result.prepared).toBe(source)
 expect(result.text).toBe('Antes.')
 expect(result.xml.match(/<w:footnoteReference\b/g)??[]).toHaveLength(1)
 expect(result.footnotes.match(/<w:footnote\b[^>]*w:id="[1-9]\d*"/g)??[]).toHaveLength(1)
 // El DOCX nativo anterior al cambio añade este separador tras el marcador.
 const note=documentValues(result.footnotes)
 expect(note.text).toBe(' Nota intacta.')
 span(note,'Nota intacta.',[],['sup','sub','highlight'])
})

it('MDR2: una cita real dentro de ^sup^ conserva texto y formato de todos sus tramos',async()=>{
 const content=Buffer.from('[{"id":"doe","type":"book","title":"Fuente canaria","author":[{"family":"Autora"}],"issued":{"date-parts":[[2026]]}}]')
 const result=await output('---\nbibliography: refs.json\n---\n\n^antes [@doe] después^',{style:'apa',bibliography:{format:'csl-json',content,sha256:createHash('sha256').update(content).digest('hex')}})
 expect(result.paragraphs[0].text).toBe('antes (Autora, 2026) después')
 span(result.paragraphs[0],'antes (Autora, 2026) después',['sup'],['sub','highlight'])
 expect(result.xml).not.toContain('<w:footnoteReference')
})

it('MDR2: una figura ausente dentro de ^sup^ no se convierte en cita aunque el ID exista en la bibliografía',async()=>{
 const content=Buffer.from('[{"id":"fig:ausente","type":"book","title":"NO_DEBE_CITARSE","author":[{"family":"Canario"}],"issued":{"date-parts":[[2026]]}}]')
 const result=await output('---\nbibliography: refs.json\n---\n\n^antes [@fig:ausente] después^',{style:'apa',bibliography:{format:'csl-json',content,sha256:createHash('sha256').update(content).digest('hex')}})
 expect(result.text).toBe('antes [@fig:ausente] después')
 span(result,'antes [@fig:ausente] después',['sup'],['sub','link','highlight'])
 expect(result.xml).not.toContain('NO_DEBE_CITARSE')
 expect(result.xml).not.toContain('<w:footnoteReference')
})
})

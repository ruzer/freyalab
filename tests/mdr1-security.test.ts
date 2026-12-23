import {describe,it,expect} from 'vitest'
import {readFile} from 'node:fs/promises'
import sanitize from 'sanitize-html'
import {markdownHTML,standaloneHTML} from '../src/renderer/lib/render'
import {cleanExportMarkup} from '../src/main/export-markup'

type Element={tag:string;attributes:Record<string,string>}
// Observe parsed elements, so escaped examples inside code are not mistaken for active HTML.
function elements(html:string):Element[]{
 const result:Element[]=[]
 sanitize(html,{allowedTags:false,allowedAttributes:false,allowVulnerableTags:true,transformTags:{'*':(tag,attributes)=>{result.push({tag,attributes:{...attributes}});return{tagName:tag,attribs:attributes}}}})
 return result
}
function assertNoInjectedAttributes(html:string){
 for(const {attributes} of elements(html))for(const [name,value]of Object.entries(attributes)){
  expect(name).not.toMatch(/^on/i)
  expect(value).not.toMatch(/javascript:|data:text\/html|MDR1_ATTRIBUTE/i)
 }
}
const inline=['kbd','mark','sub','sup','ins','u'] as const
const injected='onerror="MDR1_ATTRIBUTE" style="background:url(javascript:MDR1_ATTRIBUTE)" href="javascript:MDR1_ATTRIBUTE" data-probe="data:text/html,MDR1_ATTRIBUTE"'

describe('MDR-1 · HTML cerrado y saneado',()=>{
 it.each(inline)('%s conserva el formato y descarta todos los atributos crudos',async tag=>{
  const result=await markdownHTML(`Antes <${tag} ${injected}>texto seguro</${tag}> después`)
  const formatted=elements(result.html).filter(element=>element.tag===tag)
  expect(formatted).toEqual([{tag,attributes:{}}])
  expect(result.html).toContain('texto seguro')
  assertNoInjectedAttributes(result.html)
  const exported=cleanExportMarkup(result.html)
  expect(elements(exported).filter(element=>element.tag===tag)).toEqual([{tag,attributes:{}}])
  assertNoInjectedAttributes(exported)
 })
 it('br conserva el salto y descarta los atributos crudos en ambas salidas',async()=>{
  const result=await markdownHTML(`uno<br ${injected}>dos`)
  expect(elements(result.html).filter(element=>element.tag==='br')).toEqual([{tag:'br',attributes:{}}])
  assertNoInjectedAttributes(result.html)
  const exported=cleanExportMarkup(result.html)
  expect(elements(exported).filter(element=>element.tag==='br')).toEqual([{tag:'br',attributes:{}}])
  assertNoInjectedAttributes(exported)
 })
 it('img conserva solo atributos admitidos y dimensiones enteras',async()=>{
  const result=await markdownHTML(`<img src="logo.png" alt="Logo seguro" title="Figura" width="120" height="80" ${injected}>`)
  const [image]=elements(result.html).filter(element=>element.tag==='img')
  expect(image?.attributes).toEqual({src:'logo.png',alt:'Logo seguro',title:'Figura',width:'120',height:'80'})
  assertNoInjectedAttributes(result.html)
  // The export boundary receives embedded resources, as in the existing Markdown image path.
  const exported=cleanExportMarkup(result.html.replace('src="logo.png"','src="data:image/png;base64,AA=="'))
  expect(elements(exported).find(element=>element.tag==='img')?.attributes).toMatchObject({src:'data:image/png;base64,AA==',width:'120',height:'80'})
  assertNoInjectedAttributes(exported)
 })
 it.each(['javascript:alert(1)','jav&#x61;script:alert(1)','data:text/html,&lt;script&gt;alert(1)&lt;/script&gt;'])('img no promueve la ruta peligrosa %s',async src=>{
  const result=await markdownHTML(`<img src="${src}" alt="Imagen no confiable" ${injected}>`)
  assertNoInjectedAttributes(result.html)
  assertNoInjectedAttributes(cleanExportMarkup(result.html))
  expect(elements(result.html).filter(element=>element.tag==='img').every(element=>!element.attributes.src)).toBe(true)
 })
 it.each(['0','4097','-1','1.5','120px','1e2','100%','NaN'])('img no admite dimensiones fuera del contrato: %s',async dimension=>{
  const result=await markdownHTML(`<img src="logo.png" width="${dimension}" height="${dimension}">`)
  const image=elements(result.html).find(element=>element.tag==='img')
  expect(image).toBeDefined();expect(image?.attributes).not.toHaveProperty('width');expect(image?.attributes).not.toHaveProperty('height')
 })
 it.each([
  '<script><mark>MDR1_NO_PROMOVER</mark></script>',
  '<style><kbd>MDR1_NO_PROMOVER</kbd></style>',
  '<!-- <u>MDR1_NO_PROMOVER</u><img src="x.png"> -->',
  '`<mark>MDR1_NO_PROMOVER</mark>`',
  '```html\n<kbd>MDR1_NO_PROMOVER</kbd>\n<img src="x.png" onerror="MDR1_ATTRIBUTE">\n```',
 ])('no interpreta etiquetas de HTML descartado ni de código: %s',async source=>{
  const result=await markdownHTML(source)
  for(const html of [result.html,cleanExportMarkup(result.html)]){
   expect(elements(html).filter(element=>[...inline,'img'].includes(element.tag as typeof inline[number]))).toEqual([])
   assertNoInjectedAttributes(html)
  }
 })
 it('el corpus hostil conserva texto seguro sin eventos ni rutas ejecutables en vista y exportación',async()=>{
  const source=await readFile(new URL('./fixtures/markdown-corpus/d-hostile.md',import.meta.url),'utf8')
  const result=await markdownHTML(source)
  expect(result.html).toContain('Contenido no confiable')
  expect(result.html).toContain('Texto seguro después')
  for(const html of [result.html,cleanExportMarkup(standaloneHTML(result.html,'Corpus'))]){
   expect(elements(html).filter(element=>['script','iframe','object','embed'].includes(element.tag))).toEqual([])
   assertNoInjectedAttributes(html)
  }
 })
})

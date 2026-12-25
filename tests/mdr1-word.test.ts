import {describe,expect,it} from 'vitest'
import {prepareReportMarkdown} from '../src/main/report-markdown'
import {detectPandoc,pandocToDocx} from '../src/main/pandoc'
import {zipFiles} from './docx'
import {markdownHTML} from '../src/renderer/lib/render'

const prepare=(source:string)=>prepareReportMarkdown(source,{diagrams:[],image:async()=>null})
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jfGQAAAAASUVORK5CYII='
it('MDR-1: conserva el salto br en la copia para Word sin alterar la fuente',async()=>{
 const source='uno<br>dos'
 expect(await prepare(source)).toBe('uno\\\ndos')
 expect(source).toBe('uno<br>dos')
})
it.each([
 ['<kbd>Ctrl</kbd>','[Ctrl]{custom-style=VerbatimChar}'],
 ['<mark>importante</mark>','[importante]{.mark}'],
 ['H<sub>2</sub>O','H[~2~]{}O'],
 ['x<sup>2</sup>','x[^2^]{}'],
 ['<ins>nuevo</ins>','[nuevo]{.underline}'],
 ['<u>subrayado</u>','[subrayado]{.underline}'],
 ['<u>**énfasis** y <mark>nuevo</mark></u>','[**énfasis** y [nuevo]{.mark}]{.underline}'],
 ['<u>sin cerrar','sin cerrar'],
 ['<sub>mal <sup>anidado</sub></sup>','mal anidado'],
])('MDR-1: traduce solo los delimitadores permitidos para Word: %s',async(source,expected)=>{
 expect(await prepare(source)).toBe(expected)
})
it('MDR-1: un solo ~ es tachado, también dentro de listas y citas, pero no en código',async()=>{
 const source='H~2~O\n\n- ~tachado~\n\n> ~cita~\n\n`~literal~`\n\n```md\n~ejemplo~\n```'
 expect(await prepare(source)).toBe('H~~2~~O\n\n- ~~tachado~~\n\n> ~~cita~~\n\n`~literal~`\n\n```md\n~ejemplo~\n```')
})
it('MDR-1: img usa el mismo lector autorizado y conserva tamaño, título y alternativa',async()=>{
 const requested:string[]=[],source='<img src="foto.png" alt="Un [resultado]" title="México &amp; ciencia" width="120" height="80" onerror="no()" style="color:red">'
 const prepared=await prepareReportMarkdown(source,{diagrams:[],image:async url=>{requested.push(url);return png}})
 expect(requested).toEqual(['foto.png'])
 expect(prepared).toBe(`![Un \\[resultado\\]](<${png}> "México & ciencia"){width=120px height=80px}`)
 expect(source).toContain('onerror="no()"')
})
it('MDR-1: img ausente no puede producir un documento Word incompleto',async()=>{
 await expect(prepare('<img src="no-existe.png">')).rejects.toThrow('La imagen «no-existe.png» no está disponible.')
})
it.each([['NOTE','Nota'],['tip','Consejo'],['IMPORTANT','Importante'],['WARNING','Advertencia'],['CAUTION','Precaución']])('MDR-1: aviso %s en Word lleva título %s y conserva los bloques',async(kind,title)=>{
 const source=`> [!${kind}]\n> Primer párrafo.\n>\n> - Un dato\n>\n> \`\`\`txt\n> código\n> \`\`\`\n>\n> Segundo párrafo.`
 const result=await prepare(source)
 expect(result).toContain(`> **${title}**  \n> Primer párrafo.`)
 expect(result).toContain('> - Un dato');expect(result).toContain('> ```txt\n> código\n> ```');expect(result).toContain('> Segundo párrafo.')
 expect(result).not.toContain(`[!${kind}]`)
})
it('MDR-1: el aviso sigue lang del documento y no cambia un marcador desconocido',async()=>{
 expect(await prepare('---\nlang: en\n---\n\n> [!WARNING]\n> Atención')).toContain('> **Warning**  \n> Atención')
 const unknown='> [!FOO]\n> Sin cambios.'
 expect(await prepare(unknown)).toBe(unknown)
})
it('MDR-1: $$ solo ocupa un bloque; dentro de una frase conserva matemáticas en línea en Word',async()=>{
 const source='$$x^2$$\n\nUna frase $$y^2$$ final.\n\n`$$ejemplo$$`'
 expect(await prepare(source)).toBe('$$x^2$$\n\nUna frase $y^2$ final.\n\n`$$ejemplo$$`')
})
it('MDR-1: una imagen HTML numerada conserva pie y referencia sin cambios solapados',async()=>{
 const source='<img src="foto.png" alt="Título"> {#fig:uno}\n\n[@fig:uno]'
 const rendered=await markdownHTML(source)
 expect(rendered.html).toContain('<figcaption>Figura 1. Título</figcaption>')
 const prepared=await prepareReportMarkdown(source,{diagrams:[],image:async()=>png})
 expect(prepared).toContain(`![Figura 1. Título](<${png}>){#figure-1}`)
 expect(prepared).toContain('[Figura 1](#figure-1)')
})
it('MDR-1: ~ y ^ literales no terminan antes de tiempo un subíndice o superíndice Word',async()=>{
 expect(await prepare('H<sub>a~b</sub>O y x<sup>a^b</sup>')).toBe('H[~a&amp;#126;b~]{}O y x[^a&amp;#94;b^]{}')
})

const pandoc=await detectPandoc(process.env.FREYALAB_PANDOC_TEST_PATH)
describe.skipIf(!pandoc.available)('MDR-1: formato del DOCX con Pandoc real',()=>{
 it('el salto br llega como w:br al documento Word',async()=>{
  const source=await prepare('uno<br>dos')
  const xml=zipFiles(await pandocToDocx(pandoc.available?pandoc.path:'',source)).get('word/document.xml')!.toString('utf8')
  expect(xml).toContain('<w:br')
  expect(xml).toContain('uno');expect(xml).toContain('dos')
 })
 it.each([
  ['H<sub>2</sub>O','<w:vertAlign w:val="subscript"'],
  ['x<sup>2</sup>','<w:vertAlign w:val="superscript"'],
  ['<kbd>Ctrl</kbd>','<w:rStyle w:val="VerbatimChar"'],
  ['<mark>importante</mark>','<w:highlight w:val="yellow"'],
  ['<ins>nuevo</ins>','<w:u w:val="single"'],
  ['<u>subrayado</u>','<w:u w:val="single"'],
  ['H~2~O','<w:strike'],
  ['<sub>a b</sub>','<w:vertAlign w:val="subscript"'],
  ['<sup>a **b**</sup>','<w:vertAlign w:val="superscript"'],
  ['H<sub>a~b</sub>O','<w:vertAlign w:val="subscript" /></w:rPr><w:t xml:space="preserve">a~b</w:t>'],
  ['x<sup>a^b</sup>','<w:vertAlign w:val="superscript" /></w:rPr><w:t xml:space="preserve">a^b</w:t>'],
 ])('el formato %s llega a document.xml como %s',async(source,format)=>{
  const xml=zipFiles(await pandocToDocx(pandoc.available?pandoc.path:'',await prepare(source))).get('word/document.xml')!.toString('utf8')
  expect(xml).toContain(format)
 })
 it('img llega incrustada al DOCX y width usa píxeles, sin atributos de evento o estilo',async()=>{
  const prepared=await prepareReportMarkdown('<img src="foto.png" alt="Foto" width="120" onerror="no()">',{diagrams:[],image:async()=>png})
  const files=zipFiles(await pandocToDocx(pandoc.available?pandoc.path:'',prepared)),xml=files.get('word/document.xml')!.toString('utf8')
  expect(xml).toContain('<w:drawing>');expect(xml).toContain('cx="1143000"')
  expect([...files.keys()].filter(name=>name.startsWith('word/media/'))).toHaveLength(1)
  expect(xml).not.toContain('onerror');expect(xml).not.toContain('no()')
 })
 it('los cinco avisos conservan título en negrita y cuerpo como citas en Word',async()=>{
  const source=['NOTE','TIP','IMPORTANT','WARNING','CAUTION'].map(kind=>`> [!${kind}]\n> Cuerpo ${kind}.`).join('\n\n')
  const xml=zipFiles(await pandocToDocx(pandoc.available?pandoc.path:'',await prepare(source))).get('word/document.xml')!.toString('utf8')
  for(const title of ['Nota','Consejo','Importante','Advertencia','Precaución'])expect(xml).toMatch(new RegExp(`<w:b\\s*/>[\\s\\S]*?<w:t[^>]*>${title}</w:t>`))
  expect(xml).toContain('BlockText');expect(xml).not.toContain('[!')
 })
 it('solo la fórmula que ocupa el párrafo llega como m:oMathPara',async()=>{
  const prepared=await prepare('$$x^2$$\n\nUna frase $$y^2$$ final.')
  const xml=zipFiles(await pandocToDocx(pandoc.available?pandoc.path:'',prepared)).get('word/document.xml')!.toString('utf8')
  expect(xml.match(/<m:oMathPara>/g)).toHaveLength(1)
  expect(xml.match(/<m:oMath>/g)).toHaveLength(2)
  expect(xml).toContain('Una frase');expect(xml).toContain('final.')
 })
})

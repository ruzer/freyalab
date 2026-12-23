import {describe,it,expect} from 'vitest'
import {markdownHTML,standaloneHTML} from '../src/renderer/lib/render'
import {cleanExportMarkup} from '../src/main/export-markup'

describe('MDR-1 A · HTML cerrado y seguro',()=>{
 it('conserva el salto entre palabras',async()=>{
  expect((await markdownHTML('uno<br>dos')).html).toMatch(/<p>uno<br>\s*dos<\/p>/)
 })
 it.each(['kbd','mark','sub','sup','ins','u'])('conserva %s en preview y HTML exportado, sin sus atributos',async tag=>{
  const result=await markdownHTML(`Antes <${tag} style="color:red" onclick="alert(1)">niño</${tag}> después`)
  expect(result.html).toContain(`<${tag}>niño</${tag}>`)
  expect(result.html).not.toMatch(/style=|onclick=/)
  expect(cleanExportMarkup(standaloneHTML(result.html,'Prueba'))).toContain(`<${tag}>niño</${tag}>`)
 })
 it('convierte img a la ruta de imágenes habitual y limita las dimensiones',async()=>{
  const r=await markdownHTML('<img src="x.png" alt="Diagrama" title="Explicación" width="120" height="4097" onerror="alert(1)">')
  expect(r.html).toContain('<img src="x.png" alt="Diagrama" title="Explicación" width="120">')
  expect(r.html).not.toMatch(/onerror|4097/)
 })
 it.each([
  '<kbd>sin cierre',
  '<kbd><mark>mal anidado</kbd></mark>',
  '<kbd><mark>interior cerrado</mark>',
  '<u>nivel uno <sub>nivel dos</u>',
 ])('una etiqueta incompleta o mal anidada conserva el texto sin formato: %s',async source=>{
  const result=await markdownHTML(source)
  expect(result.html.replace(/<[^>]*>/g,'')).toBe(source.replace(/<[^>]*>/g,''))
  expect(result.html).not.toMatch(/<(?:kbd|mark|sub|sup|ins|u)>/)
 })
 it('conserva la anidación válida y el formato Markdown interior',async()=>{
  const result=await markdownHTML('<kbd><mark>**niño**</mark></kbd>')
  expect(result.html).toContain('<kbd><mark><strong>niño</strong></mark></kbd>')
 })
 it('conserva el tachado de una tilde también al sanear HTML autónomo',async()=>{
  const result=await markdownHTML('H~2~O')
  expect(result.html).toContain('<del>2</del>')
  const exported=cleanExportMarkup(standaloneHTML(result.html,'Tachado'))
  expect(exported.includes('<del>2</del>')).toBe(true)
 })
 it('no convierte las etiquetas dentro de código en línea o cercado',async()=>{
  const result=await markdownHTML('`<mark>literal</mark>`\n\n```html\n<img src="x.png">\n<kbd>literal</kbd>\n```')
  expect(result.html).toMatch(/<code>(?:&lt;|&#x3C;)mark>literal(?:&lt;|&#x3C;)\/mark><\/code>/)
  expect(result.html).not.toMatch(/<(?:mark|kbd|img)[ >]/)
  expect(result.html).toContain('literal')
 })
 it('mantiene CRLF, Unicode, posiciones de tareas y números de línea',async()=>{
  const source='# Prueba\r\n\r\nuno<br>dos\r\n\r\n- [ ] Acción <kbd>⌘</kbd>\r\n- [x] Hecho <sub>ñ</sub>\r\n'
  const result=await markdownHTML(source)
  expect(result.tasks.map(task=>({line:task.line,from:task.from,marker:task.marker}))).toEqual([{line:5,from:source.indexOf('[ ]'),marker:'[ ]'},{line:6,from:source.indexOf('[x]'),marker:'[x]'}])
  expect(result.html).toContain('data-line="5"');expect(result.html).toContain('data-line="6"')
  expect(source).toContain('\r\n- [ ] Acción <kbd>⌘</kbd>\r\n')
 })
 it('interpreta entidades de atributos y deja que rehype rechace esquemas no permitidos',async()=>{
  const result=await markdownHTML('<img src="a&amp;b.png" title="&quot;Texto&quot;" width="1" height="4096">\n\n<img src="java&#x73;cript:alert(1)">')
  expect(result.html).toContain('src="a&#x26;b.png"');expect(result.html).toContain('title="&#x22;Texto&#x22;"')
  expect(result.html).toContain('width="1" height="4096"')
  expect(result.html).not.toContain('javascript:')
 })
 it.each(['mark-extra','u-extra','img-extra','kbd-extra'])('no confunde la etiqueta desconocida %s con una permitida',async tag=>{
  const result=await markdownHTML(`Antes <${tag}>texto</${tag}> después`)
  expect(result.html).toBe('<p>Antes texto después</p>')
 })
})

describe('MDR-1 B · avisos de GitHub',()=>{
 it.each([['NOTE','Nota'],['TIP','Consejo'],['IMPORTANT','Importante'],['WARNING','Advertencia'],['CAUTION','Precaución']])('%s tiene título visible e icono en todas las salidas',async(kind,title)=>{
  const result=await markdownHTML(`> [!${kind.toLowerCase()}]\n> Texto de ayuda.`)
  expect(result.html).toContain(`class="markdown-alert markdown-alert-${kind.toLowerCase()}"`)
  expect(result.html).toContain(`<strong>${title}</strong>`)
  expect(result.html).toContain('aria-hidden="true"')
  expect(result.html).not.toContain(`[!${kind.toLowerCase()}]`)
  expect(cleanExportMarkup(result.html)).toContain(`<strong>${title}</strong>`)
 })
 it('usa el idioma del documento y conserva listas, código y dos párrafos',async()=>{
  const result=await markdownHTML('---\nlang: en-US\n---\n\n> [!WARNING]\n> Primer párrafo.\n>\n> Segundo párrafo.\n>\n> - Uno\n> - Dos\n>\n> ```text\n> [!NOTE]\n> ```')
  expect(result.html).toContain('<strong>Warning</strong>')
  expect(result.html).toContain('Primer párrafo.');expect(result.html).toContain('Segundo párrafo.')
  expect(result.html).toContain('<ul>');expect(result.html).toContain('<pre>');expect(result.html).toContain('[!NOTE]')
 })
 it.each(['> [!FOO]\n> Texto','> Anterior\n> [!NOTE]','> [!NOTE] no está solo'])('conserva como cita normal: %s',async source=>{
  const result=await markdownHTML(source)
  expect(result.html).toContain('<blockquote>');expect(result.html).not.toContain('markdown-alert')
  expect(result.html).toContain(source.includes('[!FOO]')?'[!FOO]':'[!NOTE]')
 })
})

describe('MDR-1 C · fórmulas de una línea',()=>{
 it.each(['$$x^2$$','  $$x^2$$  ','\r\n$$x^2$$\r\n'])('un párrafo solo es fórmula de bloque: %s',async source=>{
  const result=await markdownHTML(source)
  expect(result.html).toContain('class="katex-display"')
  expect(cleanExportMarkup(standaloneHTML(result.html,'Fórmula'))).toContain('class="katex-display"')
 })
 it('dentro de una frase conserva una fórmula en línea',async()=>{
  const result=await markdownHTML('Antes $$x^2$$ después.')
  expect(result.html).toContain('class="katex"');expect(result.html).not.toContain('class="katex-display"')
 })
})

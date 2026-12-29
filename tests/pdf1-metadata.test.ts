import {expect,it,vi} from 'vitest'
vi.mock('electron',()=>({BrowserWindow:class{},dialog:{},app:{}}))
import {exportPageMetadata,plainTextHTML} from '../src/main/export-metadata'
import {autonomousHTML} from '../src/main/export'

it.each([
 ['---\ntitle: "Informe <uno> & \\"dos\\""\nlang: en-GB\n---\n# Otro','informe.md','markdown',{title:'Informe <uno> & "dos"',lang:'en-GB'}],
 ['# Primer **título** & `código`\n\n# Segundo','sin-titulo.md','markdown',{title:'Primer título & código',lang:'es'}],
 ['# Primer <u>título</u> & `código`\n','compatible.md','markdown',{title:'Primer título & código',lang:'es'}],
 ['```md\n# No es título\n```\n\n# Sí, éste','nota.md','markdown',{title:'Sí, éste',lang:'es'}],
 ['# No se interpreta','simple.txt','text',{title:'simple',lang:'es'}],
 ['flowchart LR\nA-->B','diagrama.mmd','mermaid',{title:'diagrama',lang:'es'}],
 ['---\ntitle: "Diagrama <uno> & \\"dos\\""\nlang: en-GB\n---\nflowchart LR\n A-->B','diagrama.mmd','mermaid',{title:'Diagrama <uno> & "dos"',lang:'en-GB'}],
 ['Sin título','Árbol <x> & "y".md','markdown',{title:'Árbol <x> & "y"',lang:'es'}],
 ['---\ntitle: ""\n---\n# Contenido','vacío.md','markdown',{title:'Contenido',lang:'es'}],
 ['# Setext\n\nPosterior','nota.md','markdown',{title:'Setext',lang:'es'}],
 ['Título setext\n===\n','nota.md','markdown',{title:'Título setext',lang:'es'}],
 ['---\ntitle: Título YAML\n---\nSin H1','nota.md','markdown',{title:'Título YAML',lang:'es'}],
] as const)('PDF-1: metadatos de %s', (source,name,kind,wanted)=>{
 expect(exportPageMetadata(source,name,kind)).toEqual(wanted)
})

it('PDF-1: el título y el idioma se escapan en la copia autónoma, no se ejecutan',async()=>{
 const html=await autonomousHTML('<p>Contenido</p>',{title:'<img src=x onerror=alert(1)> & "informe"',lang:'en" onload="alert(1)'})
 expect(html).toContain('<title>&lt;img src=x onerror=alert(1)&gt; &amp; &quot;informe&quot;</title>')
 expect(html).toContain('<html lang="en&quot; onload=&quot;alert(1)">')
 expect(html).not.toContain('<img src=x')
 expect(html).not.toContain('lang="en" onload=')
})

it('PDF-1: texto plano preserva espacios y líneas y no interpreta Markdown ni HTML',()=>{
 expect(plainTextHTML('  # Texto\r\n<script>x & y</script>\n\tfin')).toBe('<article class="plain-text-export"><pre>  # Texto\r\n&lt;script&gt;x &amp; y&lt;/script&gt;\n\tfin</pre></article>')
})

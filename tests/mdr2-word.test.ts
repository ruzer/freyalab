import './pandoc-assets'
import {describe,it,expect} from 'vitest'
import {prepareReportMarkdown} from '../src/main/report-markdown'
import {detectPandoc,pandocToDocx} from '../src/main/pandoc'
import {zipFiles} from './docx'
const pandoc=await detectPandoc(process.env.FREYALAB_PANDOC_TEST_PATH)
const executable=pandoc.available?pandoc.path:''
const prepare=(source:string)=>prepareReportMarkdown(source,{diagrams:[],image:async()=>null})
describe.skipIf(!pandoc.available)('MDR2 real Word',()=>{
it('MDR2 Word mark/sup use the accepted spans and protect literal native carets',async()=>{
 const source='==**importante**== y x^2^ y a ^ b ^ c\n\n^ sin^ y ^sin ^\n\n`^literal^`\n\n^[literal note]'
 const xml=zipFiles(await pandocToDocx(executable,await prepare(source))).get('word/document.xml')!.toString()
 expect(xml).toContain('<w:highlight w:val="yellow"')
 expect(xml).toContain('<w:vertAlign w:val="superscript"')
 expect(xml).toContain('a ^ b ^ c')
 expect(xml).toContain('^ sin^ y ^sin ^')
 expect(xml).toContain('^literal^')
 expect(xml).not.toContain('<w:footnoteReference')
 expect(xml).toContain('^[literal note]')
})
it('MDR2 Word definitions are bold and indented only for the same adjacent spans',async()=>{
 const source='Término\n: Primera ==definición==\n: Segunda :smile:\n\nSeparado\n\n: Esto debe quedar literal'
 const xml=zipFiles(await pandocToDocx(executable,await prepare(source))).get('word/document.xml')!.toString()
 const paragraphs=[...xml.matchAll(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g)].map(m=>m[0])
 const term=paragraphs.find(p=>p.includes('Término'))!
 expect(term).toContain('w:val="DefinitionTerm"')
 expect(paragraphs.find(p=>p.includes('Primera'))).toMatch(/w:ind|Definition/)
 expect(xml.replace(/<[^>]*>/g,'')).toContain('Segunda 😄')
 expect(xml.replace(/<[^>]*>/g,'')).toContain(': Esto debe quedar literal')
})
it('MDR2 Word consumes first TOC marker and requests one native index before the body',async()=>{
 const {prepareReport}=await import('../src/main/report-markdown')
 const result=await prepareReport('Antes.\n\n[TOC]\n\n# Título :smile:\n\n[TOC]',{diagrams:[],image:async()=>null})
 expect(result.toc).toBe(true)
 const xml=zipFiles(await pandocToDocx(executable,result.markdown,{toc:result.toc,metadata:{tocTitle:'Contenido'}})).get('word/document.xml')!.toString()
 expect(xml.match(/<w:instrText\b[^>]*>TOC /g)).toHaveLength(1)
 expect(xml.indexOf('>TOC ')).toBeLessThan(xml.indexOf('Antes.'))
 expect(xml).toContain('Título 😄')
 expect(xml.replace(/<[^>]*>/g,'').match(/\[TOC\]/g)).toHaveLength(1)
 expect(await prepareReport('[TOC]',{diagrams:[],image:async()=>null})).toMatchObject({toc:false,markdown:''})
})

it.each([false,true])('MDR2 definition term inline formatting remains exact with cover=%s',async cover=>{
 const files=zipFiles(await pandocToDocx(executable,await prepare('Término **preciso**\n: Definición'),{cover,metadata:{title:'Reporte'}})),xml=files.get('word/document.xml')!.toString(),styles=files.get('word/styles.xml')!.toString()
 const term=[...xml.matchAll(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g)].map(m=>m[0]).find(p=>p.includes('Término'))!
 expect(term.replace(/<[^>]*>/g,'')).toBe('Término preciso')
 expect(term).toContain('w:val="DefinitionTerm"')
 const style=[...styles.matchAll(/<w:style\b[\s\S]*?<\/w:style>/g)].map(m=>m[0]).find(s=>s.includes('w:styleId="DefinitionTerm"'))
 expect(style).toContain('<w:b')
})

it('MDR2 TOC metadata uses the same heading presence rule with YAML and markers',async()=>{
 const {prepareReport}=await import('../src/main/report-markdown'),resources={diagrams:[],image:async()=>null}
 expect((await prepareReport('---\ntoc: true\n---\n\n# Uno',resources)).toc).toBe(true)
 expect((await prepareReport('---\ntoc: true\n---\n\n[TOC]',resources)).toc).toBe(false)
})

})

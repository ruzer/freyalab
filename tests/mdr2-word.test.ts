import './pandoc-assets'
import {it,expect} from 'vitest'
import {prepareReportMarkdown} from '../src/main/report-markdown'
import {pandocToDocx} from '../src/main/pandoc'
import {zipFiles} from './docx'
const prepare=(source:string)=>prepareReportMarkdown(source,{diagrams:[],image:async()=>null})
it('MDR2 Word mark/sup use the accepted spans and protect literal native carets',async()=>{
 const source='==**importante**== y x^2^ y a ^ b ^ c\n\n^ sin^ y ^sin ^\n\n`^literal^`\n\n^[literal note]'
 const xml=zipFiles(await pandocToDocx(process.env.FREYALAB_PANDOC_TEST_PATH??'/opt/homebrew/bin/pandoc',await prepare(source))).get('word/document.xml')!.toString()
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
 const xml=zipFiles(await pandocToDocx('/opt/homebrew/bin/pandoc',await prepare(source))).get('word/document.xml')!.toString()
 const paragraphs=[...xml.matchAll(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g)].map(m=>m[0])
 const term=paragraphs.find(p=>p.includes('Término'))!
 expect(term).toContain('<w:b')
 expect(paragraphs.find(p=>p.includes('Primera'))).toMatch(/w:ind|Definition/)
 expect(xml.replace(/<[^>]*>/g,'')).toContain('Segunda 😄')
 expect(xml.replace(/<[^>]*>/g,'')).toContain(': Esto debe quedar literal')
})
it('MDR2 Word consumes first TOC marker and requests one native index before the body',async()=>{
 const {prepareReport}=await import('../src/main/report-markdown')
 const result=await prepareReport('Antes.\n\n[TOC]\n\n# Título :smile:\n\n[TOC]',{diagrams:[],image:async()=>null})
 expect(result.toc).toBe(true)
 const xml=zipFiles(await pandocToDocx('/opt/homebrew/bin/pandoc',result.markdown,{toc:result.toc,metadata:{tocTitle:'Contenido'}})).get('word/document.xml')!.toString()
 expect(xml.match(/<w:instrText\b[^>]*>TOC /g)).toHaveLength(1)
 expect(xml.indexOf('>TOC ')).toBeLessThan(xml.indexOf('Antes.'))
 expect(xml).toContain('Título 😄')
 expect(xml.replace(/<[^>]*>/g,'').match(/\[TOC\]/g)).toHaveLength(1)
 expect(await prepareReport('[TOC]',{diagrams:[],image:async()=>null})).toMatchObject({toc:false,markdown:''})
})

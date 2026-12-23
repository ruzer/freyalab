import {expect,it} from 'vitest'
import {writeFile} from 'node:fs/promises'
import {prepareReportMarkdown} from '../src/main/report-markdown'
import {detectPandoc,pandocToDocx} from '../src/main/pandoc'
import {zipFiles} from './docx'

it('PENDIENTE DE DECISIÓN: Word conserva a la vez subíndice y tachado sin añadir texto',async()=>{
 const pandoc=await detectPandoc(),source='H<sub>~texto~</sub>O'
 if(!pandoc.available)throw new Error(pandoc.reason)
 const prepared=await prepareReportMarkdown(source,{diagrams:[],image:async()=>null})
 const bytes=await pandocToDocx(pandoc.path,prepared),xml=zipFiles(bytes).get('word/document.xml')!.toString('utf8')
 await writeFile('/private/tmp/freyalab-mdr1-audit/word-sub-strike-actual.docx',bytes)
 await writeFile('/private/tmp/freyalab-mdr1-audit/word-sub-strike-actual.xml',xml)
 await writeFile('/private/tmp/freyalab-mdr1-audit/word-sub-strike-prepared.md',prepared)
 const run=[...xml.matchAll(/<w:r>[^]*?<\/w:r>/g)].map(match=>match[0]).find(value=>value.includes('>texto</w:t>'))
 expect(run).toContain('<w:strike')
 expect(run).toContain('w:val="subscript"')
 expect(xml.replace(/<[^>]*>/g,'').replace(/\s+/g,'').trim()).toBe('HtextoO')
})

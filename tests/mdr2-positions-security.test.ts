import {it,expect} from 'vitest'
import {readFile} from 'node:fs/promises'
import {markdownHTML} from '../src/renderer/lib/render'
import {reportCitationGroups,prepareReportMarkdown} from '../src/main/report-markdown'
import {localAnchorStats} from './helpers/markdown-invariants'
it.each(['\n','\r\n'])('MDR2 preserves original UTF16 positions after YAML, emoji and definitions (%j)',async eol=>{
 const body=['# Título :smile:','', 'Término',': Definición ==nueva==','','Á🐕 :smile: ^2^ [@doe].','','- [ ] Pendiente','','## Final',''].join(eol)
 const source='\ufeff---'+eol+'bibliography: refs.json'+eol+'---'+eol+body,r=await markdownHTML(source)
 expect(r.tasks).toHaveLength(1)
 expect(source.slice(r.tasks[0].from,r.tasks[0].from+3)).toBe('[ ]')
 expect(r.tasks[0].line).toBe(11)
 const groups=reportCitationGroups(source);expect(groups).toHaveLength(1)
 expect(body.slice(groups[0].from,groups[0].to)).toBe('[@doe]')
 expect(localAnchorStats(r.html).duplicates).toEqual([])
 const prepared=await prepareReportMarkdown(source,{diagrams:[],image:async()=>null})
 expect(prepared).toContain('Á🐕 😄 [^2^]{}')
 expect(prepared).toContain('- [ ] Pendiente')
})
it('MDR2 mixed hostile fixture preserves new formatting without active HTML or dangerous links',async()=>{
 const source=await readFile(new URL('./fixtures/markdown-corpus/d-hostile.md',import.meta.url),'utf8'),r=await markdownHTML(source)
 expect(r.html).not.toMatch(/<script\b|onerror=|onclick=|href="javascript:|href="data:text\/html/i)
 expect(r.html).toContain('<mark>Contenido seguro</mark>')
 expect(r.html).toContain('😄')
 expect(r.html).toContain('<sup>2</sup>')
 expect(localAnchorStats(r.html).missing).toEqual([])
})

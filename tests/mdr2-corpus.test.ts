import {it,expect} from 'vitest'
import {readFile} from 'node:fs/promises'
import {markdownHTML} from '../src/renderer/lib/render'
import {localAnchorStats} from './helpers/markdown-invariants'
it('MDR2 preserves the exact pre-change HTML of the existing Markdown corpus',async()=>{
 const baseline=JSON.parse(await readFile(new URL('./fixtures/mdr2-baseline.json',import.meta.url),'utf8')) as {name:string;source:string;html:string}[]
 for(const vector of baseline){const result=await markdownHTML(vector.source);expect(result.html,vector.name).toBe(vector.html);expect(localAnchorStats(result.html).missing,vector.name).toEqual([])}
 expect(baseline).toHaveLength(6)
})

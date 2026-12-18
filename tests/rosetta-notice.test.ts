import {expect,it} from 'vitest'
import {shouldShowRosettaNotice,nextRosettaDismissal} from '../src/shared/rosetta'

it.each([
 ['darwin',true,0,true],['darwin',true,1,true],['darwin',true,2,true],['darwin',true,3,false],
 ['darwin',false,0,false],['win32',true,0,false],['linux',true,0,false],['win32',false,0,false],
])('DSC-1 · aviso %s, traducción %s, aplazamientos %i → %s',(platform,translated,count,visible)=>{
 expect(shouldShowRosettaNotice({platform,translated},count)).toBe(visible)
})
it('DSC-1 · tres pulsaciones, no tres arranques, agotan el recordatorio',()=>{
 let count=0
 for(const expected of [1,2,3,3]){count=nextRosettaDismissal(count);expect(count).toBe(expected)}
 expect(shouldShowRosettaNotice({platform:'darwin',translated:true},count)).toBe(false)
})

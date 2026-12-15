import {expect,it} from 'vitest'
import {evaluateGate,runGate,type GateJob} from '../scripts/ci-gate.mjs'

const names=[
 'Verify ubuntu-24.04 (shell-md)','Verify ubuntu-24.04 (csv)',
 'Verify windows-2025 (shell-md)','Verify windows-2025 (csv)',
 'Verify macos-15 (shell-md)','Verify macos-15 (csv)',
]
const keys=['UBUNTU_SHELL_MD','UBUNTU_CSV','WINDOWS_SHELL_MD','WINDOWS_CSV','MACOS_SHELL_MD','MACOS_CSV']
const green=():Record<string,string>=>({AREAS_RESULT:'success',DOCS_ONLY:'false',PACKAGE_REQUIRED:'false',VERIFY_RESULT:'success',...Object.fromEntries(keys.map(key=>[key,'passed']))})
const jobs=():GateJob[]=>[
 {name:'Calculate PR areas',status:'completed',conclusion:'success',runner_name:'ubuntu',runner_id:1,steps:[]},
 ...names.map((name,index)=>({name,status:'completed',conclusion:'success',runner_name:'runner-'+index,runner_id:index+1,steps:[]})),
 {name:'Gate',status:'in_progress',conclusion:null,runner_name:'ubuntu',runner_id:9,steps:[]},
]
function withoutRunner(index:number){
 const env=green(),list=jobs();env.VERIFY_RESULT='abandoned';env[keys[index]]=''
 Object.assign(list[index+1],{conclusion:'cancelled',runner_name:'',runner_id:0})
 return {env,list}
}

it('todo en verde conserva la aprobación de las seis partes',()=>{
 const result=evaluateGate(green(),jobs());expect(result.ok).toBe(true);expect(result.warning).toBeUndefined()
})
it('solo documentación pasa únicamente con Verify omitido y confirmaciones vacías',()=>{
 const env={...green(),DOCS_ONLY:'true',VERIFY_RESULT:'skipped',...Object.fromEntries(keys.map(key=>[key,'']))}
 const list:GateJob[]=[jobs()[0],{name:'Verify',status:'completed',conclusion:'skipped',runner_name:'',steps:[]},jobs().at(-1)!]
 expect(evaluateGate(env,list).ok).toBe(true)
 expect(evaluateGate({...env,AREAS_RESULT:'failure'},list).ok).toBe(false)
 expect(evaluateGate({...env,VERIFY_RESULT:'failure'},list).ok).toBe(false)
 expect(evaluateGate({...env,MACOS_CSV:'passed'},list).ok).toBe(false)
})
it.each([4,5])('ARM %i cancelado sin máquina se difiere con aviso visible',index=>{
 const {env,list}=withoutRunner(index),result=evaluateGate(env,list)
 expect(result.ok).toBe(true)
 expect(result.warning).toContain('macOS sin máquina; se verificará en main')
 expect(result.warning).toContain(names[index])
})
it.each(['failure','timed_out','cancelled'])('ARM %s con máquina sigue bloqueando',conclusion=>{
 const env=green(),list=jobs();env.VERIFY_RESULT='failure';env.MACOS_CSV='';list[6].conclusion=conclusion
 expect(evaluateGate(env,list).ok).toBe(false)
})
it.each([0,1,2,3])('Ubuntu/Windows %i sin máquina siguen bloqueando',index=>{
 const {env,list}=withoutRunner(index)
 expect(evaluateGate(env,list).ok).toBe(false)
})
it.each(['failure','timed_out'])('un %s real no se acepta aunque no haya nombre de runner',conclusion=>{
 const {env,list}=withoutRunner(5);list[6].conclusion=conclusion
 expect(evaluateGate(env,list).ok).toBe(false)
})
it('un fallo de otra parte no se oculta detrás del ARM sin máquina',()=>{
 const {env,list}=withoutRunner(5);list[1].conclusion='failure';env.UBUNTU_SHELL_MD=''
 expect(evaluateGate(env,list).ok).toBe(false)
})
it('un agregado no aprobado sin excepción demostrada sigue bloqueando',()=>{
 for(const VERIFY_RESULT of ['failure','cancelled','abandoned','skipped'])expect(evaluateGate({...green(),VERIFY_RESULT},jobs()).ok).toBe(false)
})

it('la excepción no oculta un runner asignado ni pasos ejecutados',()=>{
 for(const change of [{runner_id:20},{steps:[{status:'completed',conclusion:'failure',started_at:'2026-12-14T10:00:00Z'}]}]){
  const {env,list}=withoutRunner(5);Object.assign(list[6],change)
  expect(evaluateGate(env,list).ok).toBe(false)
 }
 const {env,list}=withoutRunner(5);list[6].steps=[{status:'completed',conclusion:'skipped'},{status:'queued',conclusion:null}]
 expect(evaluateGate(env,list).ok).toBe(true)
})
it('un paquete ARM requerido también se verifica, o se difiere solo sin máquina',()=>{
 const env:Record<string,string>={...green(),PACKAGE_REQUIRED:'true'},list=jobs()
 list[2].name='Verify ubuntu-24.04 (csv-package)'
 list.push({name:'Verify macos-15 (package)',status:'completed',conclusion:'success',runner_name:'mac',runner_id:8,steps:[]})
 expect(evaluateGate(env,list).ok).toBe(true)
 list.at(-1)!.conclusion='failure';env.VERIFY_RESULT='failure'
 expect(evaluateGate(env,list).ok).toBe(false)
 Object.assign(list.at(-1)!,{conclusion:'cancelled',runner_name:'',runner_id:0});env.VERIFY_RESULT='abandoned'
 expect(evaluateGate(env,list).ok).toBe(true)
})
it('trabajos ausentes, duplicados o Intel no reemplazan una parte ARM',()=>{
 const env=green(),list=jobs()
 expect(evaluateGate(env,list.filter(job=>job.name!==names[5])).ok).toBe(false)
 expect(evaluateGate(env,[...list,list[1]]).ok).toBe(false)
 list[6].name='Verify macos-15-intel (csv)'
 expect(evaluateGate(env,list).ok).toBe(false)
})

const runtime=()=>({...green(),GITHUB_EVENT_NAME:'pull_request',GITHUB_REPOSITORY:'ruzer/freyalab',GITHUB_RUN_ID:'49323029524',GITHUB_RUN_ATTEMPT:'3',PR_HEAD_SHA:'472ee767daa3708614007446dc5d92d99af4570d',GITHUB_API_URL:'https://api.github.com',GH_TOKEN:'CANARY_GATE_TOKEN'})
function payload(list=jobs()){
 return{total_count:list.length,jobs:list.map((job,i)=>({...job,id:i+1,run_id:49323029524,run_attempt:3,head_sha:'472ee767daa3708614007446dc5d92d99af4570d'}))}
}
const response=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json'}})

it('consulta el intento actual y el head del PR, no el merge ref',async()=>{
 const {env,list}=withoutRunner(5),seen:string[]=[]
 const result=await runGate({...runtime(),...env,GITHUB_SHA:'f'.repeat(40)},async(url,options)=>{
  seen.push(String(url));expect(options?.headers).toMatchObject({Authorization:'Bearer CANARY_GATE_TOKEN'})
  return response(payload(list))
 })
 expect(result.ok).toBe(true);expect(result.warning).toContain('macOS sin máquina; se verificará en main')
 expect(seen).toEqual(['https://api.github.com/repos/ruzer/freyalab/actions/runs/49323029524/attempts/3/jobs?per_page=100&page=1'])
})
it('lee todas las páginas antes de aprobar',async()=>{
 const list=payload().jobs
 for(let i=0;i<93;i++)list.push({...list[0],id:100+i,name:'Auxiliar '+i})
 const seen:string[]=[]
 const result=await runGate(runtime(),async url=>{
  const page=Number(new URL(String(url)).searchParams.get('page'));seen.push(String(page))
  return response({total_count:101,jobs:list.slice((page-1)*100,page*100)})
 })
 expect(result.ok).toBe(true);expect(seen).toEqual(['1','2'])
})
it.each(['runner_name','runner_id','steps'])('no acredita falta de máquina si la API omite %s',async field=>{
 const {env,list}=withoutRunner(5)
 Reflect.deleteProperty(list[6],field)
 expect(evaluateGate(env,list).ok).toBe(false)
 await expect(runGate({...runtime(),...env},async()=>response(payload(list)))).resolves.toMatchObject({ok:false})
})
it('no acredita falta de máquina con un paso sin estado',async()=>{
 const {env,list}=withoutRunner(5);list[6].steps=[{}]
 expect(evaluateGate(env,list).ok).toBe(false)
 await expect(runGate({...runtime(),...env},async()=>response(payload(list)))).resolves.toMatchObject({ok:false})
})
it.each(['push','schedule','workflow_dispatch'])('la excepción no se ejecuta para %s',async event=>{
 let called=false
 await expect(runGate({...runtime(),GITHUB_EVENT_NAME:event},async()=>{called=true;return response(payload())})).rejects.toThrow(/PR|pull_request/)
 expect(called).toBe(false)
})
it.each(['run_id','run_attempt','head_sha'])('rechaza metadatos de otro %s',async field=>{
 const body=payload();Object.assign(body.jobs[0],{[field]:field==='head_sha'?'f'.repeat(40):99})
 await expect(runGate(runtime(),async()=>response(body))).rejects.toThrow(/corrida|intento|head/)
})
it.each(['empty','missing','duplicate','invalid-json','http','network'])('un error API %s mantiene el Gate rojo sin revelar credenciales',async kind=>{
 const body=payload()
 if(kind==='empty')body.jobs=[]
 if(kind==='missing')body.jobs.pop()
 if(kind==='duplicate')body.jobs[1]=body.jobs[0]
 const operation=runGate(runtime(),async()=>{
  if(kind==='http')return response({detail:'CANARY_GATE_TOKEN'},403)
  if(kind==='network')throw new Error('CANARY_GATE_TOKEN')
  if(kind==='invalid-json')return new Response('CANARY_GATE_TOKEN',{status:200})
  return response(body)
 })
 await expect(operation).rejects.toThrow()
 await expect(operation).rejects.not.toThrow('CANARY_GATE_TOKEN')
})

import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {pathToFileURL} from 'node:url'
import {workflow,expression} from './helpers/ci-workflow'

it('el workflow usa el script y limita actions:read al Gate de PR',()=>{
 const [before,block]=workflow.split('\n  gate:\n')
 expect(block).toContain('needs: [areas, verify]')
 expect(block).toContain('permissions:\n      contents: read\n      actions: read')
 expect(before).not.toMatch(/actions:\s*read/)
 expect(block).toContain('run: node scripts/ci-gate.mjs')
 expect(block).toContain('PR_HEAD_SHA: ${{ github.event.pull_request.head.sha }}')
 expect(block).toContain('GH_TOKEN: ${{ github.token }}')
 expect(block).toContain('PACKAGE_REQUIRED: ${{ needs.areas.outputs.package }}')
 const condition=block.match(/^    if: (.+)$/m)![1]
 expect(expression(condition,{github:{event_name:'pull_request'}})).toBe(true)
 for(const event of ['push','schedule','workflow_dispatch'])expect(expression(condition,{github:{event_name:event}})).toBe(false)
 expect(before.split('  pull_request:')[0]).not.toContain('docs/releases/')
})
it('el comando real publica la advertencia y el resumen sin exponer el token',()=>{
 const directory=mkdtempSync(join(tmpdir(),'freya-gate-')),file=join(directory,'jobs.json'),preload=join(directory,'fetch.mjs'),summary=join(directory,'summary.md')
 const {env,list}=withoutRunner(5)
 try{
  writeFileSync(file,JSON.stringify(payload(list)))
  writeFileSync(preload,"import {readFileSync} from 'node:fs';globalThis.fetch=async()=>new Response(readFileSync(process.env.GATE_TEST_FIXTURE,'utf8'),{status:200});")
  const result=spawnSync(process.execPath,['--import',pathToFileURL(preload).href,'scripts/ci-gate.mjs'],{encoding:'utf8',env:{...process.env,...runtime(),...env,GATE_TEST_FIXTURE:file,GITHUB_STEP_SUMMARY:summary}})
  expect(result.status).toBe(0)
  expect(result.stdout).toContain('::warning::macOS sin máquina; se verificará en main')
  expect(readFileSync(summary,'utf8')).toContain('macOS sin máquina; se verificará en main')
  expect(result.stdout+result.stderr).not.toContain('CANARY_GATE_TOKEN')
 }finally{rmSync(directory,{recursive:true,force:true})}
})

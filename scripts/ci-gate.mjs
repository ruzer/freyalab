const confirmations=['UBUNTU_SHELL_MD','UBUNTU_CSV','WINDOWS_SHELL_MD','WINDOWS_CSV','MACOS_SHELL_MD','MACOS_CSV']
const arm=new Set(['Verify macos-15 (shell-md)','Verify macos-15 (csv)','Verify macos-15 (package)'])
const failure=reason=>({ok:false,reason})

export function evaluateGate(env,jobs){
 if(env.AREAS_RESULT!=='success'||!['true','false'].includes(env.DOCS_ONLY))return failure('El cálculo de áreas no aprobó o no produjo un plan válido.')
 if(!Array.isArray(jobs)||jobs.some(job=>!job||typeof job.name!=='string'))return failure('Faltan metadatos válidos de los trabajos.')
 const areas=jobs.filter(job=>job.name==='Calculate PR areas')
 if(areas.length!==1||areas[0].status!=='completed'||areas[0].conclusion!=='success')return failure('La API no acredita el cálculo de áreas.')
 const verify=jobs.filter(job=>job.name.startsWith('Verify'))
 if(jobs.some(job=>job.name!=='Gate'&&!job.name.startsWith('Verify')&&(job.status!=='completed'||!['success','skipped'].includes(job.conclusion))))return failure('Hay otro trabajo sin aprobar.')
 if(env.DOCS_ONLY==='true'){
  const skipped=env.VERIFY_RESULT==='skipped'&&confirmations.every(key=>!env[key])&&verify.every(job=>job.status==='completed'&&job.conclusion==='skipped')
  return skipped?{ok:true,reason:'Solo documentación: Verify se omitió por el plan.'}:failure('Verify solo puede omitirse por un plan documental aprobado.')
 }
 if(!['true','false'].includes(env.PACKAGE_REQUIRED)||!['success','failure','cancelled','abandoned'].includes(env.VERIFY_RESULT))return failure('La matriz no produjo un resultado válido.')
 const required=[
  ['UBUNTU_SHELL_MD','Verify ubuntu-24.04 (shell-md)'],
  ['UBUNTU_CSV',`Verify ubuntu-24.04 (${env.PACKAGE_REQUIRED==='true'?'csv-package':'csv'})`],
  ['WINDOWS_SHELL_MD','Verify windows-2025 (shell-md)'],
  ['WINDOWS_CSV','Verify windows-2025 (csv)'],
  ['MACOS_SHELL_MD','Verify macos-15 (shell-md)'],
  ['MACOS_CSV','Verify macos-15 (csv)'],
 ]
 if(env.PACKAGE_REQUIRED==='true')required.push([null,'Verify macos-15 (package)'])
 if(verify.length!==required.length||new Set(verify.map(job=>job.name)).size!==verify.length||verify.some(job=>!required.some(([,name])=>name===job.name)))return failure('La API no contiene exactamente la matriz requerida.')
 const deferred=[]
 for(const [output,name] of required){
  const job=verify.find(job=>job.name===name)
  if(job.status!=='completed')return failure(`${name} todavía no terminó.`)
  if(job.conclusion==='success'){
   if(output&&env[output]!=='passed')return failure(`Falta la confirmación de ${name}.`)
   continue
  }
  // Ausencia de metadatos no demuestra ausencia de máquina.
  const metadata=job.runner_name===''&&job.runner_id===0&&Array.isArray(job.steps)&&job.steps.every(step=>step&&['queued','in_progress','completed'].includes(step.status))
  // Un nombre vacío no debe ocultar un runner o pasos que sí llegaron a ejecutarse.
  const executed=(job.steps??[]).some(step=>step.conclusion!=='skipped'&&(step.started_at||['in_progress','completed'].includes(step.status)||step.conclusion))
  if(arm.has(name)&&job.conclusion==='cancelled'&&metadata&&!executed){
   deferred.push(name)
  }else return failure(`${name} no aprobó (${job.conclusion??'sin conclusión'}).`)
 }
 if(!deferred.length&&env.VERIFY_RESULT!=='success')return failure('La matriz no aprobó y no hay una falta de máquina ARM demostrada.')
 return{ok:true,reason:deferred.length?'PR aprobado con macOS ARM pendiente de verificar en main.':'La verificación requerida aprobó.',...(deferred.length?{warning:'macOS sin máquina; se verificará en main: '+deferred.join(', ')}:{})}
}

export async function runGate(env,request=fetch){
 if(env.GITHUB_EVENT_NAME!=='pull_request')throw new Error('Esta excepción del Gate solo se aplica a un PR (pull_request).')
 const run=Number(env.GITHUB_RUN_ID),attempt=Number(env.GITHUB_RUN_ATTEMPT)
 if(!/^[\w.-]+\/[\w.-]+$/.test(env.GITHUB_REPOSITORY??'')||![env.GITHUB_RUN_ID,env.GITHUB_RUN_ATTEMPT].every(value=>/^[1-9]\d*$/.test(value??''))||![run,attempt].every(Number.isSafeInteger)||!/^[a-f0-9]{40}$/.test(env.PR_HEAD_SHA??''))throw new Error('Falta la identidad válida de la corrida, intento o head del PR.')
 if(!env.GH_TOKEN)throw new Error('Falta el permiso de lectura de Actions para el Gate.')
 if(env.GITHUB_API_URL&&env.GITHUB_API_URL!=='https://api.github.com')throw new Error('El Gate requiere la API de GitHub configurada para este repositorio.')
 const jobs=[],ids=new Set();let total
 for(let page=1;total===undefined||jobs.length<total;page++){
  const url=`https://api.github.com/repos/${env.GITHUB_REPOSITORY}/actions/runs/${run}/attempts/${attempt}/jobs?per_page=100&page=${page}`
  let response
  try{response=await request(url,{headers:{Accept:'application/vnd.github+json',Authorization:`Bearer ${env.GH_TOKEN}`},signal:AbortSignal.timeout(15_000)})}
  catch{throw new Error('No se pudo consultar GitHub Actions para el Gate.')}
  if(!response.ok)throw new Error(`La API de Actions rechazó la consulta del Gate (HTTP ${response.status}).`)
  let body
  try{body=await response.json()}catch{throw new Error('La API de Actions no devolvió JSON válido.')}
  if(!body||!Number.isSafeInteger(body.total_count)||body.total_count<0||!Array.isArray(body.jobs)||(total!==undefined&&body.total_count!==total))throw new Error('Metadatos incompletos o inconsistentes de Actions.')
  total=body.total_count
  if(body.jobs.length!==Math.min(100,total-jobs.length))throw new Error('La API de Actions devolvió una página incompleta.')
  for(const job of body.jobs){
   if(!job||!Number.isSafeInteger(job.id)||job.id<1||ids.has(job.id)||typeof job.name!=='string'||typeof job.status!=='string'||!(job.conclusion===null||typeof job.conclusion==='string'))throw new Error('La API de Actions devolvió trabajos inválidos o duplicados.')
   if(job.run_id!==run||job.run_attempt!==attempt||job.head_sha!==env.PR_HEAD_SHA)throw new Error('Los trabajos no corresponden a esta corrida, intento o head del PR.')
   if(job.runner_name!=null&&typeof job.runner_name!=='string'||job.runner_id!=null&&(!Number.isSafeInteger(job.runner_id)||job.runner_id<0)||job.steps!==undefined&&(!Array.isArray(job.steps)||job.steps.some(step=>!step||typeof step!=='object'||['status','conclusion','started_at'].some(key=>step[key]!=null&&typeof step[key]!=='string'))))throw new Error('Faltan metadatos válidos del runner o sus pasos.')
   ids.add(job.id);jobs.push(job)
  }
 }
 return evaluateGate(env,jobs)
}

if(import.meta.main){
 try{
  const result=await runGate(process.env)
  if(result.warning)console.log('::warning::'+result.warning)
  console[result.ok?'log':'error']((result.ok?'':'::error::')+result.reason)
  if(process.env.GITHUB_STEP_SUMMARY){
   const {appendFileSync}=await import('node:fs')
   appendFileSync(process.env.GITHUB_STEP_SUMMARY,`## Gate\n\n${result.reason}\n\n${result.warning??''}\n`)
  }
  if(!result.ok)process.exitCode=1
 }catch(error){console.error('::error::'+(error instanceof Error?error.message:'No se pudo evaluar el Gate.'));process.exitCode=1}
}

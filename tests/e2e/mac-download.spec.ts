import {test,expect,_electron as electron,type ElectronApplication,type Page,type Locator} from '@playwright/test'
import electronPath from 'electron'
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {closeElectron} from './close-electron'
import {runApplicationMenu} from './application-menu'

let app:ElectronApplication|undefined,page:Page,folder:string
const downloadName='Descargar la versión para Apple silicon'
const notice=()=>page.locator('[data-rosetta-notice]')
async function launch(rosetta=true,language='es'){
 const{ELECTRON_RUN_AS_NODE:_,FREYALAB_TEST_ROSETTA:__,...env}=process.env
 app=await electron.launch({chromiumSandbox:true,executablePath:process.env.FREYALAB_EXECUTABLE||electronPath as unknown as string,args:process.env.FREYALAB_EXECUTABLE?[]:[resolve('.')],env:{...env as Record<string,string>,FREYALAB_TEST:'1',FREYALAB_LANG:language,FREYALAB_USER_DATA:join(folder,'profile'),...(rosetta?{FREYALAB_TEST_ROSETTA:'1'}:{})},timeout:60000})
 page=await app.firstWindow();await page.waitForFunction(()=>!!window.freya);await page.setViewportSize({width:1280,height:720});await page.locator('.sidebar-bottom .text-button').waitFor()
}
async function restart(rosetta=true,language='es'){
 await closeElectron(app);app=undefined;await launch(rosetta,language)
}
async function minimumContrast(locator:Locator){
 return locator.evaluate(node=>{
  function luminance(color:string){const[r,g,b]=color.match(/[\d.]+/g)!.slice(0,3).map(value=>{const channel=Number(value)/255;return channel<=.04045?channel/12.92:((channel+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b}
  return Math.min(...Array.from(node.querySelectorAll<HTMLElement>('p,dt,dd,a,button:not(:disabled)')).filter(element=>element.textContent?.trim()).map(element=>{
   let background:Element|null=element,color=getComputedStyle(element).backgroundColor
   while((color==='rgba(0, 0, 0, 0)'||color==='transparent')&&background?.parentElement){background=background.parentElement;color=getComputedStyle(background).backgroundColor}
   const foreground=luminance(getComputedStyle(element).color),surface=luminance(color)
   return(Math.max(foreground,surface)+.05)/(Math.min(foreground,surface)+.05)
  }))
 })
}
async function settled(locator:Locator){
 await expect.poll(()=>locator.evaluate(node=>node.getAnimations({subtree:true}).filter(animation=>animation.pending||animation.playState==='running').length)).toBe(0)
}
async function withinViewport(locator:Locator){
 expect(await locator.evaluate(node=>node.scrollWidth<=node.clientWidth)).toBe(true)
 const box=await locator.boundingBox();expect(box).not.toBeNull()
 expect(box!.x).toBeGreaterThanOrEqual(0);expect(box!.y).toBeGreaterThanOrEqual(0)
 expect(box!.x+box!.width).toBeLessThanOrEqual(1280);expect(box!.y+box!.height).toBeLessThanOrEqual(720)
}
test.beforeEach(async()=>{folder=await mkdtemp(join(tmpdir(),'freya-mac-download-e2e-'))})
test.afterEach(async()=>{await closeElectron(app);app=undefined;await rm(folder,{recursive:true,force:true,maxRetries:5,retryDelay:200})})

test('DSC-1 · Rosetta permite editar y respeta tres Ahora no entre arranques',async()=>{
 test.skip(process.platform!=='darwin','La simulación de Rosetta sólo corresponde a macOS.')
 await launch()
 await expect(notice()).toBeVisible()
 await expect(notice()).toHaveAttribute('role','status')
 await expect(notice().getByRole('button',{name:downloadName,exact:true})).toBeVisible()
 await expect(notice()).toContainText('Estás usando la versión para Intel en un Mac con chip Apple. La versión para Apple silicon es mucho más rápida.')
 await expect(notice().getByRole('button',{name:'Ahora no',exact:true})).toBeVisible()
 await expect(page.getByRole('dialog')).toHaveCount(0)
 await page.getByRole('button',{name:'Nuevo archivo',exact:false}).click()
 await page.locator('.cm-content').fill('DOCUMENTO_EDITABLE_CON_AVISO_ROSETTA')
 await expect.poll(()=>page.evaluate(()=>window.freya.documents())).toMatchObject([{text:'DOCUMENTO_EDITABLE_CON_AVISO_ROSETTA'}])
 expect((await page.evaluate(()=>window.freya.settings())).values.avisosIntelPospuestos).toBe(0)
 for(let count=1;count<=3;count++){
  const later=notice().getByRole('button',{name:'Ahora no',exact:true});if(count===1)await later.press('Enter');else await later.click();await expect(notice()).toHaveCount(0)
  await expect.poll(async()=>(await page.evaluate(()=>window.freya.settings())).values.avisosIntelPospuestos).toBe(count)
  if(count===1){
   await page.reload();await page.waitForFunction(()=>!!window.freya)
   await page.locator('.sidebar-bottom .text-button').waitFor();await expect(notice()).toHaveCount(0)
   expect((await page.evaluate(()=>window.freya.settings())).values.avisosIntelPospuestos).toBe(1)
  }
  await restart()
  if(count<3)await expect(notice()).toBeVisible();else await expect(notice()).toHaveCount(0)
  expect((await page.evaluate(()=>window.freya.settings())).values.avisosIntelPospuestos).toBe(count)
 }
 const persisted=JSON.parse(await readFile(join(folder,'profile','settings.json'),'utf8'))
 expect(persisted.avisosIntelPospuestos).toBe(3);expect(persisted).not.toHaveProperty('rosettaNoticeDismissed')
})

test('DSC-1 · Acerca de explica Intel con Rosetta en palabras',async()=>{
 test.skip(process.platform!=='darwin','La simulación de Rosetta sólo corresponde a macOS.')
 await launch()
 await runApplicationMenu(app!,'app.about')
 const about=page.getByRole('dialog',{name:'Acerca de FreyaLab',exact:true})
 await expect(about.locator('[data-info="arch"]')).toHaveText('Intel (x64) con Rosetta: descarga la versión para Apple silicon')
 await expect(about.getByRole('link',{name:'descarga la versión para Apple silicon',exact:true})).toBeVisible()
 await app!.evaluate(({clipboard})=>{const state=globalThis as typeof globalThis&{__dsc1Copied?:string};clipboard.writeText=async value=>{state.__dsc1Copied=value}})
 await about.getByRole('button',{name:'Copiar información',exact:true}).click()
 await expect(about.getByRole('status')).toContainText('Información copiada.')
 const diagnostic=await app!.evaluate(()=>(globalThis as typeof globalThis&{__dsc1Copied?:string}).__dsc1Copied)
 expect(diagnostic).toContain('Arquitectura: Intel (x64) con Rosetta: descarga la versión para Apple silicon')
 expect(diagnostic).not.toContain(folder)
})


test('DSC-1 · los tres caminos abren la página de esta versión sin descargar',async()=>{
 test.skip(process.platform!=='darwin','La simulación de Rosetta sólo corresponde a macOS.')
 await launch()
 const info=await page.evaluate(()=>window.freya.appInfo()),releaseUrl=`https://github.com/ruzer/freyalab/releases/tag/v${info.version}`
 expect(info).toMatchObject({platform:'darwin',arch:'x64',translated:true})
 await app!.evaluate(({shell})=>{const state=globalThis as typeof globalThis&{__dsc1Links?:string[]};state.__dsc1Links=[];shell.openExternal=async url=>{state.__dsc1Links!.push(url)}})
 await notice().getByRole('button',{name:downloadName,exact:true}).press('Enter')
 await runApplicationMenu(app!,'app.about')
 const about=page.getByRole('dialog',{name:'Acerca de FreyaLab',exact:true}),architectureLink=about.getByRole('link',{name:'descarga la versión para Apple silicon',exact:true})
 await expect(architectureLink).toHaveAttribute('href',releaseUrl);await architectureLink.press('Enter')
 await about.getByRole('button',{name:'Notas de la versión',exact:true}).click()
 await expect.poll(()=>app!.evaluate(()=>(globalThis as typeof globalThis&{__dsc1Links?:string[]}).__dsc1Links)).toEqual([releaseUrl,releaseUrl,releaseUrl])
})

test('DSC-1 · una ejecución nativa no avisa y otras plataformas ignoran la simulación',async()=>{
 await launch(process.platform!=='darwin')
 const runtime=await app!.evaluate(({app})=>({arch:process.arch,translated:!!app.runningUnderARM64Translation})),info=await page.evaluate(()=>window.freya.appInfo())
 test.skip(process.platform==='darwin'&&runtime.translated,'El ejecutable real está bajo Rosetta; este caso requiere ejecución nativa.')
 await expect(notice()).toHaveCount(0);expect(info.arch).toBe(runtime.arch)
 await runApplicationMenu(app!,'app.about')
 const architecture=process.platform==='darwin'?(runtime.arch==='arm64'?'Apple silicon (arm64)':runtime.arch==='x64'?'Intel (x64)':runtime.arch):runtime.arch
 await expect(page.getByRole('dialog').locator('[data-info="arch"]')).toHaveText(architecture)
})

test('DSC-1 · franja y Acerca de caben y conservan contraste en es, en y en-XA',async()=>{
 test.skip(process.platform!=='darwin','La simulación de Rosetta sólo corresponde a macOS.')
 const directory=process.env.FREYALAB_DSC1_EVIDENCE_DIR,reports:{locale:string;theme:string;surface:string;minimum:number}[]=[]
 if(directory)await mkdir(directory,{recursive:true})
 for(const locale of ['es','en','en-XA']){
  if(app)await restart(true,locale);else await launch(true,locale)
  for(const theme of ['light','dark'] as const){
   await page.evaluate(theme=>window.freya.setSettings({tema:theme}),theme)
   await expect.poll(()=>page.locator('html').evaluate(node=>node.classList.contains('dark'))).toBe(theme==='dark')
   await expect(notice()).toBeVisible();await withinViewport(notice());await settled(notice())
   await expect.poll(()=>minimumContrast(notice())).toBeGreaterThanOrEqual(4.5)
   const noticeContrast=await minimumContrast(notice());expect(noticeContrast).toBeGreaterThanOrEqual(4.5)
   reports.push({locale,theme,surface:'notice',minimum:noticeContrast})
   await page.screenshot({path:directory?join(directory,`dsc1-${locale}-${theme}-rosetta-1280x720.png`):test.info().outputPath(`dsc1-${locale}-${theme}-rosetta-1280x720.png`),animations:'disabled'})
   await runApplicationMenu(app!,'app.about');const about=page.getByRole('dialog')
   await expect(about).toBeVisible();await expect(about.locator('[data-info="arch"]')).toBeVisible();await withinViewport(about);await settled(about)
   await expect.poll(()=>minimumContrast(about)).toBeGreaterThanOrEqual(4.5)
   const aboutContrast=await minimumContrast(about);expect(aboutContrast).toBeGreaterThanOrEqual(4.5)
   reports.push({locale,theme,surface:'about',minimum:aboutContrast})
   if(locale==='en')await expect(about.locator('[data-info="arch"]')).toHaveText('Intel (x64) with Rosetta: download the Apple silicon version')
   await page.screenshot({path:directory?join(directory,`dsc1-${locale}-${theme}-about-1280x720.png`):test.info().outputPath(`dsc1-${locale}-${theme}-about-1280x720.png`),animations:'disabled'})
   await page.keyboard.press('Escape');await expect(about).toHaveCount(0)
  }
 }
 expect(reports).toHaveLength(12)
 await test.info().attach('dsc1-contraste',{body:Buffer.from(JSON.stringify(reports,null,2)),contentType:'application/json'})
 if(directory)await writeFile(join(directory,'contrast.json'),JSON.stringify(reports,null,2)+'\n')
})

import {test,expect,_electron as electron,type ElectronApplication,type Page} from '@playwright/test'
import electronPath from 'electron'
import {mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {closeElectron} from './close-electron'
import {runApplicationMenu} from './application-menu'

let app:ElectronApplication,page:Page,folder:string,files:string[]
const tabs=()=>page.getByRole('tablist',{name:'Documentos abiertos',exact:true})
const allTabs=()=>page.getByRole('button',{name:'Todas las pestañas',exact:true})
const list=()=>page.getByRole('menu',{name:'Todas las pestañas',exact:true})
const selected=()=>tabs().getByRole('tab',{selected:true})

test.beforeEach(async()=>{
 folder=await mkdtemp(join(tmpdir(),'freya-tabs-overflow-'))
 files=Array.from({length:16},(_,index)=>join(folder,`documento-${String(index+1).padStart(2,'0')}-notas-de-trabajo.md`))
 await Promise.all(files.map((path,index)=>writeFile(path,`# Documento ${index+1}\n\nContenido sintético.\n`)))
 const {ELECTRON_RUN_AS_NODE:_,...env}=process.env
 app=await electron.launch({chromiumSandbox:true,executablePath:process.env.FREYALAB_EXECUTABLE||electronPath as unknown as string,args:process.env.FREYALAB_EXECUTABLE?[]:[resolve('out/main/index.js')],env:{...env as Record<string,string>,FREYALAB_TEST:'1',FREYALAB_LANG:'es',FREYALAB_TEST_FOLDER:folder,FREYALAB_USER_DATA:join(folder,'profile')}})
 page=await app.firstWindow();await page.waitForFunction(()=>!!window.freya);await page.setViewportSize({width:1280,height:720})
 await page.emulateMedia({reducedMotion:'reduce'})
})
test.afterEach(async()=>{try{await closeElectron(app)}finally{await rm(folder,{recursive:true,force:true,maxRetries:5,retryDelay:200})}})

async function open(paths=files){
 await page.evaluate(paths=>window.freya.openPaths(paths),paths)
 await expect(tabs().getByRole('tab')).toHaveCount(paths.length===1?1:16)
 await expect(selected()).toContainText(paths.at(-1)!.split('/').at(-1)!)
}
async function geometry(route:string){
 const read=()=>selected().evaluate(node=>{
  const tab=node.closest<HTMLElement>('.tab')!,bar=node.closest<HTMLElement>('.tabs')!,close=tab.querySelector<HTMLElement>('.tab-close')!,rect=tab.getBoundingClientRect(),bounds=bar.getBoundingClientRect(),closeBounds=close.getBoundingClientRect()
  return{left:rect.left-bounds.left,right:rect.right-(bounds.left+bar.clientWidth),top:rect.top-bounds.top,bottom:rect.bottom-(bounds.top+bar.clientHeight),closeRight:closeBounds.right-rect.right,closeBottom:closeBounds.bottom-rect.bottom,height:bounds.height,scrollbar:bar.offsetHeight-bar.clientHeight-parseFloat(getComputedStyle(bar).borderBottomWidth),scrollbarDisplay:getComputedStyle(bar,'::-webkit-scrollbar').display,overflowY:getComputedStyle(bar).overflowY,windowX:window.scrollX,windowY:window.scrollY}
 })
 if(await page.evaluate(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches))await expect.poll(async()=>{const value=await read();return value.left>=0&&value.right<=0&&value.top>=0&&value.bottom<=0},{message:route+': termina el desplazamiento horizontal'}).toBe(true)
 const measured=await read()
 expect.soft(measured.left,`${route}: borde izquierdo`).toBeGreaterThanOrEqual(0)
 expect.soft(measured.right,`${route}: borde derecho incluido Cerrar`).toBeLessThanOrEqual(0)
 expect.soft(measured.top,`${route}: borde superior`).toBeGreaterThanOrEqual(0)
 expect.soft(measured.bottom,`${route}: pestaña completa sin recorte vertical`).toBeLessThanOrEqual(0)
 expect.soft(measured.closeRight,`${route}: Cerrar dentro de la pestaña`).toBeLessThanOrEqual(0)
 expect.soft(measured.closeBottom,`${route}: Cerrar sin recorte vertical`).toBeLessThanOrEqual(0)
 expect.soft(measured.height,`${route}: se conservan los 32 px`).toBe(32)
 expect.soft(measured.scrollbar,`${route}: barra sin ocupar alto`).toBe(0)
 expect.soft(measured.scrollbarDisplay,`${route}: barra oculta`).toBe('none')
 expect.soft(measured.overflowY,`${route}: no desplaza verticalmente`).toBe('hidden')
 expect.soft([measured.windowX,measured.windowY],`${route}: solo desplaza el contenedor`).toEqual([0,0])
 return measured
}
async function capture(name:string){
 if(!process.env.FREYALAB_FAL1_EVIDENCE)return
 await expect(page.locator('.preview article')).toContainText('Documento 16')
 await expect(page.locator('.preview .render-progress')).toHaveCount(0)
 await mkdir(process.env.FREYALAB_FAL1_EVIDENCE,{recursive:true})
 await page.screenshot({path:join(process.env.FREYALAB_FAL1_EVIDENCE,name+'.png')})
}

test('FAL-1: las cinco vías dejan la pestaña completa a 1280 y 1440 px',async()=>{
 await open()
 for(const theme of ['light','dark']){
  await runApplicationMenu(app,'view.theme.'+theme)
  await expect(page.locator('html')).toHaveClass(theme==='dark'?/dark/:/^(?!.*dark)/)
  await capture(`tabs-${theme}-16-last`)
 }
 const measurements=[]
 for(const width of [1280,1440]){
  await page.setViewportSize({width,height:720})
  await page.emulateMedia({reducedMotion:width===1280?'reduce':'no-preference'})
  // Abrir el documento ya abierto lo activa por la misma ruta pública.
  await page.evaluate(path=>window.freya.openPaths([path]),files[15])
  await expect(selected()).toContainText('documento-16-');measurements.push({width,route:'abrir',...await geometry('abrir')})
  await tabs().getByRole('tab').first().click();await expect(selected()).toContainText('documento-01-');measurements.push({width,route:'clic',...await geometry('clic')})
  // En macOS CDP no activa NSMenu: verifica el acelerador real y ejecuta su
  // elemento nativo. No se atribuye a esta llamada una pulsación física.
  expect(await app.evaluate(({Menu})=>Menu.getApplicationMenu()?.getMenuItemById('go.previousTab')?.accelerator)).toBe('Control+Shift+Tab')
  expect(await app.evaluate(({Menu})=>Menu.getApplicationMenu()?.getMenuItemById('go.nextTab')?.accelerator)).toBe('Control+Tab')
  await runApplicationMenu(app,'go.previousTab');await expect(selected()).toContainText('documento-16-');measurements.push({width,route:'CtrlTab-comando',...await geometry('CtrlTab-comando')})
  await runApplicationMenu(app,'go.nextTab');await expect(selected()).toContainText('documento-01-');measurements.push({width,route:'menú Ir',...await geometry('menú Ir')})
  await page.locator('.toolbar-left').getByRole('button',{name:'Abrir carpeta',exact:true}).click()
  await page.locator('.tree-scroll').getByRole('button',{name:files[15].split('/').at(-1)!,exact:true}).click()
  await expect(selected()).toContainText('documento-16-');measurements.push({width,route:'explorador',...await geometry('explorador')})
  await tabs().evaluate(node=>node.scrollLeft=node.scrollWidth-node.clientWidth-22)
  await selected().click();measurements.push({width,route:'clic misma pestaña',...await geometry('clic misma pestaña')})
  await tabs().evaluate(node=>node.scrollLeft=0)
  await page.locator('.tree-scroll').getByRole('button',{name:files[15].split('/').at(-1)!,exact:true}).click()
  measurements.push({width,route:'explorador misma pestaña',...await geometry('explorador misma pestaña')})
 }
 await test.info().attach('geometría-de-activación',{body:JSON.stringify(measurements,null,2),contentType:'application/json'})
})

test('FAL-1: lista fija solo con desbordamiento, estados accesibles y teclado',async()=>{
 await open(files.slice(0,1));await expect(allTabs()).toHaveCount(0)
 await page.evaluate(paths=>window.freya.openPaths(paths),files.slice(1));await expect(tabs().getByRole('tab')).toHaveCount(16);await expect(selected()).toContainText('documento-16-')
 const editor=page.locator('.editor-pane .cm-content');await editor.focus();await editor.press('ControlOrMeta+End');await page.keyboard.insertText('Cambio pendiente')
 await expect(tabs().locator('.dirty-dot')).toHaveCount(1)
 await expect(allTabs()).toBeVisible();await expect(allTabs()).toBeInViewport({ratio:1})
 const fixed=await allTabs().boundingBox()
 await allTabs().focus();await page.keyboard.press('Enter');await expect(list()).toBeVisible();await expect(list().getByRole('menuitem')).toHaveCount(16)
 const active=list().getByRole('menuitem',{name:/documento-16-.*Activo.*Cambios sin guardar/})
 await expect(active).toHaveAttribute('aria-current','true');await expect(list().getByRole('menuitem').first()).toBeFocused()
 await page.keyboard.press('End');await expect(active).toBeFocused();await page.keyboard.press('ArrowDown');await expect(list().getByRole('menuitem').first()).toBeFocused();await page.keyboard.press('ArrowUp');await expect(active).toBeFocused()
 await page.keyboard.press('Home');await page.keyboard.press('Enter');await expect(list()).toHaveCount(0);await expect(selected()).toContainText('documento-01-');await geometry('lista por teclado')
 expect(await allTabs().boundingBox()).toEqual(fixed)
 await allTabs().focus();await page.keyboard.press('Space');await expect(list()).toBeVisible();await page.keyboard.press('Escape');await expect(list()).toHaveCount(0);await expect(allTabs()).toBeFocused()
 await tabs().getByRole('tab').first().focus();await page.keyboard.press('End');await expect(tabs().getByRole('tab').last()).toBeFocused();await page.keyboard.press('Enter');await expect(selected()).toContainText('documento-16-');await geometry('teclado pestañas')
 for(const theme of ['light','dark']){
  await runApplicationMenu(app,'view.theme.'+theme)
  await allTabs().click();await expect(list()).toBeVisible();await capture(`tabs-${theme}-16-list`);await page.keyboard.press('Escape')
 }
 // La rueda horizontal sigue desplazando las pestañas y no mueve el botón.
 await tabs().hover();const before=await tabs().evaluate(node=>node.scrollLeft);await page.mouse.wheel(-400,0);await expect.poll(()=>tabs().evaluate(node=>node.scrollLeft)).toBeLessThan(before);expect(await allTabs().boundingBox()).toEqual(fixed)
 // Al cerrar suficientes documentos el control desaparece sin dejar espacio.
 for(let index=0;index<15;index++){
  await tabs().locator('.tab').first().getByRole('button',{name:'Cerrar '+files[index].split('/').at(-1)!,exact:true}).click()
  await expect(tabs().getByRole('tab')).toHaveCount(15-index)
 }
 await expect(tabs().getByRole('tab')).toHaveCount(1);await expect(allTabs()).toHaveCount(0);await geometry('sin desbordamiento')
})

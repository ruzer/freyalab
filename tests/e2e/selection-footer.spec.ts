import {test,expect,_electron as electron,type ElectronApplication,type Page} from '@playwright/test'
import electronPath from 'electron'
import {mkdtemp,mkdir,writeFile,readFile,rm,truncate,stat} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {createHash} from 'node:crypto'
import {closeElectron} from './close-electron'
let app:ElectronApplication,page:Page,folder:string,path:string
const source='ID,Grupo,Valor,Extra\r\n001,A,2,10\r\n002,B,-3,0.5\r\n003,A,,texto\r\n004,A,0.0004123,-0.0004\r\n'
test.beforeEach(async({},info)=>{
 folder=await mkdtemp(join(tmpdir(),'freya-selection-footer-'));path=join(folder,'datos.csv');await writeFile(path,source)
 await mkdir(join(folder,'profile'))
 const {ELECTRON_RUN_AS_NODE:_,...env}=process.env
 app=await electron.launch({chromiumSandbox:true,executablePath:process.env.FREYALAB_EXECUTABLE||electronPath as unknown as string,args:process.env.FREYALAB_EXECUTABLE?[]:[resolve('out/main/index.js')],env:{...env as Record<string,string>,FREYALAB_TEST:'1',FREYALAB_LANG:'es',FREYALAB_USER_DATA:join(folder,'profile')},timeout:60000})
 page=await app.firstWindow();await page.waitForFunction(()=>!!window.freya);await page.setViewportSize({width:1280,height:720});await page.evaluate(path=>window.freya.openPaths([path]),path)
 await expect(page.getByRole('gridcell',{name:'Fila 1, Valor',exact:true})).toHaveText('2')
 if(info.title.includes('marcadas'))await app.evaluate(({ipcMain})=>{
  type Handler=(event:unknown,operation:string,...args:unknown[])=>Promise<unknown>
  const handlers=(ipcMain as Electron.IpcMain&{_invokeHandlers:Map<string,Handler>})._invokeHandlers,original=handlers.get('freya')!
  let release!:()=>void;const wait=new Promise<void>(resolve=>{release=resolve}),gate={entered:false,release,original}
  Reflect.set(globalThis,'freyaSelectionRowsGate',gate)
  handlers.set('freya',async(event,operation,...args)=>{
   const value=await original(event,operation,...args)
   if(operation==='stats'&&Array.isArray(args[1])&&args[3]===undefined){gate.entered=true;await wait}
   return value
  })
 })
})
test.afterEach(async()=>{await app?.evaluate(({ipcMain})=>{const gate=Reflect.get(globalThis,'freyaSelectionRowsGate');if(gate){gate.release();(ipcMain as Electron.IpcMain&{_invokeHandlers:Map<string,unknown>})._invokeHandlers.set('freya',gate.original);Reflect.deleteProperty(globalThis,'freyaSelectionRowsGate')}}).catch(()=>{});await closeElectron(app);await rm(folder,{recursive:true,force:true})})
const summary=()=>page.getByRole('button',{name:'Resumen de la selección',exact:true})
async function select(){await page.getByRole('gridcell',{name:'Fila 1, Valor',exact:true}).click();await page.keyboard.press('Shift+ArrowRight');await page.keyboard.press('Shift+ArrowDown')}
test('CEL-1: el pie resume el rango real y no cambia el CSV',async()=>{
 await select();await expect(summary()).toContainText('Suma: 9.5');await expect(summary()).toContainText('Media: 2.38');await expect(summary()).toContainText('Mín.: -3');await expect(summary()).toContainText('Máx.: 10');await expect(summary()).toContainText('Números: 4 de 4')
 expect(await readFile(path,'utf8')).toBe(source);expect((await page.evaluate(()=>window.freya.documents()))[0].dirty).toBe(false)
 for(const theme of ['light','dark']){await page.getByLabel('Tema',{exact:true}).selectOption(theme);await expect(summary()).toContainText('Suma: 9.5');if(process.env.FREYALAB_CEL1_EVIDENCE)await page.screenshot({path:resolve(process.env.FREYALAB_CEL1_EVIDENCE,`selection-footer-${theme}-1280x720.png`)})}
})
test('CEL-1: filtrar, ordenar y cambiar con teclado actualiza solo los valores visibles',async()=>{
 await page.getByLabel('Buscar en tabla',{exact:true}).fill('A');await expect(page.locator('footer')).toContainText('3 de 4 filas')
 await page.getByRole('gridcell',{name:'Fila 1, Valor',exact:true}).click();await page.keyboard.press('Shift+ArrowDown');await expect(summary()).toContainText('Suma: 2');await expect(summary()).toContainText('Números: 1 de 2')
 await page.keyboard.press('Shift+ArrowDown');await expect(summary()).toContainText('Suma: 2');await expect(summary()).toContainText('Números: 2 de 3')
 await page.keyboard.press('ArrowLeft');await expect(summary()).toHaveCount(0)
})
test('CEL-1: una edición conserva el rango y vuelve a calcular su resumen',async()=>{
 await select();await expect(summary()).toContainText('Suma: 9.5');await page.keyboard.press('Enter');const input=page.getByLabel('Editar celda',{exact:true});await input.fill('20');await input.press('Enter')
 await expect(summary()).toContainText('Suma: 29');await expect(summary()).toContainText('Números: 4 de 4');expect(await readFile(path,'utf8')).toBe(source)
})
test('CEL-1: el menú copia la media completa sin su formato',{tag:'@solo'},async()=>{
 await app.evaluate(async({clipboard,ClipboardItem})=>{
  const before=await clipboard.read(),saved=await Promise.all(before.map(async item=>new ClipboardItem(Object.fromEntries(await Promise.all(item.types.map(async type=>[type,await item.getType(type)]))))))
  // Materializa todos los formatos antes de copiar; no se devuelven datos al runner.
  if(saved.length)await clipboard.write(saved)
  Reflect.set(globalThis,'freyaClipboardBeforeSelection',saved)
 })
 try{
  await select();await expect(summary()).toContainText('Media: 2.38');await summary().click();await page.getByRole('menuitem',{name:'Copiar media',exact:true}).click()
  // Solo devuelve igualdad: un fallo nunca imprime el contenido anterior del portapapeles.
  await expect.poll(()=>app.evaluate(async({clipboard})=>(await clipboard.readText())==='2.375')).toBe(true)
 }finally{await app.evaluate(async({clipboard})=>{const saved=Reflect.get(globalThis,'freyaClipboardBeforeSelection');if(saved?.length)await clipboard.write(saved);else clipboard.clear();Reflect.deleteProperty(globalThis,'freyaClipboardBeforeSelection')})}
})

test('CEL-1: pasar de filas marcadas a un rango nunca muestra un resumen anterior',async()=>{
 await page.getByRole('button',{name:'Seleccionar fila 1',exact:true}).click()
 await expect.poll(()=>app.evaluate(()=>Reflect.get(globalThis,'freyaSelectionRowsGate')?.entered)).toBe(true)
 await page.getByRole('gridcell',{name:'Fila 1, Valor',exact:true}).click();await page.keyboard.press('Shift+ArrowDown');await expect(summary()).toContainText('Suma: -1')
 await app.evaluate(()=>Reflect.get(globalThis,'freyaSelectionRowsGate').release())
 await expect.poll(()=>page.locator('.csv-status').textContent()).not.toContain('Vacíos:')
 await expect(summary()).toContainText('Números: 2 de 2')
})

test('CEL-1: más de un millón de celdas exige Calcular y conserva los valores',async()=>{
 const text='A,B\n'+'1,1\n'.repeat(500_001),bulk=join(folder,'manual.csv');await writeFile(bulk,text)
 const [doc]=await page.evaluate(path=>window.freya.openPaths([path]),bulk);expect(doc.large).not.toBe(true)
 await page.getByRole('gridcell',{name:'Fila 1, A',exact:true}).click();await page.keyboard.press('ControlOrMeta+Shift+End')
 const calculate=page.getByRole('button',{name:'Calcular resumen',exact:true});await expect(calculate).toBeVisible();await expect(summary()).toHaveCount(0)
 await calculate.click();await expect(summary()).toContainText('Suma: 1,000,002');await expect(summary()).toContainText('Números: 1,000,002 de 1,000,002')
 expect((await page.evaluate(()=>window.freya.documents())).find(value=>value.id===doc.id)?.dirty).toBe(false)
 expect((await stat(bulk)).size).toBe(Buffer.byteLength(text));expect(createHash('sha256').update(await readFile(bulk)).digest('hex')).toBe(createHash('sha256').update(text).digest('hex'))
})
test('CEL-1: la muestra se identifica como parcial sin atribuir totales al archivo',{tag:'@perf'},async()=>{
 const sample=join(folder,'muestra.csv');await writeFile(sample,'ID,N\n'+'001,4\n'.repeat(250));await truncate(sample,50*1024*1024+1)
 const before=await stat(sample),[doc]=await page.evaluate(path=>window.freya.openPaths([path]),sample);expect(doc.readonly).toBe(true)
 await page.getByRole('gridcell',{name:'Fila 1, N',exact:true}).click();await page.keyboard.press('Shift+ArrowDown')
 await expect(summary()).toContainText('Solo muestra');await expect(summary()).toContainText('Suma: 8');await expect(summary()).toContainText('Números: 2 de 2')
 const after=await stat(sample);expect(after.size).toBe(before.size);expect(after.mtimeMs).toBe(before.mtimeMs)
})

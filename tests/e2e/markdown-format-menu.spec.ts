import {execFileSync} from 'node:child_process'
import {test,expect,_electron as electron,type ElectronApplication,type Page} from '@playwright/test'
import electronPath from 'electron'
import {mkdtemp,writeFile,rm,mkdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {closeElectron} from './close-electron'
import {runApplicationMenu} from './application-menu'
let app:ElectronApplication,page:Page,folder:string,id:string
const content=()=>page.locator('.cm-content')
const source=()=>page.evaluate(async id=>(await window.freya.documents()).find(doc=>doc.id===id)?.text,id)
test.beforeEach(async()=>{
 folder=await mkdtemp(join(tmpdir(),'freya-fmt1-'));const path=join(folder,'formato.md');await writeFile(path,'Salud')
 const{ELECTRON_RUN_AS_NODE:_,...env}=process.env
 app=await electron.launch({chromiumSandbox:true,executablePath:process.env.FREYALAB_EXECUTABLE||electronPath as unknown as string,args:process.env.FREYALAB_EXECUTABLE?[]:[resolve('out/main/index.js')],env:{...env as Record<string,string>,FREYALAB_TEST:'1',FREYALAB_LANG:'es',FREYALAB_USER_DATA:join(folder,'profile'),FREYALAB_TEST_OPEN:JSON.stringify([path])}})
 page=await app.firstWindow();await page.setViewportSize({width:1280,height:720});await expect(content()).toBeVisible()
 id=(await page.evaluate(()=>window.freya.documents()))[0].id
 await page.getByRole('button',{name:'Editar',exact:true}).click()
 await expect.poll(()=>page.evaluate(()=>window.freya.applicationShortcuts()).then(data=>data.commands.some(command=>command.id==='format.underline'))).toBe(true)
})
test.afterEach(async()=>{await closeElectron(app);await rm(folder,{recursive:true,force:true,maxRetries:5,retryDelay:200})})
async function selectAll(){await content().focus();await page.keyboard.press('ControlOrMeta+A')}
async function replace(text='Salud'){await selectAll();await page.keyboard.insertText(text);await expect.poll(source).toBe(text)}
test('FMT1 Subrayado: tecla y menú aplican una vez y un deshacer devuelve el texto',async()=>{
 await selectAll();await page.keyboard.press('ControlOrMeta+U');await expect.poll(source).toBe('<ins>Salud</ins>')
 await page.keyboard.press('ControlOrMeta+Z');await expect.poll(source).toBe('Salud')
 await selectAll();await runApplicationMenu(app,'format.underline');await expect.poll(source).toBe('<ins>Salud</ins>')
 await page.keyboard.press('ControlOrMeta+Z');await expect.poll(source).toBe('Salud')
})

for(const [command,key,expected] of [
 ['format.heading4','ControlOrMeta+Alt+4','#### Salud'],
 ['format.heading5','ControlOrMeta+Alt+5','##### Salud'],
 ['format.heading6','ControlOrMeta+Alt+6','###### Salud'],
 ['format.highlight','ControlOrMeta+Shift+H','<mark>Salud</mark>'],
 ['format.inline','ControlOrMeta+E','`Salud`'],
 ['format.ordered','ControlOrMeta+Alt+7','1. Salud'],
 ['format.list','ControlOrMeta+Alt+8','- Salud'],
 ['format.task','ControlOrMeta+Alt+9','- [ ] Salud'],
 ['format.quote','ControlOrMeta+Shift+B','> Salud'],
 ['insert.link','ControlOrMeta+K','[Salud](https://ejemplo.com)'],
 // Una letra mayúscula en Playwright genera key="T" incluso sin Mayús. En
 // Windows CodeMirror no usa el fallback de Ctrl+Alt para respetar AltGr.
 ['insert.table','ControlOrMeta+Alt+t','| Columna 1 | Columna 2 |\n| --- | --- |\n| Dato 1 | Dato 2 |'],
 ['insert.footnote','ControlOrMeta+Alt+f','[^1]\n\n[^1]: Salud'],
 ['insert.code','ControlOrMeta+Alt+c','```text\nSalud\n```'],
])test(`FMT1 ${command}: tecla real y menú equivalentes, un solo undo`,async()=>{
 await selectAll()
 const unshiftedLetter=command.startsWith('insert.')&&key.includes('+Alt+')
 if(unshiftedLetter)await content().evaluate(node=>{Reflect.set(globalThis,'fmtChord',undefined);node.addEventListener('keydown',event=>{const key=event as KeyboardEvent;if(key.code.startsWith('Key'))Reflect.set(globalThis,'fmtChord',{key:key.key,code:key.code,ctrl:key.ctrlKey,meta:key.metaKey,alt:key.altKey,shift:key.shiftKey})},{capture:true})})
 await page.keyboard.press(key)
 if(unshiftedLetter)expect(await page.evaluate(()=>Reflect.get(globalThis,'fmtChord'))).toEqual({key:key.at(-1)!.toLowerCase(),code:'Key'+key.at(-1)!.toUpperCase(),ctrl:process.platform!=='darwin',meta:process.platform==='darwin',alt:true,shift:false})
 await expect.poll(source).toBe(expected)
 await page.keyboard.press('ControlOrMeta+Z');await expect.poll(source).toBe('Salud')
 await selectAll();await runApplicationMenu(app,command);await expect.poll(source).toBe(expected)
 await page.keyboard.press('ControlOrMeta+Z');await expect.poll(source).toBe('Salud')
})

test('FMT1 Imagen: mismo selector para atajo y menú, bytes intactos y undo único',async()=>{
 const {readFile,readdir}=await import('node:fs/promises')
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==','base64'),path=join(folder,'fuente.png')
 await writeFile(path,png);await app.evaluate((_,path)=>{process.env.FREYALAB_TEST_IMAGE_PATH=path},path)
 for(const route of ['key','menu']){
  await selectAll();if(route==='key')await page.keyboard.press('ControlOrMeta+Shift+I');else await runApplicationMenu(app,'insert.image')
  await expect.poll(source).toMatch(/^!\[\]\(formato\.assets\/imagen-.*\.png\)$/)
  await expect(content()).toBeFocused();await page.keyboard.insertText('Imagen local')
  await expect.poll(source).toMatch(/^!\[Imagen local\]\(/)
  await page.keyboard.press('ControlOrMeta+Z');await expect.poll(source).toMatch(/^!\[\]\(/)
  await page.keyboard.press('ControlOrMeta+Z');await expect.poll(source).toBe('Salud')
 }
 const images=await readdir(join(folder,'formato.assets'));expect(images).toHaveLength(2)
 for(const name of images)expect((await readFile(join(folder,'formato.assets',name))).equals(png)).toBe(true)
 expect((await readFile(join(folder,'formato.md'),'utf8'))).toBe('Salud')
})

test('FMT1 todos los tipos excluidos, vista previa y modo lectura mantienen los menús deshabilitados',async()=>{
 const enabled=()=>app.evaluate(({Menu})=>['format','insert'].map(id=>Menu.getApplicationMenu()?.getMenuItemById(id)?.enabled))
 await page.getByRole('button',{name:'Vista previa',exact:true}).click();await expect.poll(enabled).toEqual([false,false])
 await page.getByRole('button',{name:'Editar',exact:true}).click();await expect.poll(enabled).toEqual([true,true])
 expect(await app.evaluate(({Menu})=>Menu.getApplicationMenu()?.getMenuItemById('view.reading')?.accelerator)).toBe('CommandOrControl+Shift+R')
 // CDP y sendInputEvent no ejercen el acelerador del sistema Mac; el contrato y el despacho se acreditan por separado.
 await runApplicationMenu(app,'view.reading');await expect.poll(enabled).toEqual([false,false]);await expect.poll(source).toBe('Salud')
 await runApplicationMenu(app,'view.reading');await expect.poll(enabled).toEqual([true,true])
 for(const [name,text] of [['datos.csv','ID,Nombre\n1,Ana'],['nota.txt','Texto'],['flujo.mmd','flowchart LR\nA --> B']]){
  const path=join(folder,name);await writeFile(path,text);await page.evaluate(path=>window.freya.openPaths([path]),path)
  await expect(page.getByRole('tab',{name,exact:true})).toHaveAttribute('aria-selected','true');await expect.poll(enabled).toEqual([false,false])
 }
})

test('FMT1 barra, menú contextual y Ayuda comparten las acciones y son alcanzables con teclado',async()=>{
 await selectAll();await page.keyboard.press('Shift+F10')
 const context=page.getByRole('menu',{name:'Edición de texto',exact:true})
 await context.getByRole('menuitem',{name:'Formato',exact:true}).press('ArrowRight')
 const format=page.getByRole('menu',{name:'Formato',exact:true});await expect(format).toBeVisible()
 await format.getByRole('menuitem',{name:'Subrayado',exact:false}).press('Enter');await expect.poll(source).toBe('<ins>Salud</ins>')
 await page.keyboard.press('ControlOrMeta+Z');await expect.poll(source).toBe('Salud')
 const bar=page.getByRole('group',{name:'Formato Markdown',exact:true})
 await expect(bar.getByRole('combobox',{name:'Tipo de bloque'}).locator('option')).toHaveCount(7)
 await bar.getByLabel('Insertar',{exact:true}).press('Enter')
 await bar.locator('.insert-alerts summary').press('Enter');await bar.getByRole('button',{name:'Consejo',exact:true}).press('Enter')
 await expect.poll(source).toContain('> [!TIP]');await expect(content()).toBeFocused()
 await runApplicationMenu(app,'help.shortcuts')
 const help=page.getByRole('dialog',{name:'Atajos de teclado',exact:true})
 await expect(help.getByRole('table',{name:'Markdown',exact:true})).toBeVisible()
 for(const label of ['Subrayado','Resaltado','Título 6','Nota al pie','En el documento…'])await expect(help.getByRole('table',{name:'Markdown',exact:true})).toContainText(label)
})


async function captureNative(group:'format'|'insert',theme:string){
 const target=process.env.FREYALAB_FMT_EVIDENCE_DIR
 if(!target)return
 await mkdir(target,{recursive:true})
 const bounds=await app.evaluate(({BrowserWindow})=>{
  const win=BrowserWindow.getAllWindows()[0];win.setContentSize(1280,720);win.show();win.focus()
  return{...win.getContentBounds(),pid:process.pid}
 })
 // Espera el compositor tras redimensionar antes de abrir el menú nativo.
 await page.screenshot()
 await app.evaluate(({Menu,BrowserWindow},group)=>{
  const win=BrowserWindow.getAllWindows()[0],menu=Menu.getApplicationMenu()?.getMenuItemById(group)?.submenu
  if(!menu)throw new Error('No se encontró el menú nativo de evidencia.')
  ;(globalThis as unknown as {fmtMenu?:Electron.Menu}).fmtMenu=menu
  menu.popup({window:win,x:220,y:80})
 },group)
 try{
  await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  const path=join(target,`${group}-${theme}-1280x720.png`),capture=process.env.FREYALAB_FMT_CAPTURE_APP
  if(capture)execFileSync(capture,[bounds.pid,bounds.x,bounds.y,bounds.width,bounds.height].map(value=>String(Math.round(value))).concat(path))
  else execFileSync('/usr/sbin/screencapture',['-x','-R',[bounds.x,bounds.y,bounds.width,bounds.height].map(Math.round).join(','),path])
 }finally{await app.evaluate(()=>{const state=globalThis as unknown as {fmtMenu?:Electron.Menu};state.fmtMenu?.closePopup();delete state.fmtMenu})}
}
async function capturePage(name:string){if(process.env.FREYALAB_FMT_EVIDENCE_DIR){await mkdir(process.env.FREYALAB_FMT_EVIDENCE_DIR,{recursive:true});await page.screenshot({path:join(process.env.FREYALAB_FMT_EVIDENCE_DIR,name),animations:'disabled'})}}

test('FMT1 menús, Insertar y Ayuda en claro y oscuro conservan el catálogo y la altura de barra',async()=>{
 for(const theme of ['light','dark']){
  await runApplicationMenu(app,'view.theme.'+theme)
  await expect.poll(()=>page.locator('html').evaluate(node=>node.classList.contains('dark'))).toBe(theme==='dark')
  await expect(content()).toHaveText('Salud');await content().focus()
  await expect.poll(()=>app.evaluate(({Menu})=>['format','insert'].map(id=>Menu.getApplicationMenu()?.getMenuItemById(id)?.enabled))).toEqual([true,true])
  const menu=await app.evaluate(({Menu})=>['format','insert'].map(id=>{const item=Menu.getApplicationMenu()?.getMenuItemById(id);return{id,enabled:item?.enabled,items:item?.submenu?.items.filter(item=>item.type!=='separator').map(item=>item.label)}}))
  expect(menu.every(group=>group.enabled)).toBe(true);expect(menu[0].items).toContain('Título 6');expect(menu[1].items).toContain('Nota al pie')
  const bar=page.getByRole('group',{name:'Formato Markdown',exact:true})
  expect((await bar.boundingBox())!.height).toBeLessThanOrEqual(33)
  await bar.getByLabel('Insertar',{exact:true}).press('Enter');await expect(bar.getByRole('button',{name:'Nota al pie',exact:true})).toBeVisible()
  await capturePage(`toolbar-insert-${theme}-1280x720.png`);await page.keyboard.press('Escape')
  await runApplicationMenu(app,'help.shortcuts')
  const help=page.getByRole('dialog',{name:'Atajos de teclado',exact:true}),heading=help.getByRole('heading',{name:'Markdown',exact:true})
  await expect(heading).toBeVisible();await heading.evaluate(node=>{const panel=node.closest<HTMLElement>('.shortcuts-content');if(panel)panel.scrollTop=(node as HTMLElement).offsetTop-panel.offsetTop})
  await capturePage(`help-markdown-${theme}-1280x720.png`)
  await help.getByRole('button',{name:'Cerrar',exact:true}).click();await expect(help).toHaveCount(0)
 }
 expect(await source()).toBe('Salud')
})

// Un proceso por menú evita fotografiar el fundido de cierre del anterior.
for(const group of ['format','insert'] as const)for(const theme of ['light','dark'])test(`FMT1 menú nativo ${group}, ${theme}: catálogo completo y evidencia aislada`,async()=>{
 await runApplicationMenu(app,'view.theme.'+theme)
 await expect.poll(()=>page.locator('html').evaluate(node=>node.classList.contains('dark'))).toBe(theme==='dark')
 await expect(content()).toHaveText('Salud');await content().focus()
 await expect.poll(()=>app.evaluate(({Menu},group)=>Menu.getApplicationMenu()?.getMenuItemById(group)?.enabled,group)).toBe(true)
 if(process.platform==='darwin')await captureNative(group,theme)
})

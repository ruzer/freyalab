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
 ['insert.table','ControlOrMeta+Alt+T','| Columna 1 | Columna 2 |\n| --- | --- |\n| Dato 1 | Dato 2 |'],
 ['insert.footnote','ControlOrMeta+Alt+F','[^1]\n\n[^1]: Salud'],
 ['insert.code','ControlOrMeta+Alt+C','```text\nSalud\n```'],
])test(`FMT1 ${command}: tecla real y menú equivalentes, un solo undo`,async()=>{
 await selectAll();await page.keyboard.press(key);await expect.poll(source).toBe(expected)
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
 await content().focus();await page.keyboard.press('ControlOrMeta+Shift+R');await expect.poll(enabled).toEqual([false,false]);await expect.poll(source).toBe('Salud')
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
 for(const label of ['Subrayado','Resaltado','Título 6','Nota al pie','Buscar en el documento'])await expect(help.getByRole('table',{name:'Markdown',exact:true})).toContainText(label)
})

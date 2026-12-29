import {test,expect,_electron as electron,type ElectronApplication,type Page} from '@playwright/test'
import electronPath from 'electron'
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {closeElectron} from './close-electron'
import {traceElectronFailure} from './electron-trace'
import {runApplicationMenu} from './application-menu'
import {t,type Language} from '../../src/shared/i18n'
let app:ElectronApplication,page:Page,folder:string,files:string[],stopTrace=async()=>{},diagnostics:string[]=[]
const source=(index:number)=>index===4?'ID,Valor\r\n001,9\r\n002,18\r\n':index%5===0||index%5===4?'# Archivo '+index+'\n\nTexto **visible**.\n':index%5===1?'Texto '+index+'\r\nSegunda línea\r\n':index%5===2?'flowchart LR\n A[Inicio] --> B[Fin]\n':'ID,Valor\r\n001,9\r\n002,18\r\n'
const entry=(name:string)=>page.getByRole('treeitem',{name,exact:true})
const tabs=()=>page.locator('.tabs [role="tab"]')
test.beforeEach(async({},info)=>{
 stopTrace=async()=>{};diagnostics=[]
 const locale:Language=info.title.endsWith('[en-XA]')?'en-XA':info.title.endsWith('[en]')?'en':'es'
 folder=await mkdtemp(join(tmpdir(),'freya-vis1-'));await mkdir(join(folder,'files'))
 const extensions=['md','txt','mmd','csv','tsv','md','txt','mmd','csv','md']
 files=extensions.map((ext,index)=>join(folder,'files',`${String(index+1).padStart(2,'0')}-archivo.${ext}`))
 for(let index=0;index<files.length;index++)await writeFile(files[index],source(index))
 await mkdir(join(folder,'files','00-carpeta'));await mkdir(join(folder,'files','00-carpeta','01-subcarpeta'));await writeFile(join(folder,'files','00-carpeta','02-hijo.md'),'# Hijo\n');await writeFile(join(folder,'files','00-carpeta','01-subcarpeta','nieto.txt'),'Nieto\n')
 const {ELECTRON_RUN_AS_NODE:_,...env}=process.env
 app=await electron.launch({chromiumSandbox:true,executablePath:process.env.FREYALAB_EXECUTABLE||electronPath as unknown as string,args:process.env.FREYALAB_EXECUTABLE?[]:[resolve('out/main/index.js')],env:{...env as Record<string,string>,FREYALAB_TEST:'1',FREYALAB_LANG:locale,FREYALAB_USER_DATA:join(folder,'profile'),FREYALAB_TEST_FOLDER:join(folder,'files')}})
 const child=app.process();child.on('exit',(code,signal)=>diagnostics.push(`exit pid=${child.pid} code=${code} signal=${signal}`));child.stderr?.on('data',chunk=>{diagnostics.push(String(chunk));if(diagnostics.length>100)diagnostics.shift()})
 page=await app.firstWindow();page.on('crash',()=>diagnostics.push('renderer-crash'));page.on('pageerror',error=>diagnostics.push(error.stack??error.message));page.on('close',()=>diagnostics.push('window-close'));stopTrace=await traceElectronFailure(page.context(),info);await page.waitForFunction(()=>!!window.freya);await page.setViewportSize({width:1280,height:720})
 await page.locator('.toolbar-left').getByRole('button',{name:t('dialog.folder.title',{},locale),exact:true}).click();await expect(entry('01-archivo.md')).toBeVisible()
})
test.afterEach(async({},info)=>{try{await stopTrace();if(info.status!==info.expectedStatus)await info.attach('electron-lifecycle',{body:diagnostics.join('\n'),contentType:'text/plain'})}finally{await closeElectron(app);await rm(folder,{recursive:true,force:true,maxRetries:5,retryDelay:200})}})
test('VIS-1: Espacio y flechas recorren diez archivos en una pestaña sin cambios ni recientes',async()=>{
 await expect(page.getByRole('tree',{name:'Archivos',exact:true})).toBeVisible()
 const first=entry('01-archivo.md');await first.focus();await first.press('Space')
 await expect(tabs()).toHaveCount(1);await expect(tabs().first()).toHaveAccessibleName('Vista rápida: 01-archivo.md')
 await expect(page.locator('.reading-banner')).toBeVisible();await expect(first).toBeFocused()
 for(let index=1;index<files.length;index++){
  await page.keyboard.press('ArrowDown');const item=entry(files[index].split(/[\\/]/).at(-1)!)
  await expect(item).toBeFocused();await expect(tabs().first()).toHaveAccessibleName('Vista rápida: '+files[index].split(/[\\/]/).at(-1)!)
  await expect(tabs()).toHaveCount(1);await expect(page.locator('.reading-banner')).toBeVisible()
 }
 expect(await page.evaluate(()=>window.freya.recents())).toEqual([])
 for(let index=0;index<files.length;index++)expect(await readFile(files[index],'utf8')).toBe(source(index))
 await page.keyboard.press('Escape');await expect(tabs()).toHaveCount(0);await expect(entry('10-archivo.md')).toBeFocused()
})
test('VIS-1: clic normal edita; vista rápida usa clic y doble clic fija sin recargar',async()=>{
 const first=entry('01-archivo.md');await first.click();await expect(tabs()).toHaveCount(1);await expect(page.locator('.cm-content')).toBeVisible()
 await entry('02-archivo.txt').focus();await page.keyboard.press('Space');await expect(tabs()).toHaveCount(2)
 await entry('03-archivo.mmd').click();await expect(tabs()).toHaveCount(2);await expect(tabs().last()).toHaveAccessibleName('Vista rápida: 03-archivo.mmd')
 const before=await page.evaluate(async()=>(await window.freya.documents()).find(doc=>doc.quickView))
 await tabs().last().dblclick();await expect(page.locator('.reading-banner')).toHaveCount(0)
 // La API comprueba identidad y revisión; el editor conserva su sesión en el mismo lugar.
 expect(await page.evaluate(async id=>(await window.freya.documents()).find(doc=>doc.id===id),before!.id)).toMatchObject({id:before!.id,revision:before!.revision,locked:false,text:before!.text})
 await page.locator('.cm-content').click();await page.keyboard.press('ControlOrMeta+End');await page.keyboard.insertText('\n%% Editado')
 await expect.poll(async()=>(await page.evaluate(()=>window.freya.documents())).find(doc=>doc.id===before!.id)?.dirty).toBe(true)
})
test('VIS-1: menú contextual y menú Ver permiten descubrir la vista rápida sin tecla global',async()=>{
 const first=entry('01-archivo.md');await first.click({button:'right'})
 const quick=page.getByRole('menuitem',{name:/^Vista rápida/});await expect(quick).toBeVisible();await expect(page.getByRole('menuitem',{name:/^Abrir para editar/})).toBeVisible();await quick.click()
 await expect(tabs().first()).toHaveAccessibleName('Vista rápida: 01-archivo.md')
 await expect(page.locator('.reading-banner')).toBeVisible()
 await runApplicationMenu(app,'view.quickView');await expect(tabs()).toHaveCount(0)
})

test('VIS-1: árbol accesible, carpetas y resultados conservan la navegación y la selección vigente',async()=>{
 const tree=page.getByRole('tree',{name:'Archivos',exact:true}),directory=entry('00-carpeta')
 await expect(directory).toHaveAttribute('aria-level','1');await expect(directory).toHaveAttribute('aria-posinset','1');await expect(directory).toHaveAttribute('aria-setsize','11');await expect(directory).toHaveAttribute('aria-expanded','false')
 await directory.focus();await page.keyboard.press('ArrowRight');await expect(directory).toHaveAttribute('aria-expanded','true')
 await page.keyboard.press('ArrowRight');const sub=entry('01-subcarpeta');await expect(sub).toBeFocused();await expect(sub).toHaveAttribute('aria-level','2');await expect(sub).toHaveAttribute('aria-posinset','1');await expect(sub).toHaveAttribute('aria-setsize','2')
 await page.keyboard.press('ArrowDown');const child=entry('02-hijo.md');await expect(child).toBeFocused();await expect(child).toHaveAttribute('aria-posinset','2')
 await page.keyboard.press('ArrowLeft');await expect(directory).toBeFocused();await page.keyboard.press('ArrowLeft');await expect(directory).toHaveAttribute('aria-expanded','false')
 await page.keyboard.press('End');await expect(entry('10-archivo.md')).toBeFocused();await page.keyboard.press('Home');await expect(directory).toBeFocused()
 await page.keyboard.press('Space');await expect(directory).toHaveAttribute('aria-expanded','true');await page.keyboard.press('Space');await expect(directory).toHaveAttribute('aria-expanded','false');await expect(tabs()).toHaveCount(0)
 await entry('01-archivo.md').focus();await page.getByRole('textbox',{name:'Buscar archivo',exact:true}).fill('archivo')
 await expect(tree.getByRole('treeitem')).toHaveCount(10);await expect(entry('01-archivo.md').locator('small')).toHaveText('01-archivo.md');await entry('01-archivo.md').focus();await page.keyboard.press('Space');await expect(page.locator('.reading-banner')).toBeVisible();await page.keyboard.press('ArrowDown');await expect(tabs().first()).toHaveAccessibleName('Vista rápida: 02-archivo.txt');await expect(entry('02-archivo.txt')).toBeFocused()
 await page.keyboard.press('Escape');await expect(tabs()).toHaveCount(0)
 await page.getByRole('textbox',{name:'Buscar archivo',exact:true}).fill('inexistente')
 await expect(tree.getByRole('treeitem')).toHaveCount(0)
 await expect.poll(()=>app.evaluate(({Menu})=>Menu.getApplicationMenu()?.getMenuItemById('view.quickView')?.enabled)).toBe(false)
})
test('VIS-1: Editar e Intro fijan la misma pestaña, contenido y selección sin otra lectura',async()=>{
 await entry('01-archivo.md').click();await expect(page.locator('.cm-content')).toBeVisible()
 const text=entry('02-archivo.txt');await text.focus();await page.keyboard.press('Space');await expect(page.locator('.cm-content')).toHaveAttribute('contenteditable','false')
 const before=(await page.evaluate(()=>window.freya.documents())).find(doc=>doc.quickView)!,order=await tabs().evaluateAll(nodes=>nodes.map(node=>node.id))
 await page.locator('.cm-content').focus();await page.keyboard.press('ControlOrMeta+Home');await page.keyboard.press('Shift+ArrowRight');expect(await page.evaluate(()=>window.getSelection()?.toString())).toBe('T')
 await page.locator('.reading-banner').getByRole('button',{name:'Editar',exact:true}).click();await expect(page.locator('.cm-content')).toHaveAttribute('contenteditable','true')
 expect(await tabs().evaluateAll(nodes=>nodes.map(node=>node.id))).toEqual(order)
 expect((await page.evaluate(()=>window.freya.documents())).find(doc=>doc.id===before.id)).toMatchObject({id:before.id,text:before.text,revision:before.revision,locked:false})
 await page.locator('.cm-content').focus();expect(await page.evaluate(()=>window.getSelection()?.toString())).toBe('T');await page.keyboard.insertText('X');await expect.poll(async()=>(await page.evaluate(()=>window.freya.documents())).find(doc=>doc.id===before.id)?.dirty).toBe(true)
 await entry('03-archivo.mmd').focus();await page.keyboard.press('Space');await expect(page.locator('.reading-banner')).toBeVisible()
 const diagram=(await page.evaluate(()=>window.freya.documents())).find(doc=>doc.quickView)!;const diagramOrder=await tabs().evaluateAll(nodes=>nodes.map(node=>node.id))
 await page.keyboard.press('Enter');await expect(page.locator('.reading-banner')).toHaveCount(0)
 expect(await tabs().evaluateAll(nodes=>nodes.map(node=>node.id))).toEqual(diagramOrder)
 expect((await page.evaluate(()=>window.freya.documents())).find(doc=>doc.id===diagram.id)).toMatchObject({id:diagram.id,text:diagram.text,revision:diagram.revision,locked:false})
 await page.locator('.cm-content').focus();await page.keyboard.press('ControlOrMeta+End');await page.keyboard.insertText('\n%% cambio');await expect.poll(async()=>(await page.evaluate(()=>window.freya.documents())).find(doc=>doc.id===diagram.id)?.dirty).toBe(true)
})
test('VIS-1: activar un archivo ya abierto conserva su borrador y su identidad',async()=>{
 await entry('01-archivo.md').click();await page.locator('.cm-content').focus();await page.keyboard.press('ControlOrMeta+End');await page.keyboard.insertText('\nBorrador sin guardar')
 await expect.poll(async()=>(await page.evaluate(()=>window.freya.documents())).find(doc=>doc.name==='01-archivo.md')?.dirty).toBe(true)
 const before=(await page.evaluate(()=>window.freya.documents())).find(doc=>doc.name==='01-archivo.md')!
 await entry('02-archivo.txt').focus();await page.keyboard.press('Space');await expect(page.locator('.reading-banner')).toBeVisible();await entry('01-archivo.md').click()
 await expect(tabs()).toHaveCount(1);await expect(page.locator('.reading-banner')).toHaveCount(0);await expect(page.locator('.cm-content')).toContainText('Borrador sin guardar')
 expect((await page.evaluate(()=>window.freya.documents())).find(doc=>doc.id===before.id)).toMatchObject({id:before.id,text:before.text,dirty:true,locked:false})
 expect(await readFile(files[0],'utf8')).toBe(source(0))
})
test('VIS-1: un error de lectura queda en la pestaña y las flechas permiten seguir',async()=>{
 await entry('01-archivo.md').focus();await rm(files[0]);await page.keyboard.press('Space')
 await expect(page.locator('.quick-view-error')).toBeVisible();await expect(page.getByRole('dialog')).toHaveCount(0);await expect(entry('01-archivo.md')).toBeFocused()
 await page.keyboard.press('ArrowDown');await expect(tabs().first()).toHaveAccessibleName('Vista rápida: 02-archivo.txt');await expect(page.locator('.quick-view-error')).toHaveCount(0);await expect(entry('02-archivo.txt')).toBeFocused();expect(await page.evaluate(()=>window.freya.recents())).toEqual([])
})

test('VIS-1: respuestas tardías y repetición de flechas no sustituyen el último Markdown',async()=>{
 // CSV real: 300000 filas. La espera se coloca en la respuesta IPC existente,
 // después de la lectura real; no se introduce un retraso en el producto.
 await writeFile(files[3],'ID,Valor\n'+Array.from({length:300000},(_,index)=>`${index},${index*2}\n`).join(''))
 await app.evaluate(({ipcMain},target)=>{
  type Handler=(event:Electron.IpcMainInvokeEvent,operation:string,...args:unknown[])=>Promise<unknown>
  const handlers=(ipcMain as Electron.IpcMain&{_invokeHandlers:Map<string,Handler>})._invokeHandlers,original=handlers.get('freya')!
  let release!:()=>void;const held=new Promise<void>(resolve=>release=resolve),state={original,release,calls:[] as string[],csvRead:false}
  Reflect.set(globalThis,'visHeldCsv',state)
  handlers.set('freya',async(event,operation,...args)=>{if(operation==='quickView'){state.calls.push(String(args[0]));const result=await original(event,operation,...args);if(args[0]===target){state.csvRead=true;await held}return result}return original(event,operation,...args)})
 },files[3])
 try{
  await entry('01-archivo.md').focus();await page.keyboard.press('Space');await expect(page.locator('.reading-banner')).toBeVisible()
  // Las tres pulsaciones se acumulan antes de los 150 ms: solo sale la última.
  await page.keyboard.down('ArrowDown');await page.keyboard.down('ArrowDown');await page.keyboard.down('ArrowDown');await page.keyboard.up('ArrowDown');await expect(entry('04-archivo.csv')).toBeFocused()
  await expect.poll(()=>app.evaluate(()=>Reflect.get(globalThis,'visHeldCsv').csvRead)).toBe(true)
  expect(await app.evaluate(()=>Reflect.get(globalThis,'visHeldCsv').calls.map((path:string)=>path.split(/[\\/]/).at(-1)))).toEqual(['01-archivo.md','04-archivo.csv'])
  await page.keyboard.press('ArrowDown');await page.keyboard.press('ArrowDown');await expect(entry('06-archivo.md')).toBeFocused();await expect(tabs().first()).toHaveAccessibleName('Vista rápida: 06-archivo.md');await expect(page.locator('.preview article')).toContainText('Archivo 5')
  await app.evaluate(()=>Reflect.get(globalThis,'visHeldCsv').release())
  // El cierre invalida también las respuestas anteriores que aún no llegaron al renderer.
  await page.keyboard.press('Escape');await expect(tabs()).toHaveCount(0);await expect.poll(async()=>(await page.evaluate(()=>window.freya.documents())).length).toBe(0)
  await entry('06-archivo.md').press('Space');await expect(tabs().first()).toHaveAccessibleName('Vista rápida: 06-archivo.md');await expect(page.locator('.preview article')).toContainText('Archivo 5');await expect(tabs()).toHaveCount(1)
  expect(await page.evaluate(()=>window.freya.recents())).toEqual([])
 }finally{await app.evaluate(({ipcMain})=>{const state=Reflect.get(globalThis,'visHeldCsv');state.release();(ipcMain as Electron.IpcMain&{_invokeHandlers:Map<string,unknown>})._invokeHandlers.set('freya',state.original);Reflect.deleteProperty(globalThis,'visHeldCsv')})}
})
test('VIS-1: analizar un CSV fija su identidad y conserva el modo lectura',async()=>{
 await entry('04-archivo.csv').focus();await page.keyboard.press('Space');await expect(page.getByRole('gridcell',{name:'Fila 1, ID',exact:true})).toBeVisible()
 const before=(await page.evaluate(()=>window.freya.documents())).find(doc=>doc.quickView)!;expect(await page.evaluate(()=>window.freya.recents())).toEqual([])
 await page.getByRole('button',{name:'Analizar',exact:true}).click();await expect(tabs()).toHaveCount(2)
 const after=(await page.evaluate(()=>window.freya.documents())).find(doc=>doc.id===before.id)!;expect(after).toMatchObject({id:before.id,revision:before.revision,locked:true,dirty:false});expect(after.quickView).toBeUndefined()
 expect(await page.evaluate(()=>window.freya.recents())).toEqual([before.path])
 await page.locator('#workspace-tab-'+before.id).click();await expect(page.locator('.reading-banner')).toBeVisible();await expect(page.getByRole('gridcell',{name:'Fila 1, ID',exact:true})).toHaveText('001')
 expect(await readFile(files[3],'utf8')).toBe(source(3))
})

for(const locale of ['es','en','en-XA'] as const)test(`VIS-1: idiomas y Ayuda describen las mismas teclas [${locale}]`,async()=>{
 const label=(key:string,values:Record<string,string>={})=>t(key,values,locale)
 await expect(page.getByRole('tree',{name:label('explorer.tree'),exact:true})).toBeVisible()
 await entry('01-archivo.md').focus();await page.keyboard.press('Space');await expect(tabs().first()).toHaveAccessibleName(label('quickView.tab',{name:'01-archivo.md'}));await expect(page.locator('.reading-banner')).toBeVisible()
 await expect(tabs().first().locator('.tab-name')).toHaveCSS('font-style','italic')
 await entry('01-archivo.md').click({button:'right'});await expect(page.getByRole('menuitem',{name:label('quickView.menu')+' '+label('quickView.space'),exact:true})).toBeVisible();await expect(page.getByRole('menuitem',{name:label('quickView.edit')+' '+label('quickView.enter'),exact:true})).toBeVisible();await page.keyboard.press('Escape')
 expect(await app.evaluate(({Menu})=>Menu.getApplicationMenu()?.getMenuItemById('view.quickView')?.accelerator??null)).toBeNull()
 await runApplicationMenu(app,'help.shortcuts');const table=page.getByRole('table',{name:label('explorer.shortcuts'),exact:true});await expect(table).toBeVisible();await expect(table.getByRole('row')).toHaveCount(7)
 for(const key of ['explorer.keys.move','explorer.keys.expand','explorer.keys.edge','quickView.space','quickView.enter','explorer.keys.close'])await expect(table.getByText(label(key),{exact:true})).toBeVisible()
 await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(0);await expect(entry('01-archivo.md')).toBeFocused()
})

for(const theme of ['light','dark'] as const)test(`VIS-1: cuatro formatos y accesos visibles en tema ${theme}`,async()=>{
 await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].setContentSize(1280,720));await expect.poll(()=>app.evaluate(({BrowserWindow})=>{const{width,height}=BrowserWindow.getAllWindows()[0].getContentBounds();return{width,height}})).toEqual({width:1280,height:720})
 await runApplicationMenu(app,`view.theme.${theme}`)
 await expect.poll(()=>page.locator('html').evaluate(element=>element.classList.contains('dark'))).toBe(theme==='dark');await expect.poll(()=>page.evaluate(()=>({width:innerWidth,height:innerHeight}))).toEqual({width:1280,height:720});await page.evaluate(async()=>{await document.fonts.ready;await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))})
 const evidence=process.env.FREYALAB_VIS1_EVIDENCE
 if(evidence)await mkdir(evidence,{recursive:true})
 for(const [name,kind] of [['01-archivo.md','markdown'],['02-archivo.txt','texto'],['03-archivo.mmd','mermaid'],['04-archivo.csv','csv']] as const){
  await entry(name).focus();await page.keyboard.press('Space');await expect(tabs().first()).toHaveAccessibleName('Vista rápida: '+name);await expect(page.locator('.reading-banner')).toBeVisible();await expect(tabs()).toHaveCount(1)
  if(kind==='markdown')await expect(page.locator('.preview article')).toContainText('Texto visible.')
  else if(kind==='texto')await expect(page.locator('.cm-content')).toHaveAttribute('contenteditable','false')
  else if(kind==='mermaid')await expect(page.locator('.diagram-svg svg')).toBeVisible()
  else await expect(page.getByRole('gridcell',{name:'Fila 1, ID',exact:true})).toHaveText('001')
  if(evidence){if(kind==='markdown'||kind==='texto')await expect(page.locator('.text-stats')).toHaveAttribute('aria-busy','false');await page.screenshot({path:join(evidence,`${theme}-${kind}.png`)})}
 }
 await entry('04-archivo.csv').click({button:'right'});const menu=page.getByRole('menu');await expect(menu).toBeVisible();await expect(menu.getByRole('menuitem',{name:/^Vista rápida/})).toBeVisible();await expect(menu.getByRole('menuitem',{name:'Abrir como tabla',exact:true})).toBeVisible();await expect(menu.getByRole('menuitem',{name:'Abrir como texto',exact:true})).toBeVisible()
 if(evidence)await page.screenshot({path:join(evidence,`${theme}-contexto.png`)})
 await page.keyboard.press('Escape');await expect(entry('04-archivo.csv')).toBeFocused()
 expect(await app.evaluate(({Menu})=>{const menu=Menu.getApplicationMenu(),item=menu?.getMenuItemById('view.quickView');return{label:item?.label,enabled:item?.enabled,accelerator:item?.accelerator??null}})).toEqual({label:'Vista rápida',enabled:true,accelerator:null})
 if(evidence){
  if(process.platform!=='darwin')throw new Error('La captura nativa usa el ayudante macOS de evidencia local.')
  const bounds=await app.evaluate(({Menu,BrowserWindow})=>{const target=BrowserWindow.getFocusedWindow()??BrowserWindow.getAllWindows()[0],item=Menu.getApplicationMenu()?.items.find(item=>item.label==='Ver');if(!item?.submenu)throw new Error('Falta menú Ver');item.submenu.popup({window:target,x:48,y:46});return{pid:process.pid,...target.getContentBounds()}})
  await promisify(execFile)('/private/tmp/freyalab-cola/fmt1/capture-app',[String(bounds.pid),String(bounds.x),String(bounds.y),String(bounds.width),String(bounds.height),join(evidence,`${theme}-ver.png`)])
  await app.evaluate(({Menu})=>Menu.getApplicationMenu()?.items.find(item=>item.label==='Ver')?.submenu?.closePopup())
  // Hay un único popup nativo por proceso de prueba.
 }
})

test('VIS-1: doble clic en otro archivo del árbol lo fija para editar',async()=>{
 await entry('01-archivo.md').focus();await page.keyboard.press('Space');await expect(page.locator('.reading-banner')).toBeVisible()
 await entry('02-archivo.txt').dblclick();await expect(tabs()).toHaveCount(1);await expect(tabs().first()).toHaveAccessibleName('02-archivo.txt');await expect(page.locator('.reading-banner')).toHaveCount(0);await expect(page.locator('.cm-content')).toHaveAttribute('contenteditable','true')
 const docs=await page.evaluate(()=>window.freya.documents());expect(docs).toHaveLength(1);expect(docs[0]).toMatchObject({name:'02-archivo.txt',text:source(1),locked:false,dirty:false});expect(docs[0].quickView).toBeUndefined()
 await page.locator('.cm-content').focus();await page.keyboard.press('ControlOrMeta+End');await page.keyboard.insertText('Editado');await expect.poll(async()=>(await page.evaluate(()=>window.freya.documents()))[0].dirty).toBe(true);expect(await readFile(files[1],'utf8')).toBe(source(1))
})

test('VIS-1: cerrar la pestaña durante una lectura pendiente cancela también la respuesta tardía',async()=>{
 await entry('01-archivo.md').focus();await page.keyboard.press('Space');await expect(page.locator('.reading-banner')).toBeVisible()
 await app.evaluate(({ipcMain},target)=>{
  type Handler=(event:Electron.IpcMainInvokeEvent,operation:string,...args:unknown[])=>Promise<unknown>
  const handlers=(ipcMain as Electron.IpcMain&{_invokeHandlers:Map<string,Handler>})._invokeHandlers,original=handlers.get('freya')!
  let release!:()=>void;const held=new Promise<void>(resolve=>release=resolve),state={original,release,csvRead:false};Reflect.set(globalThis,'visHeldClose',state)
  handlers.set('freya',async(event,operation,...args)=>{const result=await original(event,operation,...args);if(operation==='quickView'&&args[0]===target){state.csvRead=true;await held}return result})
 },files[3])
 try{
  await entry('04-archivo.csv').focus();await page.keyboard.press('Space');await expect.poll(()=>app.evaluate(()=>Reflect.get(globalThis,'visHeldClose').csvRead)).toBe(true)
  await page.getByRole('button',{name:'Cerrar 01-archivo.md',exact:true}).click();await expect(tabs()).toHaveCount(0);await expect(entry('04-archivo.csv')).toBeFocused();expect(await page.evaluate(()=>window.freya.documents())).toEqual([])
  await app.evaluate(()=>Reflect.get(globalThis,'visHeldClose').release());expect(await page.evaluate(()=>window.freya.documents())).toEqual([]);await expect(tabs()).toHaveCount(0);await expect(page.getByRole('dialog')).toHaveCount(0);expect(await page.evaluate(()=>window.freya.recents())).toEqual([])
 }finally{await app.evaluate(({ipcMain})=>{const state=Reflect.get(globalThis,'visHeldClose');state.release();(ipcMain as Electron.IpcMain&{_invokeHandlers:Map<string,unknown>})._invokeHandlers.set('freya',state.original);Reflect.deleteProperty(globalThis,'visHeldClose')})}
})

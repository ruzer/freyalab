import {test,expect,_electron as electron,type ElectronApplication,type Page} from '@playwright/test'
import electronPath from 'electron'
import {mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {defaultSettings} from '../../src/shared/settings'
import {closeElectron} from './close-electron'
import {runApplicationMenu} from './application-menu'
import {showPanel,showTable} from './panel'

let app:ElectronApplication|undefined,page:Page,folder:string
const markdown='# Lectura de Freya\n\nTexto original sin modificar.\n'
const csv='ID,Ciudad,Total\r\n001,Oaxaca,10.10\r\n002,Puebla,2.90\r\n'
const banner=()=>page.locator('.reading-banner')
const content=()=>page.locator('.cm-content')
const modes=()=>page.getByRole('group',{name:'Modo de edición',exact:true})
const current=(id:string)=>page.evaluate(async id=>(await window.freya.documents()).find(doc=>doc.id===id),id)

test.beforeEach(async()=>{
 folder=await mkdtemp(join(tmpdir(),'freya-reading-mode-'))
 await Promise.all(['profile','saved','exports'].map(name=>mkdir(join(folder,name))))
})
test.afterEach(async()=>{await closeElectron(app);app=undefined;await rm(folder,{recursive:true,force:true,maxRetries:5,retryDelay:200})})

async function launch(systemPath?:string,preference:'leer'|'editar'|null='leer'){
 const {abrirDesdeSistema:_,...legacy}=defaultSettings()
 const settings={...legacy,...(preference?{abrirDesdeSistema:preference}:{}),tema:'light',markdown:{modoInicial:'split'}}
 await writeFile(join(folder,'profile/settings.json'),JSON.stringify(settings)+'\n')
 const env={...process.env}
 for(const key of Object.keys(env))if(key==='ELECTRON_RUN_AS_NODE'||key.startsWith('FREYALAB_'))delete env[key]
 app=await electron.launch({chromiumSandbox:true,executablePath:process.env.FREYALAB_EXECUTABLE||electronPath as unknown as string,args:process.env.FREYALAB_EXECUTABLE?[]:[resolve('out/main/index.js')],env:{...env as Record<string,string>,FREYALAB_TEST:'1',FREYALAB_LANG:'es',FREYALAB_USER_DATA:join(folder,'profile'),FREYALAB_TEST_FOLDER:folder,FREYALAB_TEST_SAVE_DIR:join(folder,'saved'),FREYALAB_TEST_EXPORT_DIR:join(folder,'exports'),...(systemPath?{FREYALAB_TEST_OPEN:JSON.stringify([systemPath])}:{})}})
 page=await app.firstWindow();await page.waitForFunction(()=>!!window.freya)
 await page.setViewportSize({width:1280,height:720})
}
async function opened(name:string){
 await expect(page.getByRole('tab',{name,exact:true})).toHaveAttribute('aria-selected','true')
 const document=(await page.evaluate(()=>window.freya.documents())).find(doc=>doc.name===name)
 expect(document).toBeTruthy()
 return document!
}

test('LEC-1: un Markdown del sistema se lee renderizado y Editar permite cambiarlo y guardarlo',async()=>{
 const path=join(folder,'lectura.md');await writeFile(path,markdown)
 await launch(path)
 const doc=await opened('lectura.md')
 await expect(banner()).toContainText('Modo lectura. Los cambios están bloqueados.')
 await expect(page.locator('.preview article')).toContainText('Texto original sin modificar.')
 await expect(content()).toHaveCount(0)
 for(const name of ['Editar','Dividido','Vista previa'])await expect(modes().getByRole('button',{name,exact:true})).toBeDisabled()
 await expect(page.getByRole('button',{name:'Guardar como',exact:true})).toBeEnabled()
 await expect(page.getByRole('button',{name:'Exportar',exact:true})).toBeEnabled()
 expect(await current(doc.id)).toMatchObject({text:markdown,locked:true,readonly:false,dirty:false})
 await captures('markdown')
 await page.locator('.preview article').click();await page.keyboard.type('No debe modificar')
 await expect.poll(()=>app!.evaluate(({Menu})=>['edit.cut','edit.paste'].map(id=>Menu.getApplicationMenu()?.getMenuItemById(id)?.enabled))).toEqual([false,false])
 expect((await current(doc.id))?.text).toBe(markdown)
 expect(await readFile(path,'utf8')).toBe(markdown)
 await banner().getByRole('button',{name:'Editar',exact:true}).focus();await page.keyboard.press('Enter')
 await expect(banner()).toHaveCount(0)
 await expect(page.getByRole('status').filter({hasText:'Modo lectura desactivado'})).toHaveCount(1)
 await expect(content()).toBeFocused()
 await page.keyboard.press('ControlOrMeta+End');await page.keyboard.insertText('Edición consciente.\n')
 const edited=markdown+'Edición consciente.\n'
 await expect.poll(async()=>(await current(doc.id))?.text).toBe(edited)
 await page.getByRole('button',{name:'Guardar',exact:true}).click()
 await expect.poll(()=>readFile(path,'utf8')).toBe(edited)
 await expect.poll(async()=>(await current(doc.id))?.dirty).toBe(false)
})


test('LEC-1: Ajustes permite elegir Leer y conserva la preferencia de apertura externa',async()=>{
 await launch()
 await runApplicationMenu(app!,'app.settings')
 const dialog=page.getByRole('dialog',{name:'Ajustes',exact:true})
 await dialog.getByRole('tab',{name:'Archivos',exact:true}).click()
 const preference=dialog.getByRole('combobox',{name:'Al abrir un archivo desde fuera de FreyaLab',exact:true})
 await expect(preference).toHaveValue('leer')
 await preference.selectOption('editar')
 await expect.poll(async()=>JSON.parse(await readFile(join(folder,'profile/settings.json'),'utf8')).abrirDesdeSistema).toBe('editar')
 await preference.selectOption('leer')
 await expect.poll(async()=>JSON.parse(await readFile(join(folder,'profile/settings.json'),'utf8')).abrirDesdeSistema).toBe('leer')
 await expect(dialog).toContainText('Se aplica al abrir con doble clic desde Finder, el Explorador o el gestor de archivos.')
})


async function captures(kind:'markdown'|'csv'){
 if(process.env.FREYALAB_LEC1_EVIDENCE!=='1')return
 const contrasts:unknown[]=[]
 for(const theme of ['light','dark']){
  await page.getByRole('combobox',{name:'Tema',exact:true}).selectOption(theme)
  await expect.poll(()=>page.locator('html').evaluate(node=>node.classList.contains('dark'))).toBe(theme==='dark')
  await expect(banner()).toBeVisible()
  await page.evaluate(()=>document.fonts.ready.then(()=>{}))
  await page.screenshot({animations:'disabled',path:`docs/evidence/lec1-${kind}-${theme}-1280x720.png`})
  const colors=await banner().evaluate(node=>{
   // Misma luminancia WCAG usada por commands.spec.ts; no existe helper exportado.
   const luminance=(color:string)=>color.match(/[\d.]+/g)!.slice(0,3).map(Number).map(value=>{const n=value/255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4}).reduce((sum,value,index)=>sum+value*[.2126,.7152,.0722][index],0)
   const foreground=getComputedStyle(node).color,background=getComputedStyle(node).backgroundColor,a=luminance(foreground),b=luminance(background)
   return{foreground,background,ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)}
  })
  expect(colors.ratio,`${kind}, ${theme}`).toBeGreaterThanOrEqual(4.5)
  contrasts.push({kind,theme,...colors})
 }
 await test.info().attach(`lec1-${kind}-contraste`,{body:JSON.stringify(contrasts,null,2),contentType:'application/json'})
 await writeFile(`/private/tmp/freyalab-lec1-evidence/contrast-${kind}.json`,JSON.stringify(contrasts,null,2)+'\n')
}

test('LEC-1: CSV del sistema bloquea doble clic, teclado y pegado; SQL conserva el alcance completo',async()=>{
 const path=join(folder,'lectura.csv');await writeFile(path,csv)
 await launch(path)
 const doc=await opened('lectura.csv'),grid=page.getByRole('grid',{name:'Tabla de datos',exact:true}),cell=grid.getByRole('gridcell',{name:'Fila 1, Ciudad',exact:true})
 await expect(banner()).toBeVisible()
 await expect(grid).toHaveAttribute('aria-readonly','true')
 await expect(page.getByRole('button',{name:'Reemplazar',exact:true})).toBeDisabled()
 await expect(cell).toHaveText('Oaxaca')
 await cell.dblclick();await expect(page.getByRole('textbox',{name:'Editar celda',exact:true})).toHaveCount(0)
 await cell.focus();await page.keyboard.press('F2');await page.keyboard.type('Cambio bloqueado')
 await expect(page.getByRole('textbox',{name:'Editar celda',exact:true})).toHaveCount(0)
 await cell.evaluate(node=>{const data=new DataTransfer();data.setData('text/plain','Puebla\t999');node.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}))})
 await expect(cell).toHaveText('Oaxaca')
 await expect(banner()).toBeVisible()
 expect(await current(doc.id)).toMatchObject({locked:true,readonly:false,dirty:false,revision:doc.revision})
 expect(await readFile(path,'utf8')).toBe(csv)
 await expect(page.locator('.statusbar')).toContainText('Lectura')
 await expect(page.getByText(/Solo muestra/)).toHaveCount(0)
 await captures('csv')
 await showPanel(page,'Análisis')
 const panel=page.getByRole('region',{name:'Análisis SQL y asistentes',exact:true}),editor=panel.getByRole('textbox',{name:'Consulta SQL',exact:true})
 await editor.focus()
 await expect.poll(()=>app!.evaluate(({Menu})=>['edit.cut','edit.paste'].map(id=>Menu.getApplicationMenu()?.getMenuItemById(id)?.enabled))).toEqual([true,true])
 await page.keyboard.press('ControlOrMeta+A')
 await page.keyboard.insertText('SELECT COUNT(*) AS "Filas", SUM(TRY_CAST("Total" AS DECIMAL(12,2))) AS "Total" FROM datos')
 await panel.getByRole('button',{name:'Ejecutar consulta',exact:true}).click()
 await expect(panel.getByRole('status')).toContainText('Consulta completa')
 await expect(panel.getByRole('region',{name:'Resultado SQL',exact:true}).locator('tbody tr').first().locator('td')).toHaveText(['2','13.00'])
 await expect(page.getByText(/Solo muestra/)).toHaveCount(0)
 expect(await current(doc.id)).toMatchObject({locked:true,readonly:false,dirty:false,revision:doc.revision})
 expect(await readFile(path,'utf8')).toBe(csv)
 await showTable(page,'lectura.csv')
 await banner().getByRole('button',{name:'Editar',exact:true}).click()
 await expect.poll(()=>grid.evaluate(node=>node.contains(document.activeElement))).toBe(true)
 await expect(grid).toHaveAttribute('aria-readonly','false')
 await cell.dblclick();await expect(page.getByRole('textbox',{name:'Editar celda',exact:true})).toHaveValue('Oaxaca')
 await page.keyboard.press('Escape')
})

test('LEC-1: un perfil anterior conserva Editar como apertura predeterminada',async()=>{
 const path=join(folder,'predeterminado.md');await writeFile(path,markdown)
 await launch(path,null)
 const doc=await opened('predeterminado.md')
 await expect(content()).toHaveAttribute('contenteditable','true')
 await expect(banner()).toHaveCount(0)
 expect(await current(doc.id)).toMatchObject({locked:false,readonly:false})
 await content().focus();await page.keyboard.press('ControlOrMeta+End');await page.keyboard.insertText('Sigue editable.')
 await expect.poll(async()=>(await current(doc.id))?.text).toBe(markdown+'Sigue editable.')
})

test('LEC-1: Abrir interno queda editable, Ver alterna por documento y conserva el borrador y el modo',async()=>{
 const path=join(folder,'interno.md'),other=join(folder,'otra-pestana.md');await writeFile(path,markdown);await writeFile(other,'# Otro documento\n')
 await launch()
 // Ejecuta el comando Abrir real; solo se sustituye la elección nativa de archivo.
 await app!.evaluate(({dialog},path)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[path]})},path)
 await runApplicationMenu(app!,'file.open')
 const doc=await opened('interno.md')
 await expect(banner()).toHaveCount(0)
 await expect(content()).toBeVisible();await expect(page.locator('.preview article')).toBeVisible()
 await content().focus();await page.keyboard.press('ControlOrMeta+End');await page.keyboard.insertText('Borrador antes de bloquear.\n')
 // No espera al debounce del editor: el comando debe vaciar la sesión pendiente antes del bloqueo.
 await runApplicationMenu(app!,'view.reading')
 await expect(banner()).toBeVisible()
 const edited=markdown+'Borrador antes de bloquear.\n'
 await expect.poll(async()=>(await current(doc.id))?.text).toBe(edited)
 await expect.poll(()=>app!.evaluate(({Menu})=>Menu.getApplicationMenu()?.getMenuItemById('view.reading')?.checked)).toBe(true)
 await expect(content()).toHaveCount(0)
 await expect(page.locator('.preview article')).toContainText('Borrador antes de bloquear.')
 await expect(page.getByRole('button',{name:'Deshacer',exact:true})).toBeDisabled()
 await expect(page.getByRole('button',{name:'Guardar',exact:true})).toBeEnabled()
 await page.getByRole('button',{name:'Guardar',exact:true}).click()
 await expect.poll(()=>readFile(path,'utf8')).toBe(edited)
 await page.evaluate(path=>window.freya.openPaths([path]),other);await opened('otra-pestana.md')
 await expect(banner()).toHaveCount(0)
 await expect(content()).toBeVisible();await expect(page.locator('.preview article')).toBeVisible()
 await expect(content()).toHaveAttribute('contenteditable','true')
 await page.getByRole('tab',{name:'interno.md',exact:true}).click()
 await expect(banner()).toBeVisible()
 await expect(content()).toHaveCount(0)
 await runApplicationMenu(app!,'view.reading')
 await expect(banner()).toHaveCount(0)
 await expect(page.getByRole('status').filter({hasText:'Modo lectura desactivado'})).toHaveCount(1)
 await expect(content()).toBeFocused()
 await expect(content()).toBeVisible();await expect(page.locator('.preview article')).toBeVisible()
 await expect.poll(()=>app!.evaluate(({Menu})=>Menu.getApplicationMenu()?.getMenuItemById('view.reading')?.checked)).toBe(false)
 expect(await current(doc.id)).toMatchObject({text:edited,locked:false,dirty:false})
})

test('LEC-1: Buscar recorre el Markdown renderizado sin salir de lectura ni cambiar el modo global',async()=>{
 const path=join(folder,'buscar.md'),source='# Documento de lectura\n\nOaxaca primero.\n\nOaxaca segundo.\n'
 await writeFile(path,source);await launch(path);const doc=await opened('buscar.md')
 await expect(page.locator('.preview article')).toContainText('Oaxaca segundo.')
 await page.locator('.document-tools').getByRole('button',{name:'Buscar',exact:true}).click()
 const search=page.getByRole('searchbox',{name:'Buscar en la vista previa',exact:true})
 await expect(search).toBeFocused();await search.fill('Oaxaca')
 const selected=()=>page.evaluate(()=>{const selection=window.getSelection();return{text:selection?.toString(),paragraph:selection?.anchorNode?.parentElement?.closest('p')?.textContent,inside:!!selection?.anchorNode&&!!document.querySelector('.preview article')?.contains(selection.anchorNode)}})
 await expect.poll(selected).toEqual({text:'Oaxaca',paragraph:'Oaxaca primero.',inside:true})
 await page.getByRole('button',{name:'Coincidencia siguiente',exact:true}).click()
 await expect.poll(selected).toEqual({text:'Oaxaca',paragraph:'Oaxaca segundo.',inside:true})
 await page.getByRole('button',{name:'Coincidencia anterior',exact:true}).click()
 await expect.poll(selected).toEqual({text:'Oaxaca',paragraph:'Oaxaca primero.',inside:true})
 await search.focus();await search.press('Enter')
 await expect.poll(selected).toEqual({text:'Oaxaca',paragraph:'Oaxaca segundo.',inside:true})
 await search.press('Shift+Enter')
 await expect.poll(selected).toEqual({text:'Oaxaca',paragraph:'Oaxaca primero.',inside:true})
 await search.press('Escape');await expect(search).toHaveCount(0)
 await expect(banner()).toBeVisible();await expect(content()).toHaveCount(0)
 expect(await current(doc.id)).toMatchObject({text:source,locked:true,dirty:false})
 expect(await readFile(path,'utf8')).toBe(source)
 await runApplicationMenu(app!,'search.document');await expect(search).toBeFocused();await search.press('Escape')
 await banner().getByRole('button',{name:'Editar',exact:true}).click()
 await expect(content()).toBeFocused();await expect(page.locator('.preview article')).toBeVisible()
})

test('LEC-1: activar lectura conserva todo texto visible con una actualización anterior todavía pendiente',async()=>{
 const path=join(folder,'cola-pendiente.md');await writeFile(path,'Inicial');await launch(path,'editar');const doc=await opened('cola-pendiente.md')
 // Retiene solo la respuesta real de la primera actualización, ya aplicada por main.
 // Las demás actualizaciones y el bloqueo mantienen la cola y los valores reales.
 await app!.evaluate(({ipcMain},id)=>{
  type Handler=(event:Electron.IpcMainInvokeEvent,...args:unknown[])=>Promise<unknown>
  const handlers=(ipcMain as Electron.IpcMain&{_invokeHandlers:Map<string,Handler>})._invokeHandlers,original=handlers.get('freya')
  if(!original)throw new Error('No existe el manejador real de freya')
  const state=globalThis as typeof globalThis&{readingUpdateGate?:{held:boolean;release?:()=>void;restore:()=>void}}
  state.readingUpdateGate={held:false,restore:()=>handlers.set('freya',original)}
  handlers.set('freya',async(event,...args)=>{
   const result=await original(event,...args)
   if(args[0]==='update'&&args[1]===id&&!state.readingUpdateGate!.held){state.readingUpdateGate!.held=true;await new Promise<void>(resolve=>state.readingUpdateGate!.release=resolve)}
   return result
  })
 },doc.id)
 try{
  await content().focus();await page.keyboard.press('ControlOrMeta+End');await page.keyboard.insertText('-uno')
  await expect.poll(()=>app!.evaluate(()=>(globalThis as typeof globalThis&{readingUpdateGate?:{held:boolean}}).readingUpdateGate?.held)).toBe(true)
  await page.evaluate(()=>{Reflect.set(window,'readingCommandObserved',false);window.freya.onCommand(command=>{if(command.id==='view.reading')Reflect.set(window,'readingCommandObserved',true)})})
  await runApplicationMenu(app!,'view.reading')
  await page.waitForFunction(()=>Reflect.get(window,'readingCommandObserved')===true)
  await content().focus();await page.keyboard.insertText('-dos');await page.keyboard.insertText('-tres')
  const visible=await content().innerText()
  expect(visible).toMatch(/^Inicial-uno(?:-dos)?(?:-tres)?$/)
  await app!.evaluate(()=>(globalThis as typeof globalThis&{readingUpdateGate?:{release?:()=>void}}).readingUpdateGate!.release!())
  await expect(banner()).toBeVisible()
  await expect.poll(async()=>(await current(doc.id))?.text).toBe(visible)
  await expect(page.locator('.preview article')).toContainText(visible)
  expect(await current(doc.id)).toMatchObject({locked:true,dirty:true})
  expect(await readFile(path,'utf8')).toBe('Inicial')
 }finally{
  await app!.evaluate(()=>{const state=globalThis as typeof globalThis&{readingUpdateGate?:{release?:()=>void;restore:()=>void}};state.readingUpdateGate?.release?.();state.readingUpdateGate?.restore();delete state.readingUpdateGate}).catch(()=>{})
 }
})

test('LEC-1: texto del sistema conserva el editor de solo lectura hasta elegir Editar',async()=>{
 const path=join(folder,'lectura.txt'),source='Lectura de texto.\n';await writeFile(path,source);await launch(path);const doc=await opened('lectura.txt')
 await expect(banner()).toBeVisible();await expect(content()).toHaveAttribute('contenteditable','false')
 await content().focus();await page.keyboard.press('ControlOrMeta+End');await page.keyboard.type('Cambio accidental')
 expect(await current(doc.id)).toMatchObject({text:source,locked:true,readonly:false,dirty:false});expect(await readFile(path,'utf8')).toBe(source)
 await banner().getByRole('button',{name:'Editar',exact:true}).focus();await page.keyboard.press('Enter')
 await expect(content()).toBeFocused();await expect(content()).toHaveAttribute('contenteditable','true')
 await page.keyboard.press('ControlOrMeta+End');await page.keyboard.insertText('Edición voluntaria.')
 await expect.poll(async()=>(await current(doc.id))?.text).toBe(source+'Edición voluntaria.')
})

test('LEC-1: CSV Texto conserva lectura al cambiar de vista y no se presenta como muestra',async()=>{
 const path=join(folder,'lectura-texto.csv');await writeFile(path,csv);await launch(path);const doc=await opened('lectura-texto.csv')
 await expect(page.getByRole('grid',{name:'Tabla de datos',exact:true})).toBeVisible()
 await page.getByRole('group',{name:'Vista del CSV',exact:true}).getByRole('button',{name:'Texto',exact:true}).click()
 const editor=page.getByRole('textbox',{name:'Editor CSV como texto',exact:true})
 await expect(editor).toHaveAttribute('contenteditable','false');await expect(banner()).toBeVisible()
 await editor.focus();await page.keyboard.press('ControlOrMeta+End');await page.keyboard.type('No cambia')
 await expect(page.getByText(/Solo muestra/)).toHaveCount(0)
 expect(await current(doc.id)).toMatchObject({csvView:'text',locked:true,readonly:false,text:csv,dirty:false})
 expect(await readFile(path,'utf8')).toBe(csv)
 await banner().getByRole('button',{name:'Editar',exact:true}).click()
 await expect(editor).toBeFocused();await expect(editor).toHaveAttribute('contenteditable','true')
})

test('LEC-1: Mermaid del sistema se lee y busca en el dibujo; Editar recupera la vista dividida',async()=>{
 const path=join(folder,'lectura.mmd'),source='flowchart LR\n  A[Oaxaca] --> B[Puebla]\n';await writeFile(path,source);await launch(path);const doc=await opened('lectura.mmd')
 const drawing=page.getByRole('img',{name:'Vista previa del diagrama Mermaid',exact:true})
 await expect(banner()).toBeVisible();await expect(content()).toBeHidden();await expect(drawing.locator('svg')).toBeVisible()
 await expect.poll(()=>page.locator('.preview-pane').evaluate(node=>Math.abs(node.getBoundingClientRect().width-node.parentElement!.getBoundingClientRect().width))).toBeLessThanOrEqual(1)
 await page.locator('.document-tools').getByRole('button',{name:'Buscar',exact:true}).click()
 const search=page.getByRole('searchbox',{name:'Buscar en la vista previa',exact:true})
 await expect(search).toBeFocused();await search.fill('Oaxaca')
 await expect.poll(()=>page.evaluate(()=>({text:window.getSelection()?.toString(),inside:!!window.getSelection()?.anchorNode&&!!document.querySelector('.diagram-svg')?.contains(window.getSelection()!.anchorNode!)}))).toEqual({text:'Oaxaca',inside:true})
 await page.getByRole('region',{name:'Área de desplazamiento del diagrama',exact:true}).focus()
 await expect.poll(()=>app!.evaluate(({Menu})=>Menu.getApplicationMenu()?.getMenuItemById('edit.copy')?.enabled)).toBe(true)
 await search.press('Escape');await expect(search).toHaveCount(0);await expect(banner()).toBeVisible()
 expect(await current(doc.id)).toMatchObject({text:source,locked:true,readonly:false,dirty:false});expect(await readFile(path,'utf8')).toBe(source)
 await banner().getByRole('button',{name:'Editar',exact:true}).click()
 await expect(content()).toBeFocused();await expect(drawing.locator('svg')).toBeVisible()
})

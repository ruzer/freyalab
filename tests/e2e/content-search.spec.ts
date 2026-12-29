import {test,expect,_electron as electron,type ElectronApplication,type Page} from '@playwright/test'
import {closeElectron} from './close-electron'
import {runApplicationMenu} from './application-menu'
import electronPath from 'electron'
import {mkdtemp,mkdir,readFile,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import iconv from 'iconv-lite'

let app:ElectronApplication,page:Page,folder:string,files:string
const alfa='# Alfa\r\nÍNDICE unicornio 🦄\r\n'+Array.from({length:7},(_,index)=>`unicornio ${index+1}\r\n`).join('')
const search=()=>page.locator('.sidebar-search input')
const mode=()=>page.getByRole('combobox',{name:'Buscar por',exact:true})
const group=(name:string)=>page.getByRole('group',{name:`Coincidencias en ${name}`,exact:true})
const summary=()=>page.locator('.content-search-summary')
async function launch(){
 const{ELECTRON_RUN_AS_NODE:_,...env}=process.env
 app=await electron.launch({chromiumSandbox:true,executablePath:process.env.FREYALAB_EXECUTABLE||electronPath as unknown as string,args:process.env.FREYALAB_EXECUTABLE?[]:[resolve('out/main/index.js')],env:{...env as Record<string,string>,FREYALAB_TEST:'1',FREYALAB_LANG:'es',FREYALAB_USER_DATA:join(folder,'profile'),FREYALAB_TEST_FOLDER:files}})
 page=await app.firstWindow();await page.waitForFunction(()=>!!window.freya);await page.setViewportSize({width:1280,height:720});await page.getByRole('button',{name:'Abrir',exact:true}).waitFor()
}
test.beforeEach(async()=>{
 folder=await mkdtemp(join(tmpdir(),'freya-bus1-'));files=join(folder,'files');await mkdir(files)
 await writeFile(join(files,'alfa.md'),alfa);await writeFile(join(files,'notas.txt'),iconv.encode('Índice en UTF-16\r\nTexto conservado.','utf16le',{addBOM:true}));await writeFile(join(files,'legacy.txt'),iconv.encode('Índice en Windows-1252.','win1252'))
 await writeFile(join(files,'diagrama.mmd'),'flowchart LR\n A[unicornio] --> B[Fin]\n');await writeFile(join(files,'datos.csv'),'id,valor\r\n001,"unicornio\r\nmultilínea"\r\n002,visible\r\n');await launch()
})
test.afterEach(async()=>{await closeElectron(app);await rm(folder,{recursive:true,force:true,maxRetries:5,retryDelay:200})})
async function openFolder(){await page.locator('.toolbar-left').getByRole('button',{name:'Abrir carpeta',exact:true}).click();await expect(page.locator('.folder-root')).toHaveAttribute('title',files)}
async function content(query:string){await mode().selectOption('contenido');await search().fill(query);await expect(summary()).toHaveAttribute('aria-busy','false')}
async function selected(value:string){await expect.poll(()=>page.evaluate(()=>getSelection()?.toString())).toBe(value)}

test('BUS-1 A: Nombre sigue inicial; Contenido agrupa, amplía y abre la selección original CRLF',async()=>{
 await openFolder();await expect(mode()).toHaveValue('nombre');await search().fill('unicornio');await expect(page.locator('.file-search-status')).toHaveText('0 archivos encontrados')
 await content('unicornio');await expect(group('alfa.md')).toBeVisible();await expect(group('alfa.md').locator('.content-count')).toHaveText('8');await expect(group('alfa.md').locator('.content-match')).toHaveCount(5)
 await group('alfa.md').getByRole('button',{name:'Ver más',exact:true}).click();await expect(group('alfa.md').locator('.content-match')).toHaveCount(8)
 await group('alfa.md').locator('.content-match').first().focus();await page.keyboard.press('ArrowDown');await expect(group('alfa.md').locator('.content-match').nth(1)).toBeFocused();await page.keyboard.press('ArrowUp');await page.keyboard.press('Enter')
 await expect(page.getByRole('tab',{name:'alfa.md',exact:true})).toHaveAttribute('aria-selected','true');await selected('unicornio')
 expect(await readFile(join(files,'alfa.md'),'utf8')).toBe(alfa);expect((await page.evaluate(()=>window.freya.documents()))[0].dirty).toBe(false)
})
test('BUS-1 B: el menú sin documento pide carpeta, enfoca Contenido y conserva Reemplazar',async()=>{
 const menu=await app.evaluate(({Menu})=>{const menu=Menu.getApplicationMenu();return{search:menu?.getMenuItemById('edit.search')?.enabled,content:menu?.getMenuItemById('search.folderContent')?.accelerator??null,replace:menu?.getMenuItemById('search.replace')?.accelerator}})
 expect(menu).toEqual({search:true,content:null,replace:'CommandOrControl+Shift+F'})
 await runApplicationMenu(app,'search.folderContent');await expect(mode()).toHaveValue('contenido');await expect(search()).toBeFocused();await expect(page.locator('.folder-root')).toHaveAttribute('title',files)
})
test('BUS-1 C: Ajustes muestra el modo accesible y lo conserva al relanzar',async()=>{
 await runApplicationMenu(app,'app.settings');const dialog=page.getByRole('dialog',{name:'Ajustes',exact:true});await dialog.getByRole('tab',{name:'Archivos',exact:true}).click()
 const preference=dialog.getByRole('combobox',{name:'Buscar en el explorador por',exact:true});await expect(preference).toHaveValue('nombre');await preference.selectOption('contenido');await expect(dialog).toHaveAttribute('aria-busy','false')
 expect((await page.evaluate(()=>window.freya.settings())).values.barraLateral.busqueda).toBe('contenido');await page.keyboard.press('Escape');await openFolder();await expect(mode()).toHaveValue('contenido')
 await closeElectron(app);await launch();await openFolder();await expect(mode()).toHaveValue('contenido');await search().fill('unicornio');await expect(group('alfa.md')).toBeVisible()
})

test('BUS-1 D: abrir otra coincidencia espera el borrador pendiente antes de seleccionar',async()=>{
 await writeFile(join(files,'pendiente.txt'),'Texto inicial.');await openFolder();await page.evaluate(path=>window.freya.openPaths([path]),join(files,'pendiente.txt'));await expect(page.getByRole('tab',{name:/^pendiente\.txt/})).toHaveAttribute('aria-selected','true')
 const doc=(await page.evaluate(()=>window.freya.documents())).find(doc=>doc.name==='pendiente.txt')!
 await app.evaluate(({ipcMain},id)=>{
  type Handler=(event:Electron.IpcMainInvokeEvent,...args:unknown[])=>Promise<unknown>
  const handlers=(ipcMain as Electron.IpcMain&{_invokeHandlers:Map<string,Handler>})._invokeHandlers,original=handlers.get('freya')!
  const state=globalThis as typeof globalThis&{busUpdateGate?:{held:boolean;release?:()=>void;restore:()=>void}}
  state.busUpdateGate={held:false,restore:()=>handlers.set('freya',original)}
  handlers.set('freya',async(event,...args)=>{const result=await original(event,...args);if(args[0]==='update'&&args[1]===id&&!state.busUpdateGate!.held){state.busUpdateGate!.held=true;await new Promise<void>(resolve=>state.busUpdateGate!.release=resolve)}return result})
 },doc.id)
 try{
  await page.locator('.cm-content[contenteditable="true"]').focus();await page.keyboard.press('ControlOrMeta+End');await page.keyboard.insertText(' Borrador conservado.')
  await expect.poll(()=>app.evaluate(()=>(globalThis as typeof globalThis&{busUpdateGate?:{held:boolean}}).busUpdateGate?.held)).toBe(true)
  await openFolder();await mode().selectOption('contenido');await search().fill('unicornio');await group('alfa.md').locator('.content-match').first().click()
  await expect(page.getByRole('tab',{name:'alfa.md',exact:true})).toBeVisible()
  await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  await expect(page.getByRole('tab',{name:/^pendiente\.txt/})).toHaveAttribute('aria-selected','true')
  await app.evaluate(()=>(globalThis as typeof globalThis&{busUpdateGate?:{release?:()=>void}}).busUpdateGate!.release!())
  await expect(page.getByRole('tab',{name:'alfa.md',exact:true})).toHaveAttribute('aria-selected','true');await selected('unicornio')
  expect((await page.evaluate(()=>window.freya.documents())).find(doc=>doc.name==='pendiente.txt')).toMatchObject({dirty:true,text:'Texto inicial. Borrador conservado.'})
  expect(await readFile(join(files,'pendiente.txt'),'utf8')).toBe('Texto inicial.')
 }finally{await app.evaluate(()=>{const state=globalThis as typeof globalThis&{busUpdateGate?:{release?:()=>void;restore:()=>void}};state.busUpdateGate?.release?.();state.busUpdateGate?.restore();delete state.busUpdateGate})}
})

test('BUS-1 E: CSV multilínea busca valores actuales ocultos y entrega la consulta a la tabla',async()=>{
 await page.evaluate(path=>window.freya.openPaths([path]),join(files,'datos.csv'))
 const grid=page.getByRole('grid',{name:'Tabla de datos',exact:true});await expect(grid).toBeVisible()
 const cell=grid.getByRole('gridcell',{name:'Fila 2, valor',exact:true});await cell.dblclick();const edit=page.getByRole('textbox',{name:'Editar celda',exact:true});await edit.fill('recién actualizado');await edit.press('Enter')
 const tableSearch=page.getByRole('textbox',{name:'Buscar en tabla',exact:true});await tableSearch.fill('unicornio');await expect(cell).toHaveCount(0)
 await openFolder();await content('recién');await expect(group('datos.csv')).toBeVisible();await group('datos.csv').locator('.content-match').first().click()
 await expect(tableSearch).toHaveValue('recién');await expect(tableSearch).toBeFocused();await expect(grid.getByRole('gridcell',{name:'Fila 1, valor',exact:true})).toHaveText('recién actualizado')
 expect(await readFile(join(files,'datos.csv'),'utf8')).toBe('id,valor\r\n001,"unicornio\r\nmultilínea"\r\n002,visible\r\n')
 expect((await page.evaluate(()=>window.freya.documents())).find(doc=>doc.name==='datos.csv')).toMatchObject({dirty:true,csvView:'table'})
 await content('multilínea');await expect(group('datos.csv').locator('.content-line')).toHaveText('3');await group('datos.csv').locator('.content-match').first().click();await expect(tableSearch).toHaveValue('multilínea');await expect(grid.getByRole('gridcell',{name:'Fila 1, valor',exact:true})).toHaveText('unicornio\nmultilínea')
 await page.getByRole('group',{name:'Vista del CSV',exact:true}).getByRole('button',{name:'Texto',exact:true}).click()
 const confirm=page.getByRole('dialog',{name:'Cambiar vista del CSV',exact:true});await confirm.getByRole('button',{name:'Descartar cambios y cambiar',exact:true}).click()
 const text=page.getByRole('textbox',{name:'Editor CSV como texto',exact:true});await expect(text).toHaveAttribute('contenteditable','true');await text.focus();await page.keyboard.press('ControlOrMeta+End');await page.keyboard.insertText('003,unicornio borrador\r\n')
 await content('borrador');await group('datos.csv').locator('.content-match').first().click();await expect(confirm).toBeVisible()
 expect(await readFile(join(files,'datos.csv'),'utf8')).not.toContain('borrador');await confirm.getByRole('button',{name:'Cancelar',exact:true}).click();await expect(text).toContainText('003,unicornio borrador')
 expect((await page.evaluate(()=>window.freya.documents())).find(doc=>doc.name==='datos.csv')).toMatchObject({dirty:true,csvView:'text'})
 await group('datos.csv').locator('.content-match').first().click();await confirm.getByRole('button',{name:'Guardar y cambiar',exact:true}).click()
 await expect(tableSearch).toHaveValue('borrador');await expect(tableSearch).toBeFocused();await expect(grid.getByRole('gridcell',{name:'Fila 1, id',exact:true})).toHaveText('003');await expect(grid.getByRole('gridcell',{name:'Fila 1, valor',exact:true})).toHaveText('unicornio borrador')
 expect(await readFile(join(files,'datos.csv'),'utf8')).toContain('003,unicornio borrador\r\n')
})

for(const [name,source]of [['lectura.md','# Lectura\n\nunicornio primero\n\nunicornio segundo\n'],['lectura.mmd','flowchart LR\n A[unicornio primero] --> B[unicornio segundo]\n'],['lectura.txt','unicornio primero\r\nunicornio segundo\r\n']]as const){
 test(`BUS-1 F: ${name} conserva lectura y selecciona la segunda coincidencia`,async()=>{
  const path=join(files,name);await writeFile(path,source);await page.evaluate(path=>window.freya.openPaths([path]),path);await expect(page.getByRole('tab',{name,exact:true})).toHaveAttribute('aria-selected','true')
  await runApplicationMenu(app,'view.reading');await expect(page.locator('.reading-banner')).toBeVisible();await openFolder();await content('unicornio')
  await group(name).locator('.content-match').nth(1).click();await selected('unicornio')
  const selection=await page.evaluate(()=>{const selection=getSelection();return{text:selection?.anchorNode?.textContent,offset:selection?.anchorOffset}})
  expect(selection.text?.slice(selection.offset)).toMatch(/^unicornio segundo/);await expect(page.locator('.reading-banner')).toBeVisible()
  expect((await page.evaluate(()=>window.freya.documents())).find(doc=>doc.name===name)).toMatchObject({locked:true,dirty:false,text:source});expect(await readFile(path,'utf8')).toBe(source)
  expect(await page.locator('.cm-content[contenteditable="true"]').count()).toBe(0)
  if(name!=='lectura.txt'){await page.getByRole('button',{name:'Volver a la vista de lectura',exact:true}).click();await expect(page.locator('.editor-pane')).toBeHidden();await expect(page.locator('.reading-banner')).toBeVisible()}
 })
}

test('BUS-1 G: Espacio abre vista rápida desde el resultado y Escape devuelve el foco',async()=>{
 await openFolder();await content('unicornio');const result=group('alfa.md').locator('.content-match').first();await result.focus();await result.press('Space')
 await expect(page.getByRole('tab',{name:/alfa\.md/})).toHaveAttribute('aria-selected','true');await expect(page.locator('.reading-banner')).toBeVisible()
 expect((await page.evaluate(()=>window.freya.documents())).find(doc=>doc.name==='alfa.md')).toMatchObject({quickView:true,locked:true,dirty:false})
 await page.keyboard.press('Escape');await expect(result).toBeFocused();expect((await page.evaluate(()=>window.freya.documents())).filter(doc=>doc.quickView)).toEqual([])
 await result.press('Shift+F10');await expect(page.getByRole('menuitem',{name:/^Vista rápida/})).toBeVisible();await page.keyboard.press('Escape');await expect(result).toBeFocused()
})

test('BUS-1 H: consulta nueva y raíz nueva retiran respuestas anteriores ya calculadas',async()=>{
 await openFolder();await app.evaluate(({ipcMain})=>{
  type Handler=(event:Electron.IpcMainInvokeEvent,...args:unknown[])=>Promise<unknown>
  const handlers=(ipcMain as Electron.IpcMain&{_invokeHandlers:Map<string,Handler>})._invokeHandlers,original=handlers.get('freya')!
  const state=globalThis as typeof globalThis&{busSearchGate?:{held:boolean;release?:()=>void;restore:()=>void}}
  state.busSearchGate={held:false,restore:()=>handlers.set('freya',original)}
  handlers.set('freya',async(event,...args)=>{const result=await original(event,...args);if(args[0]==='findContent'&&!state.busSearchGate!.held){state.busSearchGate!.held=true;await new Promise<void>(resolve=>state.busSearchGate!.release=resolve)}return result})
 })
 try{
  await mode().selectOption('contenido');await search().fill('unicornio');await expect.poll(()=>app.evaluate(()=>(globalThis as typeof globalThis&{busSearchGate?:{held:boolean}}).busSearchGate?.held)).toBe(true)
  await search().fill('Windows');await expect(group('legacy.txt')).toBeVisible();await expect(summary()).toHaveAttribute('aria-busy','false')
  await app.evaluate(()=>(globalThis as typeof globalThis&{busSearchGate?:{release?:()=>void}}).busSearchGate!.release!());await expect(group('alfa.md')).toHaveCount(0);await expect(summary()).toHaveText('1 coincidencia')
  const next=join(folder,'next');await mkdir(next);await writeFile(join(next,'nueva.md'),'Windows de otra carpeta')
  await app.evaluate((_,path)=>{process.env.FREYALAB_TEST_FOLDER=path},next)
  await page.locator('.toolbar-left').getByRole('button',{name:'Abrir carpeta',exact:true}).click();await expect(page.locator('.folder-root')).toHaveAttribute('title',next);await expect(group('nueva.md')).toBeVisible();await expect(group('legacy.txt')).toHaveCount(0)
 }finally{await app.evaluate(()=>{const state=globalThis as typeof globalThis&{busSearchGate?:{release?:()=>void;restore:()=>void}};state.busSearchGate?.release?.();state.busSearchGate?.restore();delete state.busSearchGate})}
})

async function capture(state:string){
 if(process.env.FREYALAB_BUS1_EVIDENCE!=='1')return
 for(const theme of ['light','dark']){await page.getByRole('combobox',{name:'Tema',exact:true}).selectOption(theme);await expect.poll(()=>page.locator('html').evaluate(node=>node.classList.contains('dark'))).toBe(theme==='dark');await page.evaluate(()=>document.fonts.ready.then(()=>{}));await page.screenshot({animations:'disabled',path:`docs/evidence/bus1-${state}-${theme}-1280x720.png`})}
}
test('BUS-1 I: exactitud, contexto escapado, vacío y omisiones se presentan con un recuento estable',async()=>{
 await writeFile(join(files,'contexto.txt'),'<img src=x onerror=alert(1)> Índice 🦄 '+'.'.repeat(300)+' unicornio al final')
 await openFolder();await content('indice');await expect(group('contexto.txt')).toBeVisible();await expect(group('legacy.txt')).toBeVisible();await expect(group('notas.txt')).toBeVisible()
 await expect(group('contexto.txt').locator('img')).toHaveCount(0);await expect(group('contexto.txt').locator('mark')).toHaveText('Índice');await group('alfa.md').locator('.content-match').first().click();await selected('ÍNDICE');await capture('resultados')
 await page.getByRole('checkbox',{name:'Coincidir exactamente',exact:true}).check();await expect(group('contexto.txt')).toHaveCount(0);await expect(summary()).toHaveText('0 coincidencias');await capture('vacio')
 await writeFile(join(files,'grande.txt'),Buffer.alloc(10_000_001,120));await search().fill('unicornio');await expect(group('alfa.md')).toBeVisible();await expect(page.locator('.content-search-omitted')).toContainText('1 archivo no se revisó por su tamaño');await capture('omitidos')
 const announcements=await summary().evaluate(node=>({role:node.getAttribute('role'),busy:node.getAttribute('aria-busy')}));expect(announcements).toEqual({role:'status',busy:'false'})
})

test('BUS-1 J: mide primer resultado y final en una carpeta de dos mil archivos',async()=>{
 const root=join(folder,'medicion');await mkdir(root)
 for(let start=0;start<2000;start+=50)await Promise.all(Array.from({length:50},(_,offset)=>{const index=start+offset;return writeFile(join(root,`documento-${String(index).padStart(4,'0')}.txt`),index%20===0?`unicornio ${index}\n`:`Texto sintético ${index}\n`)}))
 await app.evaluate((_,path)=>{process.env.FREYALAB_TEST_FOLDER=path},root);await page.locator('.toolbar-left').getByRole('button',{name:'Abrir carpeta',exact:true}).click();await expect(page.locator('.folder-root')).toHaveAttribute('title',root);await mode().selectOption('contenido')
 await page.evaluate(()=>{
  const state={start:0,first:0,final:0,scanned:0};Reflect.set(window,'busMeasure',state)
  document.querySelector<HTMLInputElement>('.sidebar-search input')!.addEventListener('input',()=>{state.start=performance.now()},{once:true})
  window.freya.onEvent(event=>{if(event.type==='content-search'&&event.contentSearch?.files.length&&state.start){if(!state.first)state.first=performance.now();state.scanned=event.contentSearch.scanned}})
  const summary=document.querySelector('.content-search-summary')!;new MutationObserver(()=>{if(state.first&&summary.getAttribute('aria-busy')==='false')state.final=performance.now()}).observe(summary,{attributes:true})
 })
 await search().fill('unicornio');await expect(summary()).toHaveText('100 coincidencias');await expect(summary()).toHaveAttribute('aria-busy','false')
 const result=await page.evaluate(()=>Reflect.get(window,'busMeasure') as {start:number;first:number;final:number;scanned:number});expect(result.first).toBeGreaterThan(result.start);expect(result.final).toBeGreaterThan(result.first)
 const measurement={files:2000,matches:100,firstMs:result.first-result.start,finalMs:result.final-result.start,includesDebounceMs:150,platform:process.platform,arch:process.arch,node:process.version}
 await test.info().attach('bus1-2000-archivos',{body:JSON.stringify(measurement,null,2),contentType:'application/json'})
 if(process.env.FREYALAB_BUS1_EVIDENCE==='1')await writeFile('/private/tmp/freyalab-cola/bus1/measure-2000.json',JSON.stringify(measurement,null,2)+'\n')
})

for(const [normalization,value]of [['NFC','Índice'],['NFD','I\u0301ndice']]as const){
 test(`BUS-1 K: abrir CSV con acentos ${normalization} conserva una fila verdadera`,async()=>{
  const source=`id,valor\r\n001,${value}\r\n002,otro\r\n`,path=join(files,'acentos.csv');await writeFile(path,source);await openFolder();await content('indice')
  await group('acentos.csv').locator('.content-match').first().click()
  const search=page.getByRole('textbox',{name:'Buscar en tabla',exact:true});await expect(search).toHaveValue(value)
  await expect(page.getByRole('grid',{name:'Tabla de datos',exact:true}).getByRole('gridcell',{name:'Fila 1, valor',exact:true})).toHaveText(value)
  await expect(page.getByRole('status').filter({hasText:'La tabla ignora mayúsculas y distingue acentos.'})).toContainText(value)
  expect(await readFile(path,'utf8')).toBe(source);expect((await page.evaluate(()=>window.freya.documents())).find(doc=>doc.name==='acentos.csv')).toMatchObject({dirty:false,csvView:'table'})
 })
}
test('BUS-1 L: una coincidencia en comillas serializadas se selecciona en la fuente CSV con aviso',async()=>{
 const source='id,valor\r\n001,"Dijo ""mundo"" con calma"\r\n002,otro\r\n',path=join(files,'comillas.csv');await writeFile(path,source);await openFolder();await content('""mundo""')
 await group('comillas.csv').locator('.content-match').first().click()
 await expect(page.getByRole('textbox',{name:'Editor CSV como texto',exact:true})).toBeVisible();await selected('""mundo""')
 await expect(page.getByRole('status').filter({hasText:/fuente CSV/})).toBeVisible()
 expect(await readFile(path,'utf8')).toBe(source);expect((await page.evaluate(()=>window.freya.documents())).find(doc=>doc.name==='comillas.csv')).toMatchObject({dirty:false,csvView:'text',text:source})
 await page.getByRole('group',{name:'Vista del CSV',exact:true}).getByRole('button',{name:'Tabla',exact:true}).click();await page.getByRole('textbox',{name:'Buscar en tabla',exact:true}).fill('')
 const grid=page.getByRole('grid',{name:'Tabla de datos',exact:true});await grid.getByRole('gridcell',{name:'Fila 2, valor',exact:true}).dblclick();const edit=page.getByRole('textbox',{name:'Editar celda',exact:true});await edit.fill('Adición no guardada');await edit.press('Enter')
 await search().fill('');await content('""mundo""');await group('comillas.csv').locator('.content-match').first().click()
 const confirm=page.getByRole('dialog',{name:'Cambiar vista del CSV',exact:true});await expect(confirm).toBeVisible();expect(await readFile(path,'utf8')).toBe(source)
 await confirm.getByRole('button',{name:'Cancelar',exact:true}).click();expect((await page.evaluate(()=>window.freya.documents())).find(doc=>doc.name==='comillas.csv')).toMatchObject({dirty:true,csvView:'table'})
 await group('comillas.csv').locator('.content-match').first().click();await confirm.getByRole('button',{name:'Guardar y cambiar',exact:true}).click();await selected('""mundo""')
 const saved=await readFile(path,'utf8');expect(saved).toContain('002,Adición no guardada\r\n');expect(saved).toContain('001,"Dijo ""mundo"" con calma"\r\n')
 await content('valor');await group('comillas.csv').locator('.content-match').first().click();await selected('valor');await expect(page.getByRole('status').filter({hasText:/fuente CSV/})).toBeVisible();expect(await readFile(path,'utf8')).toBe(saved)
})

test('BUS-1 M: la vista CSV indexada confirma la fila antes de interpretar un recuento vacío',async()=>{
 const headers=Array.from({length:200},(_,index)=>`c${index}`).join(','),empty=','.repeat(199)+'\n',source=headers+'\n'+empty.repeat(10000)+'Índice'+empty,path=join(files,'indexado.csv');await writeFile(path,source);await openFolder();await content('indice')
 await group('indexado.csv').locator('.content-match').first().click();await expect(page.getByRole('textbox',{name:'Buscar en tabla',exact:true})).toHaveValue('Índice')
 await expect(page.getByRole('grid',{name:'Tabla de datos',exact:true}).getByRole('gridcell',{name:'Fila 10001, c0',exact:true})).toHaveText('Índice')
 await expect(page.getByRole('status').filter({hasText:'La tabla ignora mayúsculas y distingue acentos.'})).toContainText('Índice')
 expect((await page.evaluate(()=>window.freya.documents())).find(doc=>doc.name==='indexado.csv')).toMatchObject({large:true,dirty:false,csvView:'table',rowCount:10001});expect(await readFile(path,'utf8')).toBe(source)
})

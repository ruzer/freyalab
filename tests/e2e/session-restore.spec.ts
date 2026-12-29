import {test,expect,_electron as electron,type ElectronApplication,type Page} from '@playwright/test'
import electronPath from 'electron'
import {mkdtemp,writeFile,readFile,rm,mkdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {execFileSync} from 'node:child_process'
import {t} from '../../src/shared/i18n'
import {defaultSettings} from '../../src/shared/settings'
import type {SessionDocument} from '../../src/shared/session'
import {closeElectron} from './close-electron'
import {runApplicationMenu} from './application-menu'
import {openProjectRowMenu,chooseProjectAction,projectTreeRow} from './project-panel'
let app:ElectronApplication|undefined,page:Page,folder:string
const tab=(name:string)=>page.getByRole('tab',{name,exact:true})
async function launch(paths:string[]=[],language='es',probe:{pauseBackground?:boolean;pauseInitial?:boolean;deniedFile?:string}={}){
 const started=performance.now()
 const{pauseBackground=false,pauseInitial=false,deniedFile=''}=probe
 const{ELECTRON_RUN_AS_NODE:_,...env}=process.env
 let entry=resolve('out/main/index.js')
 if(pauseBackground||pauseInitial||deniedFile){
  entry=join(folder,'bootstrap.cjs')
  await writeFile(entry,`const {ipcMain}=require('electron');const handle=ipcMain.handle.bind(ipcMain);let count=0;globalThis.sessionProbe={waiting:false,release:null,waitingInitial:false,releaseInitial:null,ready:false,deniedReads:0};const denied=${JSON.stringify(deniedFile)};if(denied){const fs=require('node:fs/promises'),open=fs.open;fs.open=async(path,...args)=>{if(require('node:path').basename(String(path))===denied){globalThis.sessionProbe.deniedReads++;throw Object.assign(new Error('EACCES de prueba'),{code:'EACCES'})}return open(path,...args)};require('node:module').syncBuiltinESMExports()}ipcMain.handle=(channel,listener)=>handle(channel,async(...args)=>{if(${pauseInitial}&&channel==='freya'&&args[1]==='session:initial'){globalThis.sessionProbe.waitingInitial=true;await new Promise(resolve=>globalThis.sessionProbe.releaseInitial=resolve)}if(${pauseBackground}&&channel==='freya'&&args[1]==='session:restore'&&++count===2){globalThis.sessionProbe.waiting=true;await new Promise(resolve=>globalThis.sessionProbe.release=resolve)}const result=await listener(...args);if(channel==='freya'&&args[1]==='session:ready')globalThis.sessionProbe.ready=true;return result});void import(${JSON.stringify(pathToFileURL(resolve('out/main/index.js')).href)});`)
 }
 app=await electron.launch({chromiumSandbox:true,executablePath:process.env.FREYALAB_EXECUTABLE||electronPath as unknown as string,args:process.env.FREYALAB_EXECUTABLE?[]:[entry],env:{...env as Record<string,string>,FREYALAB_TEST:'1',FREYALAB_LANG:language,FREYALAB_USER_DATA:join(folder,'profile'),FREYALAB_TEST_OPEN:JSON.stringify(paths),FREYALAB_TEST_FOLDER:folder}})
 page=await app.firstWindow();await page.setViewportSize({width:1280,height:720});await page.waitForFunction(()=>!!window.freya);await expect(page.locator('.app-shell')).toBeVisible()
 return performance.now()-started
}
async function quit(){const owner=app;app=undefined;await closeElectron(owner,()=>owner!.evaluate(({app})=>app.quit()))}
async function stored(documents:Partial<SessionDocument>[],extra:{folder?:string;project?:string}={}){
 await mkdir(join(folder,'profile'),{recursive:true})
 const values=documents.map((document,index)=>({locked:false,mode:'split',lastUsed:index+1,...document}))
 await writeFile(join(folder,'profile','session.json'),JSON.stringify({version:1,documents:values,activePath:values[0]?.path??null,...extra}))
}
async function capture(name:string){const target=process.env.FREYALAB_SES_EVIDENCE_DIR;if(target){await mkdir(target,{recursive:true});await page.screenshot({path:join(target,name),animations:'disabled'})}}
test.beforeEach(async()=>{folder=await mkdtemp(join(tmpdir(),'freya-session-'))})
test.afterEach(async()=>{await closeElectron(app);app=undefined;await rm(folder,{recursive:true,force:true,maxRetries:5,retryDelay:200})})
test('SES1 vuelve a tres archivos, pestaña activa, cursor, desplazamiento y modo sin tocar el contenido',async()=>{
 const names=['primero.md','segundo.txt','tercero.mmd'],sources=['Primero\n'+Array.from({length:120},(_,index)=>`Línea ${index+1}`).join('\n'),'Segundo\nTexto','flowchart LR\nA --> B'],paths=names.map(name=>join(folder,name))
 for(const [index,path] of paths.entries())await writeFile(path,sources[index])
 await launch(paths)
 for(const name of names)await expect(tab(name)).toBeVisible()
 await tab(names[0]).click();await page.getByRole('button',{name:'Editar',exact:true}).click()
 const editor=page.locator('.cm-content');await editor.focus();await page.keyboard.press('ControlOrMeta+Home');await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowRight')
 await expect(page.getByRole('group',{name:'Estado del editor',exact:true})).toContainText('Lín 1, Col 5')
 await page.locator('.cm-scroller').evaluate(node=>node.scrollTop=700)
 const top=await page.locator('.cm-scroller').evaluate(node=>node.scrollTop);expect(top).toBeGreaterThan(500)
 await page.evaluate(async()=>{const api=window.freya as typeof window.freya&{sessionFlush?:()=>Promise<void>};await api.sessionFlush?.()})
 await quit();await launch()
 for(const name of names)await expect(tab(name)).toBeVisible()
 await expect(tab(names[0])).toHaveAttribute('aria-selected','true')
 await expect(page.getByRole('button',{name:'Editar',exact:true})).toHaveClass(/active/)
 await expect(page.getByRole('group',{name:'Estado del editor',exact:true})).toContainText('Lín 1, Col 5')
 await expect.poll(()=>page.locator('.cm-scroller').evaluate(node=>node.scrollTop)).toBeGreaterThan(500)
 for(const [index,path] of paths.entries())expect(await readFile(path,'utf8')).toBe(sources[index])
})

test('SES1 restaura CSV Texto y lectura sin volver editable el documento',async()=>{
 const text=join(folder,'datos.csv'),reading=join(folder,'lectura.md');await writeFile(text,'ID,Nombre\r\n001,Ana\r\n');await writeFile(reading,'# Lectura\nFuente intacta')
 await stored([{path:text,view:'text',mode:'edit',selection:{anchor:3,head:3}},{path:reading,locked:true,mode:'preview'}])
 await launch();await expect(tab('datos.csv')).toHaveAttribute('aria-selected','true')
 await expect(page.getByRole('group',{name:'Vista del CSV',exact:true}).getByRole('button',{name:'Texto',exact:true})).toHaveAttribute('aria-pressed','true')
 await expect(page.getByRole('group',{name:'Estado del editor',exact:true})).toContainText('CSV Texto')
 await tab('lectura.md').click();await expect(page.locator('.reading-status')).toBeVisible();await expect(page.locator('.cm-content')).toHaveCount(0)
 expect((await page.evaluate(()=>window.freya.documents())).find(document=>document.name==='lectura.md')?.locked).toBe(true)
 expect(await readFile(text,'utf8')).toBe('ID,Nombre\r\n001,Ana\r\n')
})

test('SES1 restaura el desplazamiento de la tabla y de la vista previa',async()=>{
 const csv=join(folder,'tabla.csv'),markdown=join(folder,'previa.md'),csvSource='ID,Nombre\n'+Array.from({length:800},(_,index)=>`${index},Fila ${index}`).join('\n'),markdownSource='# Lectura\n\n'+Array.from({length:120},(_,index)=>`Párrafo ${index} sin modificar.`).join('\n\n')
 await writeFile(csv,csvSource);await writeFile(markdown,markdownSource);await stored([{path:csv,view:'table',mode:'edit',scroll:{top:900,left:0}},{path:markdown,mode:'preview',previewScroll:.6}])
 await launch();await expect(tab('tabla.csv')).toHaveAttribute('aria-selected','true')
 const table=page.getByRole('grid',{name:'Tabla de datos',exact:true});await expect.poll(()=>table.evaluate(node=>node.scrollTop)).toBeGreaterThan(800)
 await tab('previa.md').click();const preview=page.getByRole('document',{name:'Vista previa del documento',exact:true});await expect(preview.locator('h1')).toHaveText('Lectura')
 await expect.poll(()=>preview.evaluate(node=>node.scrollTop/Math.max(1,node.scrollHeight-node.clientHeight))).toBeCloseTo(.6,1)
 expect(await readFile(csv,'utf8')).toBe(csvSource);expect(await readFile(markdown,'utf8')).toBe(markdownSource)
})

test('SES1 vuelve a guardar posiciones tras restaurar usando solo los campos permitidos',async()=>{
 const path=join(folder,'otra-vez.md');await writeFile(path,'Texto original');await stored([{path,mode:'edit',selection:{anchor:0,head:0}}])
 await launch();await expect(tab('otra-vez.md')).toBeVisible();await page.locator('.cm-content').focus();await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowRight')
 await expect(page.getByRole('group',{name:'Estado del editor',exact:true})).toContainText('Lín 1, Col 3')
 await expect.poll(async()=>JSON.parse(await readFile(join(folder,'profile','session.json'),'utf8')).documents[0].selection?.head).toBe(2)
 await expect(page.locator('.toast').filter({hasText:'No se pudo guardar la sesión'})).toHaveCount(0)
 expect(await readFile(path,'utf8')).toBe('Texto original')
})

test('SES1 las aperturas restantes no cambian la pestaña ni el foco de quien ya trabaja',async()=>{
 const paths=['activa.md','fondo.txt','ultima.md'].map(name=>join(folder,name));for(const path of paths)await writeFile(path,'Texto intacto')
 await stored(paths.map(path=>({path})));await launch([], 'es',{pauseBackground:true})
 await expect.poll(()=>app!.evaluate(()=>(globalThis as unknown as {sessionProbe:{waiting:boolean}}).sessionProbe.waiting)).toBe(true)
 await expect(tab('activa.md')).toHaveAttribute('aria-selected','true')
 const search=page.getByRole('textbox',{name:'Buscar archivo',exact:true});await search.focus();await search.pressSequentially('manual')
 await app!.evaluate(()=>(globalThis as unknown as {sessionProbe:{release:()=>void}}).sessionProbe.release())
 await expect.poll(()=>app!.evaluate(()=>(globalThis as unknown as {sessionProbe:{ready:boolean}}).sessionProbe.ready)).toBe(true)
 await expect(tab('ultima.md')).toBeVisible();await expect(tab('activa.md')).toHaveAttribute('aria-selected','true');await expect(search).toBeFocused();await expect(search).toHaveValue('manual')
})

test('SES1 no activa una pestaña si la persona ya usó la app antes de recibir el plan',async()=>{
 const path=join(folder,'guardada.md');await writeFile(path,'Texto intacto');await stored([{path,mode:'edit'}]);await launch([],'es',{pauseInitial:true})
 await expect.poll(()=>app!.evaluate(()=>(globalThis as unknown as {sessionProbe:{waitingInitial:boolean}}).sessionProbe.waitingInitial)).toBe(true)
 const search=page.getByRole('textbox',{name:'Buscar archivo',exact:true});await search.focus();await search.pressSequentially('manual')
 await app!.evaluate(()=>(globalThis as unknown as {sessionProbe:{releaseInitial:()=>void}}).sessionProbe.releaseInitial())
 await expect.poll(()=>app!.evaluate(()=>(globalThis as unknown as {sessionProbe:{ready:boolean}}).sessionProbe.ready)).toBe(true)
 await expect(tab('guardada.md')).toBeVisible();await expect(tab('guardada.md')).toHaveAttribute('aria-selected','false');await expect(search).toBeFocused();await expect(search).toHaveValue('manual')
 expect(await readFile(path,'utf8')).toBe('Texto intacto')
})

test('SES1 agrupa los archivos ausentes en un único aviso con sus nombres',async()=>{
 const path=join(folder,'presente.txt');await writeFile(path,'CANARIO_DE_CONTENIDO_PRIVADO')
 await stored([{path},{path:join(folder,'borrado.md')},{path:join(folder,'movido.txt')}])
 await launch();await expect(tab('presente.txt')).toBeVisible()
 const notice=page.getByRole('status',{name:'Restauración de sesión',exact:true});await expect(notice).toContainText('No se encontraron 2 archivos');await expect(notice).toContainText('borrado.md');await expect(notice).toContainText('movido.txt');await expect(notice).toHaveCount(1)
 await runApplicationMenu(app!,'view.theme.light');await capture('archivos-ausentes-1280x720.png')
 await page.evaluate(()=>window.freya.sessionFlush())
 expect(await readFile(join(folder,'profile','session.json'),'utf8')).not.toContain('CANARIO_DE_CONTENIDO_PRIVADO')
})

test('SES1 cuenta por separado dos archivos ausentes que se llaman igual',async()=>{
 await stored([{path:join(folder,'uno','apuntes.md')},{path:join(folder,'dos','apuntes.md')}]);await launch()
 const notice=page.getByRole('status',{name:'Restauración de sesión',exact:true});await expect(notice).toBeVisible()
 expect(await notice.locator('li').allTextContents()).toEqual(['apuntes.md','apuntes.md'])
 await expect(notice).toContainText('No se encontraron 2 archivos')
})

test('SES1 continúa con los demás archivos si una apertura rechaza el permiso',async()=>{
 const denied=join(folder,'sin-permiso.md'),present=join(folder,'accesible.txt'),source='Archivo privado intacto'
 await writeFile(denied,source);await writeFile(present,'Archivo accesible');await stored([{path:denied},{path:present}])
 // El fallo EACCES se inyecta en fs.open antes de importar main: funciona también
 // en Windows y no necesita cambiar permisos reales ni añadir un hook a la app.
 await launch([],'es',{deniedFile:'sin-permiso.md'})
 await expect.poll(()=>app!.evaluate(()=>(globalThis as unknown as {sessionProbe:{deniedReads:number}}).sessionProbe.deniedReads)).toBeGreaterThan(0)
 await expect(tab('accesible.txt')).toHaveAttribute('aria-selected','true');await expect(tab('sin-permiso.md')).toHaveCount(0)
 const notice=page.getByRole('status',{name:'Restauración de sesión',exact:true});await expect(notice).toHaveCount(1);await expect(notice).toContainText('sin-permiso.md');await expect(notice).not.toContainText('EACCES')
 expect(await readFile(denied,'utf8')).toBe(source)
})

for(const locale of ['es','en','en-XA'] as const)test(`SES1 el ajuste es accesible con teclado [${locale}]`,async()=>{
 await launch([],locale);await runApplicationMenu(app!,'app.settings')
 const checkbox=page.getByRole('checkbox',{name:t('settings.reopenLast',{},locale),exact:true});await expect(checkbox).toBeChecked();await checkbox.focus();await checkbox.press('Space');await expect(checkbox).not.toBeChecked()
 await expect.poll(()=>page.evaluate(()=>window.freya.settings()).then(value=>value.values.reabrirUltimo)).toBe(false)
 await checkbox.press('Space');await expect(checkbox).toBeChecked();await expect(checkbox).toBeInViewport()
 if(locale==='es')await capture('ajuste-1280x720.png')
})

test('SES1 borrar recientes elimina la sesión hasta la próxima acción sobre un documento',async()=>{
 const path=join(folder,'actual.md');await writeFile(path,'Texto original');await launch([path]);await expect(tab('actual.md')).toBeVisible()
 await expect.poll(async()=>{try{return JSON.parse(await readFile(join(folder,'profile','session.json'),'utf8')).documents.length}catch{return 0}}).toBe(1)
 await app!.evaluate(({dialog})=>{dialog.showMessageBox=async()=>({response:0,checkboxChecked:false})})
 await runApplicationMenu(app!,'app.settings');await page.getByRole('dialog',{name:'Ajustes',exact:true}).getByRole('tab',{name:'Archivos',exact:true}).click()
 await page.getByRole('button',{name:'Borrar lista de archivos recientes y sesión',exact:true}).click();await expect(page.getByRole('dialog',{name:'Ajustes',exact:true})).toContainText('Lista de archivos recientes y sesión borradas.')
 await page.getByRole('button',{name:'Cerrar',exact:true}).click();await page.evaluate(()=>window.freya.sessionFlush())
 await expect(readFile(join(folder,'profile','session.json'),'utf8')).rejects.toMatchObject({code:'ENOENT'})
 await page.getByRole('button',{name:'Editar',exact:true}).click();await page.locator('.cm-content').focus();await page.keyboard.press('ArrowRight')
 await expect.poll(async()=>{try{return JSON.parse(await readFile(join(folder,'profile','session.json'),'utf8')).documents.length}catch{return 0}}).toBe(1)
 expect(await readFile(path,'utf8')).toBe('Texto original')
})

test('SES1 el menú Archivo ofrece reabrir una cerrada sin atajo y muestra la opción habilitada',async()=>{
 const path=join(folder,'cerrada.txt');await writeFile(path,'Texto intacto');await launch([path]);await expect(tab('cerrada.txt')).toBeVisible();await runApplicationMenu(app!,'file.close')
 await expect.poll(()=>app!.evaluate(({Menu})=>Menu.getApplicationMenu()?.getMenuItemById('file.reopenClosed')?.enabled)).toBe(true)
 expect(await app!.evaluate(({Menu})=>Menu.getApplicationMenu()?.getMenuItemById('file.reopenClosed')?.accelerator??null)).toBeNull()
 const target=process.env.FREYALAB_SES_EVIDENCE_DIR,tool=process.env.FREYALAB_SES_CAPTURE_APP
 if(target&&tool&&process.platform==='darwin'){
  await mkdir(target,{recursive:true});await runApplicationMenu(app!,'view.theme.light')
  const bounds=await app!.evaluate(({BrowserWindow})=>{const win=BrowserWindow.getAllWindows()[0];win.setContentSize(1280,720);win.show();win.focus();return{...win.getContentBounds(),pid:process.pid}});await page.screenshot()
  await app!.evaluate(({Menu,BrowserWindow},label)=>{const menu=Menu.getApplicationMenu()?.items.find(item=>item.label===label)?.submenu;if(!menu)throw new Error('No se encontró el menú Archivo');(globalThis as unknown as {sessionCaptureMenu:Electron.Menu}).sessionCaptureMenu=menu;menu.popup({window:BrowserWindow.getAllWindows()[0],x:150,y:45})},t('menu.file',{},'es'))
  await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  try{execFileSync(tool,[bounds.pid,bounds.x,bounds.y,bounds.width,bounds.height].map(value=>String(Math.round(value))).concat(join(target,'menu-archivo-1280x720.png')))}finally{await app!.evaluate(()=>{const state=globalThis as unknown as {sessionCaptureMenu?:Electron.Menu};state.sessionCaptureMenu?.closePopup();delete state.sessionCaptureMenu})}
 }
})

test('SES1 el ajuste apagado no lee ni reescribe la sesión y el inicio ofrece Abrir último',async()=>{
 const path=join(folder,'ultimo.txt');await writeFile(path,'Fuente intacta');await stored([{path}])
 const bytes=await readFile(join(folder,'profile','session.json'),'utf8');await writeFile(join(folder,'profile','settings.json'),JSON.stringify({...defaultSettings(),reabrirUltimo:false}))
 await launch();await expect(tab('ultimo.txt')).toHaveCount(0);await expect(page.locator('.welcome')).toBeVisible()
 await runApplicationMenu(app!,'app.settings');await expect(page.getByRole('checkbox',{name:'Reabrir lo último al iniciar',exact:true})).not.toBeChecked();await page.getByRole('button',{name:'Cerrar',exact:true}).click()
 await page.evaluate(path=>window.freya.openPaths([path]),path);await expect(tab('ultimo.txt')).toBeVisible();await page.evaluate(()=>window.freya.sessionFlush());expect(await readFile(join(folder,'profile','session.json'),'utf8')).toBe(bytes)
 await runApplicationMenu(app!,'file.close');await expect(page.getByRole('button',{name:'Abrir último',exact:true})).toBeVisible();await page.getByRole('button',{name:'Abrir último',exact:true}).click();await expect(tab('ultimo.txt')).toBeVisible()
})

test('SES1 una apertura desde el sistema queda activa después de restaurar la sesión',async()=>{
 const previous=join(folder,'anterior.md'),system=join(folder,'desde-sistema.txt');await writeFile(previous,'Anterior');await writeFile(system,'Desde el sistema')
 await stored([{path:previous}]);await launch([system])
 await expect(tab('anterior.md')).toBeVisible();await expect(tab('desde-sistema.txt')).toHaveAttribute('aria-selected','true');await expect(page.locator('.cm-content')).toHaveText('Desde el sistema')
})

test('SES1 conserva las veinte pestañas usadas más recientemente, en su orden',async()=>{
 const paths=Array.from({length:25},(_,index)=>join(folder,`nota-${String(index+1).padStart(2,'0')}.txt`))
 for(const path of paths)await writeFile(path,'Archivo intacto')
 await launch(paths);await expect.poll(()=>page.evaluate(()=>window.freya.documents()).then(values=>values.length)).toBe(25)
 await tab('nota-01.txt').click();await expect(tab('nota-01.txt')).toHaveAttribute('aria-selected','true')
 await expect.poll(async()=>{try{return JSON.parse(await readFile(join(folder,'profile','session.json'),'utf8')).documents.length}catch{return 0}}).toBe(20)
 await quit();await launch();await expect.poll(()=>page.evaluate(()=>window.freya.documents()).then(values=>values.length)).toBe(20)
 await expect(tab('nota-01.txt')).toHaveAttribute('aria-selected','true');await expect(tab('nota-02.txt')).toHaveCount(0)
 const names=await page.locator('.tabs [role="tab"]').allTextContents();expect(names.map(name=>name.trim())).toEqual(['nota-01.txt',...Array.from({length:19},(_,index)=>`nota-${String(index+7).padStart(2,'0')}.txt`)])
})

test('SES1 Archivo y el menú de pestaña reabren hasta las diez últimas cerradas',async()=>{
 const paths=Array.from({length:12},(_,index)=>join(folder,`cerrada-${index+1}.txt`));for(const path of paths)await writeFile(path,'Documento intacto')
 await launch(paths);await expect.poll(()=>page.evaluate(()=>window.freya.documents()).then(values=>values.length)).toBe(12)
 for(let remaining=12;remaining>0;remaining--){await runApplicationMenu(app!,'file.close');await expect.poll(()=>page.evaluate(()=>window.freya.documents()).then(values=>values.length)).toBe(remaining-1)}
 await runApplicationMenu(app!,'file.reopenClosed');await expect.poll(()=>page.evaluate(()=>window.freya.documents()).then(values=>values.length)).toBe(1)
 const current=page.locator('.tabs [role="tab"][aria-selected="true"]');await current.press('Shift+F10')
 await page.getByRole('menuitem',{name:'Reabrir pestaña cerrada',exact:true}).press('Enter');await expect.poll(()=>page.evaluate(()=>window.freya.documents()).then(values=>values.length)).toBe(2)
 for(let count=3;count<=10;count++){await runApplicationMenu(app!,'file.reopenClosed');await expect.poll(()=>page.evaluate(()=>window.freya.documents()).then(values=>values.length)).toBe(count)}
 await expect.poll(()=>app!.evaluate(({Menu})=>Menu.getApplicationMenu()?.getMenuItemById('file.reopenClosed')?.enabled)).toBe(false)
})

test('SES1 vuelve a la carpeta y al proyecto con la fuente protegida',async()=>{
 const path=join(folder,'fuente.csv');await writeFile(path,'ID,Valor\n001,10\n')
 await launch();await runApplicationMenu(app!,'file.openFolder');await expect(page.locator('.folder-root')).toBeVisible()
 await page.evaluate(async path=>{
  await window.freya.projectPickFolder();await window.freya.projectCreate('Curso',false)
  const project=(await window.freya.projectState()).project!,draft=await window.freya.projectPickSource(path)
  if(!draft)throw new Error('Falta el borrador de la fuente')
  const {encoding,delimiter,header,eol}=draft.format;await window.freya.projectRegisterSource(project.id,draft.id,{encoding,delimiter,header,eol},crypto.randomUUID())
 },path)
 await chooseProjectAction(await openProjectRowMenu(projectTreeRow(page,'fuente.csv')),'dialog.open.button')
 await expect(tab('fuente.csv')).toBeVisible();await expect.poll(()=>page.evaluate(()=>window.freya.documents()).then(values=>values.find(value=>value.name==='fuente.csv')?.projectSource)).toBe('protected')
 await page.evaluate(()=>window.freya.sessionFlush());await quit();await launch()
 await expect(page.getByRole('tab',{name:'Proyecto',exact:true})).toBeVisible();await expect(tab('fuente.csv')).toBeVisible()
 expect((await page.evaluate(()=>window.freya.documents())).find(value=>value.name==='fuente.csv')).toMatchObject({readonly:true,projectSource:'protected'})
 expect(await readFile(path,'utf8')).toBe('ID,Valor\n001,10\n')
})

for(const damaged of ['corrupta','futura'] as const)test(`SES1 ignora una sesión ${damaged} sin avisos técnicos`,async()=>{
 await mkdir(join(folder,'profile'),{recursive:true});const path=join(folder,'profile','session.json'),bytes=damaged==='corrupta'?'{no es json':JSON.stringify({version:999,documents:[],activePath:null,feature:'FUTURA'})
 await writeFile(path,bytes);await launch();await expect(page.locator('.welcome')).toBeVisible();await expect(page.locator('.toast.error')).toHaveCount(0)
 await page.evaluate(()=>window.freya.sessionFlush());if(damaged==='futura')expect(await readFile(path,'utf8')).toBe(bytes)
})

for(const [name,source,offset,column] of [['corto','Texto',999,6],['Unicode','🧪abc',1,1],['vacío','',999,1]] as const)test(`SES1 limita el cursor a un límite válido del archivo ${name}`,async()=>{
 const path=join(folder,'posicion.md');await writeFile(path,source);await stored([{path,mode:'edit',selection:{anchor:offset,head:offset}}]);await launch();await expect(tab('posicion.md')).toBeVisible()
 await expect(page.getByRole('group',{name:'Estado del editor',exact:true})).toContainText(`Lín 1, Col ${column}`)
 expect(await readFile(path,'utf8')).toBe(source)
})

test('SES1 una muestra permanece de solo lectura al restaurarse',async()=>{
 const path=join(folder,'muestra.txt');await writeFile(path,'Muestra intacta');await stored([{path,mode:'edit',readonly:true}]);await launch();await expect(tab('muestra.txt')).toBeVisible()
 await expect(page.locator('.cm-content')).toHaveAttribute('contenteditable','false');expect((await page.evaluate(()=>window.freya.documents()))[0].readonly).toBe(true)
 expect(await readFile(path,'utf8')).toBe('Muestra intacta')
})

test('SES1 un cierre brusco conserva una sesión válida sin copiar contenido',async()=>{
 const path=join(folder,'persistente.txt'),text='CONTENIDO_QUE_NO_DEBE_GUARDAR_LA_SESION';await writeFile(path,text);await launch([path]);await expect(tab('persistente.txt')).toBeVisible()
 await expect.poll(async()=>{try{return JSON.parse(await readFile(join(folder,'profile','session.json'),'utf8')).documents.length}catch{return 0}}).toBe(1)
 await app!.evaluate(({app})=>app.exit(99)).catch(()=>{});await app!.close().catch(()=>{});app=undefined
 const metadata=await readFile(join(folder,'profile','session.json'),'utf8');expect(metadata).not.toContain(text);expect(JSON.parse(metadata)).toMatchObject({version:1,documents:[{mode:'edit'}]})
 await launch();await expect(tab('persistente.txt')).toBeVisible();expect(await readFile(path,'utf8')).toBe(text)
})

test('SES1 el trabajo pendiente sigue accesible con pestañas restauradas y conserva el original',async()=>{
 const path=join(folder,'original.md');await writeFile(path,'# Original');await stored([{path,mode:'edit'}]);await mkdir(join(folder,'profile','recovery'))
 await writeFile(join(folder,'profile','recovery',crypto.randomUUID()+'.json'),JSON.stringify({version:1,info:{kind:'markdown',name:'original.md',path},savedAt:'2026-12-28T12:00:00.000Z',snapshot:{text:'# Borrador pendiente',format:{encoding:'utf8',bom:false}}}))
 await launch();await expect(tab('original.md')).toBeVisible()
 const [original]=await page.evaluate(()=>window.freya.documents())
 const recovery=page.locator('.session-recovery');await expect(recovery.locator('summary')).toHaveText('Trabajo por recuperar');await recovery.locator('summary').press('Enter');await page.keyboard.press('Tab')
 const recover=recovery.getByRole('button',{name:/^Recuperar original\.md/});await expect(recover).toBeFocused();await recover.press('Enter')
 await expect(page.locator('.cm-content')).toHaveText('# Borrador pendiente');expect(await readFile(path,'utf8')).toBe('# Original')
 const documents=await page.evaluate(()=>window.freya.documents());expect(documents).toHaveLength(2)
 expect(documents.find(document=>document.id===original.id)).toMatchObject({path:original.path,dirty:false,text:'# Original'})
 expect(documents.filter(document=>document.path===original.path)).toHaveLength(1)
 expect(documents.find(document=>document.id!==original.id)).toMatchObject({path:null,dirty:true,text:'# Borrador pendiente'})
 expect(await readFile(join(folder,'profile','session.json'),'utf8')).not.toContain('Borrador pendiente')
})

for(const count of [0,20])test(`SES1 mide el arranque con ${count} pestañas sin trabajo oculto`,async()=>{
 const paths=Array.from({length:count},(_,index)=>join(folder,`medida-${index+1}.txt`));for(const path of paths)await writeFile(path,Array.from({length:150},(_,index)=>`Línea ${index}`).join('\n'))
 await stored(paths.map(path=>({path,mode:'edit'})))
 const started=performance.now(),windowMs=await launch()
 if(count)await expect(tab('medida-1.txt')).toHaveAttribute('aria-selected','true');else await expect(page.locator('.welcome')).toBeVisible()
 const activeMs=performance.now()-started
 await expect.poll(()=>page.evaluate(()=>window.freya.documents()).then(values=>values.length)).toBe(count)
 const allMs=performance.now()-started,result={platform:process.platform,arch:process.arch,count,windowMs:Math.round(windowMs),activeMs:Math.round(activeMs),allMs:Math.round(allMs)}
 console.log('SES1 arranque',JSON.stringify(result));await test.info().attach(`arranque-${count}`,{body:Buffer.from(JSON.stringify(result)),contentType:'application/json'})
})

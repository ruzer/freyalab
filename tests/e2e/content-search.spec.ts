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

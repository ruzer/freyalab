import {test,expect,_electron as electron,type ElectronApplication,type Page} from '@playwright/test'
import electronPath from 'electron'
import {mkdtemp,writeFile,readFile,readdir,rm,mkdir} from 'node:fs/promises'
import {join,resolve,basename,dirname,extname} from 'node:path'
import {tmpdir} from 'node:os'
import {closeElectron} from './close-electron'
import {runApplicationMenu} from './application-menu'
import {t} from '../../src/shared/i18n'
import {createHash} from 'node:crypto'

let app:ElectronApplication,page:Page,directory:string,id:string,path:string
const original='# Captura\n\n',image=resolve('tests/fixtures/fal1/captura.png')
const content=()=>page.locator('.cm-content').filter({visible:true})
const source=()=>page.evaluate(async id=>(await window.freya.documents()).find(doc=>doc.id===id)?.text,id)
const assetFolder=()=>join(dirname(path),basename(path,extname(path))+'.assets')
const assets=()=>readdir(assetFolder()).catch((error:NodeJS.ErrnoException)=>{if(error.code==='ENOENT')return[];throw error})
test.beforeEach(async()=>{
 directory=await mkdtemp(join(tmpdir(),'freya-fal1-image-'));path=join(directory,'captura.md');await writeFile(path,original)
 await launch()
})
async function launch(language='es'){
 const {ELECTRON_RUN_AS_NODE:_,...env}=process.env
 app=await electron.launch({chromiumSandbox:true,executablePath:process.env.FREYALAB_EXECUTABLE||electronPath as unknown as string,args:process.env.FREYALAB_EXECUTABLE?[]:[resolve('out/main/index.js')],env:{...env as Record<string,string>,FREYALAB_TEST:'1',FREYALAB_LANG:language,FREYALAB_USER_DATA:join(directory,'profile-'+language)}})
 page=await app.firstWindow();await page.waitForFunction(()=>!!window.freya);await page.setViewportSize({width:1280,height:720})
 const [doc]=await page.evaluate(path=>window.freya.openPaths([path]),path);id=doc.id;await expect(content()).toBeVisible()
}
test.afterEach(async()=>{await closeElectron(app);await rm(directory,{recursive:true,force:true,maxRetries:5,retryDelay:200})})
async function end(){await content().focus();await page.keyboard.press('ControlOrMeta+End')}
async function pasteImage(text?:string){
 const bytes=Array.from(await readFile(image));return content().evaluate((node,{bytes,text})=>{
  const data=new DataTransfer();data.items.add(new File([new Uint8Array(bytes)],'captura.png',{type:'image/png'}));if(text!==undefined)data.setData('text/plain',text)
  const event=new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true,composed:true});node.dispatchEvent(event);return event.defaultPrevented
 },{bytes,text})
}
async function dropFile(file:string|string[]){
 // setInputFiles proporciona un File real de disco que webUtils.getPathForFile reconoce.
 await page.evaluate(()=>{const input=document.createElement('input');input.type='file';input.multiple=true;input.id='fal1-drop-file';input.hidden=true;document.body.append(input)})
 await page.locator('#fal1-drop-file').setInputFiles(file)
 return content().evaluate(async node=>{
  const input=document.querySelector<HTMLInputElement>('#fal1-drop-file')!,data=new DataTransfer();for(const file of input.files!)data.items.add(file);const box=node.getBoundingClientRect()
  // Esperar la lectura nativa hace visible una inserción tardía de CodeMirror.
  const read=FileReader.prototype.readAsText,reads:Promise<void>[]=[];let bubbled=false
  const observed=()=>{bubbled=true};window.addEventListener('drop',observed)
  FileReader.prototype.readAsText=function(...args:Parameters<FileReader['readAsText']>){reads.push(new Promise(resolve=>this.addEventListener('loadend',()=>resolve(),{once:true})));return read.apply(this,args)}
  try{
   const event=new DragEvent('drop',{dataTransfer:data,bubbles:true,cancelable:true,clientX:box.left+40,clientY:box.top+15});node.dispatchEvent(event)
   await Promise.all(reads);await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))
   return{prevented:event.defaultPrevented,bubbled,textReads:reads.length}
  }finally{FileReader.prototype.readAsText=read;window.removeEventListener('drop',observed);input.remove()}
 })
}

test('FAL-1: pegar PNG crea el activo exacto, deja el cursor en alt y deshace en un paso',async()=>{
 await end();await pasteImage();await expect.poll(source).toMatch(/!\[\]\(captura\.assets\/imagen-\d{4}-\d{2}-\d{2}-\d{6}(?:-\d+)?\.png\)/)
 const files=await assets();expect(files).toHaveLength(1);expect(await readFile(join(directory,'captura.assets',files[0]))).toEqual(await readFile(image))
 await expect(page.locator('.markdown-body img')).toBeVisible();expect(await page.locator('.markdown-body img').evaluate((node:HTMLImageElement)=>({complete:node.complete,width:node.naturalWidth}))).toEqual({complete:true,width:320})
 expect(await page.evaluate(()=>{const selection=getSelection(),node=document.querySelector('.cm-content');if(!selection?.anchorNode||!node)return false;const range=document.createRange();range.selectNodeContents(node);range.setEnd(selection.anchorNode,selection.anchorOffset);return range.toString().endsWith('![')})).toBe(true)
 if(process.env.FREYALAB_FAL1_EVIDENCE==='1'){
  const output='/private/tmp/freyalab-fal1-audit/images-after';await mkdir(output,{recursive:true})
  await page.emulateMedia({reducedMotion:'reduce'})
  for(const theme of ['light','dark']){
   await page.getByLabel('Tema',{exact:true}).selectOption(theme)
   await expect.poll(()=>page.evaluate(()=>document.documentElement.classList.contains('dark'))).toBe(theme==='dark')
   await expect(page.locator('.preview .render-progress')).toHaveCount(0)
   await page.screenshot({path:join(output,`imagen-${theme}-1280x720.png`),animations:'disabled'})
  }
 }
 expect(await readFile(path,'utf8')).toBe(original)
 await page.keyboard.press('ControlOrMeta+Z');await expect.poll(source).toBe(original);expect(await assets()).toEqual(files)
})

test('FAL-1: soltar una imagen real la inserta; soltar un documento conserva la apertura',async()=>{
 await dropFile(image)
 await test.info().attach('drop-observado',{body:Buffer.from(JSON.stringify({source:await source(),assets:await assets(),notices:await page.locator('.toast').allTextContents()})),contentType:'application/json'})
 await expect.poll(source).toContain('![](');expect(await assets()).toHaveLength(1)
 const other=join(directory,'otro.md');await writeFile(other,'# Otro documento\n');await dropFile(other)
 await expect.poll(()=>page.evaluate(()=>window.freya.documents())).toEqual(expect.arrayContaining([expect.objectContaining({name:'otro.md',text:'# Otro documento\n'})]))
 expect(await readFile(path,'utf8')).toBe(original)
})

test('FAL-1 revisión: soltar un Markdown abierto no inserta su contenido en el editor',async()=>{
 const observed=await dropFile(path)
 expect(observed).toMatchObject({prevented:true,bubbled:true})
 expect(await source()).toBe(original)
 await expect(content()).toHaveText(original.trim())
 expect(await readFile(path,'utf8')).toBe(original)
 expect(await page.evaluate(()=>window.freya.documents())).toEqual([expect.objectContaining({id,text:original})])
})

test('FAL-1 revisión: dos SVG no pegan texto y explican que se insertan de una en una',async()=>{
 const files=[join(directory,'primera.svg'),join(directory,'segunda.svg')]
 await Promise.all(files.map((file,index)=>writeFile(file,`<svg xmlns="http://www.w3.org/2000/svg"><text>${index+1}</text></svg>`)))
 for(const language of ['es','en','en-XA'] as const){
  if(language==='en-XA'){await closeElectron(app);await launch(language)}
  else await page.evaluate(language=>window.freya.setLanguage(language),language)
  expect(await dropFile(files)).toMatchObject({prevented:true,bubbled:true})
  await expect(page.getByRole('status').filter({hasText:t('image.insert.oneAtATime',{},language)})).toBeVisible()
  expect(await source()).toBe(original);expect(await assets()).toEqual([])
  expect(await page.evaluate(()=>window.freya.documents())).toEqual([expect.objectContaining({id,text:original})])
 }
 expect(await readFile(path,'utf8')).toBe(original)
})

test('FAL-1 revisión: un SVG real con DOCTYPE se conserva y aparece en la vista previa',async()=>{
 const file=join(directory,'con-doctype.svg'),svg='<?xml version="1.0"?>\n<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">\n<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect width="40" height="20" fill="blue"/></svg>'
 await writeFile(file,svg);await dropFile(file)
 await expect.poll(assets).toHaveLength(1)
 const [name]=await assets();expect(await readFile(join(assetFolder(),name),'utf8')).toBe(svg)
 const preview=page.locator('.markdown-body img');await expect(preview).toBeVisible()
 await expect.poll(()=>preview.evaluate((node:HTMLImageElement)=>({width:node.naturalWidth,height:node.naturalHeight}))).toEqual({width:40,height:20})
 expect(await readFile(path,'utf8')).toBe(original)
})

test('FAL-1: Privacidad explica las actualizaciones ya disponibles',async()=>{
 await runApplicationMenu(app,'app.settings');const dialog=page.getByRole('dialog',{name:'Ajustes',exact:true});await dialog.getByRole('tab',{name:'Privacidad',exact:true}).click()
 await expect(dialog).toContainText('FreyaLab solo consulta si hay una versión nueva cuando lo pides o si activas «Buscar al iniciar», que viene desactivado. No envía tus documentos.')
 await expect(dialog).not.toContainText('estará disponible en una próxima entrega')
})


test('FAL-1: documento sin guardar avisa y el portapapeles con texto conserva su prioridad',async()=>{
 await end();await pasteImage('Texto del portapapeles');await expect.poll(source).toBe(original+'Texto del portapapeles');expect(await assets()).toEqual([])
 await runApplicationMenu(app,'file.newMarkdown')
 await expect.poll(()=>page.evaluate(()=>window.freya.documents())).toEqual(expect.arrayContaining([expect.objectContaining({path:null,kind:'markdown'})]))
 await expect(page.getByRole('tab',{name:'Sin título.md',exact:true})).toHaveAttribute('aria-selected','true')
 const fresh=(await page.evaluate(()=>window.freya.documents())).find(doc=>!doc.path)!;id=fresh.id
 await expect(content()).toBeVisible();await pasteImage()
 await expect(page.getByRole('status').filter({hasText:'Guarda el documento para poder insertar imágenes'})).toBeVisible()
 expect(await assets()).toEqual([])
})

test('FAL-1: dos pegados en el mismo segundo no sobrescriben ninguna imagen',async()=>{
 await app.evaluate(()=>{
  const Base=Date,fixed=new Base('2026-12-25T12:34:56Z').getTime()
  class FixedDate extends Base{constructor(value?:string|number){super(value??fixed)}static now(){return fixed}}
  globalThis.Date=FixedDate as unknown as DateConstructor
 })
 for(let i=0;i<2;i++){await end();await pasteImage();await expect.poll(assets).toHaveLength(i+1)}
 const files=await assets();expect(new Set(files).size).toBe(2)
 const stems=files.map(name=>/^(imagen-\d{4}-\d{2}-\d{2}-\d{6})(?:-\d+)?\.png$/.exec(name)?.[1]);expect(stems.every(Boolean)).toBe(true);expect(new Set(stems).size).toBe(1)
 for(const name of files)expect(await readFile(join(assetFolder(),name))).toEqual(await readFile(image))
 await expect(page.locator('.markdown-body img')).toHaveCount(2)
 expect(await readFile(path,'utf8')).toBe(original)
})

test('FAL-1: composición en curso bloquea el pegado y la caída de imagen',async()=>{
 await end();await content().evaluate(node=>node.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true,data:'ñ'})))
 expect(await pasteImage()).toBe(true);await dropFile(image)
 await content().evaluate(node=>node.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:'ñ'})))
 await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
 expect(await source()).toBe(original);expect(await assets()).toEqual([])
})

test('FAL-1: modo lectura no inserta imágenes ni crea activos',async()=>{
 await runApplicationMenu(app,'view.reading');await expect(page.locator('.reading-banner')).toBeVisible();await expect(content()).toHaveCount(0)
 const bytes=Array.from(await readFile(image));await page.locator('.preview article').evaluate((node,bytes)=>{
  const data=new DataTransfer();data.items.add(new File([new Uint8Array(bytes)],'captura.png',{type:'image/png'}));node.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}))
 },bytes)
 expect(await source()).toBe(original);expect(await assets()).toEqual([]);expect(await readFile(path,'utf8')).toBe(original)
})

test('FAL-1: muestra Markdown de solo lectura no inserta ni copia imágenes',{tag:'@perf'},async()=>{
 path=join(directory,'grande.md');await writeFile(path,'# Grande\n'+'x'.repeat(10*1024*1024))
 const hash=createHash('sha256').update(await readFile(path)).digest('hex'),[doc]=await page.evaluate(path=>window.freya.openPaths([path]),path);id=doc.id
 expect(doc.readonly).toBe(true);await expect(content()).toHaveAttribute('contenteditable','false')
 const before=await source();await pasteImage();await dropFile(image)
 expect(await source()).toBe(before);expect(await assets()).toEqual([]);expect(createHash('sha256').update(await readFile(path)).digest('hex')).toBe(hash)
})

test('FAL-1: la inserción y su deshacer conservan Unicode y CRLF',async()=>{
 const input='# ñ🐕\r\n\r\n';path=join(directory,'windows.md');await writeFile(path,input)
 const [doc]=await page.evaluate(path=>window.freya.openPaths([path]),path);id=doc.id;await end();await pasteImage();await expect.poll(assets).toHaveLength(1)
 expect(await source()).toMatch(/^# ñ🐕\r\n\r\n!\[\]\(windows\.assets\//)
 await page.keyboard.press('ControlOrMeta+Z');await expect.poll(source).toBe(input);expect(await readFile(path,'utf8')).toBe(input)
})

test('FAL-1: Privacidad está traducida al inglés y al en-XA generado',async()=>{
 await page.evaluate(()=>window.freya.setLanguage('en'));await expect(page.locator('html')).toHaveAttribute('lang','en')
 await runApplicationMenu(app,'app.settings');let dialog=page.getByRole('dialog',{name:'Settings',exact:true});await dialog.getByRole('tab',{name:'Privacy',exact:true}).click()
 await expect(dialog).toContainText('FreyaLab only checks whether a new version is available when you ask or enable “Check at startup”, which is off by default. It does not send your documents.')
 await closeElectron(app);await launch('en-XA');await expect(page.locator('html')).toHaveAttribute('lang','en-XA')
 await runApplicationMenu(app,'app.settings');dialog=page.getByRole('dialog',{name:t('settings.title',{},'en-XA'),exact:true});await dialog.getByRole('tab',{name:t('settings.section.privacy',{},'en-XA'),exact:true}).click()
 await expect(dialog).toContainText(t('settings.privacy.updates',{},'en-XA'))
})

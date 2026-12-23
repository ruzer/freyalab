import {test,expect,_electron as electron,type ElectronApplication,type Page} from '@playwright/test'
import electronPath from 'electron'
import {mkdtemp,mkdir,writeFile,readFile,readdir,rm,copyFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {closeElectron} from './close-electron'

let app:ElectronApplication,page:Page,directory:string,serial:number
const article=()=>page.locator('.preview article')
const tags='# Formato de apuntes\n\nuno<br>dos · <kbd>Ctrl</kbd> · <mark>destacado</mark> · H<sub>2</sub>O · x<sup>2</sup> · <ins>añadido</ins> · <u>subrayado</u> · H~2~O\n\n<img src="local.png" alt="Imagen local" title="Imagen pequeña" width="120" height="40">\n\n$$x^2$$\n\nDentro de una frase $$y^2$$ sigue en línea.\n\n- [ ] Revisar <mark>la tarea</mark>\n'
const notices='# Avisos de GitHub\n\n> [!NOTE]\n> Información que conviene recordar.\n\n> [!TIP]\n> Una forma más sencilla de hacerlo.\n\n> [!IMPORTANT]\n> Este paso es necesario.\n\n> [!WARNING]\n> Revisa los datos antes de continuar.\n\n> [!CAUTION]\n> Esta acción requiere cuidado.\n'

test.beforeEach(async()=>{
 serial=0;directory=await mkdtemp(join(tmpdir(),'freya-mdr1-'));await mkdir(join(directory,'exports'))
 await writeFile(join(directory,'local.png'),Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jzuQAAAAASUVORK5CYII=','base64'))
 const {ELECTRON_RUN_AS_NODE:_,...env}=process.env
 app=await electron.launch({chromiumSandbox:true,executablePath:process.env.FREYALAB_EXECUTABLE||electronPath as unknown as string,args:process.env.FREYALAB_EXECUTABLE?[]:[resolve('out/main/index.js')],env:{...env as Record<string,string>,FREYALAB_TEST:'1',FREYALAB_USER_DATA:join(directory,'profile'),FREYALAB_TEST_EXPORT_DIR:join(directory,'exports')}})
 page=await app.firstWindow();await page.waitForFunction(()=>!!window.freya);await page.setViewportSize({width:1280,height:720})
})
test.afterEach(async()=>{await closeElectron(app);await rm(directory,{recursive:true,force:true,maxRetries:5,retryDelay:200})})
async function open(text:string){
 const path=join(directory,`apuntes-${++serial}.md`);await writeFile(path,text)
 const [doc]=await page.evaluate(path=>window.freya.openPaths([path]),path)
 await expect(article()).not.toBeEmpty();await expect(page.locator('.preview .render-progress')).toHaveCount(0)
 return{path,id:doc.id,text}
}
async function intact(doc:{path:string;id:string;text:string}){
 expect(await readFile(doc.path,'utf8')).toBe(doc.text)
 const current=await page.evaluate(async id=>(await window.freya.documents()).find(doc=>doc.id===id),doc.id)
 expect(current?.text).toBe(doc.text);expect(current?.dirty).toBe(false)
}
async function exportFile(extension:'html'|'pdf'){
 const filename=`apuntes-${serial}.${extension}`
 await page.getByRole('button',{name:'Exportar',exact:true}).click()
 await page.getByRole('button',{name:extension==='html'?'HTML autónomo':'Documento PDF',exact:true}).click()
 await expect.poll(()=>readdir(join(directory,'exports'))).toContain(filename)
 return join(directory,'exports',filename)
}
async function pdfText(path:string){
 const {getDocument}=await import('pdfjs-dist/legacy/build/pdf.mjs')
 const loading=getDocument({data:new Uint8Array(await readFile(path)),useSystemFonts:true})
 try{
  const pdf=await loading.promise,parts:string[]=[]
  for(let index=1;index<=pdf.numPages;index++)parts.push((await(await pdf.getPage(index)).getTextContent()).items.map(item=>'str'in item?item.str:'').join(' '))
  return parts.join(' ')
 }finally{await loading.destroy()}
}
async function capture(name:string,theme:string){
 if(process.env.FREYALAB_MDR1_EVIDENCE==='1'){
  await page.getByRole('button',{name:'Vista previa',exact:true}).click()
  await expect(page.locator('.editor-pane:visible')).toHaveCount(0)
  await mkdir(resolve('docs/evidence/mdr1'),{recursive:true})
  await page.screenshot({path:resolve(`docs/evidence/mdr1/${name}-${theme}-1280x720.png`),animations:'disabled'})
 }
}

for(const theme of ['light','dark'])test(`MDR-1: etiquetas, fórmulas e imagen en vista previa, HTML y PDF (${theme})`,async()=>{
 await page.getByLabel('Tema',{exact:true}).selectOption(theme)
 if(theme==='dark')await expect(page.locator('html')).toHaveClass(/dark/)
 else await expect(page.locator('html')).not.toHaveClass(/dark/)
 const doc=await open(tags)
 await expect(article().locator('p').filter({hasText:'uno'})).toContainText('uno dos')
 await expect(article().locator('br')).toHaveCount(1)
 for(const [tag,text] of [['kbd','Ctrl'],['mark','destacado'],['sub','2'],['sup','2'],['ins','añadido'],['u','subrayado'],['del','2']])await expect(article().locator(tag).filter({hasText:text}).first()).toBeVisible()
 const image=article().getByRole('img',{name:'Imagen local',exact:true})
 await expect(image).toHaveAttribute('src',/^data:image\//);await expect(image).toHaveAttribute('width','120');await expect(image).toHaveAttribute('height','40')
 await expect.poll(()=>image.evaluate(node=>[node.getBoundingClientRect().width,node.getBoundingClientRect().height])).toEqual([120,40])
 await expect(article().locator('.katex-display')).toHaveCount(1)
 await expect(article().locator('p').filter({hasText:'Dentro de una frase'}).locator('.katex')).toHaveCount(1)
 await capture('etiquetas-vista-previa',theme)
 const html=await readFile(await exportFile('html'),'utf8')
 for(const tag of ['br','kbd','mark','sub','sup','ins','u','del'])expect(html).toMatch(new RegExp(`<${tag}(?:\\s|>)`))
 expect(html).toContain('width="120"');expect(html).not.toMatch(/src="(?:local\.png|https?:)/)
 const pdfPath=await exportFile('pdf'),text=await pdfText(pdfPath)
 for(const value of ['uno','dos','Ctrl','destacado','añadido','subrayado','Revisar'])expect(text).toContain(value)
 expect(text).not.toMatch(/<br>|<mark>|<sub>/)
 await test.info().attach(`etiquetas-${theme}.pdf`,{path:pdfPath,contentType:'application/pdf'})
 if(process.env.FREYALAB_MDR1_EVIDENCE==='1')await copyFile(pdfPath,resolve(`docs/evidence/mdr1/etiquetas-${theme}.pdf`))
 await intact(doc)
})

for(const theme of ['light','dark'])test(`MDR-1: cinco avisos con título, contraste y PDF (${theme})`,async()=>{
 await page.getByLabel('Tema',{exact:true}).selectOption(theme)
 if(theme==='dark')await expect(page.locator('html')).toHaveClass(/dark/)
 else await expect(page.locator('html')).not.toHaveClass(/dark/)
 const doc=await open(notices)
 for(const title of ['Nota','Consejo','Importante','Advertencia','Precaución'])await expect(article().locator('strong').filter({hasText:new RegExp(`^${title}$`)})).toBeVisible()
 await expect(article()).not.toContainText('[!')
 const ratios=await article().locator('blockquote strong').evaluateAll(nodes=>nodes.map(node=>{
  const rgb=(color:string)=>color.match(/[\d.]+/g)!.slice(0,3).map(Number).map(value=>{value/=255;return value<=.04045?value/12.92:((value+.055)/1.055)**2.4})
  const luminance=(color:string)=>{const [r,g,b]=rgb(color);return .2126*r+.7152*g+.0722*b}
  let ancestor:Element|null=node,background='rgb(255, 255, 255)'
  while(ancestor){const color=getComputedStyle(ancestor).backgroundColor;if(color!=='rgba(0, 0, 0, 0)'&&color!=='transparent'){background=color;break}ancestor=ancestor.parentElement}
  const a=luminance(getComputedStyle(node).color),b=luminance(background)
  return{title:node.textContent,ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)}
 }))
 expect(ratios).toHaveLength(5);for(const value of ratios)expect(value.ratio,JSON.stringify(value)).toBeGreaterThanOrEqual(4.5)
 await test.info().attach(`contraste-${theme}`,{body:JSON.stringify(ratios),contentType:'application/json'})
 await capture('avisos-vista-previa',theme)
 const html=await readFile(await exportFile('html'),'utf8');expect(html).not.toContain('[!NOTE]');expect(html).toContain('Precaución')
 const pdfPath=await exportFile('pdf'),text=await pdfText(pdfPath)
 for(const title of ['Nota','Consejo','Importante','Advertencia','Precaución'])expect(text).toContain(title)
 expect(text).not.toContain('[!')
 await test.info().attach(`avisos-${theme}.pdf`,{path:pdfPath,contentType:'application/pdf'})
 if(process.env.FREYALAB_MDR1_EVIDENCE==='1')await copyFile(pdfPath,resolve(`docs/evidence/mdr1/avisos-${theme}.pdf`))
 await intact(doc)
})

test('MDR-1: tareas y líneas conservan su posición entre etiquetas y avisos',async()=>{
 const text='# Principio\r\n\r\nuno<br>dos\r\n\r\n> [!NOTE]\r\n> Un <kbd>dato</kbd>.\r\n\r\n- [ ] Revisar <mark>esta tarea</mark>\r\n\r\n'+Array.from({length:60},(_,index)=>`## Tema ${index}\r\n\r\nTexto <sup>2</sup>.\r\n`).join('\r\n')
 const doc=await open(text),checkbox=article().getByRole('checkbox')
 await expect(checkbox).toHaveCount(1);await expect(checkbox.locator('..')).toHaveAttribute('data-line','8')
 await checkbox.click();await expect.poll(()=>page.evaluate(async id=>(await window.freya.documents()).find(doc=>doc.id===id)?.text,doc.id)).toBe(text.replace('- [ ]','- [x]'))
 expect(await readFile(doc.path,'utf8')).toBe(text)
 await expect(page.locator('.cm-lineNumbers')).toBeVisible()
 await page.locator('.cm-scroller').evaluate(node=>{node.scrollTop=node.scrollHeight*.6;node.dispatchEvent(new Event('scroll'))})
 await expect.poll(()=>page.locator('.preview').evaluate(node=>node.scrollTop)).toBeGreaterThan(0)
})

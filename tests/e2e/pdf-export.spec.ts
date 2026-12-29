import {test,expect,_electron as electron,type ElectronApplication,type Page} from '@playwright/test'
import electronPath from 'electron'
import {mkdtemp,mkdir,writeFile,readFile,readdir,rm,unlink,copyFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve,basename,extname} from 'node:path'
import {closeElectron} from './close-electron'
import {runApplicationMenu} from './application-menu'

let app:ElectronApplication,page:Page,folder:string
test.beforeEach(async()=>{
 folder=await mkdtemp(join(tmpdir(),'freya-pdf1-'));await mkdir(join(folder,'exports'))
 const {ELECTRON_RUN_AS_NODE:_,...env}=process.env
 app=await electron.launch({chromiumSandbox:true,executablePath:process.env.FREYALAB_EXECUTABLE||electronPath as unknown as string,args:process.env.FREYALAB_EXECUTABLE?[]:[process.env.FREYALAB_PDF1_TEST_ENTRY??resolve('out/main/index.js')],env:{...env as Record<string,string>,FREYALAB_TEST:'1',FREYALAB_USER_DATA:join(folder,'profile'),FREYALAB_TEST_EXPORT_DIR:join(folder,'exports')}})
 page=await app.firstWindow();await page.waitForFunction(()=>!!window.freya);await page.setViewportSize({width:1280,height:720})
})
test.afterEach(async()=>{await closeElectron(app);await rm(folder,{recursive:true,force:true,maxRetries:5,retryDelay:200})})
async function open(name:string,text:string){
 const path=join(folder,name);await writeFile(path,text);const [doc]=await page.evaluate(path=>window.freya.openPaths([path]),path)
 await expect(page.locator('.cm-content')).toBeVisible();return{path,doc}
}
async function exported(name:string){const path=join(folder,'exports',basename(name,extname(name))+'.pdf');await expect.poll(()=>readdir(join(folder,'exports'))).toContain(basename(path));return path}
async function pdfFacts(path:string){
 const {getDocument,OPS}=await import('pdfjs-dist/legacy/build/pdf.mjs'),loading=getDocument({data:new Uint8Array(await readFile(path)),useSystemFonts:true})
 try{
  const pdf=await loading.promise,pages=[]
  for(let n=1;n<=pdf.numPages;n++){
   const page=await pdf.getPage(n),content=await page.getTextContent(),ops=await page.getOperatorList()
   pages.push({text:content.items.map(item=>'str'in item?item.str:'').join(' ').replace(/\s+/g,' '),items:content.items.flatMap(item=>'str'in item?[{text:item.str,x:item.transform[4],y:item.transform[5],height:item.height,font:item.fontName}]:[]),images:ops.fnArray.filter(op=>op===OPS.paintImageXObject||op===OPS.paintInlineImageXObject).length,links:(await page.getAnnotations()).filter(link=>link.subtype==='Link').map(link=>({url:link.url as string|undefined,dest:link.dest as unknown})),lang:content.lang,width:page.view[2],height:page.view[3],structured:!!await page.getStructTree()})
  }
  const markInfo=await pdf.getMarkInfo()
  return{pageCount:pdf.numPages,metadata:(await pdf.getMetadata()).info as {Title?:string},outline:await pdf.getOutline(),markInfo:markInfo instanceof Map?Object.fromEntries(markInfo):markInfo,pages,bytes:(await readFile(path)).byteLength}
 }finally{await loading.destroy()}
}
async function keep(name:string,path:string,facts:Awaited<ReturnType<typeof pdfFacts>>){
 await test.info().attach(name,{body:JSON.stringify(facts,null,2),contentType:'application/json'})
 const output=process.env.FREYALAB_PDF1_CAPTURE_ROOT
 if(output){await mkdir(output,{recursive:true});await copyFile(path,join(output,name+'.pdf'));await writeFile(join(output,name+'.json'),JSON.stringify(facts,null,2))}
}
test('PDF-1: CJK en títulos, párrafos y código usa la fuente local sin depender del sistema',async()=>{
 const source='# 中文标题\n\n**漢字段落** y 한글본문.\n\n`中文代码 漢字程式 한글코드`\n', {path}=await open('cjk.md',source)
 await expect(page.locator('.preview article')).toContainText('漢字')
 await page.getByRole('button',{name:'Exportar',exact:true}).click();await page.getByRole('button',{name:'Documento PDF',exact:true}).click()
 const output=await exported('cjk.md'),facts=await pdfFacts(output),bytes=await readFile(output)
 await keep('cjk-fuente-local',output,facts)
 expect(facts.pageCount).toBe(1)
 const text=facts.pages.map(page=>page.text).join(' ').normalize('NFKC').replace(/\s/g,'')
 for(const value of ['中文标题','漢字段落','한글본문','中文代码','漢字程式','한글코드'])expect(text).toContain(value)
 expect(bytes.includes(Buffer.from('NotoSansCJKsc-Regular'))).toBe(true)
 const names=[...bytes.toString('latin1').matchAll(/\/(?:BaseFont|FontName)\s*\/([^\s<>]+)/g)].map(match=>match[1].replace(/^[A-Z]{6}\+/,''))
 expect(names.length).toBeGreaterThan(0)
 expect(names.filter(name=>!/^(?:Inter|JetBrainsMono|NotoSansCJKsc|Arial|LiberationSans)/.test(name))).toEqual([])
 expect(await readFile(path,'utf8')).toBe(source)
})
const tallDiagram='flowchart TD\n'+Array.from({length:13},(_,i)=>` N${i+1}[Paso ${String(i+1).padStart(2,'0')}] --> N${i+2}[Paso ${String(i+2).padStart(2,'0')}]`).join('\n')
const wideTable='| '+Array.from({length:14},(_,i)=>`Columna${i+1}`).join(' | ')+' |\n| '+Array(14).fill('---').join(' | ')+' |\n'+Array.from({length:8},()=>`| ${Array.from({length:14},(_,i)=>'Valor'+String(i+1).padStart(2,'0')).join(' | ')} |`).join('\n')

test('PDF-1 A: texto ofrece solo PDF por barra y menú, conserva literal y cambios sin guardar',async()=>{
 const longLine='LARGO_'+ 'X'.repeat(300)+'_FINAL',original='  # Literal\r\n<x> & fin\r\n\túltima línea\r\n'+longLine+'\r\n',draft=original+'SIN GUARDAR'
 const {path,doc}=await open('literal.txt',original)
 await page.locator('.cm-content').focus();await page.keyboard.press('ControlOrMeta+End');await page.keyboard.insertText('SIN GUARDAR')
 await expect.poll(()=>page.evaluate(async id=>(await window.freya.documents()).find(doc=>doc.id===id)?.text,doc.id)).toBe(draft)
 const button=page.getByRole('button',{name:'Exportar',exact:true});await expect(button).toBeEnabled();await button.click()
 await expect(page.getByRole('button',{name:'Documento PDF',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'HTML autónomo',exact:true})).toHaveCount(0)
 await expect(page.getByRole('button',{name:'Documento Word',exact:true})).toHaveCount(0)
 await page.getByRole('button',{name:'Documento PDF',exact:true}).click();const output=await exported('literal.txt')
 const {getDocument}=await import('pdfjs-dist/legacy/build/pdf.mjs'),loading=getDocument({data:new Uint8Array(await readFile(output)),useSystemFonts:true})
 try{
  const pdf=await loading.promise,content=await(await pdf.getPage(1)).getTextContent(),items=content.items.flatMap(item=>'str'in item?[item]:[]),text=items.map(item=>item.str).join(' ').replace(/\s+/g,' ')
  expect(text).toContain('# Literal');expect(text).toContain('<x> & fin');expect(text).toContain('SIN GUARDAR');expect(text.replace(/\s/g,'')).toContain(longLine)
  expect(items.filter(item=>item.str.includes('XXXXX')).length).toBeGreaterThan(1);expect(Object.values(content.styles).some(style=>style.fontFamily==='monospace')).toBe(true)
  expect(((await pdf.getMetadata()).info as {Title?:string}).Title).toBe('literal')
 }finally{await loading.destroy()}
 await app.evaluate(({Menu})=>{const menu=Menu.getApplicationMenu()?.getMenuItemById('file.exports');if(!menu?.enabled)throw new Error('Exportar no habilitado');if(menu.submenu?.items.map(item=>item.id).join(',')!=='export.pdf')throw new Error('Texto ofrece otros formatos')})
 await unlink(output);await runApplicationMenu(app,'export.pdf');await exported('literal.txt')
 expect(await readFile(path,'utf8')).toBe(original);expect((await page.evaluate(()=>window.freya.documents())).find(value=>value.id===doc.id)).toMatchObject({dirty:true,text:draft})
})

for(const scenario of [
 {name:'imagen',file:'imagen.md',text:'![Imagen alta de prueba](alta.png)\n',image:true},
 {name:'diagrama-md',file:'diagrama.md',text:'```mermaid\n'+tallDiagram+'\n```\n',diagram:true},
 {name:'diagrama-mmd',file:'diagrama.mmd',text:tallDiagram,diagram:true},
 {name:'tabla',file:'tabla.md',text:wideTable,table:true},
])test(`PDF-1 A geometría: ${scenario.name} completo en una página sin fragmentos`,async()=>{
 await copyFile(resolve('tests/fixtures/pdf1/alta-400x1800.png'),join(folder,'alta.png'))
 const {path,doc}=await open(scenario.file,scenario.text)
 if(scenario.image)await expect(page.locator('.preview img')).toBeVisible()
 if(scenario.diagram)await expect(page.locator(scenario.file.endsWith('.mmd')?'.diagram-svg svg':'.mermaid-render svg')).toBeVisible()
 if(scenario.table)await expect(page.locator('.preview th')).toHaveCount(14)
 await page.getByRole('button',{name:'Exportar',exact:true}).click();await page.getByRole('button',{name:'Documento PDF',exact:true}).click()
 const output=await exported(scenario.file),facts=await pdfFacts(output);await keep(scenario.name,output,facts)
 expect(facts.pageCount).toBe(1)
 if(scenario.image)expect(facts.pages[0].images).toBeGreaterThan(0)
 if(scenario.diagram)for(let i=1;i<=14;i++)expect(facts.pages[0].text).toContain('Paso '+String(i).padStart(2,'0'))
 if(scenario.table)for(let i=1;i<=14;i++)expect(facts.pages[0].items.some(item=>item.text==='Valor'+String(i).padStart(2,'0'))).toBe(true)
 expect(await readFile(path,'utf8')).toBe(scenario.text);expect((await page.evaluate(()=>window.freya.documents())).find(value=>value.id===doc.id)).toMatchObject({dirty:false,text:scenario.text})
})

test('PDF-1 A: PDF real conserva título escapado, idioma, marcadores y estructura semántica',async()=>{
 const text='---\ntitle: \'Informe <uno> & "dos"\'\nlang: en-GB\n---\n\n# Primero\n\nTexto.\n\n## Segundo\n\nMás texto.\n\n### Tercero\n\nFinal.\n', {path}=await open('metadatos.md',text)
 await expect(page.locator('.preview h3')).toHaveText('Tercero')
 await page.getByRole('button',{name:'Exportar',exact:true}).click();await page.getByRole('button',{name:'Documento PDF',exact:true}).click()
 const output=await exported('metadatos.md'),facts=await pdfFacts(output);await keep('metadatos',output,facts)
 const headings=(items:NonNullable<typeof facts.outline>):string[]=>items.flatMap(item=>[item.title,...headings(item.items)])
 expect(facts.metadata.Title).toBe('Informe <uno> & "dos"');expect(headings(facts.outline??[])).toEqual(['Primero','Segundo','Tercero'])
 expect(facts.markInfo?.Marked).toBe(true);expect(facts.pages.every(page=>page.structured)).toBe(true);expect(facts.pages[0].lang).toBe('en-GB')
 expect(await readFile(path,'utf8')).toBe(text)
})
test('PDF-1 A: HTML autónomo conserva metadatos y aplica al imprimir la misma tabla ancha',async()=>{
 await open('tabla-html.md','---\ntitle: \'Tabla <segura> & "revisada"\'\nlang: en-GB\n---\n\n'+wideTable)
 await expect(page.locator('.preview th')).toHaveCount(14)
 await page.getByRole('button',{name:'Exportar',exact:true}).click();await page.getByRole('button',{name:'HTML autónomo',exact:true}).click()
 const path=join(folder,'exports','tabla-html.html');await expect.poll(()=>readdir(join(folder,'exports'))).toContain('tabla-html.html')
 const opening=app.waitForEvent('window')
 await app.evaluate(async({BrowserWindow},path)=>{const win=new BrowserWindow({show:false,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,javascript:false,partition:`pdf1-html-${Date.now()}`}});await win.loadFile(path)},path)
 const exportedPage=await opening
 try{
  await exportedPage.waitForLoadState()
  await exportedPage.emulateMedia({media:'print'})
  const sizes=await exportedPage.locator('td').first().evaluate(node=>{const style=getComputedStyle(node);return{font:style.fontSize,top:style.paddingTop,left:style.paddingLeft}})
  expect(sizes).toEqual({font:'9px',top:'3px',left:'4px'})
  await expect(exportedPage.locator('html')).toHaveAttribute('lang','en-GB');expect(await exportedPage.title()).toBe('Tabla <segura> & "revisada"')
 }finally{await exportedPage.close()}
})
test('PDF-1 A: portada, índice, pies, cabeceras repetidas, código y notas sobreviven a tema y lectura',async()=>{
 const table='| Código | Valor |\n| --- | --- |\n'+Array.from({length:75},(_,i)=>`| Fila${String(i+1).padStart(3,'0')} | Dato conservado |`).join('\n')
 const code=Array.from({length:150},(_,i)=>`CODIGO_${String(i+1).padStart(3,'0')} literal`).join('\n')
 const text='---\nportada: true\ntitle: Informe de regresión\ntoc: true\n---\n\n# Resultados\n\n😄 Ελληνικά Русский 中文. [Enlace externo](https://example.com) y nota[^1].\n\n<details><summary>Detalles</summary>\n\nDetalle desplegado en papel.\n\n</details>\n\n'+table+'\n\n## Código largo\n\n```text\n'+code+'\n```\n\n[^1]: Nota final conservada.\n'
 const {path,doc}=await open('regresiones.md',text);await expect(page.locator('.preview .report-cover')).toBeVisible()
 const outputs=[]
 for(const mode of ['light','dark','reading']){
  if(mode==='reading')await runApplicationMenu(app,'view.reading');else await page.getByLabel('Tema',{exact:true}).selectOption(mode)
  await page.getByRole('button',{name:'Exportar',exact:true}).click();await page.getByRole('button',{name:'Documento PDF',exact:true}).click()
  const output=await exported('regresiones.md');await page.waitForFunction(()=>document.querySelector('.export-button')?.getAttribute('aria-busy')==='false')
  const facts=await pdfFacts(output);await keep('regresiones-'+mode,output,facts);outputs.push(facts)
 }
 const first=outputs[0],all=first.pages.map(page=>page.text).join(' ')
 expect(first.pageCount).toBeGreaterThan(3);expect(first.pages[0].text).toContain('Informe de regresión');expect(first.pages[0].text).not.toMatch(/\d+\s*\/\s*\d+/)
 for(let i=1;i<first.pageCount;i++)expect(first.pages[i].text).toMatch(new RegExp(`${i+1}\\s*/\\s*${first.pageCount}`))
 expect(all).toContain('Detalle desplegado en papel.');expect(all).toContain('Nota final conservada.');expect(all).toContain('😄');expect(all).toContain('Ελληνικά');expect(all).toContain('Русский')
 // La extracción PDF puede usar radicales CJK de compatibilidad y separar sus glifos.
 expect(all.normalize('NFKC').replace(/\s/g,'')).toContain('中文')
 const links=first.pages.flatMap(page=>page.links)
 // La política heredada elimina href externos al sanear; aquí se acreditan índice y notas internos.
 expect(all).toContain('Enlace externo');expect(links.map(link=>link.dest).filter(Boolean).sort()).toEqual(['heading-codigo-largo','heading-resultados','user-content-fn-1','user-content-fnref-1'])
 expect(all).toContain('CODIGO_001');expect(all).toContain('CODIGO_150');expect(first.pages.filter(page=>page.text.includes('CODIGO_')).length).toBeGreaterThan(1)
 const tablePages=first.pages.filter(page=>page.text.includes('Fila'));expect(tablePages.length).toBeGreaterThan(1);for(const page of tablePages)expect(page.text).toMatch(/Código[\s\S]*Valor/)
 const layout=(facts:typeof first)=>facts.pages.map(page=>({text:page.text,images:page.images,items:page.items.map(item=>({text:item.text,x:Math.round(item.x*1000),y:Math.round(item.y*1000),height:Math.round(item.height*1000)}))}))
 expect(layout(outputs[1])).toEqual(layout(first));expect(layout(outputs[2])).toEqual(layout(first))
 expect(await readFile(path,'utf8')).toBe(text);expect((await page.evaluate(()=>window.freya.documents())).find(value=>value.id===doc.id)).toMatchObject({dirty:false,text})
})

test('PDF-1 A: mide un documento de un MB sin imponer un umbral de tiempo',async()=>{
 const bytes=1_000_000,start='Inicio de la medición.\n\n',tail='\n\nFINAL_DE_MEDICION\n',paragraph='Contenido de medicion reproducible con texto ordinario y sin recursos remotos. '.repeat(3)+'\n\n'
 const bodySize=bytes-Buffer.byteLength(start+tail),text=start+paragraph.repeat(Math.ceil(bodySize/paragraph.length)).slice(0,bodySize)+tail
 expect(Buffer.byteLength(text)).toBe(bytes)
 const {path}=await open('medicion.md',text);await expect(page.locator('.preview p').last()).toHaveText('FINAL_DE_MEDICION');await expect(page.locator('.preview .render-progress')).toHaveCount(0)
 await page.getByRole('button',{name:'Exportar',exact:true}).click();const started=performance.now();await page.getByRole('button',{name:'Documento PDF',exact:true}).click()
 await page.waitForFunction(()=>document.querySelector('.export-button')?.getAttribute('aria-busy')==='false')
 const output=await exported('medicion.md'),durationMs=performance.now()-started,data=await readFile(output),{getDocument}=await import('pdfjs-dist/legacy/build/pdf.mjs'),loading=getDocument({data:new Uint8Array(data),useSystemFonts:true})
 try{
  const pdf=await loading.promise,first=(await(await pdf.getPage(1)).getTextContent()).items.map(item=>'str'in item?item.str:'').join(' '),last=(await(await pdf.getPage(pdf.numPages)).getTextContent()).items.map(item=>'str'in item?item.str:'').join(' ')
  expect(pdf.numPages).toBeGreaterThan(1);expect(first).toContain('Inicio de la medición');expect(last).toContain('FINAL_DE_MEDICION')
  const measurement={sourceBytes:bytes,pdfBytes:data.byteLength,pages:pdf.numPages,durationMs,method:'Desde clic PDF hasta aria-busy=false y archivo publicado; incluye IPC, preparación, impresión y comprobación de publicación. Medición local sin umbral CI.'}
  await test.info().attach('medicion-pdf1',{body:JSON.stringify(measurement,null,2),contentType:'application/json'})
  if(process.env.FREYALAB_PDF1_CAPTURE_ROOT){await mkdir(process.env.FREYALAB_PDF1_CAPTURE_ROOT,{recursive:true});await writeFile(join(process.env.FREYALAB_PDF1_CAPTURE_ROOT,'medicion.json'),JSON.stringify(measurement,null,2));await copyFile(output,join(process.env.FREYALAB_PDF1_CAPTURE_ROOT,'medicion.pdf'))}
 }finally{await loading.destroy()}
 expect(await readFile(path,'utf8')).toBe(text)
})

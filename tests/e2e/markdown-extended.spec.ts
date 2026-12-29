import {test,expect,_electron as electron} from '@playwright/test'
import electronPath from 'electron'
import {mkdtemp,writeFile,readFile,readdir,rm,mkdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {zipFiles} from '../docx'
import {closeElectron} from './close-electron'
const source='---\nlang: es\ntoc: true\n---\n\n[TOC]\n\n# Guía :smile:\n\n==Dato destacado== y x^2^.\n\nTérmino **preciso**\n: Definición con *formato* y :+1:.\n: Segunda definición.\n\n## Texto conservado\n\n10:30:45 :octocat: y a ^ b ^ c.\n\n`==código== :smile: ^2^`\n'
for(const theme of ['light','dark'] as const)test(`MDR2: todas las formas, exportaciones e integridad en ${theme}`,async()=>{
 test.skip(!process.env.FREYALAB_PANDOC_TEST_PATH,'Requiere Pandoc elegido para verificar el DOCX real; no se instala.')
 const directory=await mkdtemp(join(tmpdir(),'freya-mdr2-')),path=join(directory,'extendido.md'),plain=join(directory,'simple.md')
 await writeFile(path,source);await writeFile(plain,'# Documento sencillo\n\nTexto normal sin extensiones.\n')
 const {ELECTRON_RUN_AS_NODE:_,...env}=process.env
 const app=await electron.launch({chromiumSandbox:true,executablePath:electronPath as unknown as string,args:[process.env.FREYALAB_MDR2_ENTRY??resolve('out/main/index.js')],env:{...env as Record<string,string>,FREYALAB_TEST:'1',FREYALAB_USER_DATA:join(directory,'profile'),FREYALAB_TEST_EXPORT_DIR:directory,FREYALAB_TEST_PANDOC_PATH:process.env.FREYALAB_PANDOC_TEST_PATH!}})
 try{
  const page=await app.firstWindow();await page.setViewportSize({width:1280,height:720});await page.waitForFunction(()=>!!window.freya)
  const requests:string[]=[];page.on('request',request=>requests.push(request.url()))
  await page.evaluate(path=>window.freya.openPaths([path]),plain)
  await expect(page.locator('.preview article')).toContainText('Texto normal sin extensiones.')
  expect(requests.filter(url=>url.includes('gemoji-data-'))).toEqual([])
  const [doc]=await page.evaluate(path=>window.freya.openPaths([path]),path)
  await expect(page.locator('.preview article mark')).toHaveText('Dato destacado')
  await expect(page.locator('.preview article sup')).toHaveText('2')
  await expect(page.locator('.preview article dl dd')).toHaveCount(2)
  await expect(page.locator('.preview .report-toc')).toHaveCount(1)
  await expect(page.locator('.preview .report-toc a').first()).toHaveText('Guía 😄')
  await expect(page.locator('.preview #heading-guia-smile')).toHaveText('Guía 😄')
  await expect.poll(()=>requests.filter(url=>url.includes('gemoji-data-')).length).toBeGreaterThan(0)
  expect(requests.filter(url=>/^https?:/i.test(url))).toEqual([])
  await page.getByLabel('Tema',{exact:true}).selectOption(theme)
  await page.getByRole('button',{name:'Vista previa',exact:true}).click()
  await expect(page.locator('.render-progress')).toHaveCount(0)
  const evidence='/private/tmp/freyalab-cola/cola-audit/mdr2/evidence'
  if(process.env.FREYALAB_MDR2_EVIDENCE==='1'){await mkdir('docs/evidence/mdr2',{recursive:true});await page.screenshot({path:`docs/evidence/mdr2/preview-${theme}-1280x720.png`,animations:'disabled'})}
  async function exportFile(format:'docx'|'html'|'pdf'){
   await page.getByRole('button',{name:'Exportar',exact:true}).click()
   await page.getByRole('button',{name:format==='docx'?'Documento Word (DOCX)':format==='html'?'HTML autónomo':'Documento PDF',exact:true}).click()
   await expect.poll(()=>readdir(directory)).toContain(`extendido.${format}`)
   const bytes=await readFile(join(directory,`extendido.${format}`));await test.info().attach(`mdr2-${theme}-${format}`,{body:bytes,contentType:format==='pdf'?'application/pdf':format==='html'?'text/html':'application/vnd.openxmlformats-officedocument.wordprocessingml.document'})
   if(process.env.FREYALAB_MDR2_EVIDENCE==='1')await writeFile(join(evidence,`extendido-${theme}.${format}`),bytes)
   return bytes
  }
  const html=(await exportFile('html')).toString()
  expect(html).toContain('<mark>Dato destacado</mark>');expect(html).toContain('<sup>2</sup>');expect(html).toContain('<dl>');expect(html).toContain('Guía 😄')
  expect(html.match(/class="report-index report-toc"/g)).toHaveLength(1)
  const xml=zipFiles(await exportFile('docx')).get('word/document.xml')!.toString()
  expect(xml.replace(/<[^>]*>/g,'')).toContain('Término preciso');expect(xml).not.toContain('preciso****');expect(xml).toContain('<w:highlight');expect(xml).toContain('<w:vertAlign w:val="superscript"');expect(xml).toContain('Guía 😄');expect(xml.match(/<w:instrText\b[^>]*>TOC /g)).toHaveLength(1)
  const pdfBytes=await exportFile('pdf'),{getDocument}=await import('pdfjs-dist/legacy/build/pdf.mjs'),loading=getDocument({data:new Uint8Array(pdfBytes),useSystemFonts:true})
  try{const pdf=await loading.promise,parts=[];for(let i=1;i<=pdf.numPages;i++){const content=await(await pdf.getPage(i)).getTextContent();parts.push(content.items.map(item=>'str'in item?item.str:'').join(' '))}expect(parts.join(' ')).toContain('Dato destacado');expect(parts.join(' ')).toContain('Segunda definición.')}finally{await loading.destroy()}
  expect(await readFile(path,'utf8')).toBe(source)
  expect((await page.evaluate(()=>window.freya.documents())).find(item=>item.id===doc.id)).toMatchObject({text:source,dirty:false})
 }finally{await closeElectron(app);await rm(directory,{recursive:true,force:true,maxRetries:5,retryDelay:200})}
})

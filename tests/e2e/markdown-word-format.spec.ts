import {test,expect,_electron as electron} from '@playwright/test'
import electronPath from 'electron'
import {mkdtemp,writeFile,readFile,readdir,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {zipFiles} from '../docx'
import {closeElectron} from './close-electron'

test('MDR-1: Word conserva formatos combinados, referencias y texto literal sin cambiar la fuente',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'freya-mdr1-word-')),path=join(directory,'compuesto.md')
 const source='---\nbibliography: referencias.json\n---\n\n# Composiciones\n\n<sub>antes ~tachado~ después</sub>\n\n<sup>~**`a  "b"`**~</sup>\n\n<sub>\\[@doe\\] &amp;copy;</sub>\n\n<sub>[@fig:demo]</sub>\n\n![Imagen de prueba](pixel.png){#fig:demo}\n\n> [!WARNING]\n> El archivo original no cambia.\n'
 await writeFile(path,source)
 await writeFile(join(directory,'referencias.json'),JSON.stringify([{id:'doe',type:'book',title:'NO_CONVERTIR_ESTA_REFERENCIA',author:[{family:'Doefamily'}],issued:{'date-parts':[[2026]]}}]))
 await writeFile(join(directory,'pixel.png'),Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jfGQAAAAASUVORK5CYII=','base64'))
 const pandoc=process.env.FREYALAB_PANDOC_TEST_PATH
 const {ELECTRON_RUN_AS_NODE:_,...env}=process.env
 const app=await electron.launch({chromiumSandbox:true,executablePath:process.env.FREYALAB_EXECUTABLE||electronPath as unknown as string,args:process.env.FREYALAB_EXECUTABLE?[]:[resolve('out/main/index.js')],env:{...env as Record<string,string>,FREYALAB_TEST:'1',FREYALAB_USER_DATA:join(directory,'profile'),FREYALAB_TEST_EXPORT_DIR:directory,FREYALAB_TEST_PANDOC_PATH:pandoc||join(directory,'pandoc-no-configurado')}})
 try{
  const page=await app.firstWindow();await page.waitForFunction(()=>!!window.freya)
  const [doc]=await page.evaluate(path=>window.freya.openPaths([path]),path)
  await expect(page.locator('.preview article')).toContainText('antes tachado después')
  await expect(page.locator('.preview .render-progress')).toHaveCount(0)
  await page.getByRole('button',{name:'Exportar',exact:true}).click()
  const button=page.getByRole('button',{name:'Documento Word (DOCX)',exact:true})
  if(!pandoc){
   test.info().annotations.push({type:'Pandoc no configurado',description:'Se comprueba la disponibilidad y la integridad; no se atribuye un DOCX real a este entorno.'})
   await expect(button).toBeDisabled()
   await expect(page.getByRole('button',{name:'Documento PDF',exact:true})).toBeEnabled()
   expect(await readdir(directory)).not.toContain('compuesto.docx')
  }else{
   await expect(button).toBeEnabled();await button.click()
   await expect.poll(()=>readdir(directory)).toContain('compuesto.docx')
   const bytes=await readFile(join(directory,'compuesto.docx')),xml=zipFiles(bytes).get('word/document.xml')!.toString('utf8')
   await test.info().attach('composicion-word-real',{body:bytes,contentType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'})
   const paragraphs=await page.evaluate(xml=>{
    const document=new DOMParser().parseFromString(xml,'application/xml'),ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main'
    if(document.querySelector('parsererror'))throw new Error('XML Word inválido')
    return Array.from(document.getElementsByTagNameNS(ns,'p'),paragraph=>({runs:Array.from(paragraph.getElementsByTagNameNS(ns,'r'),run=>{
     const property=(name:string)=>run.getElementsByTagNameNS(ns,name)[0]
     const enabled=(name:string)=>{const item=property(name);return!!item&&!['0','false','off'].includes(item.getAttributeNS(ns,'val')??'')}
     return{text:Array.from(run.getElementsByTagNameNS(ns,'t'),node=>node.textContent??'').join(''),vertical:property('vertAlign')?.getAttributeNS(ns,'val'),strike:enabled('strike'),bold:enabled('b'),code:property('rStyle')?.getAttributeNS(ns,'val')==='VerbatimChar'}
    }).filter(run=>run.text.length>0)})).map(paragraph=>({...paragraph,text:paragraph.runs.map(run=>run.text).join('')}))
   },xml)
   const sub=paragraphs.find(p=>p.text==='antes tachado después')
   expect(sub).toBeTruthy();expect(sub!.runs.every(run=>run.vertical==='subscript')).toBe(true)
   expect(sub!.runs.some(run=>run.text==='tachado'&&run.strike)).toBe(true)
   const code=paragraphs.find(p=>p.text==='a  "b"')
   expect(code).toBeTruthy();expect(code!.runs.every(run=>run.vertical==='superscript'&&run.strike&&run.bold&&run.code)).toBe(true)
   const literal=paragraphs.find(p=>p.text==='[@doe] &copy;')
   expect(literal).toBeTruthy();expect(literal!.runs.every(run=>run.vertical==='subscript')).toBe(true)
   const reference=paragraphs.find(p=>p.text==='Figura 1')
   expect(reference).toBeTruthy();expect(reference!.runs.every(run=>run.vertical==='subscript')).toBe(true)
   expect(paragraphs.some(p=>p.runs.some(run=>run.text==='Advertencia'&&run.bold)&&p.text.endsWith('El archivo original no cambia.'))).toBe(true)
   expect(paragraphs.map(p=>p.text).join('\n')).not.toMatch(/NO_CONVERTIR_ESTA_REFERENCIA|Doefamily/)
  }
  expect(await readFile(path,'utf8')).toBe(source)
  expect((await page.evaluate(()=>window.freya.documents())).find(current=>current.id===doc.id)).toMatchObject({text:source,dirty:false})
 }finally{await closeElectron(app);await rm(directory,{recursive:true,force:true,maxRetries:5,retryDelay:200})}
})

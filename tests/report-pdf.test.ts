import {it,expect,vi,afterEach} from 'vitest'
import {mkdtemp,rm,readFile,access} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import type {Documents} from '../src/main/documents'
const captured=vi.hoisted(()=>({options:undefined as Record<string,unknown>|undefined,onPrint:()=>{},scripts:[] as string[]}))
vi.mock('electron',()=>({app:{},dialog:{},BrowserWindow:class{
 webContents={session:{webRequest:{onBeforeRequest:()=>{}},setPermissionRequestHandler:()=>{}},setWindowOpenHandler:()=>{},executeJavaScript:async(script:string)=>{captured.scripts.push(script);return true},printToPDF:async(options:Record<string,unknown>)=>{captured.options=options;captured.onPrint();return Buffer.from('%PDF-fixture')}}
 async loadURL(){}destroy(){}
}}))
import {exportDocument} from '../src/main/export'
let directory=''
afterEach(async()=>{captured.onPrint=()=>{};captured.scripts=[];delete process.env.FREYALAB_TEST;delete process.env.FREYALAB_TEST_EXPORT_DIR;if(directory)await rm(directory,{recursive:true,force:true})})
it('AC-04 · PDF Markdown numera páginas sin fecha, ruta ni título automático del navegador',async()=>{
 directory=await mkdtemp(join(tmpdir(),'freya-pdf-pages-'));process.env.FREYALAB_TEST='1';process.env.FREYALAB_TEST_EXPORT_DIR=directory
 const record={info:{id:'reporte',name:'reporte.md',kind:'markdown',path:null,readonly:false,revision:0},text:'# Reporte'}
 const docs={get:()=>record,records:new Map([['reporte',record]])} as unknown as Documents
 const result=await exportDocument(docs,'reporte',{format:'pdf',html:'<article><h1>Reporte</h1></article>'})
 expect(result).toBe(join(directory,'reporte.pdf'));expect((await readFile(result!)).toString()).toBe('%PDF-fixture')
 expect(captured.options).toMatchObject({displayHeaderFooter:false})
 const footer=captured.scripts.find(script=>script.includes('@bottom-center'))
 expect(footer).toContain('counter(page)');expect(footer).toContain('counter(pages)')
 expect(footer).not.toContain('@page:first');expect(captured.options?.footerTemplate).toBeUndefined()
})
it('AC-02 C1 / AC-04 · la portada no lleva número y el resto conserva su pie',async()=>{
 directory=await mkdtemp(join(tmpdir(),'freya-pdf-cover-'));process.env.FREYALAB_TEST='1';process.env.FREYALAB_TEST_EXPORT_DIR=directory
 const record={info:{id:'reporte',name:'reporte.md',kind:'markdown',path:null,readonly:false,revision:0},text:'---\nportada: true\ntitle: Reporte\n---\n# Resultados'}
 const docs={get:()=>record,records:new Map([['reporte',record]])} as unknown as Documents
 await exportDocument(docs,'reporte',{format:'pdf',html:'<article><section class="report-cover"><h1>Reporte</h1></section><h1>Resultados</h1></article>'})
 expect(captured.options).toMatchObject({displayHeaderFooter:false})
 const footer=captured.scripts.find(script=>script.includes('@bottom-center'))
 expect(footer).toContain('counter(page)');expect(footer).toContain('counter(pages)')
 expect(footer).toContain('@page:first');expect(footer).toContain('content:none')
})
it.each(['revision','texto','cierre'] as const)('AC-04 · no publica un PDF de Markdown si cambia %s durante la conversión',async change=>{
 directory=await mkdtemp(join(tmpdir(),'freya-pdf-race-'));process.env.FREYALAB_TEST='1';process.env.FREYALAB_TEST_EXPORT_DIR=directory
 const record={info:{id:'reporte',name:'reporte.md',kind:'markdown',path:null,readonly:false,revision:0},text:'# Reporte'},records=new Map([['reporte',record]])
 const docs={get:()=>record,records} as unknown as Documents
 captured.onPrint=()=>{if(change==='revision')record.info.revision++;else if(change==='texto')record.text='# Otro texto';else records.clear()}
 await expect(exportDocument(docs,'reporte',{format:'pdf',revision:0,html:'<article><h1>Reporte</h1></article>'})).rejects.toThrow(/cambi[oó]|changed/i)
 await expect(access(join(directory,'reporte.pdf'))).rejects.toThrow()
})

it('PDF-1: todos los PDF generan marcadores y etiquetas semánticas',async()=>{
 directory=await mkdtemp(join(tmpdir(),'freya-pdf-semantics-'));process.env.FREYALAB_TEST='1';process.env.FREYALAB_TEST_EXPORT_DIR=directory
 const record={info:{id:'reporte',name:'reporte.md',kind:'markdown',path:null,readonly:false,revision:0},text:'# Título'}
 const docs={get:()=>record,records:new Map([['reporte',record]])} as unknown as Documents
 await exportDocument(docs,'reporte',{format:'pdf',html:'<article><h1>Título</h1></article>'})
 expect(captured.options).toMatchObject({generateDocumentOutline:true,generateTaggedPDF:true})
})

it('PDF-1: el PDF de texto se prepara desde el documento actual sin interpretar marcas',async()=>{
 directory=await mkdtemp(join(tmpdir(),'freya-pdf-text-'));process.env.FREYALAB_TEST='1';process.env.FREYALAB_TEST_EXPORT_DIR=directory
 const record={info:{id:'texto',name:'nota.txt',kind:'text',path:null,readonly:false,revision:0},text:'  # Literal\n<x> & fin'}
 const docs={get:()=>record,records:new Map([['texto',record]])} as unknown as Documents
 await expect(exportDocument(docs,'texto',{format:'pdf'})).resolves.toBe(join(directory,'nota.pdf'))
 expect(captured.scripts.find(script=>script.startsWith('document.open()'))).toContain('plain-text-export')
 expect(captured.scripts.find(script=>script.startsWith('document.open()'))).toContain('&lt;x&gt; &amp; fin')
 expect(record.text).toBe('  # Literal\n<x> & fin')
})
it('PDF-1: el PDF de texto ignora HTML o SVG ajenos enviados por el renderer',async()=>{
 directory=await mkdtemp(join(tmpdir(),'freya-pdf-text-payload-'));process.env.FREYALAB_TEST='1';process.env.FREYALAB_TEST_EXPORT_DIR=directory
 const record={info:{id:'texto',name:'nota.txt',kind:'text',path:null,readonly:false,revision:0},text:'TEXTO_ACTUAL'}
 const docs={get:()=>record,records:new Map([['texto',record]])} as unknown as Documents
 await exportDocument(docs,'texto',{format:'pdf',html:'<p>AJENO</p>',svg:'<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"><text>AJENO</text></svg>'})
 const script=captured.scripts.find(script=>script.startsWith('document.open()'));expect(script).toContain('plain-text-export');expect(script).toContain('TEXTO_ACTUAL');expect(script).not.toContain('AJENO')
})
it.each(['revision','texto','cierre'] as const)('PDF-1: no publica texto si cambia %s durante la conversión',async change=>{
 directory=await mkdtemp(join(tmpdir(),'freya-pdf-text-race-'));process.env.FREYALAB_TEST='1';process.env.FREYALAB_TEST_EXPORT_DIR=directory
 const record={info:{id:'texto',name:'nota.txt',kind:'text',path:null,readonly:false,revision:0},text:'Texto original'},records=new Map([['texto',record]])
 const docs={get:()=>record,records} as unknown as Documents
 captured.onPrint=()=>{if(change==='revision')record.info.revision++;else if(change==='texto')record.text='Otro texto';else records.clear()}
 await expect(exportDocument(docs,'texto',{format:'pdf',revision:0})).rejects.toThrow(/cambi[oó]|changed/i)
 await expect(access(join(directory,'nota.pdf'))).rejects.toThrow()
})
it.each(['html','svg','png','docx','csv','tsv'] as const)('PDF-1: texto rechaza %s antes de preparar o publicar una copia',async format=>{
 directory=await mkdtemp(join(tmpdir(),'freya-pdf-text-format-'));process.env.FREYALAB_TEST='1';process.env.FREYALAB_TEST_EXPORT_DIR=directory
 const record={info:{id:'texto',name:'nota.txt',kind:'text',path:null,readonly:false,revision:0},text:'Texto original'}
 const docs={get:()=>record,records:new Map([['texto',record]])} as unknown as Documents
 await expect(exportDocument(docs,'texto',{format,html:'<p>Copia ajena</p>',svg:'<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"></svg>'})).rejects.toThrow(/operaci|operation/i)
 expect(captured.scripts).toEqual([]);await expect(access(join(directory,'nota.'+format))).rejects.toThrow();expect(record.text).toBe('Texto original')
})

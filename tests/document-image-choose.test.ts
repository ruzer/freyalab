import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import {mkdtemp,writeFile,readFile,readdir,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const state=vi.hoisted(()=>({root:'',selected:'',calls:0}))
vi.mock('electron',()=>({app:{getPath:()=>state.root},dialog:{showOpenDialog:async()=>{state.calls++;return{canceled:!state.selected,filePaths:[state.selected]}}},BrowserWindow:{getFocusedWindow:()=>undefined,getAllWindows:()=>[]}}))
vi.mock('chokidar',()=>({watch:()=>{const watcher={on:()=>watcher,close:async()=>{}};return watcher}}))
import {Documents} from '../src/main/documents'
let docs:Documents
const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==','base64')
beforeEach(async()=>{state.root=await mkdtemp(join(tmpdir(),'freya-fmt-image-'));state.selected='';state.calls=0;docs=new Documents(()=>{})})
afterEach(async()=>{await docs.shutdown();await rm(state.root,{recursive:true,force:true})})
async function open(){const path=join(state.root,'nota.md');await writeFile(path,'Salud');return{doc:await docs.open(path),path}}
it('FMT1 el selector común inserta bytes preservados con un parche y conserva el original sin guardar',async()=>{
 const {doc,path}=await open();state.selected=join(state.root,'fuente.png');await writeFile(state.selected,PNG)
 const result=await docs.chooseImage(doc.id,{revision:0,from:0,to:0})
 expect(state.calls).toBe(1);expect(result?.dirty).toBe(true);expect(result?.assets?.changes).toHaveLength(1)
 const [asset]=await readdir(join(state.root,'nota.assets'));expect((await readFile(join(state.root,'nota.assets',asset))).equals(PNG)).toBe(true)
 expect(await readFile(path,'utf8')).toBe('Salud');expect(await readFile(state.selected)).toEqual(PNG)
})
it('FMT1 cancelar el selector no cambia el documento ni crea activos',async()=>{
 const {doc}=await open();expect(await docs.chooseImage(doc.id,{revision:0,from:0,to:0})).toBeNull();expect(state.calls).toBe(1)
 expect((await readdir(state.root)).some(path=>path.endsWith('.assets'))).toBe(false)
 expect(docs.info(doc.id)).toMatchObject({text:'Salud',dirty:false,revision:0})
})
it('FMT1 sin guardar o en modo lectura rechaza antes del selector',async()=>{
 const fresh=await docs.create('markdown');await expect(docs.chooseImage(fresh.id,{revision:0,from:0,to:0})).rejects.toThrow('Guarda el documento')
 const {doc}=await open();await docs.setLocked(doc.id,true);await expect(docs.chooseImage(doc.id,{revision:0,from:0,to:0})).rejects.toThrow('modo lectura')
 expect(state.calls).toBe(0)
})
it('FMT1 MIME falso se rechaza y la revisión previa no se aplica',async()=>{
 const {doc}=await open();state.selected=join(state.root,'falsa.png');await writeFile(state.selected,'no es PNG')
 await expect(docs.chooseImage(doc.id,{revision:0,from:0,to:0})).rejects.toThrow('La imagen no es')
 expect(docs.info(doc.id)).toMatchObject({text:'Salud',dirty:false,revision:0})
 expect((await readdir(state.root)).some(path=>path.endsWith('.assets'))).toBe(false)
})

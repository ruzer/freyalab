import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import {mkdtemp,mkdir,readFile,readdir,rm,writeFile,realpath,symlink,rename,unlink,lstat} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {dirname,join} from 'node:path'

const state=vi.hoisted(()=>({folder:'',denyAssets:false,assetOpenHook:undefined as undefined|(()=>Promise<void>),assetWriteHook:undefined as undefined|((path:string)=>Promise<void>)}))
vi.mock('electron',()=>({app:{getPath:()=>state.folder},dialog:{},BrowserWindow:{getFocusedWindow:()=>undefined,getAllWindows:()=>[]}}))
vi.mock('chokidar',()=>({watch:()=>{const watcher={on:()=>watcher,close:async()=>{}};return watcher}}))
vi.mock('node:fs/promises',async original=>{
 const actual=await original<typeof import('node:fs/promises')>()
 return{...actual,open:async(...args:Parameters<typeof actual.open>)=>{
  if(state.assetOpenHook&&String(args[0]).includes('.assets/')&&String(args[1]).startsWith('wx')){const hook=state.assetOpenHook;state.assetOpenHook=undefined;await hook()}
  const handle=await actual.open(...args)
  if(!String(args[0]).includes('.assets/')||!String(args[1]).startsWith('wx'))return handle
  return new Proxy(handle,{get(target,key){
   if(key==='writeFile')return async(...values:Parameters<typeof handle.writeFile>)=>{await target.writeFile(...values);if(state.assetWriteHook){const hook=state.assetWriteHook;state.assetWriteHook=undefined;await hook(String(args[0]))}}
   const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(target):value
  }})
 },mkdir:async(...args:Parameters<typeof actual.mkdir>)=>{
  if(state.denyAssets&&String(args[0]).endsWith('.assets'))throw Object.assign(new Error('EACCES'),{code:'EACCES'})
  return actual.mkdir(...args)
 }}
})
import {Documents} from '../src/main/documents'
import {setLanguage} from '../src/shared/i18n'

const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==','base64')
let docs:Documents
beforeEach(async()=>{state.folder=await realpath(await mkdtemp(join(tmpdir(),'freya-image-insert-')));docs=new Documents(()=>{})})
afterEach(async()=>{state.denyAssets=false;state.assetOpenHook=undefined;state.assetWriteHook=undefined;await docs.shutdown();await rm(state.folder,{recursive:true,force:true});vi.useRealTimers();setLanguage('es')})
async function document(source='Antes y después',name='Guía (uno).md'){
 const path=join(state.folder,name);await mkdir(dirname(path),{recursive:true});await writeFile(path,source)
 return{path,source,document:await docs.open(path)}
}

it('inserta PNG con bytes exactos y un parche deshacible sin guardar el Markdown',async()=>{
 const {path,source,document:doc}=await document()
 const inserted=await docs.insertImage(doc.id,{revision:doc.revision,from:5,to:8,mime:'image/png',data:PNG})
 expect(inserted).toMatchObject({path,dirty:true,revision:1,assets:{copied:1,warnings:[]}})
 expect(inserted.assets!.changes).toHaveLength(1)
 const change=inserted.assets!.changes[0]
 expect(change).toMatchObject({from:5,to:8})
 expect(change.insert).toMatch(/^!\[\]\(Gu%C3%ADa%20%28uno%29\.assets\/imagen-\d{4}-\d{2}-\d{2}-\d{6}\.png\)$/)
 expect(inserted.text).toBe(`Antes${change.insert}después`)
 const [name]=await readdir(join(state.folder,'Guía (uno).assets'))
 expect(await readFile(join(state.folder,'Guía (uno).assets',name))).toEqual(PNG)
 expect(await docs.image(doc.id,change.insert.slice(4,-1))).toBe(`data:image/png;base64,${PNG.toString('base64')}`)
 expect(await readFile(path,'utf8')).toBe(source)
 expect((await docs.undo(doc.id)).text).toBe(source)
 expect(await readdir(join(state.folder,'Guía (uno).assets'))).toEqual([name])
})

it('dos inserciones en el mismo segundo crean archivos distintos sin sobrescribir',async()=>{
 vi.setSystemTime(new Date(2026,11,25,12,34,56))
 const {document:doc}=await document('','nota.md')
 const first=await docs.insertImage(doc.id,{revision:0,from:0,to:0,mime:'image/png',data:PNG})
 const other=Buffer.concat([PNG,Buffer.from([0])])
 const second=await docs.insertImage(doc.id,{revision:first.revision,from:0,to:0,mime:'image/png',data:other})
 const assets=join(state.folder,'nota.assets')
 expect((await readdir(assets)).sort()).toEqual(['imagen-2026-12-25-123456-1.png','imagen-2026-12-25-123456.png'])
 expect(await readFile(join(assets,'imagen-2026-12-25-123456.png'))).toEqual(PNG)
 expect(await readFile(join(assets,'imagen-2026-12-25-123456-1.png'))).toEqual(other)
 expect(second.text).toBe('![](nota.assets/imagen-2026-12-25-123456-1.png)![](nota.assets/imagen-2026-12-25-123456.png)')
})

it.each([
 {mime:'image/jpeg',extension:'jpg',data:Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAF//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABBQJ//8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAwEBPwF//8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAgEBPwF//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQAGPwJ//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPyF//9oADAMBAAIAAwAAABD/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oACAEDAQE/EH//xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oACAECAQE/EH//xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAE/EH//2Q==','base64')},
 {mime:'image/gif',extension:'gif',data:Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7','base64')},
 {mime:'image/webp',extension:'webp',data:Buffer.from('UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEAAUAmJaQAA3AA/v89WAAAAA==','base64')},
 {mime:'image/svg+xml',extension:'svg',data:Buffer.from('<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"><rect width="1" height="1"/></svg>')}
])('conserva bytes y extensión de $mime sin conversión',async({mime,extension,data})=>{
 const {document:doc}=await document('','nota.md')
 const inserted=await docs.insertImage(doc.id,{revision:0,from:0,to:0,mime,data})
 const [name]=await readdir(join(state.folder,'nota.assets'))
 expect(name).toMatch(new RegExp(`^imagen-.*\\.${extension}$`))
 expect(await readFile(join(state.folder,'nota.assets',name))).toEqual(data)
 expect(await docs.image(doc.id,inserted.assets!.changes[0].insert.slice(4,-1))).toBe(`data:${mime};base64,${data.toString('base64')}`)
})

it.each([
 {name:'simple',declaration:'<!DOCTYPE svg>'},
 {name:'SYSTEM',declaration:"<!DOCTYPE svg SYSTEM 'https://example.invalid/no-cargar.dtd'>"},
 {name:'PUBLIC',declaration:'<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "https://example.invalid/no-cargar.dtd">'}
])('un SVG con DOCTYPE $name conserva la declaración y los bytes sin resolver recursos',async({declaration})=>{
 const {document:doc}=await document('','nota.md'),data=Buffer.from(`<?xml version="1.0" encoding="UTF-8"?>\n${declaration}\n<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"><text>&entidadExterna;</text></svg>`)
 const fetch=vi.spyOn(globalThis,'fetch').mockRejectedValue(new Error('La inserción no debe cargar recursos remotos.'))
 try{
  const inserted=await docs.insertImage(doc.id,{revision:0,from:0,to:0,mime:'image/svg+xml',data})
  const [name]=await readdir(join(state.folder,'nota.assets'))
  expect(name).toMatch(/^imagen-.*\.svg$/)
  expect(await readFile(join(state.folder,'nota.assets',name))).toEqual(data)
  expect(await docs.image(doc.id,inserted.assets!.changes[0].insert.slice(4,-1))).toBe(`data:image/svg+xml;base64,${data.toString('base64')}`)
  expect(fetch).not.toHaveBeenCalled()
 }finally{fetch.mockRestore()}
})

it.each([
 '<!DOCTYPE html>',
 '<!DOCTYPE svg [<!ENTITY externa SYSTEM "https://example.invalid/no-cargar.ent">]>',
 '<!DOCTYPE svg [<!ENTITY local SYSTEM "file:///no-leer.ent">]>'
])('un DOCTYPE ajeno o con entidades internas no queda oculto entre comentarios: %s',async declaration=>{
 const {document:doc}=await document('texto','nota.md'),data=Buffer.from(`<!-- antes -->\n${declaration}\n<!-- después -->\n<svg xmlns="http://www.w3.org/2000/svg"/>`)
 await expect(docs.insertImage(doc.id,{revision:0,from:0,to:0,mime:'image/svg+xml',data})).rejects.toThrow('La imagen no es un PNG, JPEG, GIF, WebP o SVG válido.')
 expect(docs.info(doc.id)).toMatchObject({text:'texto',revision:0,dirty:false})
 expect(await readdir(state.folder)).toEqual(['nota.md','recents.json'])
})

it('rechaza un PNG falso aunque lleve la firma y no crea activos',async()=>{
 const {document:doc}=await document('texto','nota.md')
 await expect(docs.insertImage(doc.id,{revision:0,from:0,to:0,mime:'image/png',data:Buffer.concat([PNG.subarray(0,8),Buffer.from('no es una imagen')])})).rejects.toThrow('La imagen no es un PNG, JPEG, GIF, WebP o SVG válido.')
 expect(docs.info(doc.id)).toMatchObject({text:'texto',revision:0,dirty:false})
 expect(await readdir(state.folder)).toEqual(['nota.md','recents.json'])
})

it('un permiso denegado produce un aviso traducido y conserva el documento',async()=>{
 const {path,source,document:doc}=await document('texto','nota.md');state.denyAssets=true
 await expect(docs.insertImage(doc.id,{revision:0,from:0,to:0,mime:'image/png',data:PNG})).rejects.toThrow('No tienes permiso para guardar la imagen en la carpeta de activos.')
 expect(docs.info(doc.id)).toMatchObject({text:source,revision:0,dirty:false})
 expect(await readFile(path,'utf8')).toBe(source)
 expect(await readdir(state.folder)).toEqual(['nota.md','recents.json'])
})

it.each([
 {language:'es' as const,message:'Ya existe la carpeta «Nota.assets». Renómbrala a «nota.assets» para insertar imágenes.'},
 {language:'en' as const,message:'The folder “Nota.assets” already exists. Rename it to “nota.assets” to insert images.'}
])('una carpeta con mayúsculas distintas explica qué renombrar en $language',async({language,message})=>{
 const {path,source,document:doc}=await document('texto','nota.md'),alias=join(state.folder,'Nota.assets')
 await mkdir(alias);await writeFile(join(alias,'reserva.png'),PNG);setLanguage(language)
 await expect(docs.insertImage(doc.id,{revision:0,from:0,to:0,mime:'image/png',data:PNG})).rejects.toThrow(message)
 expect(await readdir(alias)).toEqual(['reserva.png'])
 expect(await readFile(join(alias,'reserva.png'))).toEqual(PNG)
 expect(await readFile(path,'utf8')).toBe(source)
 expect(docs.info(doc.id)).toMatchObject({text:source,revision:0,dirty:false})
})

it.skipIf(process.platform==='win32')('rechaza .assets simbólico sin escribir en su destino',async()=>{
 const {document:doc}=await document('texto','nota.md'),outside=join(state.folder,'fuera')
 await mkdir(outside);await symlink(outside,join(state.folder,'nota.assets'))
 await expect(docs.insertImage(doc.id,{revision:0,from:0,to:0,mime:'image/png',data:PNG})).rejects.toThrow('La carpeta de activos contiene un enlace simbólico.')
 expect(await readdir(outside)).toEqual([])
 expect(docs.info(doc.id)).toMatchObject({text:'texto',revision:0,dirty:false})
})

it.each([{from:1,to:1},{from:3,to:3}])('no divide Unicode ni CRLF con un rango obsoleto $from:$to',async({from,to})=>{
 const {document:doc}=await document('😀\r\nfin','nota.md')
 await expect(docs.insertImage(doc.id,{revision:0,from,to,mime:'image/png',data:PNG})).rejects.toThrow('La selección cambió. Vuelve a insertar la imagen.')
 expect(docs.info(doc.id)).toMatchObject({text:'😀\r\nfin',revision:0,dirty:false})
 expect(await readdir(state.folder)).toEqual(['nota.md','recents.json'])
})

it.skipIf(process.platform==='win32')('una sustitución de .assets durante I/O se rechaza sin imagen fuera ni parche',async()=>{
 const {document:doc}=await document('texto','nota.md'),root=join(state.folder,'nota.assets'),outside=join(state.folder,'fuera')
 await mkdir(outside)
 state.assetOpenHook=async()=>{await rename(root,join(state.folder,'anterior.assets'));await symlink(outside,root)}
 await expect(docs.insertImage(doc.id,{revision:0,from:0,to:0,mime:'image/png',data:PNG})).rejects.toThrow(/carpeta de activos/)
 expect(await readdir(outside)).toEqual([])
 expect(await readdir(join(state.folder,'anterior.assets'))).toEqual([])
 expect(docs.info(doc.id)).toMatchObject({text:'texto',revision:0,dirty:false})
})

it.skipIf(process.platform==='win32')('el directorio del documento no puede cambiar a un enlace antes de insertar',async()=>{
 const {document:doc}=await document('texto','origen/nota.md'),outside=join(state.folder,'fuera'),folder=join(state.folder,'origen')
 await mkdir(outside);await rename(folder,join(state.folder,'anterior'));await symlink(outside,folder)
 await expect(docs.insertImage(doc.id,{revision:0,from:0,to:0,mime:'image/png',data:PNG})).rejects.toThrow(/carpeta de activos/)
 expect(await readdir(outside)).toEqual([])
 expect(docs.info(doc.id)).toMatchObject({text:'texto',revision:0,dirty:false})
})

it('8 MiB exactos conservan sus bytes y un byte adicional se rechaza antes de crear activos',async()=>{
 const {document:doc}=await document('','nota.md'),data=Buffer.concat([PNG,Buffer.alloc(8*1024*1024-PNG.length)])
 await expect(docs.insertImage(doc.id,{revision:0,from:0,to:0,mime:'image/png',data:Buffer.concat([data,Buffer.from([0])])})).rejects.toThrow('La imagen supera el límite de 8 MiB.')
 expect(await readdir(state.folder)).toEqual(['nota.md','recents.json'])
 await docs.insertImage(doc.id,{revision:0,from:0,to:0,mime:'image/png',data})
 const [name]=await readdir(join(state.folder,'nota.assets'))
 const stored=await readFile(join(state.folder,'nota.assets',name))
 // Buffer.equals compara todos los bytes sin enumerar 8 millones de claves
 // como el matcher profundo, que agota el heap de 2 GiB del runner macOS.
 expect(stored.byteLength).toBe(data.byteLength)
 expect(stored.equals(data)).toBe(true)
})

it('una firma real con un MIME falso se rechaza sin crear activos',async()=>{
 const {document:doc}=await document('texto','nota.md')
 await expect(docs.insertImage(doc.id,{revision:0,from:0,to:0,mime:'image/jpeg',data:PNG})).rejects.toThrow('La imagen no es un PNG, JPEG, GIF, WebP o SVG válido.')
 expect(await readdir(state.folder)).toEqual(['nota.md','recents.json'])
})

it('sin guardar o en otro tipo de documento se avisa antes de crear activos',async()=>{
 const untitled=await docs.create('markdown')
 await expect(docs.insertImage(untitled.id,{revision:0,from:0,to:0,mime:'image/png',data:PNG})).rejects.toThrow('Guarda el documento para poder insertar imágenes')
 const {document:plain}=await document('texto','nota.txt')
 await expect(docs.insertImage(plain.id,{revision:0,from:0,to:0,mime:'image/png',data:PNG})).rejects.toThrow('Insertar imágenes está disponible en documentos Markdown.')
 expect((await readdir(state.folder)).filter(name=>name.endsWith('.assets'))).toEqual([])
})

it('solo lectura y un bloqueo previo de la cola rechazan sin archivos nuevos',async()=>{
 const {document:sample}=await document('x'.repeat(10*1024*1024+1),'muestra.md')
 expect(sample.readonly).toBe(true)
 await expect(docs.insertImage(sample.id,{revision:0,from:0,to:0,mime:'image/png',data:PNG})).rejects.toThrow('El documento es de solo lectura.')
 const {document:doc}=await document('texto','nota.md'),locking=docs.setLocked(doc.id,true),inserting=docs.insertImage(doc.id,{revision:0,from:0,to:0,mime:'image/png',data:PNG})
 await locking
 await expect(inserting).rejects.toThrow('El documento está en modo lectura.')
 expect((await readdir(state.folder)).filter(name=>name.endsWith('.assets'))).toEqual([])
 expect(docs.info(doc.id)).toMatchObject({text:'texto',revision:0,dirty:false,locked:true})
})

it('una edición anterior de la cola invalida la revisión y los rangos fuera de texto se rechazan',async()=>{
 const {document:doc}=await document('😀\r\nfin','nota.md')
 const updating=docs.update(doc.id,'😀\r\nfinal'),inserting=docs.insertImage(doc.id,{revision:0,from:4,to:7,mime:'image/png',data:PNG})
 await updating
 await expect(inserting).rejects.toThrow('El documento cambió mientras se insertaba la imagen. Vuelve a intentarlo.')
 for(const [from,to] of [[-1,0],[0,100],[5,4],[0.5,1]])await expect(docs.insertImage(doc.id,{revision:1,from,to,mime:'image/png',data:PNG})).rejects.toThrow('La selección cambió. Vuelve a insertar la imagen.')
 expect(await readdir(state.folder)).toEqual(['nota.md','recents.json'])
 const inserted=await docs.insertImage(doc.id,{revision:1,from:4,to:9,mime:'image/png',data:PNG})
 expect(inserted.text).toMatch(/^😀\r\n!\[\]\(nota\.assets\/imagen-.*\.png\)$/)
 expect(inserted.assets!.changes[0]).toMatchObject({from:4,to:9})
})

it('el texto resultante se valida antes de crear la carpeta o la imagen',async()=>{
 const {document:doc}=await document('x'.repeat(10*1024*1024),'nota.md')
 await expect(docs.insertImage(doc.id,{revision:0,from:0,to:0,mime:'image/png',data:PNG})).rejects.toThrow('El documento supera el límite de edición de 10 MiB.')
 expect(docs.info(doc.id)).toMatchObject({revision:0,dirty:false})
 expect(await readdir(state.folder)).toEqual(['nota.md','recents.json'])
})

it.skipIf(process.platform==='win32')('una sustitución del archivo durante I/O no publica el parche ni borra el reemplazo ajeno',async()=>{
 const {document:doc}=await document('texto','nota.md'),outside=join(state.folder,'fuera.png')
 await writeFile(outside,'ORIGINAL AJENO')
 let replacement=''
 state.assetWriteHook=async path=>{replacement=path;await unlink(path);await symlink(outside,path)}
 await expect(docs.insertImage(doc.id,{revision:0,from:0,to:0,mime:'image/png',data:PNG})).rejects.toThrow('La carpeta de activos contiene un enlace simbólico.')
 expect(docs.info(doc.id)).toMatchObject({text:'texto',revision:0,dirty:false})
 expect(await readFile(outside,'utf8')).toBe('ORIGINAL AJENO')
 expect((await lstat(replacement)).isSymbolicLink()).toBe(true)
})

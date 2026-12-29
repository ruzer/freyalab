import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import {mkdir,mkdtemp,open,readFile,readdir,realpath,rm,writeFile} from 'node:fs/promises'
import {basename,join} from 'node:path'
import {tmpdir} from 'node:os'
import {randomUUID} from 'node:crypto'
import type {AppEvent,TableEdit} from '../src/shared/types'
const state=vi.hoisted(()=>({folder:'',blockedRead:'',blockedReadCode:'EACCES',blockedRealpath:'',hold:undefined as undefined|{method:string;reached:boolean;until:Promise<void>},release:()=>{}}))
vi.mock('node:fs/promises',async original=>{const actual=await original<typeof import('node:fs/promises')>();return{...actual,
 readFile:async(...args:Parameters<typeof actual.readFile>)=>{if(args[0]===state.blockedRead)throw Object.assign(new Error('Lectura de recuperación rechazada'),{code:state.blockedReadCode});return actual.readFile(...args)},
 realpath:async(...args:Parameters<typeof actual.realpath>)=>{if(args[0]===state.blockedRealpath)throw Object.assign(new Error('Ruta de recuperación rechazada'),{code:'EACCES'});return actual.realpath(...args)},
}})
vi.mock('electron',()=>({app:{getPath:()=>state.folder},dialog:{},BrowserWindow:{getFocusedWindow:()=>undefined,getAllWindows:()=>[]}}))
vi.mock('chokidar',()=>({watch:()=>{const watcher={on:()=>watcher,close:async()=>{}};return watcher}}))
vi.mock('../src/main/table-client',async()=>{const {TableEngine}=await import('../src/main/table-engine');return{TableClient:class{
 engine=new TableEngine()
 async call(method:string,...args:unknown[]){
  if(state.hold?.method===method){state.hold.reached=true;await state.hold.until}
  if(method==='checkpoint')return JSON.stringify({version:1,info:args[1],savedAt:new Date().toISOString(),snapshot:await this.engine.snapshot(String(args[0]))})
  return(this.engine as unknown as Record<string,(...values:unknown[])=>unknown>)[method](...args)
 }
 stop(){}
}}})
import {Documents} from '../src/main/documents'
let docs:Documents,path:string,events:AppEvent[]
const source='ID,Edad,Carrera\n001,9, INGENIERÍA\n002,100,ingeniería\n'
const message='El documento está en modo lectura.'
beforeEach(async()=>{state.blockedRead='';state.blockedReadCode='EACCES';state.blockedRealpath='';state.folder=await realpath(await mkdtemp(join(tmpdir(),'freya-reading-')));path=join(state.folder,'datos.csv');events=[];docs=new Documents(event=>events.push(event));await writeFile(path,source)})
afterEach(async()=>{state.blockedRead='';state.blockedRealpath='';state.release();state.hold=undefined;await docs.shutdown();await rm(state.folder,{recursive:true,force:true});vi.unstubAllEnvs()})

it('LEC-1: bloquea texto, deshacer y rehacer sin perder el borrador ni su historial',async()=>{
 const file=join(state.folder,'lectura.md');await writeFile(file,'# Original\n')
 const doc=await docs.open(file);expect(doc.locked).toBe(false)
 await docs.update(doc.id,'# Borrador\n')
 const locked=await docs.setLocked(doc.id,true)
 expect(locked).toMatchObject({locked:true,readonly:false,dirty:true,text:'# Borrador\n'})
 expect(events.at(-1)).toMatchObject({type:'changed',document:{id:doc.id,locked:true}})
 for(const change of [()=>docs.update(doc.id,'No debe entrar'),()=>docs.undo(doc.id),()=>docs.undo(doc.id,true)])await expect(change()).rejects.toThrow(message)
 expect(docs.info(doc.id)).toEqual(locked);expect(await readFile(file,'utf8')).toBe('# Original\n')
 await docs.setLocked(doc.id,false)
 expect((await docs.undo(doc.id)).text).toBe('# Original\n')
 expect((await docs.undo(doc.id,true)).text).toBe('# Borrador\n')
})

const readingEdits:[string,(revision:number)=>TableEdit][]=[
 ['celda',()=>({type:'cell',rowId:'1',column:0,value:'007'})],
 ['encabezado',()=>({type:'header',index:1,name:'Años'})],
 ['insertar fila',()=>({type:'insertRow',afterId:'1'})],
 ['eliminar filas',()=>({type:'deleteRows',ids:['1']})],
 ['duplicar filas',()=>({type:'duplicateRows',ids:['1']})],
 ['insertar columna',()=>({type:'insertColumn',index:1,name:'Nueva'})],
 ['eliminar columna',()=>({type:'deleteColumn',index:1})],
 ['duplicar columna',()=>({type:'duplicateColumn',index:1})],
 ['pegar',()=>({type:'paste',rowId:'1',column:0,values:[['007','18','Ingeniería']]})],
 ['reemplazar',()=>({type:'replace',find:'INGENIERÍA',replacement:'Ingeniería',column:2})],
 ['limpiar',()=>({type:'transform',operation:'trim',rowIds:['1','2'],columns:[2]})],
 ['transformación',revision=>({type:'structure',operation:'deduplicate',columns:[2],revision,requestId:randomUUID()})],
 ['rellenar vacíos',revision=>({type:'structure',operation:'fillEmpty',columns:[1],value:'0',includeSpaces:true,revision,requestId:randomUUID()})],
 ['vaciar rango',revision=>({type:'range',operation:'clear',range:{revision,query:{offset:0,limit:10,requestId:1},top:0,bottom:1,left:1,right:1}})],
 ['rellenar hacia abajo',revision=>({type:'range',operation:'fillDown',range:{revision,query:{offset:0,limit:10,requestId:1},top:0,bottom:1,left:1,right:1}})],
 ['rellenar serie',revision=>({type:'range',operation:'series',value:'1',increment:'1',range:{revision,query:{offset:0,limit:10,requestId:1},top:0,bottom:1,left:1,right:1}})],
]
it.each(readingEdits)('LEC-1: bloquea %s en tabla sin alterar las celdas ni el archivo',async(_name,edit)=>{
 const document=await docs.open(path),locked=await docs.setLocked(document.id,true)
 await expect(docs.tableEdit(document.id,edit(document.revision))).rejects.toThrow(message)
 expect(docs.info(document.id)).toEqual(locked)
 const page=await docs.table.call('page',document.id,{offset:0,limit:10,requestId:1})
 expect(page).toMatchObject({sample:false,total:2,rows:[{id:'1',cells:['001','9',' INGENIERÍA']},{id:'2',cells:['002','100','ingeniería']}]})
 expect(await readFile(path,'utf8')).toBe(source)
})
it('LEC-1: desbloquear vuelve a permitir una edición de tabla y su deshacer',async()=>{
 const document=await docs.open(path);await docs.setLocked(document.id,true)
 await expect(docs.tableEdit(document.id,{type:'cell',rowId:'1',column:0,value:'007'})).rejects.toThrow(message)
 await docs.setLocked(document.id,false)
 expect(await docs.tableEdit(document.id,{type:'cell',rowId:'1',column:0,value:'007'})).toMatchObject({locked:false,dirty:true})
 expect((await docs.table.call('page',document.id,{offset:0,limit:10,requestId:1})).rows[0].cells[0]).toBe('007')
 await docs.undo(document.id)
 expect((await docs.table.call('page',document.id,{offset:0,limit:10,requestId:2})).rows[0].cells[0]).toBe('001')
})


it('LEC-1: el formato no elude la lectura al reinterpretar una tabla',async()=>{
 const document=await docs.open(path),locked=await docs.setLocked(document.id,true)
 await expect(docs.tableOptions(document.id,{delimiter:';',header:false})).rejects.toThrow(message)
 expect(docs.info(document.id)).toEqual(locked);expect(await readFile(path,'utf8')).toBe(source)
})
it.each(['reabrir','guardar'] as const)('LEC-1: bloquea %s con otra codificación sin modificar bytes',async operation=>{
 const file=join(state.folder,'original.txt');await writeFile(file,'Hola\r\n')
 const document=await docs.open(file),locked=await docs.setLocked(document.id,true)
 await expect(operation==='reabrir'?docs.reopenTextEncoding(document.id,'latin1'):docs.saveTextEncoding(document.id,'utf16le')).rejects.toThrow(message)
 expect(docs.info(document.id)).toEqual(locked);expect(await readFile(file,'utf8')).toBe('Hola\r\n')
})
it('LEC-1: bloquea una columna calculada antes de ejecutar o cambiar la tabla',async()=>{
 const document=await docs.open(path),locked=await docs.setLocked(document.id,true)
 const edit={type:'structure',operation:'calculate',name:'Resultado',position:1,expression:'1',columns:[],onError:'empty',revision:document.revision,requestId:'calculation'} as const
 await expect(docs.calculationApply(document.id,{...edit,columns:[]},[{rowId:'1',value:'1',invalid:[],failed:false},{rowId:'2',value:'1',invalid:[],failed:false}],new AbortController().signal)).rejects.toThrow(message)
 expect(docs.info(document.id)).toEqual(locked);expect(await readFile(path,'utf8')).toBe(source)
})
it('LEC-1: buscar una imagen no escribe activos antes de comprobar la lectura',async()=>{
 const file=join(state.folder,'lectura.md'),image=join(state.folder,'elegida.png'),source='![Imagen](perdida.png)\n'
 await writeFile(file,source);await writeFile(image,Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/F9sAAAAASUVORK5CYII=','base64'))
 vi.stubEnv('FREYALAB_TEST','1');vi.stubEnv('FREYALAB_TEST_IMAGE_PATH',image)
 const document=await docs.open(file),locked=await docs.setLocked(document.id,true),before=await readdir(state.folder)
 await expect(docs.locateImage(document.id,'perdida.png')).rejects.toThrow(message)
 expect(await readdir(state.folder)).toEqual(before);expect(docs.info(document.id)).toEqual(locked);expect(await readFile(file,'utf8')).toBe(source)
})


it.each([['lectura.md','# Hola\n'],['lectura.txt','Hola\n'],['lectura.mmd','flowchart LR\n A --> B\n'],['lectura.csv',source]])('LEC-1: apertura de sistema bloquea %s antes de publicarlo',async(name,text)=>{
 const file=join(state.folder,name);await writeFile(file,text)
 const document=await docs.open(file,undefined,true)
 expect(document).toMatchObject({locked:true,readonly:false,dirty:false})
 expect(docs.info(document.id)).toEqual(document);expect(await readFile(file,'utf8')).toBe(text)
})
it('LEC-1: ni las aperturas internas ni los documentos nuevos heredan el bloqueo del sistema',async()=>{
 expect(await docs.open(path)).toMatchObject({locked:false,readonly:false})
 for(const kind of ['markdown','text','mermaid','csv'] as const)expect(await docs.create(kind)).toMatchObject({locked:false,readonly:false})
})
it('LEC-1: una apertura repetida no altera bloqueo ni cambios pendientes',async()=>{
 const document=await docs.open(path)
 await docs.tableEdit(document.id,{type:'cell',rowId:'1',column:1,value:'18'})
 const dirty=docs.info(document.id)
 expect(await docs.open(path,undefined,true)).toEqual(dirty)
 const locked=await docs.setLocked(document.id,true)
 expect(await docs.open(path)).toEqual(locked)
 expect(docs.records.size).toBe(1)
})
it('LEC-1: cambiar entre Tabla y Texto conserva la lectura sin volver la tabla una muestra',async()=>{
 const document=await docs.open(path);await docs.setLocked(document.id,true)
 const text=await docs.setCsvView(document.id,'text')
 expect(text).toMatchObject({id:document.id,csvView:'text',locked:true,readonly:false,text:source})
 await expect(docs.update(document.id,'No debe entrar')).rejects.toThrow(message)
 expect(await docs.setCsvView(document.id,'table')).toMatchObject({id:document.id,csvView:'table',locked:true,readonly:false})
 expect((await docs.table.call('page',document.id,{offset:0,limit:10,requestId:1})).sample).toBe(false)
})
it('LEC-1: una recuperación pendiente del mismo archivo canónico abre editable',async()=>{
 const recovery=join(state.folder,'recovery');await mkdir(recovery)
 const recoveryPath=join(state.folder,'..',basename(state.folder),'datos.csv')
 expect(await realpath(recoveryPath)).toBe(await realpath(path))
 await writeFile(join(recovery,'a.json'),JSON.stringify({version:1,info:{kind:'csv',name:'datos.csv',path:recoveryPath},snapshot:{text:'Borrador'}}))
 expect(await docs.open(path,undefined,true)).toMatchObject({locked:false,readonly:false})
 expect(await readdir(recovery)).toEqual(['a.json'])
})
it('LEC-1: una recuperación con igual nombre en otra carpeta no cambia la apertura de lectura',async()=>{
 const recovery=join(state.folder,'recovery'),other=join(state.folder,'otra');await mkdir(recovery);await mkdir(other);await writeFile(join(other,'datos.csv'),source)
 await writeFile(join(recovery,'a.json'),JSON.stringify({version:1,info:{kind:'csv',name:'datos.csv',path:join(other,'datos.csv')},snapshot:{text:'Borrador'}}))
 expect(await docs.open(path,undefined,true)).toMatchObject({locked:true,readonly:false})
})
it('LEC-1: recuperación crea un borrador editable aunque su checkpoint estuviera bloqueado',async()=>{
 const file=join(state.folder,'borrador.md');await writeFile(file,'# Original\n')
 const document=await docs.open(file);await docs.update(document.id,'# Pendiente\n');await docs.setLocked(document.id,true);await docs.checkpoint(document.id)
 const recovered=await docs.recover(document.id)
 expect(recovered).toMatchObject({locked:false,readonly:false,dirty:true,path:null,text:'# Pendiente\n'})
 expect(await docs.update(recovered.id,'# Recuperado\n')).toMatchObject({locked:false,text:'# Recuperado\n'})
 expect(await readFile(file,'utf8')).toBe('# Original\n')
})


it.each(['markdown','csv'] as const)('LEC-1: Guardar y Guardar como siguen disponibles con cambios bloqueados (%s)',async kind=>{
 const file=kind==='csv'?path:join(state.folder,'original.md'),original=kind==='csv'?source:'# Original\n'
 if(kind==='markdown')await writeFile(file,original)
 const document=await docs.open(file)
 if(kind==='csv')await docs.tableEdit(document.id,{type:'cell',rowId:'1',column:0,value:'007'})
 else await docs.update(document.id,'# Borrador\n')
 await docs.setLocked(document.id,true)
 const saved=await docs.save(document.id)
 expect(saved).toMatchObject({locked:true,dirty:false,readonly:false})
 const output=kind==='csv'?source.replace('001','007'):'# Borrador\n';expect(await readFile(file,'utf8')).toBe(output)
 const destination=join(state.folder,kind==='csv'?'copia.csv':'copia.md')
 vi.stubEnv('FREYALAB_TEST','1');vi.stubEnv('FREYALAB_TEST_SAVE_PATH',destination)
 expect(await docs.save(document.id,true)).toMatchObject({locked:true,dirty:false,path:destination})
 expect(await readFile(destination,'utf8')).toBe(output);expect(await readFile(file,'utf8')).toBe(output)
})
it('LEC-1: lectura conserva consulta, copia, estadísticas y exportación completa de una tabla',async()=>{
 const document=await docs.open(path);await docs.setLocked(document.id,true)
 const query={offset:0,limit:10,requestId:1,sort:{column:1,descending:true,numeric:true}}
 expect(await docs.table.call('page',document.id,query)).toMatchObject({sample:false,total:2,rows:[{cells:['002','100','ingeniería']},{cells:['001','9',' INGENIERÍA']}]})
 expect(await docs.table.call('stats',document.id,null,[1])).toMatchObject({sample:false,numeric:2,sum:109,average:54.5})
 expect((await docs.table.call<Buffer>('serialize',document.id)).toString()).toBe(source)
 expect(await readFile(path,'utf8')).toBe(source);expect(docs.info(document.id)).toMatchObject({locked:true,readonly:false,dirty:false})
})
it('LEC-1: quitar el bloqueo nunca convierte una muestra en documento editable',async()=>{
 const file=join(state.folder,'grande.txt'),handle=await open(file,'w');await handle.truncate(10*1024*1024+1);await handle.close()
 const document=await docs.open(file,undefined,true)
 expect(document).toMatchObject({locked:true,readonly:true})
 expect(await docs.setLocked(document.id,false)).toMatchObject({locked:false,readonly:true})
 await expect(docs.update(document.id,'No debe entrar')).rejects.toThrow()
 expect(docs.info(document.id)).toMatchObject({locked:false,readonly:true,dirty:false})
})
it('LEC-1: el bloqueo no elimina la protección independiente de una fuente de proyecto',async()=>{
 const document=await docs.open(path);docs.setProjectSources(new Map([[path,{sha256:'unused',format:{delimiter:','}}]]))
 await docs.setLocked(document.id,true);await docs.setLocked(document.id,false)
 expect(docs.info(document.id)).toMatchObject({readonly:true,locked:false,projectSource:'protected'})
 await expect(docs.tableEdit(document.id,{type:'cell',rowId:'1',column:0,value:'007'})).rejects.toThrow(/fuente|protegida/i)
 expect(await readFile(path,'utf8')).toBe(source)
})
it('LEC-1: el bloqueo se confirma tras la edición anterior y rechaza la siguiente',async()=>{
 const document=await docs.open(path)
 state.hold={method:'edit',reached:false,until:new Promise(resolve=>{state.release=resolve})}
 const editing=docs.tableEdit(document.id,{type:'cell',rowId:'1',column:1,value:'18'})
 await vi.waitFor(()=>expect(state.hold?.reached).toBe(true))
 let confirmed=false;const locking=docs.setLocked(document.id,true).then(result=>{confirmed=true;return result})
 const rejected=expect(docs.tableEdit(document.id,{type:'cell',rowId:'1',column:1,value:'19'})).rejects.toThrow(message)
 expect(confirmed).toBe(false);expect(docs.info(document.id).locked).toBe(false)
 state.release();await editing
 expect(await locking).toMatchObject({locked:true,dirty:true,revision:1})
 await rejected
 expect((await docs.table.call('page',document.id,{offset:0,limit:10,requestId:1})).rows[0].cells[1]).toBe('18')
})
it('LEC-1: un CSV del sistema nunca se publica a medias o editable durante su apertura',async()=>{
 state.hold={method:'open',reached:false,until:new Promise(resolve=>{state.release=resolve})}
 const opening=docs.open(path,undefined,true);await vi.waitFor(()=>expect(state.hold?.reached).toBe(true))
 expect(docs.records.size).toBe(0)
 state.release();const document=await opening
 expect(document.locked).toBe(true);expect(docs.info(document.id).locked).toBe(true)
})
it('LEC-1: recargar un archivo bloqueado conserva el modo lectura',async()=>{
 const document=await docs.open(path,undefined,true)
 expect(await docs.reload(document.id)).toMatchObject({id:document.id,locked:true,readonly:false})
 await expect(docs.tableEdit(document.id,{type:'cell',rowId:'1',column:1,value:'18'})).rejects.toThrow(message)
})


it('LEC-1: no esconde una recuperación si su lectura falla por permisos',async()=>{
 const directory=join(state.folder,'recovery'),file=join(directory,'a.json');await mkdir(directory)
 await writeFile(file,JSON.stringify({version:1,info:{kind:'csv',name:'datos.csv',path},snapshot:{text:'Pendiente'}}));state.blockedRead=file
 await expect(docs.open(path,undefined,true)).rejects.toMatchObject({code:'EACCES'})
 expect(docs.records.size).toBe(0)
 state.blockedRead='';expect(await docs.open(path,undefined,true)).toMatchObject({locked:false})
})
it('LEC-1: no decide lectura si no puede resolver la ruta de una recuperación',async()=>{
 const directory=join(state.folder,'recovery'),alias=state.folder+'/./datos.csv';await mkdir(directory)
 await writeFile(join(directory,'a.json'),JSON.stringify({version:1,info:{kind:'csv',name:'datos.csv',path:alias},snapshot:{text:'Pendiente'}}));state.blockedRealpath=alias
 await expect(docs.open(path,undefined,true)).rejects.toMatchObject({code:'EACCES'})
 expect(docs.records.size).toBe(0)
 state.blockedRealpath='';expect(await docs.open(path,undefined,true)).toMatchObject({locked:false})
})
it.each(['inválido','desaparecido','fuente ausente'] as const)('LEC-1: ignora un checkpoint %s sin modificarlo',async kind=>{
 const directory=join(state.folder,'recovery'),file=join(directory,'a.json');await mkdir(directory)
 await writeFile(file,kind==='inválido'?'{':JSON.stringify({version:1,info:{kind:'csv',name:'datos.csv',path:join(state.folder,'otro.csv')},snapshot:{text:'Pendiente'}}))
 if(kind==='desaparecido'){state.blockedRead=file;state.blockedReadCode='ENOENT'}
 expect(await docs.open(path,undefined,true)).toMatchObject({locked:true})
 state.blockedRead='';expect(await readdir(directory)).toEqual(['a.json'])
})

it('SES-1: restaura lectura antes de publicarse, incluso si hay recuperación, sin cambiar recientes',async()=>{
 const file=join(state.folder,'sesion.md');await writeFile(file,'# En disco\n')
 await mkdir(join(state.folder,'recovery'))
 await writeFile(join(state.folder,'recovery','pendiente.json'),JSON.stringify({version:1,info:{path:file},snapshot:{text:'# Borrador'}}))
 const document=await docs.restoreSession(file,undefined,true,false)
 expect(document).toMatchObject({path:file,locked:true,readonly:false,dirty:false,text:'# En disco\n'})
 expect(await docs.recents()).toEqual([])
 await expect(docs.update(document.id,'No entra')).rejects.toThrow(message)
 expect(await readFile(file,'utf8')).toBe('# En disco\n')
})
it('SES-1: restaura CSV Texto y la restricción de solo lectura sin recordarlo como una apertura nueva',async()=>{
 const document=await docs.restoreSession(path,'text',false,true)
 expect(document).toMatchObject({csvView:'text',readonly:true,locked:false,text:source})
 expect(await docs.recents()).toEqual([])
 await expect(docs.update(document.id,'No entra')).rejects.toThrow()
 expect(await readFile(path,'utf8')).toBe(source)
})
it('SES-1: una restauración tardía no cambia una pestaña ya abierta y editada',async()=>{
 const document=await docs.open(path,'text');await docs.update(document.id,source+'003,22,Arte\n')
 const before=docs.info(document.id)
 expect(await docs.restoreSession(path,'table',true,true)).toEqual(before)
 expect(docs.records.size).toBe(1)
})

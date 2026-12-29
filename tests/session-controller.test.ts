import {beforeEach,it,expect,vi} from 'vitest'
import type {DocumentInfo} from '../src/shared/types'
import {SessionController} from '../src/main/session-controller'
import type {SessionState,SessionDocument} from '../src/shared/session'
const one='12345678-1234-4234-8234-123456789abc',two='12345678-1234-4234-8234-123456789abd'
let enabled:boolean,docs:DocumentInfo[],saved:unknown[],controller:SessionController
let restore=vi.fn<(state:SessionDocument)=>Promise<DocumentInfo>>()
const snapshot:SessionState={version:1,documents:[{path:'/datos/uno.md',mode:'split',locked:true,lastUsed:2,selection:{anchor:2,head:3}}],activePath:'/datos/uno.md',folder:'/datos'}
const view=()=>({documents:[{id:one,mode:'split' as const,lastUsed:2,selection:{anchor:2,head:3}}],activeId:one,folder:'/datos'})
beforeEach(()=>{
 enabled=true;docs=[{id:one,path:'/datos/uno.md',name:'uno.md',kind:'markdown',locked:true,readonly:false,dirty:false,revision:0,encoding:'utf8',delimiter:','}];saved=[]
 restore=vi.fn(async(state:{path:string})=>({...docs[0],id:two,path:state.path}))
 controller=new SessionController({enabled:()=>enabled,documents:()=>docs,folderAllowed:path=>path==='/datos',project:()=>null,restore,store:{read:async()=>snapshot,update:(value:unknown,on:boolean)=>{if(on)saved.push(value)},clear:async()=>{saved=[]},flush:async()=>{}}})
})
it('SES-1: no guarda el arranque vacío antes de terminar la restauración',async()=>{
 controller.update(view());expect(saved).toEqual([])
 expect(await controller.initial()).toEqual(snapshot);controller.update(view());expect(saved).toEqual([])
 controller.ready();controller.update(view());expect(saved).toEqual([snapshot])
})
it('SES-1: main obtiene las rutas de sus propios documentos y excluye vistas transitorias',async()=>{
 await controller.initial();controller.ready()
 docs.push({...docs[0],id:two,path:'/datos/transitorio.txt',quickView:true})
 controller.update({...view(),documents:[...view().documents,{id:two,mode:'edit',lastUsed:3}]})
 expect(saved).toEqual([snapshot])
})
it('SES-1: no persiste fuentes sin ruta ni análisis y descarta identificadores obsoletos',async()=>{
 await controller.initial();controller.ready();docs[0].path=null
 controller.update(view());expect(saved).toEqual([{version:1,documents:[],activePath:null,folder:'/datos'}])
})
it('SES-1: no acepta rutas de carpeta o proyecto que main no conoce',async()=>{
 await controller.initial();controller.ready()
 controller.update({...view(),folder:'/AJENA',project:'/AJENO'})
 expect(saved).toEqual([{...snapshot,folder:undefined}].map(({folder:_,...value})=>value))
})
it('SES-1: apagar la preferencia no consulta ni escribe la sesión',async()=>{
 enabled=false
 expect(await controller.initial()).toBeNull();controller.ready();controller.update(view());expect(saved).toEqual([])
})
it('SES-1: con la preferencia apagada reabre una cerrada con su posición solo en memoria',async()=>{
 enabled=false;await controller.initial();controller.ready()
 controller.update({...view(),documents:[{id:one,mode:'edit',lastUsed:3,selection:{anchor:4,head:5},scroll:{top:123,left:0}}]})
 controller.closed(docs[0]);const result=await controller.reopen()
 expect(result?.state).toMatchObject({mode:'edit',selection:{anchor:4,head:5},scroll:{top:123,left:0}})
 expect(saved).toEqual([])
})
it('SES-1: restaura solo un índice conocido y conserva lectura y metadatos',async()=>{
 await controller.initial();const result=await controller.restore(0)
 expect(restore).toHaveBeenCalledExactlyOnceWith(snapshot.documents[0])
 expect(result).toMatchObject({document:{id:two,path:'/datos/uno.md'},state:snapshot.documents[0]})
 await expect(controller.restore(1)).rejects.toThrow()
})
it('SES-1: diez cerradas son memoria de esta sesión y no incluyen la vista rápida',async()=>{
 await controller.initial();controller.ready();controller.update(view())
 for(let index=0;index<12;index++)controller.closed({...docs[0],id:String(index),path:`/datos/${index}.md`})
 controller.closed({...docs[0],quickView:true,path:'/datos/no.md'})
 expect(controller.closedCount).toBe(10)
 const last=await controller.reopen();expect(last).toMatchObject({document:{path:'/datos/11.md'}})
 expect(controller.closedCount).toBe(9)
 expect(JSON.stringify(saved)).not.toContain('closed')
})
it('SES-1: la sesión no admite texto ni rutas de archivo aportadas por el renderer',async()=>{
 await controller.initial();controller.ready()
 expect(()=>controller.update({...view(),text:'CANARIO'})).toThrow()
 expect(()=>controller.update({...view(),documents:[{...view().documents[0],path:'/AJENO'}]})).toThrow()
 expect(saved).toEqual([])
})
it('SES-1: borrar recientes descarta también la sesión y el plan pendiente',async()=>{
 await controller.initial();controller.ready();controller.update(view());controller.closed(docs[0])
 await controller.clear();expect(saved).toEqual([]);expect(controller.closedCount).toBe(0)
 await expect(controller.restore(0)).rejects.toThrow()
})

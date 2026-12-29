import {afterEach,expect,it} from 'vitest'
import {setLanguage} from '../src/shared/i18n'
import {applicationMenu,type ApplicationMenuContext} from '../src/main/application-menu'

const base:ApplicationMenuContext={documents:[],recents:[],activeId:null,mode:'split',theme:'system',sidebar:true,focus:'none',locked:false,development:false}
function items(context:ApplicationMenuContext){
 const flatten=(menu:ReturnType<typeof applicationMenu>):ReturnType<typeof applicationMenu>=>menu.flatMap(item=>[item,...(Array.isArray(item.submenu)?flatten(item.submenu):[])])
 return flatten(applicationMenu(context,()=>{},'darwin'))
}
afterEach(()=>setLanguage('es'))

it('LEC-1: Ver muestra una casilla con el atajo FMT-1 que sigue el bloqueo del documento activo',()=>{
 const document={id:'reading',name:'lectura.md',kind:'markdown' as const,readonly:false,locked:true,dirty:false}
 const context={...base,activeId:document.id,documents:[document]}
 expect(items(context).find(item=>item.id==='view.reading')).toMatchObject({label:'Modo lectura',type:'checkbox',checked:true,enabled:true})
 expect(items(context).find(item=>item.id==='view.reading')?.accelerator).toBe('CommandOrControl+Shift+R')
 expect(items({...context,documents:[{...document,locked:false}]}).find(item=>item.id==='view.reading')).toMatchObject({checked:false})
 expect(items(base).find(item=>item.id==='view.reading')).toMatchObject({enabled:false})
})

it('LEC-1: lectura bloquea contenido pero permite copiar, buscar, guardar una copia y exportar',()=>{
 const document={id:'reading',name:'lectura.md',kind:'markdown' as const,readonly:false,locked:true,dirty:false}
 const context={...base,activeId:document.id,documents:[document],focus:'editor' as const,inCodeMirror:true,canEdit:true,canUndo:true,canRedo:true}
 const menu=items(context)
 for(const id of ['edit.undo','edit.redo','edit.cut','edit.paste','edit.pastePlain','search.replace','view.mode.edit','view.mode.split','view.mode.preview','file.save'])expect(menu.find(item=>item.id===id)?.enabled,id).toBe(false)
 for(const id of ['edit.copy','edit.selectAll','search.document','file.close','file.saveAs','file.exports','export.pdf','export.html'])expect(menu.find(item=>item.id===id)?.enabled,id).toBe(true)
 expect(items({...context,documents:[{...document,dirty:true}]}).find(item=>item.id==='file.save')?.enabled).toBe(true)
})

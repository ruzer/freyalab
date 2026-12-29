import {expect,it} from 'vitest'
import {applicationMenu,type ApplicationMenuContext} from '../src/main/application-menu'
const context:ApplicationMenuContext={documents:[],recents:[],activeId:null,mode:'split',theme:'system',sidebar:true,focus:'none',locked:false,development:false}
it('VIS-1: Ver ofrece Vista rápida sin acelerador global de Espacio',()=>{
 const menu=applicationMenu({...context,explorerFile:true} as ApplicationMenuContext,()=>{},'darwin')
 const entries=menu.flatMap(item=>Array.isArray(item.submenu)?item.submenu:[])
 const quick=entries.find(item=>item.id==='view.quickView')
 expect(quick).toMatchObject({id:'view.quickView',label:'Vista rápida',enabled:true})
 expect(quick?.accelerator).toBeUndefined()
})
it('VIS-1: Vista rápida se deshabilita sin archivo seleccionado',()=>{
 const menu=applicationMenu(context,()=>{},'darwin'),entries=menu.flatMap(item=>Array.isArray(item.submenu)?item.submenu:[])
 expect(entries.find(item=>item.id==='view.quickView')?.enabled).toBe(false)
})

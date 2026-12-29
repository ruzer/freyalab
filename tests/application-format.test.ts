import {expect,it,afterEach} from 'vitest'
import {applicationCommands,applicationMenu,applicationShortcutHelp,type ApplicationMenuContext} from '../src/main/application-menu'
import {markdownCommands} from '../src/renderer/lib/markdown-commands'
import {setLanguage} from '../src/shared/i18n'
import {defaultKeymap,historyKeymap} from '@codemirror/commands'
import {searchKeymap} from '@codemirror/search'
const context:ApplicationMenuContext={documents:[{id:'a',name:'Guía.md',kind:'markdown',readonly:false,dirty:false}],recents:[],activeId:'a',mode:'split',theme:'light',sidebar:true,focus:'editor',inCodeMirror:true,emojiSupported:true,locked:false,development:false}
const flat=(items:ReturnType<typeof applicationMenu>):ReturnType<typeof applicationMenu>=>items.flatMap(item=>[item,...(Array.isArray(item.submenu)?flat(item.submenu):[])])
afterEach(()=>setLanguage('es'))
it('FMT1 un catálogo ofrece Formato e Insertar entre Edición y Ver',()=>{
 const menu=applicationMenu(context,()=>{},'darwin')
 expect(menu.map(item=>item.label)).toEqual(['FreyaLab','Archivo','Edición','Formato','Insertar','Ver','Ir','Ventana','Ayuda'])
 for(const id of ['format.heading6','format.underline','format.highlight','format.keyboard','insert.footnote','insert.details','insert.image','insert.emoji','insert.alertNote'])expect(flat(menu).find(item=>item.id===id),id).toBeTruthy()
})
it.each(['darwin','win32','linux'] as const)('FMT1 tiene un manejador y etiquetas para cada entrada en %s',platform=>{
 for(const language of ['es','en'] as const){setLanguage(language)
  const items=flat(applicationMenu({...context,emojiSupported:true},()=>{},platform)),commands=applicationCommands.filter(command=>['format','insert'].includes(command.group))
  expect(commands.length).toBeGreaterThan(30)
  for(const command of commands){
   const item=items.find(item=>item.id===command.id)
   expect(item,command.id).toBeTruthy();expect(item?.label,command.id).not.toMatch(/^menu\./)
   if(!command.submenu&&!['insert.image','insert.emoji'].includes(command.id))expect(markdownCommands[command.markdown as keyof typeof markdownCommands],command.id).toBeTypeOf('function')
  }
 }
})
it.each(['csv','text','mermaid'] as const)('FMT1 conserva visibles pero inhabilita los grupos con %s',kind=>{
 const menu=applicationMenu({...context,documents:[{...context.documents[0],kind}]},()=>{},'darwin')
 expect(menu.filter(item=>['Formato','Insertar'].includes(item.label??'')).every(item=>item.enabled===false)).toBe(true)
 const items=flat(menu)
 expect(items.filter(item=>/^format\.|^insert\./.test(item.id??'')).every(item=>item.enabled===false)).toBe(true)
})
it('FMT1 vista previa, lectura y muestra no permiten formato',()=>{
 for(const next of [{...context,mode:'preview' as const},{...context,documents:[{...context.documents[0],locked:true}]},{...context,documents:[{...context.documents[0],readonly:true}]}])expect(flat(applicationMenu(next,()=>{},'darwin')).filter(item=>/^format\.|^insert\./.test(item.id??'')).every(item=>item.enabled===false)).toBe(true)
})
it.each(['win32','linux'] as const)('FMT1 Ctrl+Alt queda en CodeMirror y no captura AltGr: %s',platform=>{
 for(const item of flat(applicationMenu(context,()=>{},platform)).filter(item=>/^format\.|^insert\./.test(item.id??''))){if(item.accelerator?.includes('Alt+'))expect(item.registerAccelerator,item.id).toBe(false)}
})
it('FMT1 ayuda expone grupo, acción y atajo desde el mismo catálogo',()=>{
 const help=applicationShortcutHelp(context,'darwin')
 expect(help.find(command=>command.id==='format.underline')).toMatchObject({group:'format',markdown:'underline',accelerator:'CommandOrControl+U'})
 expect(help.find(command=>command.id==='view.reading')?.accelerator).toBe('CommandOrControl+Shift+R')
})
it('FMT1 los atajos nuevos no chocan con los mapas instalados, salvo el reemplazo acordado de U',()=>{
 const own=applicationCommands.filter(command=>['format','insert'].includes(command.group)&&command.accelerator).map(command=>command.accelerator!.replace('CommandOrControl','Mod').replaceAll('+','-').toLowerCase())
 const installed=[...defaultKeymap,...historyKeymap,...searchKeymap].map(command=>command.key?.toLowerCase()).filter(Boolean)
 expect(own.filter(key=>installed.includes(key))).toEqual(['mod-i','mod-u'])
 expect(new Set(own).size).toBe(own.length)
})

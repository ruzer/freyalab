import {expect,it} from 'vitest'
import {markdownApplicationKeys} from '../src/renderer/lib/markdown-application-keys'
import {applicationShortcutHelp,type ApplicationMenuContext} from '../src/main/application-menu'
const context:ApplicationMenuContext={documents:[],recents:[],activeId:null,mode:'split',theme:'light',sidebar:true,focus:'none',locked:false,development:false}
it('FMT1 convierte solo las teclas del catálogo Markdown para CodeMirror',()=>{
 const bindings=markdownApplicationKeys(applicationShortcutHelp(context,'darwin'))
 expect(bindings.find(binding=>binding.id==='format.underline')).toEqual({id:'format.underline',key:'Mod-u'})
 expect(bindings.find(binding=>binding.id==='format.heading6')).toEqual({id:'format.heading6',key:'Mod-Alt-6'})
 expect(bindings.some(binding=>binding.id==='edit.commandPalette'||binding.id==='view.sidebar')).toBe(false)
 expect(new Set(bindings.map(binding=>binding.key)).size).toBe(bindings.length)
})

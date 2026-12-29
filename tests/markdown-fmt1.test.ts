import {expect,it} from 'vitest'
import {markdownCommands,lineFormatState,type MarkdownAction} from '../src/renderer/lib/markdown-commands'
const apply=(action:MarkdownAction,text:string,anchor:number,head=anchor)=>{
 const result=markdownCommands[action](text,{anchor,head});let output=text
 for(const change of [...result.changes].reverse())output=output.slice(0,change.from)+change.insert+output.slice(change.to)
 return{text:output,selection:result.selection}
}
it.each([4,5,6] as const)('FMT1: título %i sustituye el nivel, alterna y sigue al cursor',level=>{
 const action=`heading${level}` as MarkdownAction,once=apply(action,'## Salud',3,8)
 expect(once.text).toBe('#'.repeat(level)+' Salud')
 expect(lineFormatState(once.text,once.selection.head).block).toBe(action)
 expect(apply(action,once.text,once.selection.anchor,once.selection.head).text).toBe('Salud')
})

for(const [action,tag] of [['underline','ins'],['highlight','mark'],['subscript','sub'],['superscript','sup'],['keyboard','kbd']] as const){
 it.each([
  {text:'Salud',anchor:2,head:2,expected:`<${tag}>Salud</${tag}>`},
  {text:' Salud ',anchor:0,head:7,expected:` <${tag}>Salud</${tag}> `},
  {text:'café 🐾',anchor:7,head:0,expected:`<${tag}>café 🐾</${tag}>`},
  {text:'Hola\r\nMundo',anchor:0,head:11,expected:`<${tag}>Hola</${tag}>\r\n<${tag}>Mundo</${tag}>`},
  {text:'- Hola\n> Mundo',anchor:0,head:14,expected:`- <${tag}>Hola</${tag}>\n> <${tag}>Mundo</${tag}>`},
  {text:'| Hola |\n| --- |',anchor:2,head:6,expected:`| <${tag}>Hola</${tag}> |\n| --- |`},
  {text:'```text\nHola\n```',anchor:9,head:9,expected:'```text\nHola\n```'},
  {text:'',anchor:0,head:0,expected:`<${tag}></${tag}>`},
 ])(`FMT1 ${action}: conserva contenido, segmentos y contenedores %j`,({text,anchor,head,expected})=>{
  const once=apply(action,text,anchor,head)
  expect(once.text).toBe(expected)
  if(expected!==text){
   const twice=apply(action,once.text,once.selection.anchor,once.selection.head)
   expect(twice.text).toBe(text)
  }
 })
}
it.each([
 ['break','Hola',4,'Hola<br>'],
 ['toc','',0,'[TOC]'],
 ['math','',0,'$$\nx\n$$'],
 ['definition','',0,'Término\n: Definición'],
 ['details','',0,'<details>\n<summary>Resumen</summary>\n\nContenido\n\n</details>'],
 ['alertNote','',0,'> [!NOTE]\n> Escribe aquí'],
 ['alertTip','',0,'> [!TIP]\n> Escribe aquí'],
 ['alertImportant','',0,'> [!IMPORTANT]\n> Escribe aquí'],
 ['alertWarning','',0,'> [!WARNING]\n> Escribe aquí'],
 ['alertCaution','',0,'> [!CAUTION]\n> Escribe aquí'],
] as const)('FMT1 insertar %s conserva un fragmento compatible', (action,text,at,expected)=>{
 expect(apply(action,text,at).text).toBe(expected)
})
it('FMT1 nota al pie usa el siguiente número libre, CRLF y deja el cursor en la definición',()=>{
 const source='Nota[^1].\r\n\r\n[^1]: anterior',at=4
 const result=apply('footnote',source,at)
 expect(result.text).toBe('Nota[^2][^1].\r\n\r\n[^1]: anterior\r\n\r\n[^2]: Nota al pie')
 expect(result.text.slice(result.selection.anchor)).toBe('Nota al pie')
 expect(result.selection.head).toBe(result.selection.anchor)
})
it('FMT1 las marcas de nota dentro de código no ocupan un número',()=>{
 expect(apply('footnote','`[^1]`',6).text).toBe('`[^1]`[^1]\n\n[^1]: Nota al pie')
})
it('FMT1 una nota de varias líneas conserva todo el texto en su definición',()=>{
 const source='Uno\r\nDos',result=apply('footnote',source,0,source.length)
 expect(result.text).toBe('[^1]\r\n\r\n[^1]: Uno\r\n    Dos')
})
it('FMT1 una referencia de nota todavía sin definición reserva su número',()=>{
 const source='Referencia[^1]';expect(apply('footnote',source,source.length).text).toBe('Referencia[^1][^2]\n\n[^2]: Nota al pie')
})
it('FMT1 las plantillas reciben el idioma explícito, sin depender de ajustes globales',()=>{
 const result=markdownCommands.footnote('',{anchor:0,head:0},'text',undefined,'en')
 expect(result.changes[0].insert).toBe('[^1]\n\n[^1]: Footnote')
})

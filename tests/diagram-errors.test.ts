import {describe,it,expect} from 'vitest'
import capture from './fixtures/diagram-errors.json'
import {explainDiagramError} from '../src/renderer/lib/diagram-errors'

// Captura real 2026-10-26, Mermaid 12.2.0 del lockfile: cada `source` se guardó
// como .mmd, se abrió con window.freya.openPaths en Electron sobre main d17c427
// y se leyó .diagram-error pre tras el debounce. Esto ejecuta diagramSVG /
// mermaid.render con la configuración strict/htmlLabels:false original, sin mocks
// ni initialize alternativo. La fixture guarda el mensaje exacto, incluidos EOF
// y la línea 3 que flowchart añade aunque la fuente tenga dos líneas.
describe('explicaciones de errores reales de Mermaid 12.2.0',()=>{
 it('el corpus cubre al menos diez fuentes inválidas reales y todos los tipos pedidos',()=>{
  expect(capture.version).toBe('12.2.0');expect(capture.fixtures.length).toBeGreaterThanOrEqual(10)
  for(const id of ['flowchart-corchete','sequence','class','state','er','gantt','pie','tipo','vacio','flowchart-comilla'])expect(capture.fixtures.some(item=>item.id===id)).toBe(true)
 })
 it.each(capture.fixtures)('$id: conserva el detalle, informa en español y señala una línea existente',fixture=>{
  const result=explainDiagramError(fixture.message,fixture.source)
  expect(result.detail).toBe(fixture.message)
  expect(result.title.length).toBeGreaterThan(10);expect(result.hint.length).toBeGreaterThan(15)
  expect(result.title+' '+result.hint).not.toMatch(/Parse error|Expecting|got |No diagram type|Lexer error|Parsing failed|EOF_IN_STRUCT|unexpected character/i)
  expect(result.hint).toMatch(/revisa|cierra|añade|completa|escribe|empieza|prueba|indica/i)
  if(typeof fixture.line==='number')expect(result.line).toBe(fixture.id==='flowchart-decision'?2:Math.min(fixture.line,fixture.source.trimEnd().split(/\r?\n/).length))
 })
 it('un corchete abierto obtiene una pista concreta',()=>{
  const f=capture.fixtures.find(item=>item.id==='flowchart-corchete')!,r=explainDiagramError(f.message,f.source)
  expect(r.kind).toBe('sintaxis');expect(r.title).toMatch(/corchete/);expect(r.hint).toBe('Revisa la línea 2: escribe «]» justo después del texto que empieza con «[».')
 })
 it('una comilla abierta no se confunde con el corchete',()=>{
  const f=capture.fixtures.find(item=>item.id==='flowchart-comilla')!
  expect(explainDiagramError(f.message,f.source).hint).toMatch(/comillas/)
 })
 it.each(['flowchart-flecha','sequence','state','er'])('%s explica una relación incompleta o inválida',id=>{
  const f=capture.fixtures.find(item=>item.id===id)!,r=explainDiagramError(f.message,f.source)
  expect(r.kind).toBe('sintaxis');expect(r.hint).toMatch(/flecha|relación/)
 })
 it('el fin inesperado pide completar el diagrama',()=>{
  const f=capture.fixtures.find(item=>item.id==='flowchart-fin')!,r=explainDiagramError(f.message,f.source)
  expect(r.kind).toBe('sintaxis');expect(r.title+' '+r.hint).toMatch(/completa|termina|final/i)
 })
 it('pie conserva la columna real, sin deducirla de las rayas del mensaje',()=>{
  const f=capture.fixtures.find(item=>item.id==='pie')!,r=explainDiagramError(f.message,f.source)
  expect(r.line).toBe(2);expect(r.column).toBe(10);expect(r.hint).toMatch(/número/)
 })
 it('tipo desconocido señala el encabezado no vacío',()=>{
  const message='No diagram type detected matching given configuration for text: extraño'
  const r=explainDiagramError(message,'\n\nextraño\n A --> B')
  expect(r.kind).toBe('tipo');expect(r.line).toBe(3);expect(r.hint).toContain('flowchart LR')
 })
 it.each(['',' \n\t ','\r\n  '])('fuente vacía %j invita a empezar, sin inventar línea',source=>{
  const r=explainDiagramError('No diagram type detected matching given configuration for text: ',source)
  expect(r.kind).toBe('vacio');expect(r.line).toBeUndefined();expect(r.column).toBeUndefined()
 })
 it('la clase sin cierre propone cerrar su llave',()=>{
  const f=capture.fixtures.find(item=>item.id==='class')!
  const result=explainDiagramError(f.message,f.source)
  expect(result.title).toMatch(/llave/);expect(result.hint).toBe('Revisa al final del diagrama (después de la línea 3): escribe «}» en una línea aparte para cerrar el bloque que empieza en la línea 2.')
 })
 it.each(['flowchart LR\n A[Inicio','flowchart LR\n A["Inicio]'])('un error de sintaxis sin línea del motor señala la apertura conocida: %s',source=>{
  const message='Syntax error in text',r=explainDiagramError(message,source)
  expect(r.kind).toBe('sintaxis');expect(r.line).toBe(2);expect(r.column).toBeUndefined();expect(r.atEnd).toBeUndefined()
  expect(r.hint).not.toContain('anterior');expect(r.hint).toMatch(/^Revisa la línea 2:/);expect(r.detail).toBe(message)
 })
 it('un error desconocido con HTML se conserva solo en detail',()=>{
  const message='<img src=x onerror=alert(1)> & "problema"',r=explainDiagramError(message,'flowchart LR\n A --> B')
  expect(r.kind).toBe('otro');expect(r.detail).toBe(message);expect(r.title+r.hint).not.toContain('<img');expect(r.line).toBeUndefined()
 })
 it('no confunde comillas dentro de un comentario con texto sin cerrar',()=>{
  const r=explainDiagramError('Parse error on line 3: got EOF','flowchart LR\n %% "comentario\n A -->')
  expect(r.hint).not.toMatch(/comillas/)
 })
 it('un diagrama excesivo ofrece reducirlo, sin recorrer su sintaxis',()=>{
  const r=explainDiagramError('Maximum text size in diagram exceeded','flowchart LR\n'+' A --> B\n'.repeat(20000))
  expect(r.kind).toBe('otro');expect(r.hint).toMatch(/reduc|divide|pequeñ/i);expect(r.detail).toBe('Maximum text size in diagram exceeded')
 })
 it('un número de línea inválido no produce ubicaciones falsas',()=>{
  const r=explainDiagramError('Parse error on line 0, column 4: got EOF','flowchart LR\n A -->')
  expect(r.line).toBeUndefined();expect(r.column).toBeUndefined()
 })
 // Metadatos sintéticos aíslan el límite; el corpus anterior conserva los mensajes reales sin cambios.
 it.each([
  {label:'LF',source:'flowchart LR\n  A --> B\n  B -->',reported:4,last:3},
  {label:'CRLF',source:'flowchart LR\r\n  A --> B\r\n  B -->',reported:4,last:3},
  {label:'LF final',source:'flowchart LR\n  A --> B\n  B -->\n',reported:4,last:3},
  {label:'CRLF final',source:'flowchart LR\r\n  A --> B\r\n  B -->\r\n',reported:4,last:3}
 ])('EOF con $label señala la última línea y conserva el detalle original',({source,reported,last})=>{
  const message=`Parse error on line ${reported}, column 7: got EOF`,r=explainDiagramError(message,source)
  expect(r.line).toBe(last);expect(r.column).toBeUndefined();expect(r.hint).toContain(`al final del diagrama (después de la línea ${last})`);expect(r.detail).toBe(message)
 })
 it.each([['flowchart-corchete',2],['flowchart-decision',2],['class-animal',3]] as const)('%s distingue una etiqueta abierta de un bloque al final',(id,expected)=>{
  const f=capture.fixtures.find(item=>item.id===id)!,r=explainDiagramError(f.message,f.source)
  expect(r.line).toBe(expected);expect(r.column).toBeUndefined()
  expect(r.hint).toContain(id==='class-animal'?`al final del diagrama (después de la línea ${expected})`:`Revisa la línea ${expected}:`)
  expect(r.detail).toBe(f.message)
 })
 it('pie distingue las etiquetas sin comillas de un valor ausente',()=>{
  const hint=(id:string)=>{const f=capture.fixtures.find(item=>item.id===id)!;return explainDiagramError(f.message,f.source).hint}
  expect(hint('pie-etiquetas')).toContain('entre comillas')
  expect(hint('pie-etiquetas')).toContain('"Parte" : 10')
  expect(hint('pie-etiquetas')).not.toMatch(/número/)
  expect(hint('pie-sin-valor')).toMatch(/número/)
  expect(explainDiagramError('Parse error on line 2: unexpected token','pie\n A').hint).not.toMatch(/número/)
 })
 it('gantt señala la fecha no válida y conserva el detalle técnico',()=>{
  const f=capture.fixtures.find(item=>item.id==='gantt-fecha')!
  expect(explainDiagramError(f.message,f.source).title).toContain('Fecha no válida: 2026-14-90')
 })
 it('detecta un subgraph abierto sin contar etiquetas o comentarios como bloques',()=>{
  const f=capture.fixtures.find(item=>item.id==='flowchart-subgraph')!
  expect(explainDiagramError(f.message,f.source).title).toContain('Falta cerrar el subgraph con «end»')
  expect(explainDiagramError(f.message,'flowchart LR\n %% subgraph Falso\n A["subgraph"] -->').title).not.toMatch(/subgraph/)
 })
 it('una línea y columna existentes conservan la ubicación del motor',()=>{
  const r=explainDiagramError('Parse error on line 2, column 3: got EOF','flowchart LR\n  A --> B\n  B -->')
  expect(r.line).toBe(2);expect(r.column).toBe(3)
 })
})

describe('MER-011 · el cierre se escribe donde se abre la etiqueta',()=>{
 const delimiters=[{open:'[',close:']',title:'Falta cerrar un corchete.'},{open:'(',close:')',title:'Falta cerrar un paréntesis.'},{open:'{',close:'}',title:'Falta cerrar una llave.'}]
 const hint=(line:number,open:string,close:string)=>`Revisa la línea ${line}: escribe «${close}» justo después del texto que empieza con «${open}».`
 for(const newline of ['\n','\r\n']){
  describe(newline==='\n'?'LF':'CRLF',()=>{
   for(const header of ['flowchart TD','graph LR'])it.each(delimiters)(`${header}: $open conserva la apertura en línea 2 de seis, tras otro signo cerrado`,({open,close,title})=>{
    const source=[header,` A[Inicio] --> B${open}Decisión`,' B --> C',' C --> D',' D --> E',' E --> F'].join(newline),message='Parse error on line 7, column 11: got EOF',result=explainDiagramError(message,source)
    expect(result).toEqual({kind:'sintaxis',title,hint:hint(2,open,close),line:2,detail:message})
   })
   for(const header of ['classDiagram','stateDiagram-v2'])it.each(delimiters.slice(0,2))(`${header}: $open señala su apertura`,({open,close,title})=>{
    const source=[header,` A${open}Etiqueta`,' B --> C'].join(newline),message='Parse error on line 4: got EOF',result=explainDiagramError(message,source)
    expect(result).toEqual({kind:'sintaxis',title,hint:hint(2,open,close),line:2,detail:message})
   })
   it.each(['classDiagram','stateDiagram','stateDiagram-v2'])('%s conserva la llave de bloque en el final y explica su apertura',header=>{
    const source=[header,header==='classDiagram'?' class Animal {':' state Animal {',header==='classDiagram'?' +int edad':' A --> B'].join(newline),message='Parse error on line 3: got EOF_IN_STRUCT',result=explainDiagramError(message,source)
    expect(result).toEqual({kind:'sintaxis',title:'Falta cerrar una llave.',hint:'Revisa al final del diagrama (después de la línea 3): escribe «}» en una línea aparte para cerrar el bloque que empieza en la línea 2.',line:3,atEnd:true,detail:message})
   })
   it('una sola línea con comillas impares señala la apertura sin heredar EOF ni columna',()=>{
    const source=['flowchart TD',' A[Inicio] --> B["Decisión]',' B --> C',' C --> D',' D --> E',' E --> F'].join(newline),message='Parse error on line 7, column 8: got EOF',result=explainDiagramError(message,source)
    expect(result).toEqual({kind:'sintaxis',title:'Falta cerrar unas comillas.',hint:'Revisa la línea 2: cierra las comillas dobles justo después del texto.',line:2,detail:message})
   })
   it('varias líneas impares conservan el aviso ambiguo sin elegir una apertura',()=>{
    const source=['flowchart TD',' A["uno',' B["dos',' C["tres]'].join(newline),message='Parse error on line 5: got EOF',result=explainDiagramError(message,source)
    expect(result).toEqual({kind:'sintaxis',title:'Falta cerrar unas comillas.',hint:'Revisa al final del diagrama (después de la línea 4): cierra las comillas dobles del texto antes de seguir.',line:4,atEnd:true,detail:message})
   })
   it('ignora signos dentro de texto entre comillas y sus comillas escapadas',()=>{
    const source=['flowchart TD',' A["Dijo \\"hola\\" [({"] --> B(Proceso',' B --> C'].join(newline),message='Parse error on line 4: got EOF',result=explainDiagramError(message,source)
    expect(result).toEqual({kind:'sintaxis',title:'Falta cerrar un paréntesis.',hint:hint(2,'(',')'),line:2,detail:message})
   })
   it('ignora comillas y signos en comentarios y cuenta su salto antes de otra apertura',()=>{
    const source=['flowchart TD',' %% [({ " comentario',' A[Inicio] --> B{Decisión',' B --> C'].join(newline),message='Parse error on line 5: got EOF',result=explainDiagramError(message,source)
    expect(result).toEqual({kind:'sintaxis',title:'Falta cerrar una llave.',hint:hint(3,'{','}'),line:3,detail:message})
   })
   it('un comentario con signos no cambia el aviso de una relación incompleta',()=>{
    const source=['flowchart TD',' %% [({ " comentario',' A -->'].join(newline),message='Parse error on line 4: got EOF',result=explainDiagramError(message,source)
    expect(result.title).toBe('Falta completar el diagrama.');expect(result.line).toBe(3);expect(result.atEnd).toBe(true);expect(result.detail).toBe(message)
   })
  })
 }
})

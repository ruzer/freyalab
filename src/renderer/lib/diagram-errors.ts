import {t} from '../../shared/i18n'

export interface DiagramError {
 kind:'sintaxis'|'tipo'|'vacio'|'otro'
 title:string
 hint:string
 line?:number
 atEnd?:boolean
 column?:number
 detail:string
}

function diagramSource(source:string){
 let text=source.replace(/\r\n?/g,'\n'),originalLine=1
 let origins=Array.from({length:text.length},(_,index)=>{const line=originalLine;if(text[index]==='\n')originalLine++;return line})
 function omit(pattern:RegExp){
  const chunks:string[]=[],positions:number[][]=[];let end=0
  for(const match of text.matchAll(pattern)){chunks.push(text.slice(end,match.index));positions.push(origins.slice(end,match.index));end=match.index+match[0].length}
  chunks.push(text.slice(end));positions.push(origins.slice(end));text=chunks.join('');origins=positions.flat()
 }
 // Mismo orden de preprocessDiagram en Mermaid 12.2.0; conservar el origen incluso al unir líneas.
 omit(/^([^\S\n]*)---[^\S\n]*\n[\s\S]*?\n\1---\s*\n/g)
 omit(/%{2}{\s*(?:(\w+)\s*:|(\w+))\s*(?:(\w+)|((?:(?!}%{2}).|\r?\n)*))?\s*(?:}%{2})?/gi)
 const withComments={text,origins}
 // cleanupComments solo quita comentarios de línea, no %% dentro de etiquetas.
 omit(/^\s*%%(?!{)[^\n]+\n?/gm)
 const start=text.length-text.trimStart().length
 // Estos dos parsers de Mermaid optan por withComments en lugar de cleaned.
 if(/^(?:agentflow|eventmodeling)\b/.test(text.trimStart())){text=withComments.text;origins=withComments.origins}
 else{text=text.slice(start);origins=origins.slice(start)}
 const lines:number[]=[]
 for(let index=0;index<text.length;index++)if(index===0||text[index-1]==='\n')lines.push(origins[index])
 return{text,lines}
}

export function explainDiagramError(message:string,source:string):DiagramError {
 const detail=message
 if(!source.trim())return{kind:'vacio',title:'Escribe un diagrama para empezar.',hint:'Empieza con «flowchart LR» y añade «A --> B» en la línea siguiente.',detail}
 if(/maximum text size|max(?:imum)?(?:Edges| edges)|too (?:large|many)/i.test(message))return{kind:'otro',title:'El diagrama es demasiado grande.',hint:'Reduce el contenido o divide el dibujo en diagramas más pequeños y vuelve a probar.',detail}
 const cleaned=diagramSource(source),text=cleaned.text,lastClean=text.trimEnd().split('\n').length
 if(/No diagram type detected|UnknownDiagramError|unknown diagram type/i.test(message)){
  const line=cleaned.lines[0]
  return{kind:'tipo',title:'No se reconoce el tipo de diagrama.',hint:`Revisa la primera línea de la definición: indica un tipo como «flowchart LR» o «sequenceDiagram».`,...(line>0?{line}:{}),detail}
 }
 const location=/(?:parse|lexer)\s+error\s+on\s+line\s+(\d+)(?:,\s*column\s+(\d+))?/i.exec(message)
 const number=(value:string|undefined)=>value&&Number.isSafeInteger(Number(value))&&Number(value)>0?Number(value):undefined
 const reportedLine=number(location?.[1])
 const last=cleaned.lines[lastClean-1]
 // La marca del editor se ancla en la última línea real, sin atribuirle el error.
 const atEnd=reportedLine!==undefined&&(reportedLine>lastClean||(reportedLine===lastClean&&/EOF_IN_STRUCT/.test(message)))
 const line=atEnd?last:reportedLine?cleaned.lines[reportedLine-1]:undefined,column=line&&!atEnd?number(location?.[2]):undefined
 const where=atEnd?`Revisa al final del diagrama (después de la línea ${last})`:line?`Revisa la línea ${line}${column?`, columna ${column}`:''}`:'Revisa la definición'
 const nearby=line&&line>1&&!atEnd?`${where} y la anterior`:where
 const base={kind:'sintaxis' as const,...(line?{line}:{}),...(atEnd?{atEnd}:{}),...(column?{column}:{}),detail}
 const date=/^Invalid date:\s*(.+)/i.exec(message)
 if(date&&/^\s*gantt\b/.test(text))return{...base,title:`Fecha no válida: ${date[1]}.`,hint:'Revisa el día, el mes y el formato de fecha del diagrama.'}
 if(/^\s*pie\b/.test(text)&&/Negative values are not allowed in pie charts\. All slice values must be >= 0\.$/.test(message))return{kind:'sintaxis',title:t('diagram.error.pieNegative.title'),hint:t('diagram.error.pieNegative.hint'),detail}
 if(!/parse error|parsing failed|syntax error|lexical error|lexer error|unexpected end|got ['"`]?EOF/i.test(message))return{kind:'otro',title:'No se pudo dibujar el diagrama.',hint:'Prueba una definición más corta y vuelve a añadir sus partes de una en una. El detalle técnico puede ayudar a localizar el problema.',detail}
 // Las llaves de una relación ER no delimitan un bloque; no deben sugerirse como cierres perdidos.
 const braces=/^\s*(?:flowchart|graph|classDiagram|stateDiagram)/.test(text),stack:{sign:string;line:number}[]=[],quoteLines=new Set<number>()
 let quoted=false,sourceLine=1,syntax=''
 for(let i=0;i<text.length;i++){
  const char=text[i]
  if(char==='\n'){syntax+='\n';sourceLine++;continue}
  if(char==='\\'){syntax+=' ';if(text[i+1]==='\n'){syntax+='\n';sourceLine++}i++;continue}
  if(!quoted&&char==='%'&&text[i+1]==='%'){const end=text.indexOf('\n',i);if(end<0)break;i=end-1;continue}
  const line=cleaned.lines[sourceLine-1]
  if(char==='"'){syntax+=' ';quoted=!quoted;if(quoteLines.has(line))quoteLines.delete(line);else quoteLines.add(line);continue}
  if(quoted){syntax+=' ';continue}
  syntax+=char
  if(!braces)continue
  if('[({'.includes(char))stack.push({sign:char,line})
  else if(stack.length&&'])}'.includes(char)&&'[({'.indexOf(stack.at(-1)!.sign)==='])}'.indexOf(char))stack.pop()
 }
 if(quoted){
  if(quoteLines.size===1){const [line]=quoteLines;return{kind:'sintaxis',title:'Falta cerrar unas comillas.',hint:`Revisa la línea ${line}: cierra las comillas dobles justo después del texto.`,line,detail}}
  return{...base,title:'Falta cerrar unas comillas.',hint:`${nearby}: cierra las comillas dobles del texto antes de seguir.`}
 }
 if(stack.length){
  const open=stack.at(-1)!,close={'[':']','(':')','{':'}'}[open.sign],name={'[':'corchete','(':'paréntesis','{':'llave'}[open.sign],title=`Falta cerrar ${open.sign==='{'?'una':'un'} ${name}.`
  if(open.sign==='{'&&/^\s*(?:classDiagram|stateDiagram)/.test(text))return{kind:'sintaxis',title,hint:`Revisa al final del diagrama (después de la línea ${last}): escribe «}» en una línea aparte para cerrar el bloque que empieza en la línea ${open.line}.`,line:last,atEnd:true,detail}
  return{kind:'sintaxis',title,hint:`Revisa la línea ${open.line}: escribe «${close}» justo después del texto que empieza con «${open.sign}».`,line:open.line,detail}
 }
 if(atEnd&&/^\s*(?:flowchart|graph)\b/.test(text)){
  const blocks=syntax.match(/(?:^|[;\n])[ \t]*subgraph\b/g)?.length??0
  const ends=syntax.match(/(?:^|[;\n])[ \t]*end[ \t]*(?=;|\n|$)/g)?.length??0
  if(blocks>ends)return{...base,title:'Falta cerrar el subgraph con «end».',hint:`${where}: escribe «end» en una línea aparte para cerrar el grupo.`}
 }
 if(/got ['"`]?EOF|EOF_IN_STRUCT|unexpected end|end of (?:input|file)/i.test(message))return{...base,title:'Falta completar el diagrama.',hint:`${where}: completa la última relación o cierra el bloque que quedó abierto.`}
 if(/ARROW|START_LINK|LINK_ID|EDGE_STATE|IDENTIFYING/.test(message)||/[-=][-.>ox]*>\s*$/.test(text)){
  const example=/^\s*sequenceDiagram/.test(text)?'A->>B: mensaje':/^\s*erDiagram/.test(text)?'CLIENTE ||--o{ PEDIDO : tiene':'A --> B'
  return{...base,title:'Revisa la flecha o la relación.',hint:`${where}: comprueba que haya un elemento a cada lado de la flecha. Prueba «${example}».`}
 }
 if(/^\s*pie\b/.test(text)){
  if(/unexpected character/i.test(message)&&!/NUMBER_PIE/.test(message))return{...base,title:'Revisa la etiqueta de la porción.',hint:`${where}: escribe las etiquetas entre comillas, por ejemplo «"Parte" : 10».`}
  if(/NUMBER_PIE|Expecting token of type/i.test(message))return{...base,title:'Revisa el valor de la porción.',hint:`${where}: escribe un número después de los dos puntos, por ejemplo «"Parte" : 10».`}
 }
 if(/^\s*gantt\b/.test(text))return{...base,title:'Faltan datos en una tarea.',hint:`${where}: añade los datos de la tarea después de «:», por ejemplo una fecha y una duración.`}
 return{...base,title:'Hay un problema de sintaxis.',hint:`${where}: comprueba los nombres, signos y separadores. Prueba deshacer el último cambio y escribirlo de nuevo.`}
}

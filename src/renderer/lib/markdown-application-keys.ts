import type {ApplicationShortcut} from '../../shared/application'

// El catálogo del proceso principal viaja como datos: no introduce Node en el editor.
export function markdownApplicationKeys(commands:readonly ApplicationShortcut[]){
 return commands.filter(command=>['format','insert'].includes(command.group??'')&&command.accelerator&&!command.submenu).map(command=>({
  id:command.id,
  key:command.accelerator!.split('+').map(token=>token==='CommandOrControl'?'Mod':token==='Control'?'Ctrl':token.length===1?token.toLowerCase():token).join('-')
 }))
}

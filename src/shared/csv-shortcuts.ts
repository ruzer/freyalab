import {formatApplicationShortcut} from './application'
import {t,type Language} from './i18n'

/** Single source for the grid handler, CSV help and range-status shortcuts. */
export const csvShortcuts=[
 {action:'type',key:'x',labelKey:'csv.shortcut.type'},
 {action:'fill',key:'Enter',mod:true,accelerator:'CommandOrControl+Enter',labelKey:'csv.shortcut.fill'},
 {action:'fillDown',key:'d',mod:true,accelerator:'CommandOrControl+D',labelKey:'csv.shortcut.fillDown'},
 {action:'clear',key:'Delete',accelerator:'Delete',labelKey:'csv.shortcut.clear'},
 {action:'selectAll',key:'a',mod:true,accelerator:'CommandOrControl+A',labelKey:'csv.shortcut.selectAll'},
 {action:'copy',key:'c',mod:true,accelerator:'CommandOrControl+C',labelKey:'csv.shortcut.copy'},
 {action:'cut',key:'x',mod:true,accelerator:'CommandOrControl+X',labelKey:'csv.shortcut.cut'},
 {action:'transformations',key:'t',mod:true,shift:true,accelerator:'CommandOrControl+Shift+T',labelKey:'csv.shortcut.transform'},
 {action:'escape',key:'Escape',accelerator:'Escape',labelKey:'csv.shortcut.escape'}
] as const
export type CsvShortcutAction=typeof csvShortcuts[number]['action']
type GridKey=Pick<KeyboardEvent,'key'|'metaKey'|'ctrlKey'|'altKey'|'shiftKey'|'isComposing'>
export function matchCsvShortcut(event:GridKey):CsvShortcutAction|null{
 if(event.isComposing||event.altKey)return null
 const mod=event.metaKey||event.ctrlKey
 if(!mod&&(event.key==='Dead'||[...event.key].length===1&&event.key!==' '))return 'type'
 const key=event.key==='Backspace'?'Delete':event.key
 return csvShortcuts.find(entry=>entry.action!=='type'&&entry.key.toLowerCase()===key.toLowerCase()&&!!('mod'in entry&&entry.mod)===mod&&(!('shift'in entry&&entry.shift)||event.shiftKey))?.action??null
}
export function formatCsvShortcut(action:CsvShortcutAction,platform:string,language:Language):string{
 const entry=csvShortcuts.find(entry=>entry.action===action)!
 if(!('accelerator'in entry))return t('csv.shortcut.typing',{},language)
 const accelerator=entry.accelerator.replace('Enter',platform==='darwin'?'↵':t('csv.shortcut.enter',{},language)).replace('Delete',t('csv.shortcut.delete',{},language)).replace('Escape','Esc')
 return formatApplicationShortcut(accelerator,platform)
}

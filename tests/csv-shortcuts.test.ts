import {it,expect} from 'vitest'
import {csvShortcuts,matchCsvShortcut,formatCsvShortcut} from '../src/shared/csv-shortcuts'
import {readFile} from 'node:fs/promises'

it('la lista compartida describe exactamente las acciones manejadas por la tabla',async()=>{
 const handlers=['type','fill','fillDown','clear','selectAll','copy','cut','transformations','escape']
 expect(csvShortcuts.map(entry=>entry.action)).toEqual(handlers)
 const source=await readFile('src/renderer/components/CsvTable.svelte','utf8')
 expect(source).toContain('matchCsvShortcut(event)')
 for(const entry of csvShortcuts){
  expect(source).toContain("shortcut==='"+entry.action+"'")
  const event={key:entry.key,metaKey:!!('mod'in entry&&entry.mod),ctrlKey:false,altKey:false,shiftKey:!!('shift'in entry&&entry.shift),isComposing:false}
  expect(matchCsvShortcut(event)).toBe(entry.action)
 }
 expect(new Set(csvShortcuts.map(entry=>entry.action)).size).toBe(handlers.length)
})
it('las teclas imprimibles no roban espacio, navegación ni composición en curso',()=>{
 const event={key:'x',metaKey:false,ctrlKey:false,altKey:false,shiftKey:false,isComposing:false}
 for(const key of ['x','ó','ü','🙂','Dead'])expect(matchCsvShortcut({...event,key})).toBe('type')
 for(const key of [' ','Enter','Tab','ArrowDown','F2','Process'])expect(matchCsvShortcut({...event,key})).toBeNull()
 expect(matchCsvShortcut({...event,isComposing:true})).toBeNull()
 expect(matchCsvShortcut({...event,altKey:true})).toBeNull()
 expect(matchCsvShortcut({...event,metaKey:true,key:'d'})).toBe('fillDown')
 expect(matchCsvShortcut({...event,ctrlKey:true,key:'D'})).toBe('fillDown')
})
it('los atajos de ayuda y pista respetan macOS y Windows/Linux',()=>{
 expect(formatCsvShortcut('fill','darwin','es')).toBe('⌘↵')
 expect(formatCsvShortcut('fill','win32','es')).toBe('Ctrl+Intro')
 expect(formatCsvShortcut('fillDown','linux','en')).toBe('Ctrl+D')
 expect(formatCsvShortcut('clear','win32','es')).toBe('Supr')
})

import {test,expect,_electron as electron,type ElectronApplication,type Page} from '@playwright/test'
import electronPath from 'electron'
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {createHash} from 'node:crypto'
import {closeElectron} from './close-electron'
import {readTablePage} from './csv-rows'
import {runApplicationMenu} from './application-menu'
import {t} from '../../src/shared/i18n'

let app:ElectronApplication,page:Page,folder:string

test.beforeEach(async()=>{folder=await mkdtemp(join(tmpdir(),'freya-quick-fill-'));await launch()})
async function launch(language='es'){
 const {ELECTRON_RUN_AS_NODE:_,...env}=process.env
 app=await electron.launch({chromiumSandbox:true,executablePath:process.env.FREYALAB_EXECUTABLE||electronPath as unknown as string,args:process.env.FREYALAB_EXECUTABLE?[]:[resolve('out/main/index.js')],env:{...env as Record<string,string>,FREYALAB_TEST:'1',FREYALAB_LANG:language,FREYALAB_USER_DATA:join(folder,'profile-'+language)},timeout:60_000})
 page=await app.firstWindow();await page.waitForFunction(()=>!!window.freya);await page.setViewportSize({width:1280,height:720})
}
test.afterEach(async()=>{await closeElectron(app);await rm(folder,{recursive:true,force:true})})
async function open(text:string,name='datos.csv'){const path=join(folder,name);await writeFile(path,text);const [doc]=await page.evaluate(path=>window.freya.openPaths([path]),path);await expect(page.getByRole('grid',{name:'Tabla de datos'})).toBeVisible();await expect(page.getByRole('gridcell').first()).toBeVisible();return{doc,path}}
function cell(row:number,column:string){return page.getByRole('gridcell',{name:`Fila ${row}, ${column}`,exact:true})}
async function values(id:string){return(await readTablePage(page,id,{offset:0,limit:1000,requestId:987654})).rows.map(row=>row.cells)}
async function range(firstRow:number,lastRow:number,column:string,lastColumn=column){
 const grid=page.getByRole('grid',{name:'Tabla de datos'})
 await grid.evaluate((element,row)=>{element.scrollTop=(row-1)*32},firstRow);await cell(firstRow,column).click()
 await grid.evaluate((element,row)=>{element.scrollTop=(row-1)*32},lastRow);await cell(lastRow,lastColumn).click({modifiers:['Shift']})
}

test('REL-1 A: escribir ok en K1:K200 rellena 200 celdas y un deshacer devuelve el original',async()=>{
 const headers=Array.from({length:11},(_,i)=>String.fromCharCode(65+i)),source=headers.join(',')+'\r\n'+Array.from({length:200},(_,i)=>headers.map((name,j)=>j===10?`anterior ${i+1}`:name).join(',')).join('\r\n')+'\r\n'
 const {doc,path}=await open(source),grid=page.getByRole('grid',{name:'Tabla de datos'})
 await grid.evaluate(element=>{element.scrollLeft=1800});await range(1,200,'K');await page.keyboard.type('ok')
 const dialog=page.getByRole('dialog',{name:'Escribir en 200 celdas',exact:true})
 await expect(dialog).toBeVisible();await expect(dialog.getByLabel('Valor del rango',{exact:true})).toHaveValue('ok');await expect(dialog.getByRole('button',{name:'Aplicar cambio',exact:true})).toBeEnabled()
 for(const theme of ['light','dark']){await page.evaluate(theme=>window.freya.setSettings({tema:theme as 'light'|'dark'}),theme);await expect.poll(()=>page.locator('html').evaluate(node=>node.classList.contains('dark'))).toBe(theme==='dark');await expect(dialog).toBeVisible();expect((await page.evaluate(()=>window.freya.documents())).find(value=>value.id===doc.id)).toMatchObject({dirty:false,revision:doc.revision});await page.screenshot({path:test.info().outputPath(`rel1-escribir-${theme}-1280x720.png`)})}
 await dialog.getByLabel('Valor del rango',{exact:true}).press('Enter');await expect(dialog).toHaveCount(0)
 await expect(cell(200,'K')).toBeFocused();await expect.poll(async()=>(await values(doc.id)).map(row=>row[10])).toEqual(Array(200).fill('ok'))
 await page.keyboard.press('ControlOrMeta+Z');await expect.poll(()=>values(doc.id)).toEqual(Array.from({length:200},(_,i)=>headers.map((name,j)=>j===10?`anterior ${i+1}`:name)))
 expect(await readFile(path,'utf8')).toBe(source)
})


test('REL-1 A: una celda sustituye su contenido al escribir y Esc conserva el original',async()=>{
 const source='ID,Nota\n001,anterior\n002,conservar\n',{doc,path}=await open(source)
 await cell(1,'Nota').click();await page.keyboard.type('x')
 const input=page.getByLabel('Editar celda',{exact:true});await expect(input).toBeFocused();await expect(input).toHaveValue('x')
 await input.press('Escape');await expect(input).toHaveCount(0);expect(await values(doc.id)).toEqual([['001','anterior'],['002','conservar']])
 await cell(1,'Nota').click();await page.keyboard.type('x');await input.press('Enter')
 await expect.poll(()=>values(doc.id)).toEqual([['001','x'],['002','conservar']]);expect(await readFile(path,'utf8')).toBe(source)
})

test('REL-1 B: la pista de rango es visible sin anuncios repetidos y desaparece con una celda',async()=>{
 await open('ID,Nota\n001,primera\n002,segunda\n')
 await cell(1,'Nota').click();await expect(page.locator('.rel1-hint-essential')).toHaveCount(0)
 await page.keyboard.press('Shift+ArrowDown')
 const hint=page.locator('.rel1-hint-essential');await expect(hint).toBeVisible();await expect(hint).toContainText('Escribe para rellenar')
 // Cada parte de la pista es una celda de rejilla y su espacio inicial se colapsa: medir el hueco visible antes de «·».
 const gap=await page.locator('.rel1-range-hint').evaluate(node=>{const shortcuts=node.querySelector('.rel1-hint-shortcuts')!,walker=document.createTreeWalker(shortcuts,NodeFilter.SHOW_TEXT);let text=walker.nextNode();while(text&&!text.textContent!.includes('·'))text=walker.nextNode();const range=document.createRange(),start=text!.textContent!.indexOf('·');range.setStart(text!,start);range.setEnd(text!,start+1);return range.getBoundingClientRect().left-node.querySelector('.rel1-hint-essential')!.getBoundingClientRect().right})
 expect(gap).toBeGreaterThanOrEqual(2)
 expect(await hint.evaluate(node=>!!node.closest('[aria-live],[role="status"]'))).toBe(false)
 const rectangle=await hint.boundingBox();expect(rectangle).not.toBeNull();expect(rectangle!.x).toBeGreaterThanOrEqual(0);expect(rectangle!.x+rectangle!.width).toBeLessThanOrEqual(1280)
 const visible=await hint.evaluate(node=>{const text=node.getBoundingClientRect(),parent=node.parentElement!.getBoundingClientRect();return{text:{left:text.left,right:text.right},parent:{left:parent.left,right:parent.right}}});expect(visible.text.left).toBeGreaterThanOrEqual(visible.parent.left);expect(visible.text.right).toBeLessThanOrEqual(visible.parent.right)
 for(const theme of ['light','dark']){await page.getByLabel('Tema',{exact:true}).selectOption(theme);await expect.poll(()=>page.locator('html').evaluate(node=>node.classList.contains('dark'))).toBe(theme==='dark');await page.screenshot({path:test.info().outputPath(`rel1-pista-${theme}-1280x720.png`)})}
 await cell(1,'Nota').click();await expect(hint).toHaveCount(0)
})

test('REL-1 D: rellenar hacia abajo tres columnas y 50 filas visibles conserva ocultas y deshace en un paso',async()=>{
 const original=Array.from({length:100},(_,i)=>[String(i+1).padStart(3,'0'),`valor ${i+1}`,`otro ${i+1}`,i%2?'oculta':'visible']),source='ID,Nota,Otro,Grupo\n'+original.map(row=>row.join(',')).join('\n')+'\n',{doc,path}=await open(source)
 await page.getByLabel('Buscar en tabla',{exact:true}).fill('visible');await expect(page.locator('footer')).toContainText('50 de 100 filas')
 await range(1,50,'ID','Otro');await page.keyboard.press('ControlOrMeta+D')
 await expect(page.getByRole('dialog')).toHaveCount(0)
 const expected=original.map((row,i)=>i%2?row:[...original[0].slice(0,3),row[3]])
 await expect(page.locator('#dock-announcement')).toContainText('hacia abajo');await expect(cell(50,'Otro')).toBeFocused();await expect.poll(()=>values(doc.id)).toEqual(expected)
 await page.keyboard.press('ControlOrMeta+Z');await expect.poll(()=>values(doc.id)).toEqual(original);expect(await readFile(path,'utf8')).toBe(source)
})

test('REL-1 E: serie desde 001 hasta 120 por menú de rango conserva ceros y un paso de deshacer',async()=>{
 const original=Array.from({length:120},(_,i)=>i===0?'001':''),source='Código\n'+original.map(value=>`"${value}"`).join('\n')+'\n',{doc,path}=await open(source)
 await range(1,120,'Código');await page.keyboard.press('Shift+F10')
 const menu=page.getByRole('menu',{name:'Acciones del rango',exact:true})
 await expect(menu.getByRole('menuitem',{name:'Rellenar serie…',exact:true})).toBeEnabled();await menu.getByRole('menuitem',{name:'Rellenar serie…',exact:true}).click()
 const dialog=page.getByRole('dialog',{name:'Rellenar serie',exact:true})
 await expect(dialog).toBeVisible();await expect(dialog.getByLabel('Empieza en',{exact:true})).toHaveValue('001');await expect(dialog.getByLabel('Incremento',{exact:true})).toHaveValue('1')
 await dialog.getByRole('button',{name:'Vista previa',exact:true}).click();await expect(dialog.locator('tbody')).toContainText('120')
 for(const theme of ['light','dark']){await page.evaluate(theme=>window.freya.setSettings({tema:theme as 'light'|'dark'}),theme);await expect.poll(()=>page.locator('html').evaluate(node=>node.classList.contains('dark'))).toBe(theme==='dark');await page.screenshot({path:test.info().outputPath(`rel1-serie-${theme}-1280x720.png`)})}
 await dialog.getByRole('button',{name:'Aplicar cambio',exact:true}).click();await expect(dialog).toHaveCount(0)
 await expect(page.locator('#dock-announcement')).toContainText('Serie aplicada');await expect(cell(120,'Código')).toBeFocused();await expect.poll(()=>values(doc.id)).toEqual(Array.from({length:120},(_,i)=>[String(i+1).padStart(3,'0')]))
 await page.keyboard.press('ControlOrMeta+Z');await expect.poll(()=>values(doc.id)).toEqual(original.map(value=>[value]));expect(await readFile(path,'utf8')).toBe(source)
})

test('REL-1 C: Ayuda filtra los tres atajos para rellenar sin duplicar comandos del menú',async()=>{
 await open('ID\n001\n002\n');await runApplicationMenu(app,'help.shortcuts')
 const dialog=page.getByRole('dialog',{name:'Atajos de teclado',exact:true});await expect(dialog).toBeVisible()
 await dialog.getByRole('textbox').fill('rellenar');await expect(dialog.getByRole('heading',{name:'Tabla CSV',exact:true})).toBeVisible()
 const rows=dialog.getByRole('row').filter({hasText:/[Rr]ellena/});await expect(rows).toHaveCount(3)
 for(const action of ['Escribir para rellenar la selección','Rellenar rango','Rellenar hacia abajo'])await expect(dialog.getByRole('cell',{name:action,exact:true})).toBeVisible()
 await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0)
})


test('REL-1 A: tecla muerta abre vacío, recibe la composición y Esc nunca modifica el rango',async()=>{
 const source='ID,Nota\n001,antes\n002,después\n',{doc,path}=await open(source),original=await values(doc.id)
 await range(1,2,'Nota');await cell(2,'Nota').dispatchEvent('keydown',{key:'Dead',code:'Quote',bubbles:true})
 const dialog=page.getByRole('dialog',{name:'Escribir en 2 celdas',exact:true}),input=dialog.getByLabel('Valor del rango',{exact:true})
 await expect(input).toBeFocused();await expect(input).toHaveValue('')
 // CDP simula el texto compuesto; la distribución física del teclado español se verifica a mano.
 await input.dispatchEvent('compositionstart',{data:''});await input.dispatchEvent('keydown',{key:'Enter',isComposing:true,bubbles:true});await expect(dialog).toBeVisible()
 await page.keyboard.insertText('ó');await input.dispatchEvent('compositionend',{data:'ó'});await expect(input).toHaveValue('ó')
 await input.press('Shift+Enter');await expect(input).toHaveValue('ó\n');await input.press('Escape');await expect(dialog).toHaveCount(0)
 expect(await values(doc.id)).toEqual(original);expect(await readFile(path,'utf8')).toBe(source)
})

test('REL-1 E: la serie inválida explica el motivo y no permite aplicar',async()=>{
 const {doc,path}=await open('Código\n001\n002\n'),original=await values(doc.id),before=await readFile(path,'utf8')
 await range(1,2,'Código');await runApplicationMenu(app,'edit.commandPalette')
 const palette=page.getByRole('dialog',{name:'Comandos CSV',exact:true});await palette.getByLabel('Buscar comando CSV',{exact:true}).fill('Rellenar serie')
 await palette.getByRole('button',{name:/Rellenar serie/}).click()
 const dialog=page.getByRole('dialog',{name:'Rellenar serie',exact:true});await dialog.getByLabel('Empieza en',{exact:true}).fill('lunes')
 await expect(dialog).toContainText('La serie necesita un número o una fecha AAAA-MM-DD.')
 await expect(dialog.getByRole('button',{name:'Aplicar cambio',exact:true})).toBeDisabled()
 await page.keyboard.press('Escape');expect(await values(doc.id)).toEqual(original);expect(await readFile(path,'utf8')).toBe(before)
})

test('REL-1 protección: las operaciones nuevas se rechazan en una muestra desde el proceso principal',async()=>{
 const source='ID,Nota\n001,antes\n002,después\n003,'+'x'.repeat(1024*1024+1)+'\n',{doc,path}=await open(source)
 expect(doc.readonly).toBe(true);expect(doc.large).not.toBe(true)
 await cell(1,'Nota').click();await page.keyboard.press('Shift+ArrowDown');await page.keyboard.type('x')
 await expect(page.getByRole('dialog')).toHaveCount(0);await expect(page.getByLabel('Editar celda',{exact:true})).toHaveCount(0);await expect(page.locator('.rel1-hint-essential')).toHaveCount(0)
 const attempts=await page.evaluate(async doc=>{
  const range={top:0,bottom:1,left:1,right:1,revision:doc.revision,query:{offset:0,limit:100,requestId:1}}
  const results:string[]=[]
  for(const operation of ['fillDown','series'] as const){try{await window.freya.tableEdit(doc.id,{type:'range',range,operation,value:'1',increment:'1'});results.push('aceptado')}catch(error){results.push(String(error))}}
  return results
 },doc)
 expect(attempts).toHaveLength(2);for(const error of attempts)expect(error).toMatch(/solo lectura/)
 expect((await page.evaluate(()=>window.freya.documents()))[0].dirty).toBe(false);expect(await readFile(path,'utf8')).toBe(source)
})


test('REL-1 A: Intro durante la composición de una celda no aplica ni cierra el editor',async()=>{
 const {doc}=await open('ID,Nota\n001,antes\n002,conservar\n')
 await cell(1,'Nota').click();await page.keyboard.type('x')
 const input=page.getByLabel('Editar celda',{exact:true});await expect(input).toBeFocused()
 await input.dispatchEvent('compositionstart',{data:''});await input.dispatchEvent('keydown',{key:'Enter',isComposing:true,keyCode:229,bubbles:true})
 await expect(input).toBeFocused();expect(await values(doc.id)).toEqual([['001','antes'],['002','conservar']])
 await input.dispatchEvent('compositionend',{data:'x'});await input.press('Escape')
})


test('REL-1 D: 10 000 celdas se aplican directamente y 10 001 necesitan vista previa cancelable',async()=>{
 for(const count of [10_000,10_001]){
  const source='Código\nbase\n'+'otra\n'.repeat(count-1),{doc,path}=await open(source,`limite-${count}.csv`)
  await cell(1,'Código').click();await page.keyboard.press('ControlOrMeta+A');await page.keyboard.press('ControlOrMeta+D')
  const dialog=page.getByRole('dialog',{name:'Rellenar hacia abajo',exact:true})
  if(count===10_000){
   await expect(dialog).toHaveCount(0)
   await expect(page.locator('#dock-announcement')).toContainText('hacia abajo');await expect(cell(count,'Código')).toBeFocused();await expect.poll(async()=>(await readTablePage(page,doc.id,{offset:count-1,limit:1,requestId:987654})).rows[0]?.cells[0]).toBe('base')
   await page.keyboard.press('ControlOrMeta+Z')
   await expect.poll(async()=>(await readTablePage(page,doc.id,{offset:count-1,limit:1,requestId:987654})).rows[0]?.cells[0]).toBe('otra')
  }else{
   await expect(dialog).toBeVisible();await expect(dialog.getByRole('button',{name:'Aplicar cambio',exact:true})).toBeEnabled()
   await dialog.getByRole('button',{name:'Cancelar',exact:true}).press('Enter');await expect(dialog).toHaveCount(0)
   expect((await readTablePage(page,doc.id,{offset:count-1,limit:1,requestId:987654})).rows[0].cells[0]).toBe('otra')
   expect((await page.evaluate(()=>window.freya.documents())).find(value=>value.id===doc.id)?.dirty).toBe(false)
  }
  expect(await readFile(path,'utf8')).toBe(source)
 }
})

test('REL-1 idiomas: teclado en inglés y en-XA, controles visibles con colores forzados',async()=>{
 const source='ID,Nota\n001,antes\n002,después\n'
 for(const language of ['en','en-XA'] as const){
  await closeElectron(app);await launch(language)
  const {doc,path}=await open(source,`datos-${language}.csv`)
  await page.emulateMedia({forcedColors:'active',reducedMotion:'reduce'})
  await range(1,2,'Nota')
  const hint=page.locator('.rel1-hint-essential');await expect(hint).toContainText(t('csv.range.hint.start',{},language))
  await page.keyboard.type('x')
  const dialog=page.getByRole('dialog',{name:t('range.rel1.typingTitle',{count:'2'},language),exact:true}),input=dialog.getByLabel('Valor del rango',{exact:true})
  await expect(input).toBeFocused();await expect(input).toHaveValue('x')
  const style=await input.evaluate(node=>{const style=getComputedStyle(node);return{outline:parseFloat(style.outlineWidth),color:style.outlineColor}})
  expect(style.outline).toBeGreaterThanOrEqual(2);expect(style.color).not.toBe('rgba(0, 0, 0, 0)')
  const rectangle=await dialog.boundingBox();expect(rectangle!.x).toBeGreaterThanOrEqual(0);expect(rectangle!.x+rectangle!.width).toBeLessThanOrEqual(1280);expect(rectangle!.y+rectangle!.height).toBeLessThanOrEqual(720)
  await input.press('Escape');await expect(dialog).toHaveCount(0)
  expect(await values(doc.id)).toEqual([['001','antes'],['002','después']]);expect(await readFile(path,'utf8')).toBe(source)
 }
})


test('REL-1 A: rellenar todas las coincidencias conserva el foco en la tabla vacía y permite deshacer',async()=>{
 const source='ID,Nota\r\n001,anterior\r\n002,anterior\r\n',{doc,path}=await open(source),grid=page.getByRole('grid',{name:'Tabla de datos'}),originalHash=createHash('sha256').update(await readFile(path)).digest('hex')
 await page.getByLabel('Buscar en tabla',{exact:true}).fill('anterior')
 await expect(cell(1,'Nota').locator('mark')).toHaveText('anterior')
 await range(1,2,'Nota');await page.keyboard.type('ok')
 const dialog=page.getByRole('dialog',{name:'Escribir en 2 celdas',exact:true})
 await expect(dialog.getByLabel('Valor del rango',{exact:true})).toHaveValue('ok');await dialog.getByLabel('Valor del rango',{exact:true}).press('Enter');await expect(dialog).toHaveCount(0)
 await expect(grid).toHaveAttribute('aria-rowcount','1');await expect(page.locator('footer')).toContainText('0 de 2 filas')
 await expect(grid).toBeFocused();await page.keyboard.press('ControlOrMeta+Z')
 await expect(cell(1,'Nota')).toHaveText('anterior');await expect(cell(2,'Nota')).toHaveText('anterior');await expect(grid).toHaveAttribute('aria-rowcount','3')
 expect(await values(doc.id)).toEqual([['001','anterior'],['002','anterior']])
 expect(createHash('sha256').update(await readFile(path)).digest('hex')).toBe(originalHash)
})


test('REL-1 con LEC-1: lectura bloquea escribir, hacia abajo y serie con su motivo; permite copiar',async()=>{
 const source='ID,Valor\r\n001,1\r\n002,2\r\n003,3\r\n',{doc,path}=await open(source),reason=t('ui.reason.reading')
 await page.evaluate(id=>window.freya.setLocked(id,true),doc.id)
 await expect(page.locator('.reading-banner')).toBeVisible()
 await range(1,2,'Valor')
 await expect(page.locator('.rel1-hint-essential')).toHaveCount(0)
 await page.keyboard.type('x')
 await expect(page.getByRole('dialog')).toHaveCount(0)
 await expect(page.getByRole('textbox',{name:'Editar celda',exact:true})).toHaveCount(0)
 await expect(page.locator('#dock-announcement')).toHaveText(reason)
 await page.keyboard.press('ControlOrMeta+d')
 await expect(page.locator('#dock-announcement')).toHaveText(reason)
 await page.keyboard.press('Shift+F10')
 const menu=page.getByRole('menu',{name:t('csv.context.rangeMenu'),exact:true})
 for(const name of [t('csv.shortcut.fillDown'),t('csv.range.series.action')]){
  const action=menu.getByRole('menuitem',{name,exact:true})
  await expect(action).toBeDisabled();await expect(action).toHaveAttribute('title',reason)
 }
 await expect(menu.getByRole('menuitem',{name:t('csv.context.copy'),exact:true})).toBeEnabled()
 await page.keyboard.press('Escape')
 const rangeQuery={top:0,bottom:1,left:1,right:1,revision:doc.revision,query:{offset:0,limit:100,requestId:1}}
 const originalHash=createHash('sha256').update(source).digest('hex')
 for(const operation of ['fillDown','series'] as const){
  const edit={type:'range' as const,range:rangeQuery,operation,value:'1',increment:'1'}
  // La vista previa es una lectura; conserva bytes/revisión y aplicar se rechaza en main.
  await page.evaluate(({id,edit})=>window.freya.rangePreview(id,edit),{id:doc.id,edit})
  expect((await page.evaluate(()=>window.freya.documents())).find(item=>item.id===doc.id)).toMatchObject({locked:true,readonly:false,dirty:false,revision:doc.revision})
  expect(createHash('sha256').update(await readFile(path)).digest('hex')).toBe(originalHash)
  await expect(page.evaluate(({id,edit})=>window.freya.tableEdit(id,edit),{id:doc.id,edit})).rejects.toThrow(t('reading.error.locked'))
 }
 expect(await values(doc.id)).toEqual([['001','1'],['002','2'],['003','3']])
 expect((await page.evaluate(()=>window.freya.documents())).find(item=>item.id===doc.id)).toMatchObject({locked:true,readonly:false,dirty:false,revision:doc.revision})
 expect(await readFile(path,'utf8')).toBe(source)
 await page.evaluate(id=>window.freya.setLocked(id,false),doc.id)
 await expect(page.locator('.reading-banner')).toHaveCount(0)
 await range(1,2,'Valor');await expect(page.locator('.rel1-hint-essential')).toBeVisible();await page.keyboard.press('ControlOrMeta+d')
 await expect.poll(()=>values(doc.id)).toEqual([['001','1'],['002','1'],['003','3']])
 await page.keyboard.press('ControlOrMeta+z')
 await expect.poll(()=>values(doc.id)).toEqual([['001','1'],['002','2'],['003','3']])
 expect(await readFile(path,'utf8')).toBe(source)
})

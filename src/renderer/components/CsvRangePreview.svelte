<script lang="ts">
 import {t,plural,formatNumber,getUILanguage} from '../lib/i18n.svelte'
 import {controlHint} from '../lib/control-hint'
 import {onMount,onDestroy,untrack} from 'svelte'
 import type {TableRangeEdit,TableRangePreview} from '../../shared/types'
 import {createFillSeries,isFillSeriesDate} from '../../shared/fill-series'
 let {id,initial,typing=false,cut=false,documentScope=false,column,onapply,onclose,onerror}:{id:string;initial:TableRangeEdit;typing?:boolean;cut?:boolean;documentScope?:boolean;column?:{name:string;rows:number;hidden?:number;title:string};onapply:(edit:TableRangeEdit,cancelled:()=>boolean)=>Promise<string|null>;onclose:()=>void;onerror:(text:string)=>void}=$props()
 let edit=$state(untrack(()=>structuredClone($state.snapshot(initial)))),preview=$state<TableRangePreview|null>(null),busy=$state(false),message=$state(''),processed=$state(0),external=$state(false),dialog:HTMLDialogElement
 let active:string|undefined,cancelled=false,closing=false,composing=false,automatic:ReturnType<typeof setTimeout>|undefined
 let applying=$state(false),valueInput=$state<HTMLTextAreaElement>()
 const cells=$derived((initial.range.bottom-initial.range.top+1)*(initial.range.right-initial.range.left+1))
 const labels={fill:'Rellenar rango',clear:'Vaciar rango',trim:'Quitar espacios del rango',upper:'Mayúsculas en el rango',lower:'Minúsculas en el rango',replace:'Reemplazar en el rango',paste:'Pegar bloque en el rango'}
 const dateStart=$derived(edit.operation==='series'&&isFillSeriesDate(edit.value??''))
 const seriesError=$derived.by(()=>{
  getUILanguage();if(edit.operation!=='series')return ''
  try{createFillSeries(edit.value??'',edit.increment??'1',edit.unit??'days')(initial.range.bottom-initial.range.top);return ''}catch(error){return String(error).replace(/^Error: /,'')}
 })
 function rangeHint(reason:Parameters<typeof controlHint>[0]){return seriesError?{title:seriesError,'aria-describedby':'range-preview-status'}:controlHint(reason)}
 const columnScope=$derived(column?plural('csv.columnClean.scope'+(column.hidden?column.hidden===1?'HiddenOne':'HiddenOther':''),column.rows,column.hidden?{hidden:formatNumber(column.hidden)}:{}):'')
 const beforePreview=(value:string)=>column?value.replace(/^\s+|\s+$/gu,spaces=>'·'.repeat([...spaces].length)):value
 function stop(){clearTimeout(automatic);automatic=undefined;cancelled=true;const request=active;active=undefined;busy=false;if(request)void window.freya.cancelAnalysis(id,request).catch(()=>{})}
 function invalidate(){stop();preview=null;message='Pulsa Vista previa para revisar estos valores.';if(typing&&!composing)automatic=setTimeout(()=>{automatic=undefined;void inspect()},120)}
 function typedEnter(event:KeyboardEvent){
  if(!typing||event.key!=='Enter'||event.shiftKey||event.isComposing||event.keyCode===229||composing)return
  event.preventDefault();if(applying||external)return
  stop();void inspect().then(ready=>{if(ready)void apply()})
 }
 function cancelPreparation(){
  cancelled=true;preview=null
  if(applying&&active){message='Solicitando cancelación. Si el cambio ya se aplicó, se podrá deshacer.';void window.freya.cancelAnalysis(id,active).catch(error=>onerror(String(error)));return}
  stop();message='Preparación cancelada. Pulsa Vista previa para volver a calcular.'
 }
 function close(){if(applying){closing=true;cancelPreparation()}else{stop();onclose()}}
 onDestroy(stop)
 onMount(()=>{dialog.showModal();const unsubscribe=window.freya.onEvent(event=>{if(event.type==='analysis'&&event.progress&&event.progress.requestId===active){processed=event.progress.rows;if(!cancelled)message=event.progress.phase}else if(event.type==='external'&&event.id===id){external=true;cancelPreparation();message='El archivo cambió en disco. Cierra este diálogo y revisa o recarga el documento.'}});if(typing&&valueInput){valueInput.focus();valueInput.setSelectionRange(valueInput.value.length,valueInput.value.length)}if(typing||documentScope||!['fill','replace'].includes(edit.operation))void inspect();return unsubscribe})
 async function inspect(){
  if(busy||external||seriesError)return false;stop();cancelled=false;preview=null;processed=0;busy=true
  const change={...$state.snapshot(edit),requestId:crypto.randomUUID()};active=change.requestId;message='Calculando vista previa…'
  try{const result=await window.freya.rangePreview(id,change);if(active===change.requestId){preview=result;message=`${result.changed.toLocaleString()} de ${result.cells.toLocaleString()} celdas cambiarán.`;return true}}catch(error){if(active===change.requestId){message='No se pudo preparar el cambio. '+String(error).replace(/^.*Error: /,'');onerror(String(error))}}finally{if(active===change.requestId){active=undefined;busy=false}}
  return false
 }
 async function apply(){
  if(!preview?.changed||busy||external||seriesError)return
  const change={...$state.snapshot(edit),requestId:crypto.randomUUID()};active=change.requestId;applying=true;cancelled=false;busy=true;processed=0;message=cut?'Copiando el rango antes de preparar el borrado…':'Preparando el cambio…'
  try{const error=await onapply(change,()=>cancelled);if(active!==change.requestId)return;if(error===null||closing)onclose();else{preview=null;message='El cambio no se aplicó. '+error}}finally{applying=false;if(active===change.requestId){active=undefined;busy=false}}
 }
</script>
<dialog bind:this={dialog} aria-labelledby="range-preview-title" oncancel={event=>{event.preventDefault();close()}}>
 <h3 id="range-preview-title">{typing?t('range.rel1.typingTitle',{count:formatNumber(cells)}):documentScope?'Reemplazar en documento':cut?'Cortar rango':column?column.title:edit.operation==='series'?t('range.rel1.seriesTitle'):edit.operation==='fillDown'?t('range.rel1.fillDownTitle'):labels[edit.operation]}</h3>
 <p>{column?columnScope:documentScope?'Documento completo: incluye filas ocultas por búsqueda o filtros y las columnas indicadas en la vista previa. Reemplazo literal que distingue mayúsculas; no cambia encabezados.':'Solo las celdas del rango visible. Los encabezados y las filas ocultas se conservan.'} Un paso de deshacer.</p>
 <form onsubmit={event=>{event.preventDefault();void inspect()}}>
  {#if edit.operation==='replace'}<label>Buscar <input aria-label="Buscar dentro del rango" bind:value={edit.find} oninput={invalidate} required disabled={busy||external}/></label>{/if}
  {#if ['fill','replace'].includes(edit.operation)}<label>{edit.operation==='fill'?'Valor para todas las celdas':'Reemplazar por'}<textarea aria-label="Valor del rango" bind:this={valueInput} bind:value={edit.value} oninput={invalidate} onkeydown={typedEnter} oncompositionstart={()=>{composing=true;stop();preview=null}} oncompositionend={()=>{composing=false;invalidate()}} disabled={(typing?applying:busy)||external} rows="3"></textarea></label>{/if}
  {#if edit.operation==='series'}
   <div class="series-fields">
    <label>{t('range.rel1.start')}<input bind:value={edit.value} oninput={invalidate} disabled={applying||external} aria-invalid={!!seriesError} aria-describedby={seriesError?'range-preview-status':undefined}/></label>
    <label>{t('range.rel1.increment')}<input bind:value={edit.increment} oninput={invalidate} disabled={applying||external} inputmode="decimal" aria-invalid={!!seriesError} aria-describedby={seriesError?'range-preview-status':undefined}/></label>
    {#if dateStart}<label>{t('range.rel1.unit')}<select bind:value={edit.unit} onchange={invalidate} disabled={applying||external}><option value="days">{t('range.rel1.days')}</option><option value="months">{t('range.rel1.months')}</option></select></label>{/if}
   </div>
   {#if dateStart&&edit.unit==='months'}<p>{t('range.rel1.monthHint')}</p>{/if}
  {/if}
  <button aria-busy={busy} {...rangeHint(busy?'busy':external?'external':null)} type="submit" disabled={busy||external||!!seriesError}>{#if busy}<span class="button-spinner" aria-hidden="true"></span>{/if}<span class:busy-label={busy} data-loading={t('ui.button.calculating')}>Vista previa</span></button>
 </form>
 <p role="status" id="range-preview-status">{seriesError||message}</p>
 {#if busy}<div class="progress"><progress aria-label="Preparación del rango"></progress><span>{processed.toLocaleString()} filas revisadas</span><button class="btn-ghost" onclick={cancelPreparation}>Cancelar preparación</button></div>{/if}
 {#if preview?.samples.length}<div class="preview-scroll"><table><caption>{edit.operation==='series'?t('range.rel1.seriesPreview'):'Hasta ocho ejemplos; textos abreviados a 256 caracteres.'}</caption><thead><tr><th>Fila / columna</th><th>Antes</th><th>Después</th></tr></thead><tbody>{#each preview.samples as sample}<tr><th>{sample.row+1} / {sample.column+1}</th><td><pre>{beforePreview(sample.before)}</pre></td><td><pre>{sample.after}</pre></td></tr>{/each}</tbody></table></div>{/if}
 <p>La preparación se puede cancelar. El cambio final se aplica completo y se puede deshacer. Cerrar mientras se aplica solicita cancelación y espera su resultado.</p>
 {#if cut}<p>Aplicar copia el rango al portapapeles y después vacía sus celdas. Si falla la copia o cancelas antes del borrado, los datos se conservan. Una copia al portapapeles ya iniciada puede terminar.</p>{/if}
 <div class="actions"><button aria-busy={busy} {...rangeHint(busy?'busy':external?'external':!preview?'preview':!preview.changed?'noChanges':null)} class="primary" disabled={busy||external||!!seriesError||!preview?.changed} onclick={()=>void apply()}>{#if busy}<span class="button-spinner" aria-hidden="true"></span>{/if}<span class:busy-label={busy} data-loading={t('ui.button.calculating')}>Aplicar cambio</span></button><button class="btn-ghost" onclick={close}>Cancelar</button></div>
</dialog>
<style>
 dialog{margin:auto;width:min(680px,90vw);max-height:80vh;overflow:auto;color:var(--text);background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:20px}dialog::backdrop{background:#0007}h3{margin:0 0 10px;font-size:16px}p,caption{font-size:12px;line-height:1.5;color:var(--muted)}form,label{display:flex;flex-direction:column;gap:8px}form button{align-self:flex-start}input,textarea,select{padding:8px;font:inherit;color:var(--text);background:var(--input);border:1px solid var(--border);border-radius:var(--radius-control)}.series-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px}.series-fields input,.series-fields select{min-width:0;width:100%;box-sizing:border-box}input:focus-visible,textarea:focus-visible,select:focus-visible,button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}table{font-size:12px;width:100%;border-collapse:collapse}td,th{padding:6px;border:1px solid var(--border);text-align:left}pre{white-space:pre-wrap;overflow-wrap:anywhere;max-width:230px;margin:0;font-size:11px}.preview-scroll{max-height:250px;overflow:auto}.progress{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:12px}.actions{display:flex;justify-content:flex-end;gap:8px;margin-top:14px}button{appearance:none;font-size:12px}button.primary{color:white}
</style>

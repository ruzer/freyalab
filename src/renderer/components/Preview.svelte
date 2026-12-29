<script lang="ts">
 import {controlHint} from '../lib/control-hint'
 import {tick,onMount,onDestroy,untrack} from 'svelte'
 import Diagram from './Diagram.svelte'
 import type {DiagramError} from '../lib/diagram-errors'
 import {matchDiagramBlocks,diagramDocumentLine,type DiagramBlock} from '../lib/diagram-diagnostics'
 import type {DiagramDiagnostics,DiagramMark} from '../lib/diagram-marks'
 import {explainDiagramError} from '../lib/diagram-errors'
 import {markdownHTML,diagramSVG,validateDiagram,standaloneHTML,decodeFragment,type Heading} from '../lib/render'
 import {currentHeading,type HeadingMetric} from '../lib/outline'
 import {parseTags} from '../../shared/front-matter'
 import type {TaskReference} from '../lib/markdown-tasks'
 import {bibliographyPath} from '../../shared/bibliography-source'
 import {presentCitations} from '../lib/remark-citations'
 import {t} from '../lib/i18n.svelte'
 import PreviewSearch from './PreviewSearch.svelte'
 let {text,id,path=null,dark=false,readonly=true,renderEnabled=true,ontask,onheadings,onerror,oncurrent,onfiltertag,candidates,ondiagnostics,onlocateimage,initialScroll,onsession}:{initialScroll?:number;onsession?:(ratio:number)=>void;path?:string|null;onlocateimage?:(id:string,snapshot:string,source:string)=>void|Promise<void>;candidates?:{source:string;blocks:DiagramBlock[];complete:boolean};ondiagnostics?:(value:DiagramDiagnostics)=>void;text:string;id:string;dark?:boolean;readonly?:boolean;renderEnabled?:boolean;ontask?:(id:string,snapshot:string,reference:TaskReference)=>boolean;onfiltertag?:(tag:string)=>void;oncurrent?:(id:string|undefined)=>void;onheadings:(headings:Heading[],source:string)=>void;onerror:(message:string)=>void}=$props()
 let busy=$state(false),announcement=$state(''),container:HTMLElement,article=$state<HTMLElement>(null!)
 let renderForExport=$state(false)
 let pendingScroll=untrack(()=>initialScroll)
 export function sessionPosition(){return container?container.scrollTop/Math.max(1,container.scrollHeight-container.clientHeight):0}
 function sessionScrolled(){publishCurrent();if(pendingScroll===undefined)onsession?.(sessionPosition())}
 function stopRestoringScroll(){pendingScroll=undefined}
 // Cambiar el estado de guardado no vuelve a preparar contenido y recursos idénticos.
 const renderText=$derived(text),renderId=$derived(id),renderPath=$derived(path),renderTheme=$derived(dark),shouldRender=$derived(renderEnabled||renderForExport)
 let frontMatter=$state<string|undefined>(undefined),documentWarnings=$state<string[]>([])
 const tags=$derived(parseTags(frontMatter))
 let diagramBlocks:{source:string;documentSource:string;dark:boolean;node:HTMLElement}[]=[]
 let renderDiagnostics=$state<{source:string;results:{source:string;error?:DiagramError}[]}|undefined>(),diagnosticGeneration=0
 $effect(()=>{
  const source=renderText,theme=renderTheme,enabled=shouldRender,token=++diagnosticGeneration
  const blocks=candidates?.source===source&&candidates.complete?candidates.blocks:undefined,rendered=renderDiagnostics
  const publish=(results:{source:string;error?:DiagramError}[],matches:(DiagramBlock|undefined)[])=>{
   if(token!==diagnosticGeneration||disposed)return
   const marks:DiagramMark[]=[]
   results.forEach((result,index)=>{const line=result.error&&result.error.kind!=='tipo'&&matches[index]?diagramDocumentLine(matches[index]!,result.error.line):undefined;if(line&&result.error)marks.push({line,error:result.error})})
   ondiagnostics?.({source,generation:token,marks,errors:results.flatMap(result=>result.error?[result.error]:[])})
  }
  if(enabled){if(rendered?.source===source)publish(rendered.results,matchDiagramBlocks(rendered.results.map(result=>result.source),blocks??[]));return}
  if(!blocks)return
  const timer=setTimeout(async()=>{
   const results:{source:string;error?:DiagramError}[]=[]
   for(const [index,block] of blocks.entries()){
    if(token!==diagnosticGeneration||disposed)return
    try{await validateDiagram(block.source,theme);results.push({source:block.source})}
    catch(error){results.push({source:block.source,error:explainDiagramError(error instanceof Error?error.message:String(error),block.source)})}
    if(token!==diagnosticGeneration||disposed)return
    if(index<blocks.length-1)await new Promise<void>(resolve=>setTimeout(resolve,0))
   }
   publish(results,blocks)
  },150)
  return()=>clearTimeout(timer)
 })
 let expanded=$state<{source:string;documentSource:string;index:number;type:string}|undefined>(),modal=$state<HTMLDialogElement>()
 const expandedChanged=$derived(!!expanded&&expanded.documentSource!==text)
 function diagramType(node:HTMLElement){const type=node.querySelector('svg')?.getAttribute('aria-roledescription')??'Mermaid';return type.startsWith('flowchart')?'flujo':type.startsWith('sequence')?'secuencia':type}
 function closeExpanded(){const previous=expanded;expanded=undefined;if(previous)void tick().then(()=>diagramBlocks[previous.index]?.node.querySelector<HTMLButtonElement>('.diagram-expand')?.focus({preventScroll:true}))}
 function expandDiagram(event:MouseEvent){
  const button=(event.target as Element).closest<HTMLButtonElement>('.diagram-expand');if(!button)return
  const index=Number(button.dataset.diagramIndex),block=diagramBlocks[index]
  if(!block||!block.node.contains(button)||!block.node.querySelector('svg'))return
  expanded={source:block.source,documentSource:block.documentSource,index,type:diagramType(block.node)}
 }
 $effect(()=>{if(expanded)void tick().then(()=>{if(modal?.isConnected&&!modal.open)modal.showModal()})})
 let imageTargets=new WeakMap<HTMLButtonElement,{id:string;snapshot:string;source:string}>()
 export function focus(){container?.focus({preventScroll:true})}
 let searchControl:PreviewSearch
 export async function search(){await searchControl?.search()}
 function locateMissingImage(event:MouseEvent){const button=(event.target as Element).closest<HTMLButtonElement>('.image-locate'),target=button&&imageTargets.get(button);if(!button||!target)return;event.preventDefault();event.stopPropagation();if(!button.disabled)void onlocateimage?.(target.id,target.snapshot,target.source)}
 let taskTargets=new WeakMap<HTMLInputElement,{id:string;source:string;reference:TaskReference}>()
 let generation=0,completion:Promise<void>=Promise.resolve(),renderError='',missing=0,disposed=false
 let headingNodes:HTMLElement[]=[],metrics:HeadingMetric[]=[],metricFrame=0,viewportHeight=0,scrollHeight=0,lastCurrent:string|undefined|null=null
 function publishCurrent(){
  if(disposed||!viewportHeight)return
  const value=currentHeading(metrics,container.scrollTop,viewportHeight,scrollHeight)
  if(value!==lastCurrent){lastCurrent=value;oncurrent?.(value)}
 }
 function measureHeadings(){
  metricFrame=0
  if(disposed||!container?.clientHeight){viewportHeight=0;return}
  const origin=container.getBoundingClientRect().top+container.clientTop-container.scrollTop
  metrics=[]
  for(const heading of headingNodes){
   if(!heading.isConnected||!heading.checkVisibility())continue
   const rect=heading.getBoundingClientRect()
   if(rect.height>0)metrics.push({id:heading.id,top:rect.top-origin})
  }
  viewportHeight=container.clientHeight;scrollHeight=container.scrollHeight;if(pendingScroll!==undefined&&!busy&&(article.childElementCount||!text.trim())){const ratio=pendingScroll;pendingScroll=undefined;scrollRatio(ratio)}publishCurrent()
 }
 function scheduleMetrics(){if(!metricFrame&&!disposed)metricFrame=requestAnimationFrame(measureHeadings)}
 export function scrollToHeading(anchor:string){
  if(!anchor){container?.scrollTo({top:0,behavior:'smooth'});return}
  const fragment=decodeFragment(anchor),target=article?.querySelector<HTMLElement>(`[id="${CSS.escape(fragment)}"]`)
  if(!target){onerror(`No encontré la sección “${fragment}” en este documento`);return}
  for(let parent=target.parentElement;parent&&parent!==container;parent=parent.parentElement)if(parent instanceof HTMLDetailsElement)parent.open=true
  if(target.tabIndex<0&&!target.hasAttribute('tabindex')){target.tabIndex=-1;target.addEventListener('blur',()=>target.removeAttribute('tabindex'),{once:true})}
  target.scrollIntoView({behavior:'smooth',block:'start'});target.focus({preventScroll:true})
 }
 export function scrollRatio(ratio:number){if(container) container.scrollTop=ratio*Math.max(0,container.scrollHeight-container.clientHeight)}
 export function missingImages(){return missing}
 export async function exportHTML(){
  renderForExport=true
  try{
   await tick();while(busy&&!disposed)await completion
   if(disposed)throw new Error('El documento se cerró antes de terminar la vista previa.')
   if(renderError)throw new Error(renderError)
   const copy=article?.cloneNode(true) as HTMLElement|undefined
   if(copy&&diagramBlocks.length){
    const cloned=copy.querySelectorAll('*'),targets=new Map(Array.from(article.querySelectorAll('*'),(node,index)=>[node,cloned[index]]))
    const diagrams=diagramBlocks.filter(block=>block.node.classList.contains('mermaid-render')).map(block=>({source:block.source,target:targets.get(block.node)}))
    for(const {source,target} of diagrams){
     if(!target)throw new Error('No pude preparar los diagramas. Espera a la vista previa e inténtalo de nuevo.')
     const svg=await diagramSVG(source,false)
     if(disposed)throw new Error('El documento se cerró antes de terminar la vista previa.')
     const block=document.createElement('div');block.className='mermaid-render';block.innerHTML=svg;target.replaceWith(block)
    }
   }
   for(const details of copy?.querySelectorAll<HTMLDetailsElement>('details[data-freya-open]')??[]){details.open=details.dataset.freyaOpen==='1';details.removeAttribute('data-freya-open')}
   for(const button of copy?.querySelectorAll('.image-locate')??[])button.remove()
   for(const input of copy?.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')??[])input.disabled=true
   for(const item of copy?.querySelectorAll('[data-line]')??[])item.removeAttribute('data-line')
   return standaloneHTML(copy?.innerHTML??'','Documento FreyaLab')
  }finally{renderForExport=false}
 }
 $effect(()=>{
  const locked=readonly
  for(const input of article?.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')??[])if(taskTargets.has(input))input.disabled=locked||!ontask
  for(const button of article?.querySelectorAll<HTMLButtonElement>('.image-locate')??[])if(imageTargets.has(button))button.disabled=locked
 })
 $effect(()=>{
  // Guardar como cambia la base de imágenes aunque el texto siga igual.
  void renderPath
  const source=renderText,docId=renderId,theme=renderTheme,enabled=shouldRender,token=++generation
  untrack(()=>searchControl?.invalidate())
  if(!enabled){busy=false;return}
  busy=true;renderError='';missing=0
  let finish:()=>void=()=>{};completion=new Promise<void>(resolve=>finish=resolve)
  const timer=setTimeout(async()=>{
   try{
    const result=await markdownHTML(source)
    if(token!==generation)return
    frontMatter=result.frontMatter;documentWarnings=result.warnings
    const staged=document.createElement('template');staged.innerHTML=result.html
    for(const details of staged.content.querySelectorAll('details'))details.dataset.freyaOpen=details.open?'1':'0'
    const images=Array.from(staged.content.querySelectorAll('img'),image=>{const src=image.getAttribute('src')??'';image.removeAttribute('src');return{image,src}})
    const documentSource=source
    const diagrams=Array.from(staged.content.querySelectorAll('code.language-mermaid'),(code,index)=>{
     const source=code.textContent??'',previous=diagramBlocks[index]
     const node=previous?.source===source&&previous.dark===theme?previous.node:document.createElement('div')
     if(node!==previous?.node){node.className='mermaid-render';node.textContent='Preparando diagrama…'}
     code.parentElement?.replaceWith(node);return{source,documentSource,dark:theme,node}
    })
    // El article tiene un único dueño DOM: publica texto saneado sin serializar otra vez imágenes base64.
    const focusedTask=document.activeElement instanceof HTMLInputElement?taskTargets.get(document.activeElement):undefined
    article.replaceChildren(staged.content);diagramBlocks=diagrams;imageTargets=new WeakMap()
    const ids=new Set(result.headings.map(heading=>heading.id))
    headingNodes=Array.from(article.querySelectorAll<HTMLElement>('h1[id],h2[id],h3[id],h4[id],h5[id],h6[id]')).filter(heading=>ids.has(heading.id))
    onheadings(result.headings,source);scheduleMetrics()
    taskTargets=new WeakMap()
    for(const [index,item] of Array.from(article.querySelectorAll<HTMLElement>('li.task-list-item[data-line]')).entries()){
     const reference=result.tasks[index],input=item.querySelector<HTMLInputElement>(':scope > input[type="checkbox"], :scope > p > input[type="checkbox"]')
     if(!reference||!input||Number(item.dataset.line)!==reference.line)continue
     const label=item.cloneNode(true) as HTMLElement
     for(const nested of label.querySelectorAll('ul,ol'))nested.remove()
     input.setAttribute('aria-label',`Marcar tarea: ${label.textContent?.trim().replace(/\s+/g,' ')??''}`)
     input.disabled=readonly||!ontask;taskTargets.set(input,{id:docId,source,reference})
     if(focusedTask?.id===docId&&focusedTask.reference.from===reference.from&&!input.disabled)input.focus({preventScroll:true})
    }
    const errors:string[]=[],diagnosticResults:{source:string;error?:DiagramError}[]=[]
    const loadImages=async()=>{for(const {image,src} of images){
     const data=await window.freya.image(docId,src).catch(()=>null)
     if(token!==generation)return
     if(data){image.addEventListener('load',scheduleMetrics,{once:true});image.src=data}else{image.removeAttribute('src');const label=image.alt||src;image.alt=`Imagen no disponible: ${label}`;missing++
      if(onlocateimage&&!/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(src)){const wrapper=document.createElement('span'),button=document.createElement('button');wrapper.className='missing-image';button.className='image-locate';button.textContent='Buscar…';button.setAttribute('aria-label',`Buscar imagen: ${label}`);button.disabled=readonly;const anchor=image.closest('a');if(anchor){anchor.after(wrapper);wrapper.append(button)}else{image.replaceWith(wrapper);wrapper.append(image,button)}imageTargets.set(button,{id:docId,snapshot:source,source:src})}}
     scheduleMetrics()
    }}
    const loadDiagrams=async()=>{for(const [index,diagram] of diagrams.entries()){
     try{const svg=await diagramSVG(diagram.source,theme);if(token!==generation)return;const block=document.createElement('div');block.className='mermaid-render';block.innerHTML=svg;const button=document.createElement('button');button.className='diagram-expand';button.dataset.diagramIndex=String(index);button.textContent='⤢ Ampliar';button.setAttribute('aria-label',`Ampliar diagrama de ${diagramType(block)}`);block.append(button);diagram.node.replaceWith(block);diagram.node=block;scheduleMetrics();diagnosticResults.push({source:diagram.source})}
     catch(error){
      if(token!==generation)return
      const explanation=explainDiagramError(error instanceof Error?error.message:String(error),diagram.source)
      diagnosticResults.push({source:diagram.source,error:explanation})
      const block=document.createElement('div');block.className=explanation.kind==='vacio'?'diagram-notice diagram-empty':'diagram-error diagram-notice'
      const title=document.createElement('strong');title.textContent=explanation.title
      const hint=document.createElement('p');hint.textContent=explanation.hint
      const location=explanation.line&&!explanation.atEnd?`Ubicación: línea ${explanation.line} del diagrama${explanation.column?`, columna ${explanation.column}`:''}.`:''
      block.append(title,hint)
      if(location){const paragraph=document.createElement('p');paragraph.textContent=location;block.append(paragraph)}
      if(explanation.kind!=='vacio'){
       const details=document.createElement('details'),summary=document.createElement('summary'),detail=document.createElement('pre')
       summary.textContent='Ver detalle técnico';detail.textContent=explanation.detail;details.append(summary,detail);block.append(details)
      }
      diagram.node.replaceWith(block);diagram.node=block;scheduleMetrics()
      errors.push(`Diagrama ${index+1}. ${explanation.title} ${explanation.hint} ${location}`)
     }
    };if(token===generation){announcement=errors.join(' ');renderDiagnostics={source,results:diagnosticResults}}}
    const loadReferences=async()=>{
     if(!bibliographyPath(result.frontMatter))return
     const library=await window.freya.bibliography(docId,source)
     if(token!==generation||disposed)return
     if(!library.ok){documentWarnings=[...result.warnings,library.error.message];return}
     const presentation=presentCitations(result.citations,library.entries)
     for(const group of presentation.groups){
      const previous=article.querySelector<HTMLElement>(`#${CSS.escape(group.id)}`);if(!previous)continue
      const node=document.createElement(group.href?'a':'span');node.id=group.id;node.className=group.missing?'citation-missing':'document-citation';node.textContent=group.text
      if(group.href)node.setAttribute('href',group.href)
      previous.replaceWith(node)
     }
     const references=article.querySelector('#document-bibliography')
     if(references){
      references.replaceChildren()
      if(presentation.references.length){const title=document.createElement('p'),label=document.createElement('strong');label.textContent=t('citations.references');title.append(label);references.append(title)}
      for(const reference of presentation.references){const paragraph=document.createElement('p');paragraph.id=reference.id;paragraph.textContent=reference.text;references.append(paragraph)}
     }
     for(const link of article.querySelectorAll('.report-figures a,.report-tables a')){
      const target=article.querySelector(`#${CSS.escape(link.getAttribute('href')!.slice(1))}`),caption=target?.querySelector('figcaption')
      if(caption)link.textContent=caption.textContent
     }
     documentWarnings=[...result.warnings,...presentation.warnings,...(result.citations.length?[t('citations.noFinalStyle')]:[])]
     scheduleMetrics()
    }
    await Promise.all([loadImages(),loadDiagrams(),loadReferences()])
   }catch(error){if(token===generation){renderError=error instanceof Error?error.message:String(error);onerror(renderError)}}
   finally{if(token===generation){busy=false;searchControl?.refresh();scheduleMetrics()}finish()}
  },150)
  return()=>{clearTimeout(timer);finish()}
 })
 onDestroy(()=>{disposed=true;generation++;diagnosticGeneration++;cancelAnimationFrame(metricFrame)})
 onMount(()=>{
  const observer=new ResizeObserver(scheduleMetrics);observer.observe(container);observer.observe(article)
  container.addEventListener('scroll',sessionScrolled,{passive:true});container.addEventListener('toggle',scheduleMetrics,true);container.addEventListener('wheel',stopRestoringScroll,{passive:true});container.addEventListener('pointerdown',stopRestoringScroll);container.addEventListener('keydown',stopRestoringScroll)
  document.fonts.addEventListener('loadingdone',scheduleMetrics);void document.fonts.ready.then(scheduleMetrics)
  container.addEventListener('click',linkClick);article.addEventListener('click',expandDiagram);article.addEventListener('click',locateMissingImage);article.addEventListener('change',taskChanged);article.addEventListener('keydown',taskKeydown)
  return()=>{observer.disconnect();container.removeEventListener('scroll',sessionScrolled);container.removeEventListener('toggle',scheduleMetrics,true);container.removeEventListener('wheel',stopRestoringScroll);container.removeEventListener('pointerdown',stopRestoringScroll);container.removeEventListener('keydown',stopRestoringScroll);document.fonts.removeEventListener('loadingdone',scheduleMetrics);container.removeEventListener('click',linkClick);article.removeEventListener('click',expandDiagram);article.removeEventListener('click',locateMissingImage);article.removeEventListener('change',taskChanged);article.removeEventListener('keydown',taskKeydown)}
 })
 function taskChanged(event:Event){
  const input=event.target;if(!(input instanceof HTMLInputElement))return
  const target=taskTargets.get(input);if(!target)return
  if(readonly||input.disabled||!ontask){input.checked=target.reference.marker!=='[ ]';return}
  if(!ontask(target.id,target.source,target.reference))input.checked=!input.checked
 }
 function taskKeydown(event:KeyboardEvent){if(event.key==='Enter'&&event.target instanceof HTMLInputElement&&taskTargets.has(event.target)){event.preventDefault();if(!event.target.disabled)event.target.click()}}
 function linkClick(event:MouseEvent){const anchor=(event.target as Element).closest('a,.enlace-roto');if(!anchor)return;event.preventDefault();if(anchor.classList.contains('enlace-roto')){onerror(`No encontré la sección “${anchor.getAttribute('data-seccion-faltante')??''}” en este documento`);return}const href=anchor.getAttribute('href')??'';if(href.startsWith('#')){scrollToHeading(href.slice(1));return}window.freya.openLink(href).catch(error=>onerror(String(error)))}
</script>
<section class="preview" bind:this={container} aria-label="Vista previa del documento" role="document" tabindex="-1">
 <PreviewSearch bind:this={searchControl} target={article} onclose={focus}/>
 {#if busy}<span class="render-progress">Actualizando vista previa…</span>{/if}
 <span class="sr-only" role="status" aria-live="polite" aria-atomic="true">{announcement}</span>
 {#if frontMatter!==undefined}<div class="document-properties-row"><details class="document-properties"><summary>Propiedades del documento</summary><pre>{frontMatter}</pre></details>{#if tags.length}<div class="document-tags">{#each tags as tag}<button {...controlHint(!onfiltertag?'folder':null, (tag))} aria-label={`Filtrar archivos por la etiqueta ${tag}`}  disabled={!onfiltertag} onclick={()=>onfiltertag?.(tag)}>{tag}</button>{/each}</div>{/if}</div>{/if}
 {#if documentWarnings.length}<details class="document-warnings" aria-label="Advertencias del documento"><summary>{documentWarnings.length===1?'Una advertencia del documento':`${documentWarnings.length} advertencias del documento`}</summary><ul>{#each documentWarnings as warning}<li>{warning}</li>{/each}</ul></details>{/if}
 <article class="markdown-body" bind:this={article}></article>
</section>
{#if expanded}
 <dialog class="diagram-modal" bind:this={modal} aria-modal="true" aria-label={`Vista ampliada: diagrama de ${expanded.type}`} oncancel={closeExpanded}>
  <header><strong>Diagrama de {expanded.type}</strong><button onclick={closeExpanded} aria-label="Cerrar vista ampliada">Cerrar · Esc</button></header>
  {#if expandedChanged}<p class="expanded-warning" role="status">El documento cambió. Cierra esta vista y vuelve a ampliar el diagrama actualizado.</p>{/if}
  <Diagram text={expanded.source} {dark} {onerror}/>
 </dialog>
{/if}
<style>
 :global(.markdown-body dl){margin:16px 0}
 :global(.markdown-body dt){font-weight:600}
 :global(.markdown-body dd){margin:4px 0 12px 32px}
 :global(.markdown-body .report-cover){padding:40px 24px;text-align:center;border-bottom:1px solid var(--border)}
 :global(.markdown-body .report-cover h1){font-size:32px}
 :global(.markdown-body .report-cover p){margin:12px 0}
 :global(.markdown-body .report-subtitle){font-size:22px}
 :global(.markdown-body .report-abstract){text-align:left;margin-top:36px;white-space:pre-line}
 :global(.markdown-body .report-index){margin:24px 0}
 :global(.markdown-body .report-index ol){list-style:none;padding:0}
 :global(.markdown-body .report-index li){margin:5px 0}
 :global(.markdown-body .report-level-2){margin-left:16px!important}
 :global(.markdown-body .report-level-3){margin-left:32px!important}
 :global(.markdown-body .report-level-4){margin-left:48px!important}
 :global(.markdown-body .report-level-5){margin-left:64px!important}
 :global(.markdown-body .report-level-6){margin-left:80px!important}
 :global(.markdown-body figure){margin:24px 0;break-inside:avoid}
 :global(.markdown-body figcaption){margin-top:8px;font-size:13px;line-height:1.6;color:var(--text)}
 :global(.markdown-body figure img){display:block;margin:auto}
 .document-warnings{margin:10px 14px;padding:8px 12px;border:1px solid var(--border);border-radius:6px;background:var(--panel);color:var(--text);font-size:12px}
 .document-warnings summary{cursor:pointer}
 .document-warnings ul{margin-bottom:0;padding-left:18px}
 :global(.markdown-body .missing-image){display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px;border:1px dashed var(--border);border-radius:6px}
 :global(.markdown-body .image-locate){font-size:12px}
 .diagram-modal[open]{display:flex;flex-direction:column;width:calc(100vw - 32px);height:calc(100dvh - 32px);max-width:none;max-height:none;padding:0;border:1px solid var(--border);border-radius:10px;background:var(--bg);color:var(--text)}
 .diagram-modal::backdrop{background:#0008}
 .diagram-modal header{display:flex;align-items:center;justify-content:space-between;padding:8px 12px;border-bottom:1px solid var(--border);gap:12px}
 .expanded-warning{padding:8px 12px;margin:0;background:var(--panel);font-size:12px}
 :global(.markdown-body .mermaid-render){position:relative}
 :global(.markdown-body .diagram-expand){position:absolute;right:8px;top:8px;opacity:0}
 :global(.markdown-body .mermaid-render:hover .diagram-expand),:global(.markdown-body .mermaid-render:focus-within .diagram-expand){opacity:1}
 @media(hover:none){:global(.markdown-body .diagram-expand){opacity:1}}
 @media print{.diagram-modal[open]{display:none}.diagram-modal::backdrop{display:none}:global(.markdown-body .diagram-expand){display:none}}
 :global(.markdown-body input[type="checkbox"]:not(:disabled)){cursor:pointer}
 :global(.markdown-body input[type="checkbox"]:focus-visible){outline:2px solid var(--accent);outline-offset:3px}
 :global(.markdown-body .enlace-roto){color:var(--muted);text-decoration:underline dotted;cursor:help}
 :global(.markdown-body .citation-missing){text-decoration:underline dotted}
 :global(.markdown-body .document-bibliography){margin-top:32px;border-top:1px solid var(--border);padding-top:12px}
 .document-properties-row{display:flex;align-items:flex-start;gap:8px;padding:10px 14px;border-bottom:1px solid var(--border)}
 .document-tags{display:flex;flex-wrap:wrap;gap:5px;max-width:60%}
 .document-tags button{font-size:11px;max-width:180px;overflow:hidden;text-overflow:ellipsis;padding:2px 7px;border-radius:12px}
 .document-properties{flex:1;min-width:0;font-size:12px;color:var(--muted)}
 .document-properties summary{cursor:pointer;width:fit-content}
 .document-properties pre{font:12px/1.6 'JetBrains Mono',monospace;white-space:pre-wrap;overflow-wrap:anywhere;color:var(--text);padding:12px;background:var(--panel);border:1px solid var(--border);border-radius:6px}
</style>

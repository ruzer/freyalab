<script lang="ts">
 import {onMount,untrack} from 'svelte'
 import {t,plural,formatNumber} from '../lib/i18n.svelte'
 import {contentSearchState,receiveContentSearch} from '../lib/content-search-results'
 import type {ContentSearchFile,ContentMatch} from '../../shared/content-search'
 let{root,query,exact,onopen,onquick,onselect,oncontext,onclosequick,quickVisible=false}:{root:string;query:string;exact:boolean;onopen:(file:ContentSearchFile,match:ContentMatch)=>void;onquick?:(file:ContentSearchFile,origin:HTMLElement,toggle:boolean,delayed:boolean)=>void;onselect?:(file:ContentSearchFile,origin:HTMLElement)=>void;oncontext?:(event:MouseEvent|KeyboardEvent,file:ContentSearchFile)=>void;onclosequick?:()=>void;quickVisible?:boolean}=$props()
 let result=$state(contentSearchState({root:'',query:'',exact:false,generation:0})),message=$state(''),expanded=$state<Record<string,number>>({}),host:HTMLDivElement
 let generation=0
 onMount(()=>window.freya.onEvent(event=>{if(event.type==='content-search'&&event.contentSearch)result=receiveContentSearch(result,event.contentSearch)}))
 $effect(()=>{
  const request={root,query,exact,generation:++generation};let live=true
  untrack(()=>{result=contentSearchState(request);message='';expanded={}})
  if(!root||!query){untrack(()=>result={...result,done:true});return}
  const timer=setTimeout(()=>{void window.freya.findContent(request).then(update=>{if(live)result=receiveContentSearch(result,update)},error=>{if(live){message=error instanceof Error?error.message:String(error);result={...result,files:[],total:0,done:true}}})},150)
  return()=>{live=false;clearTimeout(timer);void window.freya.cancelContentSearch().catch(()=>{})}
 })
 function keydown(event:KeyboardEvent,file:ContentSearchFile){
  if(event.isComposing)return
  if(event.key==='ContextMenu'||event.key==='F10'&&event.shiftKey){oncontext?.(event,file);return}
  if(event.key==='Escape'&&quickVisible){event.preventDefault();event.stopPropagation();onclosequick?.();return}
  if(event.key===' '&&onquick){event.preventDefault();event.stopPropagation();onquick(file,event.currentTarget as HTMLElement,true,false);return}
  if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return
  const buttons=[...host.querySelectorAll<HTMLButtonElement>('.content-match')],index=buttons.indexOf(event.currentTarget as HTMLButtonElement)
  event.preventDefault();const target=buttons[event.key==='Home'?0:event.key==='End'?buttons.length-1:Math.min(buttons.length-1,Math.max(0,index+(event.key==='ArrowDown'?1:-1)))];target?.focus()
  if(target&&quickVisible){const next=result.files.find(file=>file.path===target.dataset.path);if(next)onquick?.(next,target,false,true)}
 }
</script>

<div class="content-results" bind:this={host}>
 <p class="content-search-summary" role="status" aria-busy={!!query&&!result.done}>{message||(!query?t('contentSearch.prompt'):!result.done?t('contentSearch.searching'):result.cancelled?t('contentSearch.cancelled'):plural('contentSearch.results',result.total,{count:formatNumber(result.total),files:formatNumber(result.files.length)}))}</p>
 {#if result.omittedSize||result.omittedRead||result.omittedDirectories||result.limited}<div class="content-search-omitted">
  {#if result.omittedSize}<p>{plural('contentSearch.omittedSize',result.omittedSize,{count:formatNumber(result.omittedSize)})}</p>{/if}
  {#if result.omittedRead}<p>{plural('contentSearch.omittedRead',result.omittedRead,{count:formatNumber(result.omittedRead)})}</p>{/if}
  {#if result.omittedDirectories}<p>{plural('contentSearch.omittedDirectories',result.omittedDirectories,{count:formatNumber(result.omittedDirectories)})}</p>{/if}
  {#if result.limited}<p>{t('contentSearch.limited')}</p>{/if}
 </div>{/if}
 {#each result.files as file (file.path)}
  <section class="content-file" role="group" aria-label={t('contentSearch.file',{name:file.name})}>
   <div class="content-heading" title={file.path}><strong>{file.name}</strong><span class="content-count" aria-label={plural('contentSearch.count',file.matches.length,{count:formatNumber(file.matches.length)})}>{formatNumber(file.matches.length)}</span></div>
   <small class="content-path" title={file.path}>{file.relativePath??file.name}</small>
   {#each file.matches.slice(0,expanded[file.path]??5) as match (match.from)}
    <button class="content-match" data-path={file.path} aria-label={t('contentSearch.openMatch',{name:file.name,line:formatNumber(match.line),preview:match.preview})} onfocus={event=>onselect?.(file,event.currentTarget)} oncontextmenu={event=>oncontext?.(event,file)} onclick={()=>onopen(file,match)} onkeydown={event=>keydown(event,file)}><span class="content-line" aria-hidden="true">{formatNumber(match.line)}</span><span class="content-context">{match.preview.slice(0,match.highlightFrom)}<mark>{match.preview.slice(match.highlightFrom,match.highlightTo)}</mark>{match.preview.slice(match.highlightTo)}</span></button>
   {/each}
   {#if file.matches.length>(expanded[file.path]??5)}<button class="content-more" onclick={()=>expanded={...expanded,[file.path]:(expanded[file.path]??5)+5}}>{t('contentSearch.more')}</button>{/if}
  </section>
 {/each}
</div>

<style>
 .content-results{padding:4px 8px 12px;min-width:0}.content-search-summary,.content-search-omitted{font-size:11px;line-height:1.5;color:var(--muted);margin:4px 4px 10px}.content-search-omitted p{margin:4px 0}.content-file{margin:0 0 12px;min-width:0}.content-heading{display:flex;align-items:center;gap:8px;padding:4px;font-size:12px}.content-heading strong{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.content-count{flex:none;border:1px solid var(--border);border-radius:8px;padding:0 5px;font-size:10px}.content-path{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted);font-size:10px;padding:0 4px 4px}.content-match{display:flex;align-items:flex-start;gap:6px;width:100%;text-align:left;padding:6px 4px;border:0;border-radius:4px;background:transparent;font-size:11px;line-height:1.5;min-width:0}.content-match:hover{background:var(--hover)}.content-match:focus-visible,.content-more:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}.content-line{flex:none;min-width:18px;text-align:right;color:var(--muted);font-variant-numeric:tabular-nums}.content-context{min-width:0;overflow-wrap:anywhere;white-space:pre-wrap}mark{background:var(--hover);color:var(--text);font-weight:600;text-decoration:underline;text-decoration-color:var(--accent);text-underline-offset:2px}.content-more{margin:2px 4px;font-size:11px;min-height:26px}
</style>

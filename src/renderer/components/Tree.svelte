<script lang="ts">
 import {tick} from 'svelte'
 import Icon from './Icon.svelte'
 import {fileKind} from '../lib/icons'
 import {t} from '../lib/i18n.svelte'
 import {explorerRows,explorerDestination,type ExplorerRow} from '../lib/explorer-navigation'
 import type {TreeEntry} from '../../shared/types'
 let {entries,open,onerror,oncsvcontext,onselect,onquick,onclosequick,quickVisible=false,results=false,resultRoot='',filter=''}:{entries:TreeEntry[];open:(path:string)=>void;onerror:(message:string)=>void;oncsvcontext?:(event:MouseEvent|KeyboardEvent,path:string,directory?:boolean)=>void;onselect?:(entry:TreeEntry,origin:HTMLElement)=>void;onquick?:(entry:TreeEntry,origin:HTMLElement,toggle:boolean,delayed:boolean)=>void;onclosequick?:()=>void;quickVisible?:boolean;results?:boolean;resultRoot?:string;filter?:string}=$props()
 let expanded=$state<Record<string,TreeEntry[]>>({}),selected=$state(''),loading=$state(''),root:HTMLDivElement
 const rows=$derived(explorerRows(entries,expanded,filter)),current=$derived(rows.some(row=>row.entry.path===selected)?selected:rows[0]?.entry.path)
 async function toggle(entry:TreeEntry){
  try{if(expanded[entry.path]){const next={...expanded};delete next[entry.path];expanded=next}else{loading=entry.path;const children=await window.freya.tree(entry.path);expanded={...expanded,[entry.path]:children}}}catch(error){onerror(String(error))}finally{loading=''}
 }
 function select(entry:TreeEntry,origin:HTMLElement){selected=entry.path;onselect?.(entry,origin)}
 async function focus(path:string){
  selected=path;await tick()
  const node=Array.from(root.querySelectorAll<HTMLButtonElement>('[role="treeitem"]')).find(node=>node.dataset.path===path)
  node?.focus({preventScroll:true});node?.scrollIntoView({block:'nearest'})
 }
 function click(event:MouseEvent,row:ExplorerRow){
  const node=event.currentTarget as HTMLButtonElement;select(row.entry,node)
  if(row.entry.directory){void toggle(row.entry);return}
  if(quickVisible&&event.detail!==2)onquick?.(row.entry,node,false,false)
  else open(row.entry.path)
 }
 async function key(event:KeyboardEvent,row:ExplorerRow){
  const entry=row.entry,node=event.currentTarget as HTMLButtonElement
  if(event.key==='ContextMenu'||event.key==='F10'&&event.shiftKey){oncsvcontext?.(event,entry.path,entry.directory);return}
  if(event.key==='Escape'){if(quickVisible){event.preventDefault();event.stopPropagation();onclosequick?.()}return}
  if(event.key===' '||event.key==='Enter'){
   event.preventDefault();event.stopPropagation();select(entry,node)
   if(entry.directory)await toggle(entry)
   else if(event.key===' ')onquick?.(entry,node,true,false)
   else open(entry.path)
   return
  }
  if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(event.key))return
  event.preventDefault();event.stopPropagation()
  if(event.key==='ArrowLeft'&&entry.directory&&expanded[entry.path]){await toggle(entry);return}
  if(event.key==='ArrowRight'&&entry.directory&&!expanded[entry.path]){await toggle(entry);return}
  const destination=explorerDestination(rows,entry.path,event.key)
  if(!destination)return
  await focus(destination)
  const target=rows.find(row=>row.entry.path===destination),origin=Array.from(root.querySelectorAll<HTMLButtonElement>('[role="treeitem"]')).find(node=>node.dataset.path===destination)
  if(target&&origin&&quickVisible&&!target.entry.directory)onquick?.(target.entry,origin,false,true)
 }
</script>
<div class="explorer-tree" role="tree" aria-label={t('explorer.tree')} bind:this={root}>
 {#each rows as row (row.entry.path)}
  {@const entry=row.entry}
  <button class="tree-item" class:file-search-result={results} role="treeitem" data-path={entry.path} aria-label={entry.name} aria-level={row.level} aria-posinset={row.position} aria-setsize={row.size} aria-selected={current===entry.path} aria-expanded={entry.directory?!!expanded[entry.path]:undefined} aria-busy={loading===entry.path||undefined} tabindex={current===entry.path?0:-1} style:padding-left={`${12+(row.level-1)*14}px`} title={entry.path}
   onfocus={event=>select(entry,event.currentTarget)} onclick={event=>click(event,row)} oncontextmenu={event=>{select(entry,event.currentTarget);oncsvcontext?.(event,entry.path,entry.directory)}} onkeydown={event=>void key(event,row)}>
   {#if results}
    {@const type=fileKind(entry.name)}<span class="result-name"><span class="file-icon kind-{type.kind}"><Icon name={type.icon} size={14}/></span><span class="truncate">{entry.name}</span></span><small>{entry.path.slice(resultRoot.length+1)}</small>
   {:else}
    <span class="tree-symbol">{#if entry.directory}<Icon name={expanded[entry.path]?'chevron-down':'chevron-right'} size={12}/>{/if}</span>
    {#if entry.directory}<span class="folder-icon file-icon"><Icon name={expanded[entry.path]?'folder-open':'folder'} size={14}/></span>{:else}{@const type=fileKind(entry.name)}<span class="file-icon kind-{type.kind}"><Icon name={type.icon} size={14}/></span>{/if}<span class="truncate">{entry.name}</span>
   {/if}
  </button>
 {/each}
</div>
<style>
 .explorer-tree{min-width:0}
 .tree-item>.tree-symbol{flex-shrink:0}
 .result-name{display:flex;align-items:center;gap:8px}
 .tree-item[aria-selected=true]{background:var(--hover)}
</style>

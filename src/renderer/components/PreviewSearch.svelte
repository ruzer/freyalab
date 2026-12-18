<script lang="ts">
 import {tick} from 'svelte'
 import {t} from '../lib/i18n.svelte'
 import {previewLiteralMatches} from '../lib/preview-search'
 let {target,onclose}:{target:Element|undefined;onclose?:()=>void}=$props()
 let searchOpen=$state(false),searchQuery=$state(''),searchCount=$state(0),searchIndex=$state(-1)
 let searchInput=$state<HTMLInputElement>()
 let searchBlocks:{element:Element;text:string;nodes:{node:Text;from:number;to:number}[]}[]=[]
 function clearSearchSelection(){const selection=window.getSelection();if(selection?.anchorNode&&target?.contains(selection.anchorNode))selection.removeAllRanges()}
 function revealSearch(index:number){
  let current=0
  for(const match of previewLiteralMatches(searchBlocks.map(block=>block.text),searchQuery)){
   if(current++!==index)continue
   const nodes=searchBlocks[match.block].nodes,start=nodes.find(item=>match.from<item.to),end=nodes.find(item=>match.to<=item.to)
   if(!start||!end)return
   const range=document.createRange();range.setStart(start.node,match.from-start.from);range.setEnd(end.node,match.to-end.from)
   searchIndex=index;const selection=window.getSelection();selection?.removeAllRanges();selection?.addRange(range)
   start.node.parentElement?.scrollIntoView({block:'nearest',inline:'nearest'});return
  }
 }
 function refreshSearch(){
  searchBlocks=[];searchIndex=-1;searchCount=0
  if(!searchQuery||!target){clearSearchSelection();return}
  const walker=document.createTreeWalker(target,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT)
  let previous:Element|undefined,node:Node|null
  while((node=walker.nextNode())){
   if(node instanceof HTMLBRElement){previous=undefined;continue}
   if(!(node instanceof Text)||!node.data)continue
   const parent=node.parentElement
   if(!parent||parent.closest('script,style,button,input,textarea,select,[hidden],.mermaid-render')||!parent.checkVisibility()){previous=undefined;continue}
   const element:Element=parent.closest('p,h1,h2,h3,h4,h5,h6,li,td,th,pre,blockquote,figcaption,summary,dt,dd,text')??target
   if(element===target&&!node.data.trim())continue
   if(previous!==element){searchBlocks.push({element,text:'',nodes:[]});previous=element}
   const block=searchBlocks.at(-1)!,from=block.text.length;block.text+=node.data;block.nodes.push({node,from,to:block.text.length})
  }
  let count=0;for(const _match of previewLiteralMatches(searchBlocks.map(block=>block.text),searchQuery))count++
  searchCount=count
  if(searchCount)revealSearch(0);else clearSearchSelection()
 }
 function nextSearch(direction=1){if(searchCount)revealSearch((searchIndex+direction+searchCount)%searchCount)}
 export function invalidate(){clearSearchSelection();searchOpen=false;searchQuery='';searchBlocks=[];searchCount=0;searchIndex=-1}
 function closeSearch(){invalidate();onclose?.()}
 export function refresh(){if(searchOpen)refreshSearch()}
 function searchEscape(event:KeyboardEvent){if(event.key==='Escape')searchKey(event)}
 function searchKey(event:KeyboardEvent){if(event.key==='Escape'){event.preventDefault();event.stopPropagation();closeSearch()}else if(event.key==='Enter'){event.preventDefault();nextSearch(event.shiftKey?-1:1)}}
 export async function search(){searchOpen=true;await tick();searchInput?.focus();searchInput?.select();refreshSearch()}
</script>
 {#if searchOpen}
  <form class="preview-search" role="search" aria-label={t('reading.search.label')} onsubmit={event=>{event.preventDefault();nextSearch()}}>
   <input bind:this={searchInput} type="search" onkeydown={searchKey} aria-label={t('reading.search.label')} value={searchQuery} oninput={event=>{searchQuery=event.currentTarget.value;refreshSearch()}}/>
   <button type="button" onkeydown={searchEscape} disabled={!searchCount} onclick={()=>nextSearch(-1)}>{t('reading.search.previous')}</button>
   <button type="button" onkeydown={searchEscape} disabled={!searchCount} onclick={()=>nextSearch()}>{t('reading.search.next')}</button>
   <button type="button" onkeydown={searchEscape} onclick={closeSearch}>{t('reading.search.close')}</button>
   <span role="status" aria-live="polite" aria-atomic="true">{searchQuery?(searchCount?t('reading.search.matches',{current:searchIndex+1,count:searchCount}):t('reading.search.noMatch')):t('reading.search.empty')}</span>
  </form>
 {/if}
<style>
 .preview-search{position:sticky;top:0;z-index:2;display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin:0 0 16px;padding:8px;background:var(--panel);border:1px solid var(--border);border-radius:6px;color:var(--text)}
 .preview-search input{flex:1;min-width:140px}.preview-search button{font-size:var(--font-meta)}.preview-search span{flex-basis:100%;font-size:var(--font-meta)}
</style>

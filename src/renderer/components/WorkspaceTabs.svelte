<script lang="ts">
 import {onMount,tick} from 'svelte'
 import type {DocumentInfo} from '../../shared/types'
 import type {WorkspaceTab} from '../lib/workspace-tabs'
 import {kindIcon} from '../lib/icons'
 import {t} from '../lib/i18n.svelte'
 import ContextMenu from './ContextMenu.svelte'
 import Icon from './Icon.svelte'

 let {tabs,documents,selectedId,onactivate,onclose,oncontext,onedit}:{tabs:WorkspaceTab[];documents:DocumentInfo[];selectedId:string;onactivate:(tab:WorkspaceTab)=>void|Promise<void>;onclose:(tab:WorkspaceTab)=>void|Promise<void>;oncontext:(event:MouseEvent|KeyboardEvent,tab:WorkspaceTab,name:string)=>void;onedit?:(id:string)=>void}=$props()
 let root:HTMLDivElement,scroller:HTMLDivElement
 let allButton=$state<HTMLButtonElement>()
 let overflowing=$state(false),menu=$state<{x:number;y:number}|null>(null)
 const entries=$derived(tabs.flatMap(tab=>{
  const doc=documents.find(value=>value.id===(tab.type==='document'?tab.id:tab.source.documentId))
  return doc?[{tab,doc}]:[]
 }))
 const name=(tab:WorkspaceTab,doc:DocumentInfo)=>tab.type==='analysis'?t('analysis.tab.title',{name:doc.name}):doc.name

 function reveal(id=selectedId){
  if(!scroller)return
  const tab=document.getElementById('workspace-tab-'+id)?.closest<HTMLElement>('.tab')
  if(!tab||!scroller.contains(tab))return
  const bounds=scroller.getBoundingClientRect(),rect=tab.getBoundingClientRect()
  const left=bounds.left+scroller.clientLeft,right=left+scroller.clientWidth
  const distance=rect.left<left?rect.left-left:rect.right>right?rect.right-right:0
  if(distance)scroller.scrollBy({left:distance,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
 }
 function measure(){
  if(!root||!scroller)return
  // Compare with the whole row so the control cannot keep itself visible
  // when the tabs would fit after reclaiming its space.
  overflowing=scroller.scrollWidth>root.clientWidth
  if(!overflowing)menu=null
  void tick().then(()=>reveal())
 }
 export function revealSelected(){void tick().then(measure)}
 async function activate(tab:WorkspaceTab){await onactivate(tab);revealSelected()}
 $effect(()=>{entries;selectedId;t('tabs.all');void tick().then(measure)})
 onMount(()=>{
  const observer=new ResizeObserver(measure)
  observer.observe(root);observer.observe(scroller)
  return()=>observer.disconnect()
 })
 function key(event:KeyboardEvent,index:number){
  const {tab,doc}=entries[index]
  if(event.key==='ContextMenu'||event.key==='F10'&&event.shiftKey){oncontext(event,tab,name(tab,doc));return}
  const count=entries.length,next=event.key==='ArrowRight'?(index+1)%count:event.key==='ArrowLeft'?(index+count-1)%count:event.key==='Home'?0:event.key==='End'?count-1:-1
  if(next<0)return
  event.preventDefault()
  document.getElementById('workspace-tab-'+entries[next].tab.id)?.focus({preventScroll:true})
  reveal(entries[next].tab.id)
 }
 function closeMenu(restoreFocus:boolean){menu=null;if(restoreFocus)allButton?.focus({preventScroll:true})}
 function toggleMenu(){
  if(!allButton)return
  if(menu){closeMenu(true);return}
  const rect=allButton.getBoundingClientRect()
  menu={x:rect.right,y:rect.bottom+2}
 }
 async function select(tab:WorkspaceTab){
  menu=null;await onactivate(tab);await tick()
  document.getElementById('workspace-tab-'+selectedId)?.focus({preventScroll:true})
  reveal()
 }
</script>

<div class="workspace-tabs" bind:this={root}>
 <div class="tabs" role="tablist" aria-label={t('tabs.open')} bind:this={scroller}>
  {#each entries as {tab,doc},index (tab.id)}
   <div class="tab" class:active={selectedId===tab.id} class:quick-view={tab.type==='document'&&doc.quickView}>
    <button id={'workspace-tab-'+tab.id} role="tab" aria-selected={selectedId===tab.id} aria-controls={'workspace-panel-'+tab.id} aria-label={tab.type==='analysis'?t('analysis.tab.label',{name:doc.name}):doc.quickView?t('quickView.tab',{name:doc.name}):undefined} tabindex={selectedId===tab.id?0:-1} oncontextmenu={event=>oncontext(event,tab,name(tab,doc))} onkeydown={event=>key(event,index)} onclick={()=>void activate(tab)} ondblclick={()=>{if(tab.type==='document'&&doc.quickView)onedit?.(doc.id)}} title={tab.type==='analysis'?name(tab,doc):doc.path??doc.name}>
     <span class="tab-icon kind-{tab.type==='analysis'?'csv':doc.kind}"><Icon name={tab.type==='analysis'?'chart-column':doc.quickView?'eye':kindIcon[doc.kind]} size={14}/></span><span class="tab-name">{name(tab,doc)}</span>{#if tab.type==='document'&&doc.dirty}<span class="dirty-dot">●</span>{/if}
    </button>
    <button class="tab-close" title={tab.type==='analysis'?t('analysis.tab.close',{name:doc.name}):t('tabs.close',{name:doc.name})} aria-label={tab.type==='analysis'?t('analysis.tab.close',{name:doc.name}):t('tabs.close',{name:doc.name})} onclick={()=>void onclose(tab)}><Icon name="x" size={12}/></button>
   </div>
  {/each}
 </div>
 {#if overflowing}<button class="all-tabs" bind:this={allButton} title={t('tabs.all')} aria-label={t('tabs.all')} aria-haspopup="menu" aria-expanded={!!menu} onpointerdown={event=>{if(menu)event.stopPropagation()}} onclick={toggleMenu}><Icon name="chevron-down" size={16}/></button>{/if}
</div>
{#if menu}
 <ContextMenu x={menu.x} y={menu.y} label={t('tabs.all')} onclose={closeMenu}>
  {#each entries as {tab,doc} (tab.id)}
   <button role="menuitem" aria-current={selectedId===tab.id?'true':undefined} onclick={()=>void select(tab)}>
    <span class="tab-list-marker">{#if selectedId===tab.id}<Icon name="circle-check" size={14}/>{/if}</span><span class="tab-list-name">{name(tab,doc)}</span>{#if selectedId===tab.id}<span class="tab-list-status">{t('tabs.active')}</span>{/if}{#if doc.dirty}<span class="tab-list-status">{t('tabs.unsaved')}</span>{/if}
   </button>
  {/each}
 </ContextMenu>
{/if}

<style>
 .workspace-tabs{display:flex;flex:none;min-width:0;height:32px;background:var(--panel)}
 .tabs{flex:1;min-width:0;padding-top:2px;overflow-x:auto;overflow-y:hidden;scrollbar-width:none}
 .tabs::-webkit-scrollbar{display:none;width:0;height:0}
 .tab>button:first-child,.tab>.tab-close{min-height:0;height:28px;padding-block:0}
 .tab>button:first-child{min-width:0;flex:1}
 .quick-view .tab-name{font-style:italic}
 .tab-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
 .tab-close{flex:none}
 .all-tabs{flex:none;align-self:stretch;width:32px;min-height:0;background:transparent;border:0;border-bottom:1px solid var(--border);border-radius:0;padding:0;box-shadow:none}
 .tab-list-marker{display:inline-flex;flex:none;width:14px;color:var(--accent)}
 .tab-list-name{flex:1;min-width:0}
 .tab-list-status{font-size:var(--font-meta);color:var(--muted)}
</style>

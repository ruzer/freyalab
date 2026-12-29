import type {TreeEntry} from '../../shared/types'
export interface ExplorerRow {entry:TreeEntry;level:number;parent?:string;position:number;size:number}
export function explorerRows(entries:readonly TreeEntry[],expanded:Readonly<Record<string,readonly TreeEntry[]>>,filter='',level=1,parent?:string):ExplorerRow[]{
 const visible=entries.filter(entry=>entry.directory||entry.name.toLowerCase().includes(filter.toLowerCase()))
 return visible.flatMap((entry,index)=>[
  {entry,level,parent,position:index+1,size:visible.length},
  ...(entry.directory&&expanded[entry.path]?explorerRows(expanded[entry.path],expanded,filter,level+1,entry.path):[])
 ])
}
export function explorerDestination(rows:readonly ExplorerRow[],path:string|undefined,key:string):string|undefined {
 if(!rows.length)return
 const index=Math.max(0,rows.findIndex(row=>row.entry.path===path)),row=rows[index]
 if(key==='Home')return rows[0].entry.path
 if(key==='End')return rows.at(-1)!.entry.path
 if(key==='ArrowDown')return rows[Math.min(rows.length-1,index+1)].entry.path
 if(key==='ArrowUp')return rows[Math.max(0,index-1)].entry.path
 if(key==='ArrowLeft')return row.parent
 if(key==='ArrowRight'&&row.entry.directory&&rows[index+1]?.parent===row.entry.path)return rows[index+1].entry.path
}

export const explorerShortcuts=[
 {labelKey:'explorer.help.move',keys:'explorer.keys.move'},
 {labelKey:'explorer.help.expand',keys:'explorer.keys.expand'},
 {labelKey:'explorer.help.edge',keys:'explorer.keys.edge'},
 {labelKey:'explorer.help.quick',keys:'quickView.space'},
 {labelKey:'quickView.edit',keys:'quickView.enter'},
 {labelKey:'explorer.help.close',keys:'explorer.keys.close'},
] as const

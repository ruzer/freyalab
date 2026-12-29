export interface ApplicationUiState {
 activeId:string|null;mode:'edit'|'split'|'preview';focus:'none'|'editor'|'field'|'grid'|'cell'|'sql';locked:boolean
 explorerFile?:boolean;canUndo?:boolean;canRedo?:boolean;canEdit?:boolean;hasSelection?:boolean;inCodeMirror?:boolean;modal?:boolean;csvView?:'table'|'text';analysis?:'open'|'active'
}
export interface ApplicationCommand {id:string;argument?:string|number}
export interface ApplicationShortcut {id:string;label:string;accelerator:string|null;enabled:boolean;group?:string;markdown?:string;separator?:boolean;parent?:string;submenu?:boolean}
export interface ApplicationShortcuts {platform:string;commands:ApplicationShortcut[]}

export function formatApplicationShortcut(accelerator:string,platform:string):string{
 const mac=platform==='darwin',tokens:Record<string,string>={CommandOrControl:mac?'⌘':'Ctrl',Command:mac?'⌘':'Cmd',Control:mac?'⌃':'Ctrl',Alt:mac?'⌥':'Alt',Shift:mac?'⇧':'Shift',Plus:'+'}
 return accelerator.split('+').map(token=>tokens[token]??token).join(mac?'':'+')
}

export const closePrepareCommand='app.prepareClose' as const
export const closeAbortCommand='app.closeAborted' as const
export interface ApplicationCloseHandlers {prepare:()=>Promise<boolean>;aborted:()=>void}

export const contextEditCommands=['edit.cut','edit.copy','edit.paste','edit.pastePlain','edit.selectAll'] as const
export type ContextEditCommand=typeof contextEditCommands[number]

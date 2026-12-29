import type {ContentSearchRequest,ContentSearchUpdate,ContentSearchFile} from '../../shared/content-search'

export function contentSearchState(request:ContentSearchRequest):ContentSearchUpdate {
 return{root:request.root,generation:request.generation,files:[],total:0,scanned:0,omittedSize:0,omittedRead:0,omittedDirectories:0,limited:false,done:false,cancelled:false}
}

// Los eventos son deltas; la respuesta final es una fotografía completa. Nunca
// se agrega una respuesta final a los lotes ni se revive una generación cerrada.
export function receiveContentSearch(current:ContentSearchUpdate,update:ContentSearchUpdate):ContentSearchUpdate {
 if(current.done||current.root!==update.root||current.generation!==update.generation)return current
 if(update.done)return{...update,files:update.files.map(file=>({...file,matches:[...file.matches]}))}
 const removed=new Set(update.removed),files:ContentSearchFile[]=current.files.filter(file=>!removed.has(file.path)).map(file=>({...file,matches:[...file.matches]}))
 const byPath=new Map(files.map(file=>[file.path,file]))
 for(const delta of update.files){
  const file=byPath.get(delta.path)
  if(file)file.matches.push(...delta.matches)
  else{const added={...delta,matches:[...delta.matches]};files.push(added);byPath.set(added.path,added)}
 }
 return{...update,files}
}

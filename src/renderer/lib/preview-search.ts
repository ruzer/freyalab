export interface PreviewLiteralMatch {block:number;from:number;to:number}

// Offsets UTF-16: se corresponden con Range y conservan Unicode sin normalizar el documento.
// Los bloques se buscan por separado para no unir párrafos o celdas al buscar.
export function* previewLiteralMatches(blocks:readonly string[],query:string):Generator<PreviewLiteralMatch>{
 if(!query)return
 for(const [block,text] of blocks.entries()){
  let from=text.indexOf(query)
  while(from!==-1){yield{block,from,to:from+query.length};from=text.indexOf(query,from+query.length)}
 }
}

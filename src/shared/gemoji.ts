// github/gemoji db/emoji.json, MIT, revision fadaeaf1f1a9be82b321316a6c5502e43138b2f6.
// Source: https://github.com/github/gemoji/blob/fadaeaf1f1a9be82b321316a6c5502e43138b2f6/db/emoji.json
// Only aliases and Unicode characters are copied; no resource is requested at runtime.
let catalog:Promise<Readonly<Record<string,string>>>|undefined
export function loadGemoji():Promise<Readonly<Record<string,string>>>{
 return catalog??=import('./gemoji-data.json',{with:{type:'json'}}).then(module=>Object.freeze(module.default))
}

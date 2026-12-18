// Reconocimiento que ya usa el análisis de columnas; extraído sin cambiar sus reglas.
const numberPattern=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/
export function numeric(value:string):number|null{const v=value.trim(),n=Number(v);return v&&numberPattern.test(v)&&Number.isFinite(n)?n:null}

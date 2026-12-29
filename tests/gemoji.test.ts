import {beforeEach,expect,it,vi} from 'vitest'

const catalog=vi.hoisted(()=>({loads:0}))
// Frontera del empaquetador: observa la evaluación del archivo de datos real.
vi.mock('../src/shared/gemoji-data.json',async original=>{catalog.loads++;return original()})
beforeEach(()=>{vi.resetModules();catalog.loads=0})

it('cargar el módulo no evalúa los datos; la primera petición comparte el catálogo cacheado',async()=>{
 const {loadGemoji}=await import('../src/shared/gemoji')
 expect(catalog.loads).toBe(0)
 const first=loadGemoji(),second=loadGemoji()
 expect(first).toBe(second)
 const [a,b]=await Promise.all([first,second])
 expect(catalog.loads).toBe(1)
 expect(a).toBe(b)
 expect(a.smile).toBe('😄')
})

it('conserva todos los aliases Unicode de la revisión fijada, sin imágenes ni descripciones',async()=>{
 const {loadGemoji}=await import('../src/shared/gemoji'),values=await loadGemoji()
 expect(Object.keys(values)).toHaveLength(1913)
 expect(values).toMatchObject({smile:'😄','+1':'👍','-1':'👎','100':'💯',woman_technologist:'👩‍💻'})
 expect(Object.hasOwn(values,'octocat')).toBe(false)
 expect(Object.hasOwn(values,'toString')).toBe(false)
 expect(Object.values(values).every(value=>typeof value==='string'&&value.length>0&&!/[<>]|https?:\/\//.test(value))).toBe(true)
})

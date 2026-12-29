OBJETIVO · FreyaLab · Historia MER-011 · El aviso de Mermaid señala dónde falta el cierre

Autor del diseño: Claude (diseño UX/UI, pruebas y criterios). Implementa Codex. Decide y fusiona el propietario.

Orden: justo después de FAL-1 (#255) y antes de MDR-2 (#251). Empieza solo cuando FAL-1 esté en `main`.

## 0. Por qué (guía las decisiones dudosas)
El PR #263 mejoró los avisos, pero empeoró uno. En un diagrama de flujo con un cierre olvidado:

```text
flowchart TD
 A[Inicio] --> B{Decisión
 B --> C
```

- Antes: «Revisa la línea 3 y la anterior: cierra la llave…». Incluía la línea 2, donde está el fallo.
- Ahora: «Revisa al final del diagrama (después de la línea 3): cierra la llave…».

Si la persona sigue el aviso y cierra al final, el error desaparece y el diagrama sale mal sin avisar: queda una caja «DecisiónB -- C». Comprobado el 2026-12-28 en alpha.5, con el Mermaid incluido, para `{`, `[`, `(` y `"`.

Regla de oro: **seguir el aviso al pie de la letra arregla el diagrama.**

## 1. Alcance (un PR en borrador, base main; DETENTE al terminar)
Incluye: los avisos de cierre sin terminar en `src/renderer/lib/diagram-errors.ts` y dos pruebas de #263.
NO incluye: los demás avisos de #263, que están bien; el botón «Ir a la línea» (MMD-1, #260); mover textos al catálogo (IDI-1, #259); dependencias ni red.

## 2. Diseño
| Caso | Aviso |
|---|---|
| `[`, `(` o `{` sin cerrar en `flowchart` o `graph` | «Revisa la línea 2: escribe «}» justo después del texto que empieza con «{».» |
| `[` o `(` sin cerrar en los demás tipos que ya se revisan | el mismo texto, con su línea |
| `{` que abre un bloque en `classDiagram` o `stateDiagram` | «Revisa al final del diagrama (después de la línea 3): escribe «}» en una línea aparte para cerrar el bloque que empieza en la línea 2.» |
| Comillas, con una sola línea que tenga un número impar | «Revisa la línea 2: cierra las comillas dobles justo después del texto.» |
| Comillas, si hay más de una línea candidata | el aviso actual, sin culpar a una línea |

- El título no cambia.
- La línea del aviso, «Ubicación» y la marca del editor señalan la misma línea: donde se abre el signo. En los bloques `{` de clases y estados siguen en el final, como en #263.
- El recorrido que ya hace el código guarda los signos abiertos. Basta con guardar también la línea de cada uno; no escribas otro analizador.
- El detalle técnico conserva el mensaje original de Mermaid.

## 3. Pruebas (cada una falla primero)
- Unitarias: los casos de la tabla, con LF y CRLF; un signo abierto en la línea 2 de un diagrama de seis líneas; otro cerrado bien antes en la misma línea; signos dentro de comillas y de comentarios `%%`.
- **Seguir el aviso funciona:** para cada caso de diagrama de flujo, aplica el arreglo en la línea indicada, dibuja con el Mermaid incluido y comprueba el número de cajas y de flechas. Que no haya error no basta.
- E2E: en `.mmd` y en una valla de Markdown, la marca del editor queda en la línea que dice el aviso.
- En `tests/diagram-errors.test.ts`, las líneas 100 y 109 usan `\\n`, que no es un salto de línea, así que cada ejemplo ocupa una sola línea y no comprueba lo que dice. Cámbialas a `\n`. Con el salto real ya pasan, así que estas dos no tienen que fallar antes.

## 4. Entrega
PR en borrador con una captura del aviso y de la marca en el editor, a 1280×720. Claude revisa la UX antes de que el propietario lo fusione.

## Al empezar
Primer commit: copia este texto, sin cambios, a `docs/stories/historia-mer011-cierre-mermaid-diseno-para-codex.md`. Responde las 7 preguntas del ADR 0021 en `docs/stories/mer011-alcance-adr-0021.md`. No etiquetes las pruebas como `@package-smoke`.

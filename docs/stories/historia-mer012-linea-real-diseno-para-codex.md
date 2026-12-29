OBJETIVO · FreyaLab · Historia MER-012 · El aviso y la marca de Mermaid señalan la línea real

Autor del diseño: Claude (diseño UX/UI, pruebas y criterios). Implementa Codex. Decide y fusiona el propietario.

Orden: justo después de MER-011 (#264) y antes de MDR-2 (#251), porque toca el mismo archivo. Empieza solo cuando MER-011 esté en `main`. Prioridad P2 · Esfuerzo S.

## 0. Problema
Si antes del error hay comentarios `%%`, cabecera `---` o líneas en blanco al principio, el aviso, «Ubicación» y la marca del editor señalan una línea anterior, que no tiene el fallo. Ocurre desde #66. Comprobado el 2026-12-28 sobre `main` (a80743b) en la app compilada.

```text
%% a
%% b
%% c
flowchart LR
  A --> B
  C -->> D
  E --> F
```

El error está en la línea 6. El aviso dice «línea 3» y el editor marca `%% c`. Pasa igual con una cabecera `---` / `title: T` / `---`, con comentarios intermedios y en un bloque `mermaid` de un `.md` (marca `flowchart LR` en vez de `C -->> D`).

Con texto previo tampoco se aplican las pistas por tipo (flowchart, pie, gantt): sale «Hay un problema de sintaxis».

**Historia:** como persona que corrige un diagrama, quiero que el aviso y la marca apunten a la línea que tengo que mirar, aunque el diagrama lleve comentarios o título.

## 1. Alcance (un PR en borrador, base main; DETENTE al terminar)
Incluye: la traducción de líneas y el análisis de tipo en `src/renderer/lib/diagram-errors.ts`, y el falso aviso de `subgraph` del punto 3.
NO incluye: cambiar textos de avisos, lo que ya cubre MER-011, App, Editor, seguridad de Mermaid, dependencias ni red.

## 2. Comportamiento esperado
- La causa: Mermaid numera sobre el texto que él limpia. `preprocessDiagram` quita la cabecera, las directivas `%%{…}%%`, las líneas `%%` y los blancos iniciales (ver `cleanupComments` en `mermaid.core.mjs`).
- `explainDiagramError` analiza tipo, llaves y `subgraph` sobre ese mismo texto limpio, guarda la línea original de cada línea conservada y traduce el número antes de devolverlo.
- Las líneas que MER-011 calcula recorriendo la fuente no se traducen dos veces.
- «Al final del diagrama (después de la línea N)» nombra la última línea con contenido, no un comentario posterior.
- El detalle técnico conserva el mensaje original de Mermaid.
- Sin texto previo que quitar, los avisos quedan igual que antes.

## 3. Menor, mismo archivo
Este diagrama dice «Falta cerrar el subgraph con «end»», pero el `subgraph` está cerrado; el fallo es la flecha final. Lo introdujo #263: solo cuenta `end` al principio de línea.

```text
flowchart LR
  subgraph X; A --> B; end
  B -->
```

## 4. Casos límite
LF y CRLF; cabecera; directiva `%%{init: …}%%` de varias líneas; comentarios antes, en medio y al final; líneas en blanco iniciales; `%%` dentro de una etiqueta entre comillas; `.mmd` y bloque de Markdown.

## 5. Criterios de aceptación
- En el ejemplo del punto 0, aviso, «Ubicación» y marca del editor señalan la línea 6.
- Las pistas por tipo funcionan igual con o sin texto previo.
- El ejemplo del punto 3 no habla de `subgraph`.

## 6. Pruebas (cada una falla primero)
- Unitarias para los casos del punto 4.
- E2E que compruebe `data-diagram-line` en `.mmd` y en un bloque de Markdown.
- Corre `npm run check`, las unitarias de `diagram-errors` y los E2E `mermaid-errors` y `mermaid-diagnostics`. Informa resultados reales.

## Al empezar
Primer commit: copia este texto, sin cambios, a `docs/stories/historia-mer012-linea-real-diseno-para-codex.md`. Responde las 7 preguntas del ADR 0021 en `docs/stories/mer012-alcance-adr-0021.md`. No etiquetes las pruebas como `@package-smoke`.


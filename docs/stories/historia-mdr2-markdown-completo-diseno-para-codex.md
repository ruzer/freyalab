OBJETIVO · FreyaLab · Historia MDR-2 · Markdown completo: emojis, índice, definiciones, resaltado y superíndice

Autor del diseño: Claude (diseño UX/UI y criterios). Implementa Codex. Decide y fusiona el propietario.

## 0. Por qué (guía las decisiones dudosas)
El propietario quiere que FreyaLab entienda el Markdown más completo posible. Tras MDR-1 quedan formas muy usadas en otras aplicaciones que hoy salen como texto sin convertir (probado en alpha.5 el 2026-12-23).
Regla de oro: **un documento traído de otra aplicación se ve bien sin tocarlo, y un texto normal nunca cambia de aspecto por accidente.**

## 1. Alcance (un PR en borrador, base main; DETENTE al terminar)
Incluye: A) emojis por nombre, B) `[TOC]`, C) listas de definiciones, D) `==resaltado==` y `^superíndice^`.
Requiere MDR-1 fusionada.
NO incluye: `[[enlaces wiki]]` (exigen un índice de notas entre archivos), abreviaturas, bloques `:::`, autocompletado de emojis ni red.
Responde las 7 preguntas del ADR 0021 en `docs/stories/mdr2-alcance-adr-0021.md`. Si crees que hace falta una dependencia, DETENTE y propónla con su tamaño y licencia.

## 2. Reglas comunes
- Nada se convierte dentro de código, fórmulas, direcciones de enlaces, HTML ni encabezado YAML.
- El archivo `.md` nunca se modifica por mostrarlo o exportarlo.
- Vista previa, PDF, HTML y Word reconocen **exactamente los mismos casos**. Pandoc ya entiende por su cuenta definiciones y superíndices, con reglas algo distintas: traduce por posición en `src/main/report-markdown.ts`, como el resto, y evita que Pandoc convierta lo que la vista previa no convierte.
- Sigue el patrón de los complementos propios (`remark-details.ts`, `remark-numbering.ts`).
- Los números de línea y el desplazamiento sincronizado no cambian.

## 3. A) Emojis
- `:smile:` se muestra como 😄. Vale cualquier nombre de la lista de GitHub (`github/gemoji`, licencia MIT).
- Copia solo nombre y carácter a un archivo de datos del repositorio, con la versión de origen anotada. Añade su licencia a `docs/licenses` y a `scripts/licenses.mjs`, como ya se hace con Lucide y los estilos CSL. No es una dependencia.
- Carga la lista solo si el documento contiene un posible `:nombre:`.
- Un nombre desconocido y los propios de GitHub sin carácter (`:octocat:`) se quedan como texto. `10:30:45` no cambia.
- Títulos: el emoji aparece en el índice, y el ancla del título no cambia respecto a hoy.

## 4. B) Índice `[TOC]`
- Un párrafo que solo contiene `[TOC]`, en mayúsculas o minúsculas, se sustituye por el mismo índice que genera `toc: true`, en ese lugar.
- Con `[TOC]` y `toc: true` a la vez sale un solo índice, donde está la marca. Una segunda marca se queda como texto.
- Si el documento define `[TOC]: dirección`, es un enlace normal.
- Sin títulos en el documento no se muestra nada, igual que hoy.
- Word: el índice va al principio, como hoy con `toc: true`. Dilo en la documentación.

## 5. C) Listas de definiciones
```markdown
Término
: Primera definición
: Segunda definición
```
- Se muestra con el término en negrita y las definiciones con sangría (`dl`, `dt`, `dd`). Admite formato en línea en los dos.
- Cada definición es de un párrafo. Una línea que empieza por `: ` sin un término justo encima se queda como texto.

## 6. D) Resaltado y superíndice
- `==texto==` se muestra como `<mark>` y `x^2^` como `<sup>`.
- No puede haber espacio junto a las marcas por dentro: `a == b == c` y `a ^ b ^ c` no cambian. Las notas `[^1]` tampoco.
- `~texto~` sigue siendo tachado, como en GitHub. El subíndice se escribe con `<sub>`.

## 7. Pruebas (cada una falla primero)
- Unitarias por apartado: el caso correcto, dentro de código, de fórmula, de enlace, de tabla y de título, y los casos que no deben convertirse citados arriba.
- Un documento sin ninguna de estas formas produce el mismo HTML que antes. Usa el corpus de `tests/fixtures/markdown-corpus`.
- Seguridad: amplía `d-hostile.md` con las formas nuevas mezcladas con HTML y enlaces peligrosos.
- Word: comprueba en `document.xml` emoji, definiciones, resaltado, superíndice e índice.
- Rendimiento: el documento de 1 MB sin estas formas tarda lo mismo en mostrarse. Pon el dato en el PR.
- No etiquetes estas pruebas como `@package-smoke`.

## 8. Entrega
PR en borrador con capturas a 1280×720 en claro y oscuro de un documento con todas las formas, en vista previa y en PDF. Actualiza `docs/EDITOR-MENUS.md` con una tabla «Qué Markdown entiende FreyaLab» que indique también qué formas no convierte GitHub. Claude revisa la UX antes de que el propietario lo fusione.

## Al empezar
Primer commit: copia este texto, sin cambios, a `docs/stories/historia-mdr2-markdown-completo-diseno-para-codex.md`.

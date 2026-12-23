OBJETIVO · FreyaLab · Historia MDR-1 · Que el Markdown se vea como en GitHub

Autor del diseño: Claude (diseño UX/UI y criterios). Implementa Codex. Decide y fusiona el propietario.

## 0. Por qué (guía las decisiones dudosas)
Probado en alpha.5 el 2026-12-23: hay Markdown habitual que FreyaLab muestra mal o hace desaparecer sin avisar.

| Escrito | Hoy en la vista previa |
|---|---|
| `uno<br>dos` | «unodos»: junta las dos palabras |
| `<img src="x.png" width="120">` | nada, sin aviso |
| `<kbd>`, `<mark>`, `<sub>`, `<sup>`, `<ins>`, `<u>` | el texto sin formato |
| `> [!WARNING]` | una cita con el texto «[!WARNING]» |
| `H~2~O` | tachado en vista previa; Pandoc lo lee como subíndice en Word |
| `$$x^2$$` en una sola línea | fórmula pequeña pegada a la izquierda; en GitHub es un bloque centrado |

Regla de oro: **lo que se ve en la vista previa es lo que sale en PDF, HTML y Word, y nada de lo escrito desaparece en silencio.**

## 1. Alcance (un PR en borrador, base main; DETENTE al terminar)
Incluye: A) lista cerrada de etiquetas HTML, B) avisos de GitHub, C) fórmulas `$$…$$` de una línea, D) igualdad entre vista previa, PDF, HTML y Word.
NO incluye: HTML arbitrario; emojis `:smile:`, `[TOC]`, listas de definiciones, `==resaltado==` y `^superíndice^`, que van en MDR-2. Sin dependencias nuevas ni red.
Responde las 7 preguntas del ADR 0021 en `docs/stories/mdr1-alcance-adr-0021.md`.

## 2. A) Etiquetas HTML permitidas
- En línea: `br`, `kbd`, `mark`, `sub`, `sup`, `ins`, `u`. Sin atributos: los que traigan se ignoran.
- `img`: solo `src`, `alt`, `title`, `width` y `height` (enteros de 1 a 4096). Pasa por la misma vía que `![](…)`: mismas reglas de rutas locales, de imágenes remotas bloqueadas y de aviso cuando falta.
- Sigue el patrón de `src/renderer/lib/remark-details.ts`, que ya convierte una lista cerrada de etiquetas en nodos. No añadas `rehype-raw` ni abras `allowDangerousHtml`.
- GitHub no da formato a `<mark>` ni a `<u>`: allí se lee el texto sin resaltar. Dilo en `docs/EDITOR-MENUS.md`.
- Una etiqueta sin cerrar o mal anidada deja su texto intacto y sin formato.
- Cualquier otra etiqueta se comporta como hoy.
- El saneado sigue mandando: `rehype-sanitize` en la vista previa y `cleanExportMarkup` en la exportación. Añade ahí solo lo necesario (`mark` y `u` no están en la lista por defecto de `rehype-sanitize`).

## 3. B) Avisos
- `[!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]` y `[!CAUTION]`, solos en la primera línea de una cita, en mayúsculas o minúsculas.
- Se muestran con icono, título en negrita y borde de color. El título siempre es visible: el color no puede ser la única señal. Contraste AA en claro y oscuro.
- El título sigue el idioma del documento (`lang`), como los rótulos del informe: Nota, Consejo, Importante, Advertencia y Precaución.
- Una variante desconocida (`[!FOO]`) se queda como cita normal con su texto.

## 4. C) Fórmulas de una línea
Un párrafo que solo contiene `$$…$$` se muestra como bloque centrado, igual que con los `$$` en líneas separadas, en todas las salidas. `$$…$$` dentro de una frase sigue en línea.

## 5. D) Mismo resultado en todas las salidas
- PDF y HTML autónomo: igual que la vista previa.
- Word: el lector de Pandoc actual es `markdown-raw_html…`, así que las etiquetas no llegan como formato. Tradúcelas en `src/main/report-markdown.ts` con los cambios por posición que ya usa. El aviso sale como cita con el título en negrita.
- `~texto~`: es tachado, como en GitHub, también en Word. El subíndice se escribe con `<sub>`.
- El archivo `.md` nunca se modifica por mostrarlo o exportarlo.

## 6. Pruebas (cada una falla primero)
- Unitarias de render: cada fila de la tabla de la sección 0; etiquetas sin cerrar; etiquetas dentro de código en línea y de bloques (se quedan literales); aviso con lista, código y dos párrafos dentro; `[!FOO]`.
- Seguridad: amplía `tests/fixtures/markdown-corpus/d-hostile.md` con `onerror`, `style`, `javascript:` y `data:text/html` en cada etiqueta nueva. Nada de eso llega al DOM ni a la exportación.
- Las tareas, los números de línea y el desplazamiento sincronizado no cambian en un documento con estas etiquetas.
- Word: abre el `.docx` generado y comprueba subíndice, superíndice, salto de línea, tachado y avisos en `document.xml`.
- No etiquetes estas pruebas como `@package-smoke`.

## 7. Entrega
PR en borrador con capturas a 1280×720 en claro y oscuro: los cinco avisos y un documento con todas las etiquetas, en vista previa y en PDF. Actualiza `docs/EDITOR-MENUS.md` con la lista de lo admitido. Claude revisa la UX antes de que el propietario lo fusione.

## Al empezar
Primer commit: copia este texto, sin cambios, a `docs/stories/historia-mdr1-markdown-como-github-diseno-para-codex.md`.

OBJETIVO · FreyaLab · Historia PDF-1 · Imprimir, salto de página y PDF sin cortes

Autor del diseño: Claude (diseño UX/UI, pruebas y criterios). Implementa Codex. Decide y fusiona el propietario.

## 0. Por qué (guía las decisiones dudosas)
FreyaLab no puede imprimir y no tiene salto de página. Exportar a PDF funciona, pero el 2026-12-23 se probó en alpha.5 (Apple silicon) con nueve exportaciones y aparecieron fallos.

**Ya funciona y no debe cambiar:** portada sin pie, índice con enlaces, pie «n / total», encabezado de tabla repetido en cada página, código largo repartido entre páginas, notas, enlaces, emojis y otros alfabetos, secciones plegadas abiertas, mismo resultado en tema claro, oscuro y modo lectura. Un informe de 19 páginas tarda 1 s y un documento de 1 MB (520 páginas), 2,6 s.

**Falla:**

| Caso | Hoy |
|---|---|
| Imagen más alta que la página | se parte en dos y deja media página en blanco más adelante |
| Diagrama Mermaid alto, en un `.md` o en un `.mmd` | se parte en dos páginas |
| Tabla de 14 columnas | las palabras se rompen letra a letra: «Col / um / na» |
| Título del PDF | siempre «Documento FreyaLab» o «Diagrama Mermaid» |
| Panel de marcadores del lector | vacío |
| Lectores de pantalla | PDF sin etiquetar |
| Archivo `.txt` | no se puede exportar a PDF |

Regla de oro: **imprimir y exportar a PDF dan las mismas páginas, y nada se corta si cabe en una.**

## 1. Alcance (dos PR en borrador, base main; DETENTE al terminar cada uno)
- PR 1: A) PDF sin cortes, con título y marcadores.
- PR 2: B) salto de página, C) Imprimir. Requiere FMT-1 fusionada, porque usa su menú Insertar.

NO incluye: imprimir o exportar CSV a PDF, orientación distinta por página, encabezados y pies configurables, números de página en el índice, dependencias ni red.
Responde las 7 preguntas del ADR 0021 en `docs/stories/pdf1-alcance-adr-0021.md`.

## 2. Un solo camino
PDF, Imprimir y HTML autónomo salen del mismo HTML y el mismo CSS (`src/main/export.ts`, `src/renderer/lib/render.ts`). Separa de `writeExport` la preparación de la página (cargar, abrir `<details>`, esperar imágenes y fuentes, pie) y úsala en PDF y en Imprimir. No dupliques estilos.

## 3. A) PDF sin cortes
Estos arreglos se probaron en el mismo motor de alpha.5 (Electron 44.9.2) y funcionan:
- **Imágenes y diagramas:** altura máxima de 240 mm, con `width:auto`, `height:auto` y `break-inside:avoid`. El informe de prueba bajó de 19 a 17 páginas y desapareció la media página en blanco. Vale también para los `.mmd`, centrados en la página. No cambies la vista previa en pantalla.
- **Tablas de 9 columnas o más:** letra de 9 px y relleno de 3 px por 4 px. Con 14 columnas, los datos caben sin romperse y solo se parte alguna cabecera. `overflow-wrap:anywhere` se queda como último recurso.
- **Título del PDF:** `title` del encabezado YAML; si no hay, el primer título de nivel 1; si no hay, el nombre del archivo sin extensión. También en el HTML autónomo. Escapa el texto.
- **Marcadores y etiquetas:** `generateDocumentOutline` y `generateTaggedPDF`, los dos. Con solo el primero no salen marcadores. El coste medido en el documento de 1 MB es de 0,7 s más y de 2,8 a 13 MB. Si un documento de tamaño normal crece más de 1 MB, dilo en el PR.
- **Idioma:** el `lang` del HTML sale del encabezado YAML; hoy siempre es `es`.
- **Texto plano:** `.txt` se exporta a PDF y se imprime con letra de ancho fijo, respetando líneas y espacios, y ajustando las líneas largas.
- **Lo que no se puede:** `target-counter()` se acepta en este motor pero no pinta el número, así que el índice se queda sin números de página. No lo simules con una segunda pasada.

## 4. B) Salto de página
- **Insertar → Salto de página**, ⌘↵ en macOS y Ctrl+Intro en Windows y Linux. En CSV, ⌘↵ sigue siendo Rellenar.
- Escribe, en su propio párrafo: `<div style="page-break-after: always"></div>`. Es la forma que entienden otros editores, y GitHub no muestra nada.
- Al leer, admite también `page-break-before: always`, `break-after: page`, `break-before: page` y una línea sola con `\newpage` o `\pagebreak`. Solo se reconoce el `div` vacío con ese único estilo; no abras `style` en general.
- Vista previa: línea discontinua fina con el rótulo «Salto de página», también para lectores de pantalla.
- PDF e impresión: empieza una página nueva y no se ve ninguna línea. Un salto al final no crea una página en blanco.
- HTML autónomo: invisible en pantalla, activo al imprimir.
- Word: reutiliza el párrafo `FreyaPageBreak` de `src/main/pandoc.ts`.
- Dentro de una lista, cita, tabla o bloque de código no se reconoce; el menú lo inserta después del bloque completo.

## 5. C) Imprimir
- **Archivo → Imprimir…**, ⌘P en macOS y Ctrl+P en Windows y Linux, debajo de Exportar. También en el botón **Exportar** de la barra, como última opción separada.
- Para Markdown, Mermaid y texto, también en modo lectura. Con CSV queda deshabilitado.
- Abre el diálogo del sistema, con sus copias, páginas, orientación y «Guardar como PDF». No hagas un diálogo propio.
- Imprime el contenido actual, aunque no esté guardado, sin guardar ni marcar cambios.
- **Comprueba primero en macOS, Windows y Linux** que el diálogo aparece desde la ventana oculta de `exportWindow`. Si en alguno no aparece o queda detrás, DETENTE y explica la alternativa.
- Cierra la ventana al terminar, cancelar o fallar. Cancelar no es un error y no muestra aviso. Sin impresoras o con un fallo, muestra el motivo.
- Una segunda pulsación mientras el diálogo está abierto no abre otro.

## 6. Textos e idiomas
Todas las cadenas en `src/shared/i18n/es.json` y `en.json`, más el en-XA generado. Actualiza `docs/EDITOR-MENUS.md`, que ya dice «exportar e imprimir» sin que Imprimir exista, y la Ayuda de atajos.

## 7. Pruebas (cada una falla primero)
- PDF, leyendo el archivo generado: imagen de 400×1800 y diagrama de 14 pasos en una sola página cada uno; ninguna página en blanco; número de páginas esperado; título; un marcador por título del documento; PDF etiquetado.
- PDF: la lista «Ya funciona» de la sección 0 queda cubierta por pruebas. Reutiliza las que ya existan.
- Título: YAML, primer título, nombre de archivo y texto con `<`, `&` y comillas.
- Salto: «Uno», salto, «Dos» da dos páginas con cada texto en la suya; con salto final, una sola; cada forma admitida; las formas no admitidas se quedan como hoy. En Word, comprobado en `document.xml`.
- Imprimir: con una impresión simulada, comprueba el contenido, que cancelar no avisa, que un fallo sí, y que no quedan ventanas ocultas abiertas. Ninguna prueba envía nada a una impresora real.
- No etiquetes estas pruebas como `@package-smoke`.

## 8. Entrega
PR 1 con las páginas del PDF antes y después de los tres primeros casos de la tabla. PR 2 con capturas a 1280×720 en claro y oscuro del menú Archivo, el menú Exportar y el salto en la vista previa. El propietario prueba una impresión real en su Mac. Claude revisa la UX antes de que el propietario lo fusione.

## Al empezar
Primer commit: copia este texto, sin cambios, a `docs/stories/historia-pdf1-imprimir-y-pdf-diseno-para-codex.md`.

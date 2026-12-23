# MDR-1 · Evidencia de implementación

**Fotografía original de #253, fusionado por el propietario el 2026-12-23 en `d77c0b28a0a43d6b4c3af760cdc1d8b0d26b7036`.** Los resultados y hallazgos siguientes conservan su fecha original. La [continuación de Word](../mdr1-word/README.md) resuelve el pendiente descrito abajo dentro de la preparación existente, sin cambiar lector ni sandbox; su revisión y CI son independientes.

Base: `main 5bc1bb484cc2542ec971ea09b374b9050b4cdbc6`. Implementación: `c0f0cf78bde07f74f7a422f0efbcf7262c21d5c7`, rama `codex/mdr1-markdown-github`. El commit inicial `b4634a080f84b0a887557a25ae59a42d8009cdd9` copia sin cambios el cuerpo del issue #247; SHA-256 de la historia: `f872b15e4d1190d09e0c80f9582809e10ccf27887fbe71dca0a31286291fe16d`.

Pruebas locales del 2026-12-23 en macOS 27.0.1 Apple silicon, Node 24.22.1 y Pandoc 3.12.1. Dependencias instaladas reutilizadas; `package.json` y lockfile no cambian. Esta evidencia no acredita otras plataformas, un paquete instalado ni una release.

## Rojo → verde

Las pruebas observan las funciones públicas de renderizado, el saneado de exportación, la app real y el XML de DOCX generado por Pandoc. Los logs preservan resultados de cada etapa, no una suite retrospectiva inventada.

| Bloque | Rojo real | Verde observado |
|---|---|---|
| Etiquetas y salto de línea | 8 casos de render sin formato/salto | Incluidos en las 124 unitarias enfocadas |
| Avisos de GitHub | 6 casos nuevos fallaron | Cinco títulos, idioma del documento y bloques interiores conservados |
| Fórmulas de una línea | 3 casos nuevos fallaron | Bloque aislado centrado; fórmula dentro de frase en línea |
| Corpus hostil | 16 fallaron y 9 negativos ya pasaban | 25/25: atributos, rutas peligrosas, dimensiones y código literal |
| Word | Rojos por br, etiquetas, tachado, imágenes, avisos y fórmulas | 59/59 con regresión de informes: 37 nuevos, 15 DOCX reales y 22 anteriores |
| Imagen HTML numerada | Error real por cambios de posiciones solapados | Pie/referencia coherentes y exportación sin solape |
| Altura de imagen en app | Caja 120×120 pese a `height="40"` | Caja 120×40 en ambos temas, sin modificar la aserción |
| Tachado en HTML exportado | `del` desaparecía en el saneado de exportación | Etiqueta `del` admitida, sin abrir otros atributos |
| App real | Faltaban `br` y el título del aviso en la compilación base | Cinco E2E aprobadas sin reintento |

Los logs de etapa están en [logs.zip](logs.zip), comprimidos sin modificar sus bytes; el índice interno `log-hashes.json` permite comprobar cada salida original. El [resumen de Word](word-tdd-summary.json) identifica comandos y recuentos por etapa. Solo se actualizó una expectativa anterior: `tests/render.test.ts`, caso de imagen con `onerror` dentro de summary; ahora admite la imagen segura y sigue rechazando script y atributos activos. Los tres casos iniciales de ese archivo no se editaron. No se borraron pruebas ni se añadió `@package-smoke` a las nuevas.

La primera prueba nueva de app tenía una expectativa equivocada que exigía «unodos». Se corrigió para exigir la separación entre palabras; no se modificó el producto para satisfacer esa expectativa. Las siguientes ejecuciones detectaron los fallos reales de altura y de `del` descritos arriba. Los logs fallidos intermedios no cuentan como verdes.

## Comandos y resultados locales

| Comando | Resultado real |
|---|---|
| `npm run check` | Aprobado; 0 errores y 0 advertencias de Svelte, tipos Node aprobados ([log](logs.zip)) |
| `npm test` | 195 archivos aprobados y 1 omitido; 3626 casos aprobados y 2 omitidos ([log](logs.zip)) |
| `npx vitest run tests/render.test.ts tests/mdr1-render.test.ts tests/mdr1-security.test.ts` | 124/124 aprobados ([log](logs.zip)) |
| `npx vitest run tests/mdr1-word.test.ts tests/report-markdown.test.ts` | 59/59 aprobados, sin omisiones locales |
| `npm run build` | Aprobado antes de ejecutar las cinco E2E; el script de E2E completo vuelve a construir la app |
| `FREYALAB_MDR1_EVIDENCE=1 npx playwright test tests/e2e/markdown-github.spec.ts --project=md --retries=0` | 5/5 aprobadas en 8,7 s ([log](logs.zip)) |
| `npm run test:e2e` | Iniciada sobre la implementación anterior; suite completa de 978 casos. El resultado final se registra en el PR, sin crear otro commit solo para cambiar el estado de esta evidencia |

Las dos omisiones de unitarias locales son pruebas nativas de Windows: `files-windows-rename-native.test.ts` y el hijo sobreviviente del timeout de `package-smoke.test.ts`. No se omitieron las nuevas pruebas Word: Pandoc está disponible en este Mac. El binario local no ofrece HTTP; la advertencia de AC-00 se conserva en el log y no acredita la prueba de sandbox HTTP con otro binario.

## Capturas y archivos exportados

Todas las capturas tienen 1280×720. Las vistas previas se capturaron en la app real; las E2E verifican también que el Markdown en memoria y en disco permanece intacto al mostrarlo/exportarlo. La prueba de tareas conserva CRLF, el marcador de la línea 8 y el desplazamiento sincronizado.

| Contenido | Claro | Oscuro |
|---|---|---|
| Cinco avisos en vista previa | [PNG](avisos-vista-previa-light-1280x720.png) | [PNG](avisos-vista-previa-dark-1280x720.png) |
| Todas las etiquetas en vista previa | [PNG](etiquetas-vista-previa-light-1280x720.png) | [PNG](etiquetas-vista-previa-dark-1280x720.png) |
| Cinco avisos del PDF real | [PNG](avisos-pdf-light-1280x720.png) | [PNG](avisos-pdf-dark-1280x720.png) |
| Todas las etiquetas del PDF real | [PNG](etiquetas-pdf-light-1280x720.png) | [PNG](etiquetas-pdf-dark-1280x720.png) |

Se conservan los cuatro PDF: [avisos desde tema claro](avisos-light.pdf), [avisos desde tema oscuro](avisos-dark.pdf), [etiquetas desde tema claro](etiquetas-light.pdf) y [etiquetas desde tema oscuro](etiquetas-dark.pdf). La extracción comprueba los cinco títulos y el texto de las etiquetas; las capturas muestran las páginas completas.

**El PDF conserva el papel blanco habitual.** Las imágenes del PDF son rasterizaciones de sus bytes reales mediante Quartz (`sips`) dentro de un lector temporal de solo lectura; solo cambia el fondo del lector, no se recolorea el documento ni se presenta como visor nativo. El [procedimiento](pdf-capture-procedure.md) y la [conciliación final](pdf-captures-final.json) incluyen hashes, páginas, dimensiones y comprobación de contenido pintado. La imagen de prueba es un píxel claro ampliado a 120×40; su carga y dimensiones se verifican en la E2E aunque sobre papel blanco se vea como espacio vacío.

El [diagnóstico de altura](image-height-probe.json) demuestra que el reset global anulaba el atributo: `revert` y `revert-layer` seguían en 120×120; `attr(height px)`, soportado por el Chromium incluido, produce 120×40. La regla queda restringida a las imágenes con atributo `height` ya validado.

## Hallazgo Word original

Esta sección conserva el diagnóstico anterior a la continuación; no describe el estado actual de su corrección. Los DOCX, XML y logs rojos no se borran. La [evidencia nueva](../mdr1-word/README.md) comprueba composición de formatos, espacios ASCII, referencias y citas con Pandoc 3.10.2 y 3.12.1. Se encontró una solución dentro del alcance original, por lo que no se presupuso una autorización para cambiar de lector o rechazar contenido.

Pandoc con el lector seguro actual pierde el tachado de `<sub>~texto~</sub>`: el DOCX conserva el subíndice, pero no `w:strike`. No se declara equivalente ni resuelto. Se conservan [el fallo real](logs.zip), [la prueba reproducible](word-sub-strike.pending.test.ts), [el Markdown preparado](word-sub-strike-prepared.md), [DOCX](word-sub-strike-pending.docx) y [XML comprimido sin modificar sus bytes](word-sub-strike-pending.xml.gz). La prueba pendiente es evidencia; no forma parte de la suite aprobada ni se presenta como `test.skip`.

También se detectó el cruce de referencias numeradas dentro de subíndices/superíndices: el espacio de una etiqueta generada, como «Figura 1», puede impedir la lectura nativa de Pandoc. Sigue pendiente; no se oculta con un verde de otros casos.

La [sonda de estilos alternativos](word-script-reference-probe.json) no se incorporó al producto: requeriría extender el uso de la referencia Word y no conserva todos los estilos anidados. No se cambian el lector, el sandbox, los recursos DOCX ni el conversor para sortear el problema sin decisión del propietario. Los espacios en sub/superíndices sencillos se escapan para Pandoc y se representan como espacios no separables en Word; la fuente Markdown no cambia.

El propietario tiene una consulta pendiente: rechazar con un aviso claro las combinaciones no equivalentes y tratarlas en otra historia, o ampliar la preparación Word de MDR-1. No se ha asumido una respuesta.

## No verificado y parada

- CI del head final en Linux, Windows y macOS: se registra en el PR cuando exista; este documento no anticipa sus resultados.
- No se ejecutó Intel ni un candidato, no se instaló la aplicación y no se modificó ninguna release.
- No se acredita un IME físico nuevo ni una revisión UX de Claude.
- No se implementaron MDR-2, FMT-1, PDF-1, VIS-1 ni REC-1. No se fusiona este PR.

Los hashes de las evidencias, salvo este índice, están en [manifest.json](manifest.json). Los estados de prueba pertenecen a las observaciones fechadas de esta entrega, no a ejecuciones futuras.

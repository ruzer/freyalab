# PDF-1 · Alcance y ADR 0021

Primer corte: PDF sin cortes, metadatos, marcadores, etiquetas y texto plano. Se desarrolla desde la punta documental de FMT-1; se incorporará el producto de FMT-1 y MDR-2 por merge normal antes de calificar este head. Base final `codex/cola`; nunca main. La impresión y el salto de página son el segundo corte, precedido por su comprobación nativa.

## Siete respuestas

1. **Herramienta existente:** Chromium/Electron ya exporta PDF y dispone de los indicadores generateDocumentOutline y generateTaggedPDF. Se reutilizan exportWindow, saneamiento, fuentes locales, CSS y escritura atómica actuales.
2. **Instrucciones reutilizables:** desarrollo por comportamiento rojo→verde, cambio mínimo y validación del archivo PDF real, no solo de sus primeras bytes. La evidencia separa unidad, app, paquete y revisión manual.
3. **Integración:** API local Electron; sin programa externo, IPC de propósito general ni red. La preparación de una página se comparte por PDF e impresión futura; los datos del documento permanecen en memoria y los originales no cambian.
4. **Madurez/seguridad/licencia:** versiones y licencias actuales intactas. Se mantienen la ventana aislada, CSP, denegación de permisos/red, saneamiento y validación de fuente/destino antes de publicar. Título e idioma se escapan como texto/atributo.
5. **Mantenimiento:** metadatos de exportación y CSS exclusivamente de impresión para dimensiones/paginación; no se duplica el renderizador. Ajustes de tabla por cantidad de columnas en la copia de exportación.
6. **Pegamento mínimo:** reutilizar las mismas fuentes HTML/CSS, extraer preparación común y añadir los indicadores de PDF. Texto plano se escapa y conserva espacios/saltos con fuente monoespaciada; no se convierte en Markdown.
7. **Valor del código propio:** evita imágenes/diagramas partidos y añade accesibilidad y título semántico sin otro motor ni dependencia.

## Pruebas y límites

Primero unidad roja por capacidad; después PDF real con pdfjs ya instalado (páginas, contenido, título, marcadores y etiquetas), medidas de tamaño/tiempo y páginas antes/después de imagen alta/diagrama/tabla ancha. Se conservan portada/pie/TOC/código/notas/enlaces/details y temas. Nuevas pruebas sin package-smoke. Capturas y README corto en docs/evidence; salidas fuera del repositorio.

La impresión real es del propietario. Antes del corte 2 hay que acreditar que el diálogo nativo aparece desde la ventana oculta en tres sistemas; no se declara ese punto aprobado por una simulación. Si no aparece o no puede comprobarse, ese corte se anota como bloqueado y se continúa la cola. No se implementa una segunda pasada para números del índice.

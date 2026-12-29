# FMT-1 · Menús y atajos Markdown

Validación local en macOS Apple silicon, Node 24.22.1, Pandoc 3.12.1. La implementación está en `4938a0fd`; se integró MDR-2 mediante `44784d38` y su corrección de detección de Pandoc mediante `8d2c8518`. Los cambios posteriores de este cierre son pruebas y evidencia. No se añadieron dependencias.

| Corte | Rojo conservado fuera del repositorio | Verde |
| --- | --- | --- |
| Títulos 4–6 | 3 fallos | 3 casos |
| Cinco formatos HTML en línea | 35 fallos; 3 casos previos pasaban | 211 casos, incluidos los comandos anteriores |
| Insertables | 12 fallos | 223 casos |
| Selección segura de imagen | 4 fallos | 45 casos, incluidos activos existentes |
| Catálogo, estados y teclas | 6 fallos; módulo de teclas todavía inexistente | 12 de catálogo y 1 de teclas |
| Notas multilínea, número ocupado e idioma explícito | un fallo por corrección | 226 casos, incluidos comandos anteriores |
| Atajo y menú Subrayado | el texto seguía sin formato | 1 E2E: una aplicación y un deshacer |
| Consumidores de Lectura y Fecha | expectativa antigua del atajo y dos posiciones antiguas del menú | 60 unitarias; 2 E2E de Fecha corregidas |

Comandos y resultados reales del cierre:

- `npm run check`: 0 errores y 0 avisos de Svelte; TypeScript también aprobado.
- `npm test`: **3.892 aprobadas, 2 omitidas existentes de Windows**; 209 archivos aprobados y 1 omitido; 20,16 s. Ninguna omisión añadida por FMT-1.
- `npm run build`: aprobado; renderer 1,48 s.
- `npx playwright test tests/e2e/markdown-format-menu.spec.ts tests/e2e/markdown-toolbar.spec.ts tests/e2e/markdown-date.spec.ts --workers=1 --retries=0 --grep-invert '@perf|@solo'`: **51 aprobadas y 2 fallos** de expectativas antiguas de Fecha, 1,3 min. Las **22 nuevas de FMT-1 aprobaron sin reintento**. Se conservan todas las comprobaciones de contenido, CRLF, selección, foco e historial de los consumidores.
- Tras actualizar únicamente esas dos expectativas, su repetición junto con la captura oscura de Formato: **3/3 aprobadas**, 5,4 s, sin reintentos. No se afirma una segunda ejecución completa de los 53 casos.

Los registros rojo/verde, búsquedas de colisiones y prueba de frontera nativa están en `/private/tmp/freyalab-cola/fmt1/`, fuera del repositorio. El catálogo mantiene las excepciones de B/K por contexto, el reemplazo acordado de U y Ctrl+Alt sin registro nativo; CodeMirror aplica los formatos una sola vez. El selector de imágenes conserva bytes, validación de rutas y un único deshacer.

Capturas de la app construida, 1280×720; los menús nativos se capturaron aislando su proceso, sin imágenes de otras aplicaciones:

| Vista | Claro | Oscuro |
| --- | --- | --- |
| Formato | [captura](format-light-1280x720.png) | [captura](format-dark-1280x720.png) |
| Insertar | [captura](insert-light-1280x720.png) | [captura](insert-dark-1280x720.png) |
| Insertar de la barra | [captura](toolbar-insert-light-1280x720.png) | [captura](toolbar-insert-dark-1280x720.png) |
| Ayuda · Markdown | [captura](help-markdown-light-1280x720.png) | [captura](help-markdown-dark-1280x720.png) |

Pendiente: CI del head final en las tres plataformas, suite E2E completa al cerrar `codex/cola`, teclado físico español y AltGr en Windows/Linux, lector de pantalla y una nueva sesión IME real. El acelerador nativo de Lectura se comprobó como contrato y mediante clic del menú; CDP y `sendInputEvent` no activaron el acelerador del sistema en el autómata de macOS y **no acreditan su pulsación física**. No se modificó el producto para adaptar esa frontera. No se calificaron el paquete, instaladores ni una publicación en este corte.

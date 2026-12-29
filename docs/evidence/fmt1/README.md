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

## Corrección de consumidores de CI · PR #271

Los tres trabajos fallidos de [52427189721](https://github.com/ruzer/freyalab/actions/runs/52427189721), sobre `128ebcee`, se explican por dos expectativas anteriores a FMT-1: APP-01 comparaba la tecla anunciada con un acelerador nativo ausente sin Markdown; SIM-1h omitía los submenús Formato e Insertar. El fallo del paquete Ubuntu repite APP-01. La reproducción local dio **2/2 fallos** antes del ajuste.

Se conserva el bucle de todos los comandos y se comprueban su disponibilidad, el contexto inicial sin registro nativo y la equivalencia del catálogo al activar Markdown. La estructura exacta del menú contextual incorpora ambos submenús; conserva geometría, teclado, foco, motivos y bytes originales. Cambian únicamente esos dos specs y este registro.

`npx playwright test tests/e2e/commands.spec.ts tests/e2e/context-menus-accessibility.spec.ts tests/e2e/markdown-format-menu.spec.ts --workers=1 --retries=0 -g 'APP-01: menú cambia|SIM-1h cinco menús|FMT1'`: **31/31 aprobadas en 53,7 s**, incluidas las ocho variantes de accesibilidad y las 22 de FMT-1. Tras añadir la espera por el estado habilitado real, APP-01 se repitió: **1/1 aprobada en 2,9 s**. La nueva CI sigue pendiente; las pruebas locales se ejecutaron en macOS Apple silicon. Los registros completos están fuera del repositorio, con prefijo `pr271-`.

La siguiente [corrida integrada de PDF, 52434159375](https://github.com/ruzer/freyalab/actions/runs/52434159375), expuso otros dos consumidores FMT anteriores: `context-menus.spec.ts` todavía esperaba el menú Markdown sin Formato/Insertar; `ui.spec.ts` buscaba viñetas y citas dentro de Insertar. Se reprodujeron junto con un consumidor de TXT→PDF en una única tanda **3/3 fallida** antes de cambiar las expectativas. Se conserva la lista exacta del menú, la devolución del foco y cada aserción del contenido; viñetas y citas se ejecutan ahora desde Formato, y el enlace sigue usando Insertar de la barra.

`npx playwright test tests/e2e/context-menus.spec.ts tests/e2e/ui.spec.ts --workers=1 --retries=0 -g 'SIM-1h texto Markdown|barra Markdown: insertar'`: **2/2 aprobadas en 7,4 s**, sin reintentos. `npm run check`: 0 errores y 0 avisos; `npm run build`: aprobado. Esta corrección solo modifica esos dos specs y este registro; no elimina ni relaja las aserciones de contenido, foco y datos. No cambia producto, plazos, reintentos ni workflows. La tanda ampliada de consumidores y la CI posterior siguen pendientes. El rojo compartido está en `/private/tmp/freyalab-cola/pdf1-a/ci-52434159375/red-local.log`; el verde, fuera del repositorio, en `fmt1/ci-second-green.log`.

## Representación de Ctrl+Alt en las pruebas de Windows

En [Windows, corrida 52433817597](https://github.com/ruzer/freyalab/actions/runs/52433817597/job/162199817123), `insert.table` conservó «Salud» en ambos intentos. Las trazas remotas acreditan la cadena `ControlOrMeta+Alt+T`, pero no capturaron `event.key`. El despachador real de CodeMirror, ejecutado con su rama Windows, no resuelve `key="T"` hacia `Mod-Alt-t`: desactiva ese fallback para respetar AltGr. En macOS y Linux sí existe el fallback; eso explicaba que el problema no apareciera en las comprobaciones locales anteriores.

Antes del ajuste se añadió una aserción del evento DOM real: **1/1 falló**, con `key="T"` y `shift=false`. Playwright conserva esa mayúscula aunque no se pulse Mayús. Se corrigieron solo las tres cadenas de prueba, a `ControlOrMeta+Alt+t`, `+f` y `+c`; el atajo del catálogo, CodeMirror, la protección de AltGr y el producto no cambian. Las tres acciones comprueban letra minúscula, código y modificadores en todos los sistemas, además del contenido, el menú y ambos pasos de deshacer originales.

`npx playwright test tests/e2e/markdown-format-menu.spec.ts --workers=1 --retries=0 --grep-invert '@perf|@solo'`: **22/22 aprobadas en 24,9 s**, sin reintentos. Los registros `windows-event-red.log`, `windows-event-green.log`, las matrices Windows/macOS/Linux del despachador y el artefacto remoto están fuera del repositorio. La siguiente CI de Windows debe confirmar la corrección en ese sistema; el evento remoto original no se presenta como observado.

La tanda ampliada integrada previa al último ajuste dio **154 aprobadas, 2 fallidas y 1 omitida**, sin reintentos: los consumidores FMT corregidos aprobaron; los dos fallos de ventana/arranque en accesibilidad todavía no tienen una causa demostrada. No se declara verde esa tanda ni la CI a partir del resultado de estos 22 casos.

## Escape del submenú y de la raíz

La matriz consumidora posterior de SES detectó cuatro fallos a 1440×900: la comprobación antigua esperaba cero menús al pulsar Escape aunque el hijo Formato estaba abierto. La traza Chromium confirma Formato expandido después de la captura y, tras Escape, hijo cerrado, padre conservado y Formato contraído. No se observó una reapertura del menú ni se atribuye este síntoma a los dos incidentes anteriores de ventana/arranque.

Se reprodujo **1/1 fallo** abriendo y enfocando explícitamente el hijo antes de la expectativa antigua. La prueba ahora acredita ambos niveles: Escape del hijo deja un padre y devuelve el foco a Formato; Escape dirigido a la raíz deja cero menús y devuelve el foco al origen. Se conservan estructura exacta, geometría y toda la navegación de los cinco menús.

`npx playwright test tests/e2e/context-menus-accessibility.spec.ts --workers=1 --retries=0 --max-failures=0`: **8/8 aprobadas en 28,6 s**, incluidos los cuatro casos de 1440×900, español/en-XA y claro/oscuro. `npm run check`: 0 errores y 0 avisos. No cambia el producto, el número de casos, sus plazos ni los reintentos. Rojo y verde completos en `fmt1/context-root-child-*.log`, fuera del repositorio; la CI del nuevo head sigue pendiente.

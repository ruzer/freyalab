# BUS-1 · Comprobación local

Rama `codex/cola-bus1`, para PR en borrador con base `codex/cola`. Producto `534d838d`, último caso CSV `81d8d1a2`; SES-1 final `e8edc610` incorporado mediante merge normal `7b075af1`.

Node **24.22.1**: `npm run check` sin errores ni avisos; `npm run build` aprobado; **250 unitarias en 15 archivos** y **12 E2E en 20,7 s**, sin reintentos. Flujos verificados: nombres/contenido, agrupación y teclado, CRLF/Unicode/codificaciones, preferencia al relanzar, edición pendiente durante el salto, CSV actual/multilínea y CSV Texto con cancelar/guardar, lectura en tres formatos, VIS-1/contexto, respuestas tardías, exactitud, texto escapado y omisiones.

Abrir una coincidencia espera la activación y el drenaje de SES. Markdown/Mermaid bloqueados muestran temporalmente la fuente de sólo lectura junto a la vista previa, con aviso y retorno a lectura; conservan el bloqueo y el modo global. CSV recibe la consulta en la tabla y conserva la confirmación de cambios de CSV Texto.

Se reprodujeron antes del cambio la selección vacía entre documentos, la consulta CSV antigua, la falta de selección en lectura y los accesos VIS-1/contexto ausentes. Logs, trazas, comandos completos y datos crudos se conservan en `/private/tmp/freyalab-cola/bus1`: `activation-red-barrier.log`, `ui-expanded-red2.log`, `expanded-green-context-red.log`, `node24-check.log`, `node24-unit.log`, `node24-real-table-unit.log`, `node24-build.log` y `node24-e2e.log`. Las corridas anteriores con Node 26 y su medición se conservan por separado allí.

## Medición

**2.000 TXT sintéticos**, cien archivos con una coincidencia: primer resultado **165,4 ms**, final **2.078,6 ms**. Reloj desde la entrada de la consulta hasta el primer lote recibido y el recuento final visible; incluye debounce de 150 ms y excluye escritura de fixtures y apertura de carpeta. Sin índice persistente ni umbral nuevo en CI. Máquina compartida: macOS 27.0.1, arm64, Apple M2 Max, 32 GiB, Electron 44.9.2. Datos crudos externos: `measure-2000-node24.json`, `measure-2000-node26.json` y `measurement-2000-complete.json`.

## Capturas 1280 × 720

| Estado | Claro | Oscuro |
| --- | --- | --- |
| Resultados | [Claro](../bus1-resultados-light-1280x720.png) | [Oscuro](../bus1-resultados-dark-1280x720.png) |
| Sin resultados | [Claro](../bus1-vacio-light-1280x720.png) | [Oscuro](../bus1-vacio-dark-1280x720.png) |
| Archivo omitido por tamaño | [Claro](../bus1-omitidos-light-1280x720.png) | [Oscuro](../bus1-omitidos-dark-1280x720.png) |

Inventario: conserva las 1.000 identidades previas, suma nueve BUS y 84 heredadas. Total **1.093**, sin pérdidas ni duplicados; `fast` 1.018 y `perf/solo` 75, intersección vacía y unión completa. Los doce BUS permanecen en `shell` y rápidos. Listados completos externos en `final-identities-summary.json` y sus fuentes.

La suite integral y la CI corresponden al cierre de la cola sobre su SHA final. Esta comprobación local no acredita publicación, instalación, revisión UX ni integración en `main`.

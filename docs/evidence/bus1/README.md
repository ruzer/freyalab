# BUS-1 · Buscar texto dentro de la carpeta

Implementación local en `codex/cola-bus1`, para PR en borrador con base `codex/cola`. Fuente del producto `534d838d88c5e7372ae658d1decc40f78cbbb28a`; última ampliación del caso CSV `81d8d1a25ae80792e5ae3cc88a8fb6f42ed80b46`. Incorpora SES-1 final `e8edc610a88f98fed3a591e4dcf5f7dcba3e57dd` mediante el merge normal `7b075af1`; conserva sus rutas de apertura, drenaje y restauración, además de VIS-1 y FMT-1.

## Resultado

Nombre continúa como valor inicial; Contenido es una opción visible y recordada en Ajustes. «Edición → Buscar → Texto en la carpeta…» elige Contenido, pide carpeta si falta y enfoca el campo. No recibe atajo; Reemplazar conserva Mod+Shift+F.

El recorrido usa `scanFiles`, codificaciones y autorizaciones existentes. Publica coincidencias por archivo, hasta cinco visibles al principio, con «Ver más», flechas e Intro. El contexto es texto escapado. Las generaciones y la raíz descartan lotes y respuestas anteriores; sólo se anuncia el recuento final, con `aria-busy` durante los lotes. Los límites son 10.000.000 bytes por archivo y 1.000 coincidencias totales, con omisiones explícitas. Los borradores abiertos son la fuente vigente, incluidas las tablas CSV completas aunque su vista tenga filas ocultas.

Abrir una coincidencia espera la activación del documento y el drenaje de la edición anterior. La selección valida los caracteres originales y convierte CRLF sin cortar un par sustituto. En Markdown y Mermaid bloqueados, la coincidencia se muestra temporalmente en la fuente de sólo lectura junto a su vista previa, con aviso y «Volver a la vista de lectura»; no se desactiva el bloqueo ni se cambia el modo global guardado. TXT conserva su editor de sólo lectura.

CSV recibe la consulta en su buscador de tabla. Si existe un borrador CSV Texto, se conserva el diálogo habitual de guardar, descartar o cancelar antes de cambiar de vista. La consulta pendiente se entrega a la tabla después de la decisión explícita. Espacio, Escape, flechas y el menú contextual del resultado reutilizan VIS-1 y devuelven el foco al resultado.

## Comprobaciones locales

macOS 27.0.1, arm64, Apple M2 Max y 32 GiB de RAM. Node 24.22.1, Electron 44.9.2. Las repeticiones requeridas usaron `PATH=/Users/ruzer/.local/share/mise/installs/node/24.22.1/bin:$PATH`. No se instalaron dependencias.

Logs completos en `/private/tmp/freyalab-cola/bus1`:

| Comando afectado | Resultado Node 24 | Log |
| --- | --- | --- |
| `npm run check` | 0 errores, 0 avisos | `node24-check.log` |
| `npx vitest run` sobre los 14 archivos de comparador, documentos, IPC/preload, resultados, navegación, ajustes, menú y traducciones | 246 pruebas aprobadas | `node24-unit.log` |
| `npx vitest run tests/document-content-table.test.ts` | 4 pruebas aprobadas con el motor CSV real | `node24-real-table-unit.log` |
| `npm run build` | Aprobado | `node24-build.log` |
| `npx playwright test tests/e2e/content-search.spec.ts --project=shell` con evidencia activada | 12 pruebas aprobadas, 20,7 s | `node24-e2e.log` |

Las pruebas del motor CSV comprueban borrador filtrado, undo, UTF-16 y celda multilínea, lectura, edición encolada y transferencia limitada a diez MB. Las pruebas de documentos cubren permisos, borrado y sustitución durante lectura, raíz sustituida, symlinks exteriores, cancelación, cambio de consulta/raíz, codificaciones, límite exacto y retiro de resultados progresivos obsoletos.

Los 12 escenarios de interfaz abarcan Nombre/Contenido, agrupación y selección CRLF, menú sin documento, preferencia al relanzar, activación con una respuesta real de actualización retenida, CSV actual y multilínea, CSV Texto con cancelar/guardar, lectura en tres formatos, VIS-1/contexto, respuestas tardías, exactitud, HTML escapado, omisiones y medición.

La selección entre documentos falló primero con selección vacía después de activar la pestaña (`activation-red-barrier.log`). CSV conservaba la consulta vieja; Markdown/Mermaid bloqueados no seleccionaban; Espacio no abría VIS-1 (`ui-expanded-red2.log`). El menú contextual del resultado también falló antes de conectarlo (`expanded-green-context-red.log`). Las primeras repeticiones corrigieron fixtures de codificación y etiquetas de pestaña/fila; esos fallos de prueba no se cuentan como defectos adicionales del producto.

Las corridas previas usaron Node 26.11.1: `final-focused-unit-02.log` (160), `i18n-settings-final.log` (86), `expanded-green-context-red.log` (10 casos aprobados y dos pendientes de ajustar) y `csv-context-final.log` (los dos casos corregidos aprobados). La tabla anterior registra la repetición en el entorno requerido.

## Medición de 2.000 archivos

Una carpeta temporal con 2.000 TXT sintéticos, cien archivos con una coincidencia y sin caché o índice persistente. Se mide desde la entrada de la consulta hasta el primer lote recibido y hasta el recuento final visible. Incluye el debounce de 150 ms. La escritura de fixtures y la apertura de la carpeta ocurren antes de iniciar el reloj.

| Entorno del lanzador | Primer resultado | Final | Coincidencias |
| --- | --- | --- | --- |
| Node 24.22.1, fuente final | 165,4 ms | 2.078,6 ms | 100 |
| Node 26.11.1, corrida previa | 160,0 ms | 2.125,8 ms | 100 |

Datos crudos en [measurement-2000.json](measurement-2000.json), copias externas `measure-2000-node24.json` y `measure-2000-node26.json`, además del adjunto de Playwright `bus1-2000-archivos`. Son medidas de esta máquina compartida; no se añadió un umbral de tiempo a CI.

## Capturas 1280 × 720

| Estado | Claro | Oscuro |
| --- | --- | --- |
| Resultados, acentos y contexto escapado | [Claro](../bus1-resultados-light-1280x720.png) | [Oscuro](../bus1-resultados-dark-1280x720.png) |
| Sin resultados al exigir coincidencia exacta | [Claro](../bus1-vacio-light-1280x720.png) | [Oscuro](../bus1-vacio-dark-1280x720.png) |
| Archivo omitido por superar el tamaño | [Claro](../bus1-omitidos-light-1280x720.png) | [Oscuro](../bus1-omitidos-dark-1280x720.png) |

## Conservación y alcance de la evidencia

El listado completo conserva las 1.000 identidades de la primera entrega UI de BUS-1. El merge SES/VIS/FMT y demás consumidores añade 84 identidades; esta ampliación de BUS añade nueve, todas en `shell`: 1.093 en total, sin pérdidas ni duplicados. `fast` contiene 1.018 y `perf/solo` 75; intersección vacía y unión completa. BUS conserva doce casos rápidos; la medida de dos mil archivos no supera los umbrales de `@perf`. Listados y comparación: `node24-final-identities.json`, `final-identity-delta.json` y `final-identities-summary.json`.

La suite integral y la CI de plataformas corresponden al cierre de la cola sobre su SHA final. Esta evidencia local no declara publicación, instalación, revisión UX ni integración en `main`.

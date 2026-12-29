# BUS-1 · Comprobación local

Rama `codex/cola-bus1`, para PR en borrador con base `codex/cola`. Corrección CSV del producto: `7a5f94de96401a16180d22ceac25ad6e244365bf`. Conserva la integración normal de SES-1 final `e8edc610` mediante `7b075af1`.

Node **24.22.1**: `npm run check` sin errores ni avisos, `npm run build` aprobado y **254 unitarias en 15 archivos**. La primera tanda de interfaz aprobó doce E2E en 20,7 s. La corrección CSV aprobó los cinco escenarios afectados E/K(NFC)/K(NFD)/L/M en tandas enfocadas; M pasó aislado en 2,9 s. Logs completos en `/private/tmp/freyalab-cola/bus1`, prefijos `node24-*`, `csv-semantics-*` y `csv-indexed-final.*`.

Abrir una coincidencia espera la activación y el drenaje de SES. Markdown/Mermaid bloqueados muestran temporalmente la fuente de sólo lectura, con retorno a la vista de lectura y sin desactivar el bloqueo. CSV entrega a su tabla el fragmento original de la coincidencia, conservando NFC/NFD, y confirma filas reales de la vista aplicada; en una tabla indexada espera su estado final. El aviso explica las reglas de la tabla. Las comillas serializadas o cabeceras sin coincidencias en filas abren Texto y seleccionan el rango fuente verificado, conservando la confirmación de guardar/descartar/cancelar si hay cambios. El motor de consultas y los filtros globales permanecen intactos.

Los tres rojos de acentos NFC/NFD y comillas están en `csv-semantics-red.log`; el adaptador también tuvo su rojo unitario. E/K/K/L verifican fuente multilínea, valores actuales, composición Unicode, comillas, cabecera y borrador con cancelar/guardar. M usa un CSV real de unos 2 MB, 10.001 × 200 celdas, confirma `large=true`, la fila física 10001 y bytes completos intactos. Su primera aserción de fila visible se corrigió a la numeración física tras inspeccionar la traza; no cambió producto ni se relajó el valor esperado.

## Medición

**2.000 TXT sintéticos**, cien archivos con una coincidencia: primer resultado **165,4 ms**, final **2.078,6 ms**. Reloj desde la entrada de la consulta hasta el primer lote recibido y el recuento final visible; incluye debounce de 150 ms y excluye escritura de fixtures y apertura de carpeta. Sin índice persistente ni umbral nuevo en CI. Máquina compartida: macOS 27.0.1, arm64, Apple M2 Max, 32 GiB, Electron 44.9.2. Datos crudos externos: `measure-2000-node24.json`, `measure-2000-node26.json` y `measurement-2000-complete.json`; la corrida Node 26 se conserva por separado.

## Capturas 1280 × 720

| Estado | Claro | Oscuro |
| --- | --- | --- |
| Resultados | [Claro](../bus1-resultados-light-1280x720.png) | [Oscuro](../bus1-resultados-dark-1280x720.png) |
| Sin resultados | [Claro](../bus1-vacio-light-1280x720.png) | [Oscuro](../bus1-vacio-dark-1280x720.png) |
| Archivo omitido por tamaño | [Claro](../bus1-omitidos-light-1280x720.png) | [Oscuro](../bus1-omitidos-dark-1280x720.png) |

Inventario de esta worktree: **1.097** identidades, sin pérdidas ni duplicados; `fast` 1.022 y `perf/solo` 75, intersección vacía y unión completa. Esta corrección añade cuatro identidades BUS a las 1.093 anteriores; los dieciséis BUS permanecen rápidos y en `shell`. Comparación externa: `csv-semantics-identity-delta.json` y sus listados fuente.

La suite integral y la CI corresponden al cierre de la cola sobre su SHA final. Esta comprobación local no acredita publicación, instalación, revisión UX ni integración aprobada en `main`.

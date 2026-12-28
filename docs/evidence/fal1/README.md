# FAL-1 · Pestañas, imágenes y Privacidad

Fecha: 2026-12-28. Desarrollo y pruebas locales en macOS Apple silicon, Node 24.22.1, Pandoc 3.12.1. Datos y perfiles sintéticos, separados de la app instalada.

Base exacta: `a80743b0bf2b5e2f9234c412da79bffc640fc8ec`. Rama `codex/fal1-fallos-visibles`. El código de la app no cambió después de `f9698bee768cc8a341fdf70a43820d16a47ae063`. La suite integral inicial terminó en `b3929f22a3eaf0b3fd5c9392550d2297015d11bd`. El [seguimiento de Windows](windows-nombres.md) corrige después cuatro comparaciones de nombres en el spec, sin cambiar el producto. El SHA final y la CI correspondiente se registran en el PR sin crear commits solo para cambiar su estado, conforme a CONTRIBUTING.

## Qué cambió

- La pestaña activa se revela completa, incluido Cerrar. La fila conserva 32 px y no reserva espacio para la barra de desplazamiento. El control fijo «Todas las pestañas» solo aparece cuando falta espacio; reutiliza ContextMenu, con activo y cambios sin guardar expresados como texto accesible.
- Pegar una imagen sin texto o soltar un único archivo de imagen sobre Markdown guardado escribe un activo nuevo y añade una referencia relativa con el cursor dentro del texto alternativo. El texto del portapapeles tiene prioridad. Deshacer es un paso y conserva el activo. Soltar documentos sigue abriéndolos.
- El proceso principal valida documento, revisión, rango UTF-16, MIME/cabecera y 8 MiB antes de escribir. El destino se deriva del documento, sin ruta arbitraria enviada por la interfaz. Escritura exclusiva, nombre con sufijo y comprobación posterior de identidad/confinamiento; la reversión solo elimina el inode creado por la operación. No se guarda automáticamente el Markdown original.
- Privacidad explica la consulta de actualizaciones ya existente. Se contrastó con sus pruebas; no se alteró su red.

La [historia](../../stories/historia-fal1-fallos-visibles-diseno-para-codex.md) se copió íntegra en el primer commit `85c350ff`. SHA-256 del texto: `86395701136ae2012200daf053f8caf91685934decec3552017b4d2fa2d5c6ef`. Las [siete respuestas del ADR 0021](../../stories/fal1-alcance-adr-0021.md) delimitan la implementación y las fronteras de prueba.

## Rojo → verde real

Los archivos originales de las ejecuciones se conservan en [rojo-verde.zip](rojo-verde.zip), incluidos los contextos/trazas del rojo de imágenes. Los comandos directos de Playwright se ejecutaron después de construir esas fuentes.

| Bloque | Antes del cambio | Después |
| --- | --- | --- |
| Pestañas, `npx playwright test tests/e2e/tabs-overflow.spec.ts --reporter=list` | 2 fallos reales: última pestaña 2.940 px fuera del borde; barra reservaba 7 px; Cerrar se recortaba y faltaba el menú | 2/2, 12,5 s, sin reintento; área final Shell |
| PNG real: pegado, caída y Privacidad, `npx playwright test tests/e2e/markdown-image-insert.spec.ts --project=md --reporter=list` (el archivo tenía 3 casos en ese momento) | 3 fallos reales conservados: no había inserción al pegar/soltar; el texto de Privacidad era el anterior | 3/3 iniciales; matriz final de 10/10 en 11,7 s, sin reintento |
| Documents, activos, IPC y preload | Secuencia incremental `backend-01` a `backend-08`: API ausente y luego rechazos/integridad no cubiertos. Cada salida roja y su verde quedan conservados | 30 casos nuevos; pasada final de 120/120 casos enfocados, incluyendo regresiones existentes, 13,59 s |
| Carrera sobre el nombre final del activo | `backend-11-red.log`: el archivo podía cambiar entre el handle y la ruta publicada | `backend-11-green.log`: identidad/ruta final verificadas, reversión sin borrar una sustitución ajena |
| Cursor e historial, `npx vitest run tests/asset-changes.test.ts` | 2 casos nuevos LF/CRLF fallaron; 12 anteriores pasaban | 57/57 combinando historial y actualizaciones; conserva un paso de deshacer |

Los siete casos adicionales de la matriz E2E de imágenes se añadieron como regresión de límites/estados: no se atribuye a cada uno un rojo independiente. El rojo original de pestañas se ejecutó antes de registrar el archivo nuevo en Shell; ninguna identidad previa cambió de proyecto.

En pestañas, una ejecución intermedia falló al intentar cerrar por IPC directo, eludiendo el controlador de App. Se corrigió la prueba para usar los botones reales, conservando las aserciones. No se atribuye ese fallo al producto.

Un intento inicial restringido de Electron no pudo iniciar ventanas (`Process failed to launch`, SIGABRT/EPERM). Se interrumpió y se repitió con los permisos de ejecución aprobados, sin cambiar producto ni pruebas. Su log se conserva separado; no cuenta como rojo funcional ni como suite completa ejecutada.

## Verificación local sobre las fuentes congeladas

| Comando | Resultado al conservar esta evidencia |
| --- | --- |
| `npm run check` | Aprobado: 0 errores y 0 advertencias de Svelte; TypeScript aprobado |
| `npm test` | 3.704 aprobadas; 2 omitidas de Windows nativo en este Mac. 199 archivos aprobados, 1 omitido; 22,22 s |
| `npm run build` | Aprobado. Incluido en `images-build.log` y repetido por el script E2E completo |
| `npx playwright test tests/e2e/tabs-overflow.spec.ts --project=shell --reporter=list` | 2/2 aprobadas, sin reintentos |
| `npx playwright test tests/e2e/markdown-image-insert.spec.ts --project=md --reporter=list` | 10/10 aprobadas, sin reintentos |
| `npm run test:e2e` con `FREYALAB_PANDOC_TEST_PATH=/opt/homebrew/bin/pandoc` | En `b3929f22`: 992 resultados esperados, 0 inesperados, 0 flaky, 0 omitidos; código 0, 36 min 26 s. Incluye el fallo esperado anterior de Word (SEG-S2e). Tras corregir las cuatro comparaciones de nombres se repite el spec afectado; no se atribuye esa suite anterior a otro head |

Las dos omisiones unitarias existentes corresponden a renombrado nativo Windows y al caso nativo Windows de un proceso superviviente al smoke. No se omitieron casos nuevos en el Mac. Pandoc real estuvo disponible; el propio binario informa que no ofrece soporte HTTP, de modo que no se acredita la eficacia del sandbox HTTP con ese binario.

## Qué se comprobó

- 16 documentos; apertura, clic, acción del menú Ir y del acelerador, explorador, reactivación del mismo documento después de desplazar manualmente. Geometría de la pestaña y Cerrar a 1.280 y 1.440 px, movimiento reducido y normal, fila de 32 px y desplazamiento horizontal sin desplazar la ventana.
- Menú fijo, ausente cuando caben todas; 16 entradas, activo y cambios pendientes, flechas, Inicio/Fin, Enter/Espacio/Escape y restauración del foco.
- Además, **Ctrl+Tab y Ctrl+Mayús+Tab nativos** en macOS: documento 16 → documento 1 → documento 16. Observados título, pestaña seleccionada y vista previa en la app aislada. [Registro](teclado-nativo.json).
- Pegado PNG simulado, comparación byte a byte, referencia local y vista previa de 320 px, cursor en `[]`, colisiones en el mismo segundo, deshacer y activo conservado. El Markdown en disco permanece intacto.
- Caída de un File real desde disco mediante DataTransfer sobre el editor; soltar un documento sigue la ruta anterior de apertura. Nunca se escribió en el portapapeles del sistema en los casos nuevos.
- Prioridad del texto, documento nuevo, solo lectura, modo lectura, IME sintético, CRLF y Unicode; Privacidad en es, en y en-XA generado por el mecanismo existente.
- Documents/IPC/preload: tipo falso, tamaño, permiso, enlaces simbólicos, revisión obsoleta, documento bloqueado, rango inválido, pares sustitutos, CRLF y carreras de sustitución. Rechazo antes de efectos cuando procede y eliminación limitada al archivo propio ante un fallo.
- Actualizaciones existentes: U3 acredita una petición GET sin cuerpo, cookies ni credenciales del usuario; U2/U8/U10 y regresiones de reloj/configuración mantienen la consulta manual u opt-in. Las 57 pruebas mencionadas combinan activos y actualizaciones; no son 57 pruebas de red.

## Suite preservada

[Comparación de identidades](identidades.md), [datos y manifiesto](identidades.json). Se ejecutó `playwright test --list --reporter=json` para completo, fast y perf/solo en el baseline y en FAL-1.

| Fuente | Completo | Fast | Perf/solo |
| --- | ---: | ---: | ---: |
| Main `a80743b0` | 980 | 906 | 74 |
| FAL-1 | 992 | 917 | 75 |

Las 980 identidades originales conservan proyecto, archivo, suites y título; no hay pérdidas, duplicados ni traslados. Las 12 nuevas son 2 Shell y 10 Markdown. Fast y serial son disjuntos y su unión es el completo. Un caso nuevo de solo lectura de 10 MiB usa el criterio de tamaño existente; ninguno se etiqueta como package-smoke.

## Capturas 1.280 × 720

Todas se generaron con perfiles y documentos sintéticos y se inspeccionaron visualmente.

| Estado | Claro | Oscuro |
| --- | --- | --- |
| Antes: última pestaña fuera de vista | [Captura](tabs-before/tabs-light-16-last.png) | [Captura](tabs-before/tabs-dark-16-last.png) |
| Después: última pestaña completa | [Captura](tabs-after/tabs-light-16-last.png) | [Captura](tabs-after/tabs-dark-16-last.png) |
| Lista desplegada | [Captura](tabs-after/tabs-light-16-list.png) | [Captura](tabs-after/tabs-dark-16-list.png) |
| Imagen pegada y vista previa | [Captura](images-after/imagen-light-1280x720.png) | [Captura](images-after/imagen-dark-1280x720.png) |

## Límites y lo no verificado

- La CI del head final se registra en el PR. No se confunde esta validación local con Windows, Linux, Intel ni con pruebas del paquete. No se lanzó una sonda Intel ni un candidato.
- En Windows se omiten cuatro fixtures nuevos de enlaces simbólicos/carreras por sus permisos específicos; el resultado Mac no demuestra su ejecución allí.
- No se probó un IME físico ni el gesto físico del trackpad; se probaron eventos IME y rueda horizontal. No se acreditan lectores de pantalla humanos, aunque se prueban roles, estados y teclado.
- La comprobación de MIME reconoce cabeceras/estructura básica, no decodifica completamente imágenes ni demuestra que todo archivo aceptado pueda renderizarse. No se convierten ni comprimen bytes. PNG usa el nombre de la historia; JPEG/GIF/WebP/SVG conservan su extensión correcta, sin etiquetarlos falsamente como PNG.
- La contención portable de Node usa captura y revalidación de rutas/inodes; no equivale a un confinamiento atómico `openat` frente a cualquier sustitución hostil simultánea. [Revisión final del límite de seguridad](final-review.json).
- No se implementaron selección de imagen mediante diálogo, imágenes múltiples en una caída, HTML del portapapeles, fijar/reordenar pestañas ni recuperación de pestañas. La operación limitada queda disponible para FMT-1.
- No se tocaron dependencias, lockfile, workflows, red de actualizaciones ni la app instalada. No se fusiona, publica ni empieza otra historia. Pendiente de revisión UX de Claude y decisión del propietario.

[Manifiesto de fuentes](fuentes.sha256) y [SHA-256 de los artefactos](SHA256SUMS.txt).

# LEC-1 · Modo lectura · Evidencia 2026-12-17

Base: `83843dc86a2da2bf12bd499605286655fc560812`. Código final: `c2db6d8867ba0646e3fef9d551be64c95fc00074`. Worktree independiente; el checkout del propietario y la app instalada no se modificaron.

El primer commit, `f9dbda9afcfcf687370e9d77cbdaeb9b7ee8b5cf`, contiene únicamente la historia copiada sin cambios. `cmp` confirmó igualdad con el original; SHA-256 `4d1907c2bdab550c937746a15d3c1f20cf384eb2245b4be396c0af13b5f6bf89`. Las siete respuestas están en [alcance](../stories/lec1-alcance-adr-0021.md).

## Resultado

- `DocumentInfo.locked` independiente de `readonly`; la guarda de Documents bloquea texto, historial, tabla, fórmulas, cambios de formato y copia de imágenes antes de sus efectos. La API de tabla no concede una vía alternativa de escritura.
- Guardar cambios previos, Guardar como, exportar, buscar, seleccionar, copiar y analizar conservan sus rutas. SQL del CSV de prueba devuelve las dos filas y suma 13.00; no se convierte en muestra.
- Una barrera temporal congela la entrada y drena el borrador antes del bloqueo. Sin ella se reprodujo `Inicial-uno-dos-tres` visible frente a `Inicial-uno` en main; con ella coincide todo lo aceptado.
- Franja por documento, Editar con devolución de foco y anuncio, casilla nativa Ver, estado Lectura y modo efectivo de vista previa. El modo global y el historial se conservan.
- `abrirDesdeSistema` afecta únicamente a open-file, second-instance y arranque/TEST_OPEN. Un perfil anterior conserva Editar y no se reescribe al leer. La recuperación pendiente abre editable; errores de lectura de su checkpoint abortan en vez de ocultarlo.
- Buscar en lectura usa un control compartido sobre el texto renderizado de Markdown/SVG, sin mutar HTML, fuente o exportaciones. Copiar desde el lienzo Mermaid sigue habilitado. Búsqueda literal sensible a mayúsculas; no añade reemplazo ni regex.
- Textos nuevos en es/en, con en-XA generado; sin nuevas dependencias. `package.json` y `package-lock.json` son idénticos a la base.

## Rojo → verde real

Los [extractos de salida roja](lec1-rojos-2026-12-17.txt) conservan el primer fallo y resumen de cada comando. Los logs completos originales están durante esta sesión en `/private/tmp/freyalab-lec1-evidence/`. Cada prueba se añadió antes del cambio correspondiente.

| Bloque | Rojo observado | Verde |
|---|---|---|
| Perfil antiguo y enum | `undefined` en lugar de editar | 48/48 ajustes |
| Parche parcial de ajustes | Cambiar tema restablecía leer a editar | 91/91 consumidores |
| Texto e historial | Falta del bloqueo y edición aceptada | Nuevas pruebas Documents, incluidos deshacer/rehacer |
| Tabla | Ediciones de las familias de TableEdit aceptadas | Guardas y desbloqueo comprobados |
| Formato, fórmulas y activos | El rechazo llegaba después de crear `lectura.assets` | Rechazo antes de efectos |
| Apertura y recuperación | Lock inicial/recuperación incorrectos | 217/217 Documents y fórmulas existentes + nuevas |
| Errores de recuperación | EACCES se ocultaba como apertura bloqueada | Se aborta con el error, JSON inválido/ENOENT se ignoran |
| Menú | Casilla ausente; Undo habilitado al bloquear | 34/34 menú con regresión |
| Puente | `setLocked` no existía | 22/22 puente, ayuda de búsqueda y ajustes preload |
| Vista Markdown/Ajustes/CSV | Franja y combobox ausentes | E2E reales |
| Semántica CSV | `aria-readonly` ausente | true bloqueado / false editable |
| Buscar | Editor desmontado, campo de búsqueda ausente | MD/SVG acotados, anterior/siguiente, teclado y Escape |
| Cola pendiente | Texto visible perdido al bloquear | Texto aceptado conservado |
| Copiar texto SVG | Copiar deshabilitado con selección del dibujo | Copiar permitido, Cortar/Pegar bloqueados |

El perfil antiguo con Editar predeterminado fue una regresión verde desde el comienzo. Dos expectativas iniciales de las pruebas se corrigieron: Mermaid conserva CodeMirror oculto para mantener su historial; el input de búsqueda tiene rol `searchbox`. No se atribuyen esos errores de las pruebas al producto.

## Validación final sobre el código indicado

| Comando | Resultado real |
|---|---|
| `npm run check` | 0 errores, 0 advertencias |
| `npm test` | 3.421 passed, 2 skipped; 187 archivos passed y 1 skipped; 19,30 s |
| `playwright test tests/e2e/reading-mode.spec.ts --project=shell` | 10 LEC-1 + 4 búsqueda: 14/14 passed, 21,8 s, 0 reintentos |
| `npm run test:e2e` sobre `09bc90d7` | 946 passed, 7 skipped, 1 failed; 36,8 min. Falló abrir el panel de reemplazo de una muestra; se corrigió, no se declara verde. |
| `npm run test:e2e:fast -- --workers=2` sobre el código final | 873 passed, 7 skipped, 0 fallos; 15,8 min |
| `npm run test:e2e:perf` sobre el código final, en solitario con 1 worker | 72 passed, 2 failed (E1 claro/oscuro, foco de ventana); 4,3 min. La muestra CSV corregida pasa. |
| `npm run build` | Correcto; compilación de producción ejecutada también por test:e2e |
| `git diff --check` | Correcto |

La comparación de identidades E2E reconstruida con los grupos de la base dio 944 casos previos y 954 actuales: las 944 identidades (proyecto, archivo, suites y título) permanecen exactamente iguales, sin traslados ni duplicados, más los 10 nuevos de LEC-1 en shell. Las pruebas nuevas no llevan package-smoke ni skip.

La primera completa detectó una regresión de esta rama: la disponibilidad de Reemplazar usaba `locked` local (que también incluye `readonly`) y bloqueaba abrir el panel de una muestra. Se restringió a `doc.locked`, conservando la muestra y su vista previa deshabilitada; además, el botón de lectura ahora explica y refleja su bloqueo. La prueba antigua no se cambió. Rojo real en la completa; 14/14 enfocadas en verde tras la corrección.

La repetición final usa el reparto vigente de CI en Apple silicon: rápidas con dos workers y seriales con uno, sin solaparlas. Listados verificados: 880 rápidas + 74 seriales = 954 identidades, disjuntas, sin omisiones. No se cambió configuración, plazo ni reintento.

Los dos skips unitarios existentes son los casos nativos exclusivos de Windows (limpieza del paquete y EPERM). Pandoc real disponible localmente: 3.12.1; el binario no soporta HTTP y la prueba informa ese límite, sin atribuirle la verificación de confinamiento HTTP.

Entorno local: macOS Apple silicon, Node 24.22.1. Se reutilizó una instalación local de dependencias con lockfile idéntico y las mismas versiones de dependencias; no se instaló ni actualizó ninguna dependencia. Playwright conserva sus plazos, workers y reintentos originales.

## Fallo de foco reproducido en main

La fase serial falla en E1, `tests/e2e/markdown-selection.spec.ts:127`, claro y oscuro: después de abrir y enfocar una BrowserWindow auxiliar, `document.hasFocus()` sigue en true durante los 15 s de la aserción. No falla el doble clic, el arrastre ni la selección con teclado anteriores a ese paso. En la primera completa de esta sesión, ambos casos habían pasado en 2,1/2,0 s.

Se repitieron aislados sobre `c2db6d88`: 2/2 fallan por el mismo foco. Después se extrajo `main 83843dc` a una carpeta temporal, se compiló con las mismas dependencias y se ejecutó la prueba sin editarla: 2/2 fallan en la misma línea y con el mismo resultado. La copia de la prueba coincide byte a byte con main (SHA-256 `30a84b2df1aedbc1aeb84937b939dffe19d4dcddbb35824629e24a06c836c389`). Se conservaron logs y trazas. No se modificaron Editor.svelte, style.css, esta prueba, plazos ni reintentos para ocultarlo.

Por tanto, la repetición final acredita 945 passed, 7 skipped y 2 failed; **no se declara verde la suite completa**. La causa más allá de la transferencia de foco no quedó demostrada, y se deja fuera de la historia LEC-1 para su seguimiento. La calificación remota sobre el head final permanece pendiente.

## Capturas y accesibilidad

1280×720, aplicación real. [Medición de contraste](lec1-contraste-2026-12-17.json): franja claro 13,6553:1, oscuro 13,2947:1, contra los colores computados del fondo real. Se comprueban teclado, devolución de foco al editor/celda, un anuncio de desbloqueo, casilla del menú y grid aria-readonly.

| Documento | Claro | Oscuro |
|---|---|---|
| Markdown | ![Markdown claro](lec1-markdown-light-1280x720.png) | ![Markdown oscuro](lec1-markdown-dark-1280x720.png) |
| CSV | ![CSV claro](lec1-csv-light-1280x720.png) | ![CSV oscuro](lec1-csv-dark-1280x720.png) |

## Corrección posterior: ruta de recuperación en Windows

La [CI 50186392062](https://github.com/ruzer/freyalab/actions/runs/50186392062), job `Verify windows-2025 (shell-md)`, falló en `Run npm test`: 1 failed, 3.408 passed y 14 skipped. El fallo bloqueante fue `LEC-1: una recuperación pendiente del mismo archivo canónico abre editable`, en `tests/document-reading.test.ts`: esperaba `locked:false` y recibió `locked:true`.

La causa es el fixture: `state.folder.split('/')` devuelve la ruta entera cuando usa separadores Windows. Al pasar ese resultado a `join`, la ruta repite el prefijo de unidad y no existe. El motor ignora correctamente su ENOENT; no es un defecto de la recuperación ni un plazo insuficiente.

Se usa `basename(state.folder)` del módulo nativo `node:path`, y se comprueba con `realpath` que el fixture apunta realmente a la fuente antes de abrirla. Se conservan las aserciones de `locked:false`, `readonly:false` y la recuperación intacta. El código de producción, dependencias, workflows, plazos y reintentos permanecen idénticos al head `52745a21`.

Rojo previo: fallo real de Windows y reproducción determinista de la construcción inválida usando `node:path.win32` en Mac. Verde local: construcción correcta con las semánticas Win32 y POSIX; 44/44 de lectura; `npm run check` 0 errores/advertencias; `npm test` 3.421 passed y 2 skips exclusivos de Windows; `npm run build` correcto. Esto no equivale a ejecutar Windows: queda pendiente confirmar el nuevo head en su CI.

No se repitieron las E2E locales porque solo cambia el fixture de una unitaria y su evidencia; las fuentes de la app son idénticas. La CI del nuevo head sí vuelve a ejecutar sus checks obligatorios. El incidente E1 de foco, documentado arriba, es distinto de este fallo Windows.

## CI y lo no verificado

Al cerrar esta evidencia solo se acreditan comprobaciones locales. El resultado remoto del SHA congelado se registra en el PR, sin añadir un commit por cada cambio de estado; aquí no se presenta una CI pendiente como verde. Intel no se lanza en los PR y no se solicitó una excepción para activarlo.

No se comprobaron manualmente el doble clic/asociaciones de Finder, Windows ni Linux, ni lectores de pantalla físicos. Las tres rutas del sistema se revisaron en main y el arranque usa FREYALAB_TEST_OPEN real. Los ajustes, las protecciones de muestra/proyecto y la recuperación se comprobaron con pruebas automatizadas. No se construyeron instaladores locales ni se verificó una descarga de Gatekeeper en esta tarea.

La búsqueda en lectura recorre texto visible, distingue mayúsculas y no busca la fuente Mermaid oculta; las opciones avanzadas de búsqueda/reemplazo siguen en el editor fuera de lectura. No se persiste el bloqueo individual entre sesiones. Volver a seleccionar una pestaña ya abierta conserva su estado y sus cambios.

Hallazgo fuera de alcance: el README de base conserva un párrafo histórico sobre firma/notarización de las descargas; esta entrega solo añade la sección de asociaciones solicitada y no cambia evidencia de publicación.

PR en borrador. Sin fusión, publicación ni actualización de la app instalada. Se detiene para revisión UX.

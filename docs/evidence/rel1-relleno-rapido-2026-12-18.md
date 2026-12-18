# REL-1 · Escribir sobre selecciones y descubrir cómo

Issue [#237](https://github.com/ruzer/freyalab/issues/237), entrega en borrador [#239](https://github.com/ruzer/freyalab/pull/239). Base main `ede103770f0d7c7edb630d23b6e8dd2afe1644a3`; implementación `e77f883d00d1042af0fc7b7930d369483e38e158`, ajuste de metadatos traducibles `2c3d20b2`. El primer commit `dfd7489c` solo conserva la historia original: SHA-256 `8c3d4db4d0a3ec9b7f515fb256650e727ca3e1718f229f4eb90df6e0dabf6ec5`.

Entorno local: macOS 27.0.1, Apple silicon arm64, Node 24.22.1. Fixtures sintéticos y perfiles FREYALAB_USER_DATA temporales. No se modifica el checkout del propietario ni su app instalada.

## Cambio y garantías

- Dos o más celdas + escritura abre el mismo CsvRangePreview, con la primera tecla y el cursor al final. Intro revisa el texto actual y aplica; Mayús+Intro añade un salto; Escape cancela. Una celda inicia la sustitución de su contenido. Espacio y navegación conservan su comportamiento.
- Pista sin aria-live propio; conteo y «Escribe para rellenar» tienen espacio mínimo antes de recortar los atajos a la derecha. La ayuda usa el mismo registro de atajos que el manejador de la tabla. No se duplican Cmd+K/G. La paleta existente no presenta atajos a la derecha para ninguna acción: se conserva su estructura.
- Rellenar hacia abajo copia la primera fila del orden visible por columna; hasta 10 000 celdas se aplica directamente y por encima pide vista previa. Series: una columna, números/ceros iniciales/decimales o fechas ISO por días y meses. Meses desde el inicio: 31 enero → 28 febrero → 31 marzo.
- numeric() se extrae sin cambiar su reconocimiento del análisis. La serie normaliza explícitamente coma decimal antes del mismo reconocedor y conserva ese separador. decimal.js ya estaba instalado; package.json y package-lock.json no cambian.
- Filas ocultas intactas, revisión validada, cancelación y un paso de deshacer. El original en disco no cambia al aplicar; las pruebas comparan su contenido y el deshacer exacto, incluidas filas cortas y CRLF.
- Muestra/solo lectura se rechazan también por IPC. Se conservan las guardas de fuente protegida. LEC-1 #236 no está integrado en esta base; no se toma su rama ni se implementa locked por separado.
- Revisión de memoria: las operaciones nuevas verifican incrementalmente el mismo presupuesto de deshacer de 20 MiB, antes de acumular un plan desmesurado. No se amplía ningún límite.

## Rojo → verde

Las [salidas rojas](rel1-rojo/) conservan los errores reales; solo se eliminó color ANSI y se abreviaron las rutas del worktree/evidencia. Los originales completos y los resultados verdes permanecen en `/private/tmp/freyalab-rel1-evidence/`.

| Bloque | Rojo guardado antes del cambio | Verde real |
|---|---|---|
| Operaciones y series puras | backend-red.log: helper ausente / operación no válida | 57/57 con pruebas previas de rangos incluidas |
| Primeras y últimas muestras, escala y límites | backend-preview-limits-red.log; series-scale-red.log; series-inferred-comma-red.log | Casos independientes de decimales, coma, crecimiento de dígitos, fechas y vista previa |
| Presupuesto de deshacer incremental | series-budget-red.log: el plan recorría las 8 000 filas antes del rechazo | Rechazo temprano, sin tiempo absoluto y con snapshot intacto |
| Registro único | shortcuts-red.log: módulo ausente | 3/3; cada entrada tiene manejador, formato por plataforma y teclas reservadas |
| Escritura, pista, ayuda, hacia abajo y serie | e2e-red.log; e2e-b-e-red.log, build base main | 12/12 E2E enfocadas, 18,0 s, cero reintentos |
| Enter de una celda durante composición | e2e-ime-red.log: cerraba el editor durante composición (build intermedio) | Conserva editor y documento; Enter compuesto no aplica |
| Umbral, inglés/en-XA y colores forzados | e2e-threshold-i18n-red.log, main independiente | Umbral 10 000/10 001, teclado, explicación y geometría comprobados |
| Guard de traducciones | unit-i18n-red.log: trataba label como texto visible | labelKey expresa metadatos; guard sin cambios, sin ampliar pendientes |

La primera ejecución integrada detectó foco en BODY tras aplicar: la revisión desmontaba el diálogo antes de ejecutar su cierre. El foco se restaura después de terminar la edición/carga. Las pruebas esperan esa condición antes de consultar páginas y usar Cmd/Ctrl+Z, conservando todas las aserciones de datos.

En una captura inicial pareció haberse aplicado el relleno al cambiar tema; no se reprodujo en el diagnóstico de eventos ni en las tres repeticiones. El caso ahora comprueba explícitamente diálogo visible, revisión original y documento sin cambios tras cada tema, antes de Intro: **3/3** repeticiones verdes en **6,1 s**. No se atribuye una causa no demostrada a esa observación.

## Comandos ejecutados y cobertura

| Comando | Resultado registrado |
|---|---|
| npm run check | 0 errores, 0 advertencias |
| npx vitest run tests/fill-series.test.ts tests/table-range-rel1.test.ts tests/table-range.test.ts | 57/57 |
| npx vitest run tests/csv-shortcuts.test.ts | 3/3 |
| npm test | 3 413 passed, 2 skips existentes de Windows; 187 archivos: 186 passed, 1 skipped; 19,05 s |
| npx playwright test tests/e2e/quick-fill.spec.ts --workers=1 | 12/12, sin reintento |
| npx playwright test tests/e2e/quick-fill.spec.ts --grep «escribir ok» --repeat-each=3 --workers=1 | 3/3, sin reintento |
| npm run build | correcto |

Inventario exacto [en JSON](rel1-e2e-inventario.json): **944 → 956**, 12 nuevas en CSV, ninguna eliminada, duplicada o movida. Rápidas **882** y seriales **74**, disjuntas y con unión exacta igual a la suite completa. Ninguna nueva lleva package-smoke. No se cambia CI, plazos, reintentos ni grupos.

Para el cierre se ejecuta la misma cobertura completa en dos fases existentes y secuenciales, con dos workers solo en rápidas de Apple silicon y uno para perf/solo:

```sh
npm run test:e2e:fast -- --workers=2 --output=/private/tmp/freyalab-rel1-evidence/full-fast-results
npm run test:e2e:perf -- --output=/private/tmp/freyalab-rel1-evidence/full-serial-results
```

Los resultados de estas corridas completas y de la [CI del head del PR](https://github.com/ruzer/freyalab/pull/239/checks) se registran en la descripción del PR al terminar, sin crear commits solo para trasladar un verde anterior a otro SHA. Este documento no atribuye todavía resultado a esas ejecuciones. Intel no corre en los PR; no se lanzó una sonda ni se cambió el workflow.

## Capturas 1280×720

Pista, contraste de los tokens sobre el fondo de la barra: **5,07:1 claro**, **5,35:1 oscuro**. Se comprueba también que la parte esencial cabe dentro de su contenedor y en pantalla.

| Estado | Claro | Oscuro |
|---|---|---|
| Rango y pista | [Captura](rel1-pista-light-1280x720.png) | [Captura](rel1-pista-dark-1280x720.png) |
| Escribir en 200 celdas | [Captura](rel1-escribir-light-1280x720.png) | [Captura](rel1-escribir-dark-1280x720.png) |
| Rellenar serie | [Captura](rel1-serie-light-1280x720.png) | [Captura](rel1-serie-dark-1280x720.png) |

## No verificado y límites

- Teclado español físico: la tecla muerta y composición se probaron sintéticamente; ó/ü reales quedan para el propietario en UX.
- No se verificaron lectores de pantalla físicos, distribuciones de teclado de Windows/Linux ni app instalada. Los checks remotos se informan separados de las pruebas locales.
- Los textos nuevos usan es/en y en-XA generado; los mensajes españoles previos del diálogo reutilizado siguen su migración pendiente, sin añadir excepciones al guard.
- Sin arrastrar esquina, series de texto, otras fechas, dependencias, red ni cambios del guardado/exportaciones.

**Detenerse para revisión UX. Sin fusionar, publicar ni actualizar la app instalada.**

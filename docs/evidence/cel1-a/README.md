# CEL-1 A · Resumen de la selección

Mac Apple silicon, Node 24.22.1. El motor existente calcula los valores; un carril independiente impide cancelar el panel de Análisis desde el pie. No se modifica el CSV al seleccionar, calcular o copiar.

| Comprobación | Rojo | Verde local |
| --- | --- | --- |
| Panel y pie independientes, cancelación por UUID y cierre | Tres casos de motor fallan sin el carril de selección | 50 pruebas de motor/rangos/análisis |
| Espera cooperativa, arrastre, respuesta obsoleta, millón de celdas | Módulo de coordinación ausente | 9 pruebas con reloj simulado |
| Selección real y resumen | No existe el botón del resumen | Siete E2E: números, filtro/teclado, edición, copia completa, respuesta de filas obsoleta, cálculo manual y muestra |
| Cambio de filas marcadas a rango | Se publicaba un resumen antiguo de filas | Respuesta retenida y liberada: el resumen antiguo no aparece |
| Compatibilidad con Estadísticas tras editar una celda | El consumidor existente detectó que Analizar seguía habilitado | Solo se conserva un rango de dos o más celdas; 11/11 E2E nuevas y anteriores aprobadas, 17,3 s |

Comandos ejecutados: `npm run check` (0 errores y 0 avisos), `npm run build` y `playwright test tests/e2e/selection-footer.spec.ts --workers=1 --retries=0` (7 aprobadas, 10,6 s). Las pruebas de motor y coordinación se ejecutaron con Vitest. Los registros completos, incluida la salida roja, se conservan fuera del repositorio.

Las capturas de esta carpeta muestran 1280×720 en claro y oscuro. Se revisaron visualmente; el pie conserva las acciones de Rango y cabe sin añadir otra barra. El caso de copia conserva los formatos anteriores del portapapeles y nunca devuelve su contenido al registro de prueba.

La tanda de compatibilidad ejecutó `playwright test tests/e2e/selection-statistics.spec.ts tests/e2e/selection-footer.spec.ts --workers=1 --retries=0 --max-failures=0`: 11 aprobadas. Conserva todas las aserciones anteriores de datos, filtros, orden, cancelación, muestras, límites e integridad del archivo.

Comprobación final local del corte: `npm run check` volvió a dar 0 errores/0 avisos; `vitest run tests/table-selection-statistics.test.ts tests/selection-summary.test.ts tests/table-range.test.ts tests/column-analysis.test.ts` dio 58 aprobadas en cuatro archivos, 911 ms. Un primer intento no arrancó por permisos de escritura en la caché de Vite; se repitió con el acceso habitual a esa caché, sin cambiar las pruebas.

Pendiente al escribir esta evidencia: incorporación final de SES/BUS, CI de este corte, Windows/Linux, lector de pantalla y validación integral de `codex/cola`. Las mediciones locales no acreditan esas comprobaciones. El corte B/C sigue separado.

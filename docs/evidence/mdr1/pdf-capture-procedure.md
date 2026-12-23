# MDR-1: captura de los PDF exportados

Método aceptado: rasterización de la página PDF real mediante `sips` de macOS (Quartz), seguida de un lector HTML temporal en una ventana Electron aislada de 1280×720. El lector muestra la página completa sin recolorear. No se trata de la vista previa de Markdown ni de una captura de un lector PDF nativo. El papel del PDF sigue blanco en ambos contextos; solo cambia el fondo del lector.

Cada ejecución usa un perfil temporal independiente y una copia de los bytes iniciales del PDF. Se comprueba al terminar que el original sigue idéntico. La imagen debe haber terminado de cargar (`complete` y `naturalWidth>0`), y la caja de la página debe caber íntegra en 1280×720 antes de capturar. El lector se cierra y el perfil se elimina al finalizar. No se usa la aplicación instalada, ni el portapapeles, ni red, ni librerías nuevas.

Script temporal reproducible: `capture-pdf-raster.mjs`, que abre `pdf-raster-reader.cjs` en este mismo directorio de auditoría. Comandos ejecutados desde la copia de trabajo:

```text
node /private/tmp/freyalab-mdr1-audit/capture-pdf-raster.mjs docs/evidence/mdr1/avisos-light.pdf light docs/evidence/mdr1/avisos-pdf-light-1280x720.png
node /private/tmp/freyalab-mdr1-audit/capture-pdf-raster.mjs docs/evidence/mdr1/avisos-dark.pdf dark docs/evidence/mdr1/avisos-pdf-dark-1280x720.png
```

El comando de rasterización interno es `sips -s format png <copia-temporal-del-PDF> --out <PNG-temporal>`; se captura la imagen en un visor de solo lectura. Los JSON de auditoría llevan el nombre y SHA-256 del PDF, de la rasterización y de la captura, las dimensiones y la comprobación de que el origen no cambió durante la ejecución.

Comprobación adicional: ambos PDF de avisos contienen una página. La extracción de texto de esa página devuelve los cinco títulos (Nota, Consejo, Importante, Advertencia, Precaución) con sus cuerpos; la inspección visual de la captura confirma la página completa y los cinco avisos.

Intento inicial descartado: el visor PDF integrado de Electron no presentó la página a Playwright antes de la captura. Su imagen vacía se conserva fuera del repositorio como `pdf-reader-initial-blank.png` y no constituye evidencia de éxito. Ninguna captura vacía quedó en `docs/evidence/`.

## Conciliación final de las cuatro capturas

Se repitieron las cuatro capturas finales con la ventana Electron oculta (`show:false`, `backgroundThrottling:false`). No se solicita foco ni se abre una ventana visible. Antes de aceptar la captura se espera `image.decode()` y se comprueba con NativeImage que el rectángulo de contenido ya tiene tinta: 4.631 píxeles en avisos y 3.340 en etiquetas. Así no se acepta como evidencia una página aún en blanco por una carrera de pintura. Los cuatro PDF tienen una página; sus hashes se reconcilian contra los originales después de capturar. No quedan lectores activos.

Comandos adicionales:

```text
node /private/tmp/freyalab-mdr1-audit/capture-pdf-raster.mjs docs/evidence/mdr1/etiquetas-light.pdf light docs/evidence/mdr1/etiquetas-pdf-light-1280x720.png
node /private/tmp/freyalab-mdr1-audit/capture-pdf-raster.mjs docs/evidence/mdr1/etiquetas-dark.pdf dark docs/evidence/mdr1/etiquetas-pdf-dark-1280x720.png
```

Registro final: `pdf-captures-final.json`, con cuatro hashes de fuente y captura, límites, páginas, estado del árbol de trabajo y hashes de los siete archivos de código/prueba que originan la evidencia. El head de documentación se distingue de la implementación todavía sin commit. Las capturas muestran el formato y las fórmulas; la imagen local de prueba es un píxel claro ampliado a 120×40 y aparece como espacio blanco, aunque las E2E verifican su carga y dimensiones.

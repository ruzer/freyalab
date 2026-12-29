# PDF-1 · Corte A

Refs #252. Evidencia local en macOS 27.0.1 arm64, Node 24.22.1 y Electron 44.9.2. Baseline `9fb0620e6f5bf24d03929e7a6ff21ad28ca9e974` en un worktree separado; producto integrado medido `b28c59c8859db3b322f967c854a8a445501028be` (PDF-1, MDR-2 y FMT-1). Los PDF completos, lecturas pdfjs, trazas y logs permanecen fuera del repositorio en `/private/tmp/freyalab-cola/pdf1-a`.

El cierre final incorpora `128ebcee` de FMT-1 y `bb723fa7` de MDR-2 por merges normales; solo añaden pruebas/documentación al producto medido. El árbol Git de `src` permanece `54d6a63e57d282dbe01d3be828a75ad24399069b`. Los comandos de cierre local son `npm run check`, `npm test` completo y `npm run build`.

## Páginas del PDF real

PNG de páginas completas, renderizadas con `pdftoppm -scale-to 1280 -png`; no son capturas de la vista previa. Imagen sintética de 400×1800 con 18 bloques, Mermaid de 14 pasos y tabla de 14 columnas con datos `Valor01` a `Valor14`.

| Caso | Antes | Después |
| --- | --- | --- |
| Imagen alta | [1](antes-imagen-1.png), [2](antes-imagen-2.png), [3](antes-imagen-3.png) | [1](despues-imagen.png) |
| Mermaid en Markdown | [1](antes-diagrama-1.png), [2](antes-diagrama-2.png) | [1](despues-diagrama.png) |
| Tabla ancha | [1](antes-tabla-1.png) | [1](despues-tabla.png) |

El baseline falla las cuatro comprobaciones de geometría: imagen 3 páginas, diagrama Markdown 2, Mermaid individual 2 y datos de tabla partidos. La salida nueva conserva cada caso completo en una página; algunas cabeceras de tabla se ajustan en dos líneas, como permite la historia.

## Medida local

Una muestra por versión del mismo Markdown sintético de exactamente 1.000.000 bytes, sin recursos remotos; 399 páginas en ambos. Se mide desde el clic PDF hasta el fin de la operación y la publicación del archivo, con la vista previa ya preparada. No es una media ni un límite de velocidad para CI.

| Medida | Baseline | Integración PDF-1/MDR-2/FMT-1 |
| --- | ---: | ---: |
| Tamaño PDF | 464.061 bytes | 1.409.800 bytes |
| Tiempo | 1,200 s | 1,504 s |

La diferencia es +945.739 bytes y +0,305 s. El informe de regresión de diez páginas pasa de 69.833 a 131.340 bytes (+61.507); ninguna muestra de tamaño normal crece más de 1 MB. Estas muestras no son el documento histórico de 520 páginas de la historia.

## Comprobaciones y límites

E2E locales: 11/11 en `integrated-core.log` (24,8 s: nueve casos nuevos y dos consumidores de título), más 4/4 en `legacy-consumers.log` (11,2 s: informes, índices, plegables anidados y Mermaid/PNG/PDF/tema), sin reintentos. Los rojos funcionales y sus verdes permanecen en el directorio externo indicado; los ajustes iniciales del lector de pruebas (espacios SVG, Map de pdfjs y equivalencia CJK) no se cuentan como fallos de producto.

`tests/e2e/pdf-export.spec.ts` lee los PDF reales: contenido completo, título/idioma, marcadores, etiquetas semánticas, TXT literal monoespaciado con líneas largas, portada sin pie, índice, pies, cabeceras repetidas, código repartido, notas, alfabetos, plegables abiertos y misma geometría en claro/oscuro/lectura. El HTML autónomo comprueba título escapado, idioma y tamaño/padding de tabla al imprimir. Las unitarias cubren prioridad de título, escape, formatos TXT y cambios de fuente durante la conversión.

**Precondición heredada incumplida:** tanto el baseline como la salida nueva eliminan `href` HTTPS mediante `cleanExportMarkup`; conservan su texto, pero no se acreditan enlaces externos clicables. Sí se comprobaron los cuatro destinos internos del índice y las notas. No se amplió la política de saneamiento.

La impresión y el salto de página pertenecen al corte B; su preflight nativo en tres sistemas sigue pendiente. Esta evidencia local no acredita CI, paquete, instalador ni impresión física.

## Bloqueo PDF-A Unicode en Ubuntu

El [job Ubuntu 162235678198](https://github.com/ruzer/freyalab/actions/runs/52444478507/job/162235678198), sobre el head `90dd72d3`, falló dos veces en dos casos. El caso TXT conserva sus caracteres, pero PDF.js segmenta palabras y produce espacios adicionales; su comparación normaliza solo ese espaciado, manteniendo frases, línea larga, fuente monoespaciada y originales. La salida real del job reproduce el rojo y pasa las mismas comprobaciones de contenido tras normalizar. El caso TXT real en Electron local (macOS, Node 24.22.1) aprobó 1/1 en 2,5 s, sin reintentos; no acredita la cobertura CJK de Ubuntu.

**CJK sigue bloqueado:** las tres lecturas PDF reales (claro, oscuro y lectura) contienen dos U+0000 en la página 2 donde se esperaba `中文`. No es una equivalencia NFKC. Ninguna de las 90 fuentes WOFF/WOFF2 distribuidas cubre U+4E2D o U+6587; se depende del fallback del sistema. La base `3bf7c175` usa el mismo `embeddedFonts`, las mismas importaciones de fuentes y las mismas dependencias. Es evidencia estática de una limitación heredada; no se ha ejecutado el contraste base en Linux y no se afirma que se haya reproducido allí el mismo NUL.

Los hechos del artefacto, inventario de fuentes y replay quedan en `/private/tmp/freyalab-cola/pdf1-ci-272/`. Se conserva la aserción CJK. No se incorporaron fuentes, licencias, dependencias ni cambios de CI. Resolver esta cobertura requiere una decisión de alcance; no se acredita CI verde ni Unicode portátil con este corte.


## Cobertura CJK aprobada y corrección local

El propietario aprobó incorporar el recurso CJK y medir su tamaño. La limitación anterior queda reproducida, pero ya tiene una corrección local pendiente de nueva CI: Noto Sans CJK SC Regular 2.004 original, revisión `f8d157532fbfaeda587e826d4cd5b21a49186f7c`, bajo SIL OFL 1.1. Se conservan copyright, licencia completa y procedencia; el código continúa MIT. `package.json` y el lockfile no cambian.

La prueba unitaria del recurso falló antes del cambio. La revisión adicional descubrió dos defectos del primer intento: Hangul descompuesto no activaba el respaldo y los títulos en negrita seguían usando PingFang del sistema. Se conservan ambos rojos y el rojo del PDF real. La solución final usa una familia de respaldo propia en el HTML exportado y cubre Jamo descompuesto; no cambia las fuentes de la vista previa, el saneamiento, CSP ni Mermaid. La fuente se lee desde el paquete solo al exportar contenido que la necesita.

Sobre la fuente final: `npx vitest run tests/export.test.ts tests/pdf1-metadata.test.ts tests/render.test.ts tests/report-metadata.test.ts` aprobó 112 pruebas en 4 archivos (709 ms). Los tres consumidores afectados de `pdf-export.spec.ts` —CJK local por contexto, TXT literal e informe completo— aprobaron 3/3 (13,1 s), sin reintentos. El PDF CJK real conserva textos distintos en título, negrita, párrafo y código; contiene la fuente Noto y ninguna fuente CJK del sistema. `npm run check`: 0 errores y 0 avisos; `npm run build` y la generación de licencias aprobaron. No se repitió la suite completa en este ajuste; corresponde al cierre de integración. Logs y PDF reales: `/private/tmp/freyalab-cola/pdf1-cjk/`.

| Tamaño medido localmente | Antes (`e5914cdc`) | Con respaldo CJK | Diferencia |
| --- | ---: | ---: | ---: |
| Archivos de build de main | 2.726.487 B | 19.164.505 B | +16.438.018 B |
| Archivos de build del renderer | 57.028.089 B | 57.028.146 B | +57 B |
| Total de ambos | 59.754.576 B | 76.192.651 B | +16.438.075 B |

El OTF original y el emitido por el build tienen 16.437.364 B y SHA-256 `2c76254f6fc379fddfce0a7e84fb5385bb135d3e399294f6eeb6680d0365b74b`. El PDF CJK final pesa 79.628 B; no se calcula un delta con la muestra anterior, porque el fixture se amplió para distinguir pesos y contextos. El tamaño de la aplicación empaquetada se midió aparte con el mismo entorno y se detalla abajo.

No verificado todavía: nueva CI de Ubuntu/Windows/macOS sobre el head corregido, paquete en esos sistemas, todos los caracteres CJK posibles ni CJK dentro de SVG con una familia propia. El preflight de impresión del corte B y los enlaces HTTPS heredados siguen pendientes; no se declaran resueltos por añadir una fuente.


### Tamaño adicional en el paquete local Apple silicon

Mismo Node 24.22.1, Electron 44.9.2, electron-builder 26.15.3 y `--mac --arm64 --dir --publish never`, con distribución Electron local y copia materializada de las mismas dependencias en dos worktrees. Baseline `e5914cdc` y fuente corregida `4f2afc99`. Suma lógica de archivos y enlaces, sin seguirlos: `.app` 651.215.299 → 667.658.531 B; `app.asar` 345.760.095 → 362.203.327 B. **Incremento: 16.443.232 B (15,68 MiB)** en ambos. Hay un único OTF dentro del ASAR, sin copia unpacked, con el SHA-256 original; los avisos incluyen la OFL completa. Los catorce paquetes externos importados por main están presentes en ambos ASAR.

La medición bloqueó consultas de credenciales y usó únicamente firma ad hoc, sin instalar ni abrir estas aplicaciones. Los intentos iniciales fallidos por DNS y por resolver dependencias desde un symlink se conservaron, pero se excluyeron de la comparación. Logs, comandos exactos y métricas: `/private/tmp/freyalab-cola/pdf-size-cjk/`. No se midieron DMG, Windows o Linux, memoria de exportación ni descarga de instaladores. Esta medida de tamaño no acredita prueba de humo del paquete ni firma de distribución.

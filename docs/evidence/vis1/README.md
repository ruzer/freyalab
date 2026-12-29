# VIS-1 · Vista rápida

Capturas originales en español, a 1280×720, con perfiles y documentos sintéticos. Producto integrado en `e2a9e9f2` (incluye PDF `bc2d611c`, FMT `128ebcee` y MDR `bb723fa7`). Los dos menús Ver son capturas nativas del proceso de prueba; las otras imágenes muestran su contenido renderizado.

| Vista | Claro | Oscuro |
| --- | --- | --- |
| Markdown | [PNG](light-markdown.png) | [PNG](dark-markdown.png) |
| Texto | [PNG](light-texto.png) | [PNG](dark-texto.png) |
| Mermaid | [PNG](light-mermaid.png) | [PNG](dark-mermaid.png) |
| CSV | [PNG](light-csv.png) | [PNG](dark-csv.png) |
| Menú contextual | [PNG](light-contexto.png) | [PNG](dark-contexto.png) |
| Menú Ver | [PNG](light-ver.png) | [PNG](dark-ver.png) |

Validación local: tipos 0/0, build, 214 unitarias enfocadas y 18 E2E (16 VIS, menú del explorador y conservación del panel lateral), sin reintentos. Los 11 consumidores del cambio a `treeitem` también aprobaron; se conservaron sus aserciones. Español, inglés y en-XA verificados.

Medición fuera de CI: Markdown de 8192 bytes, diez recorridos desde `keyup` hasta dos fotogramas después del contenido visible. Descontando 150 ms del explorador: mediana 172,05 ms y máximo 179 ms; totales 320,9–329 ms. macOS 27.0.1, M2 Max, 32 GiB, arm64, Node 24.22.1. Este dato corresponde al equipo medido; no añade un presupuesto de CI.

Los comandos, rojos, diagnósticos, hashes y mediciones permanecen fuera del repositorio en `/private/tmp/freyalab-cola/vis1`. La suite completa y la CI del lote corresponden al cierre de `codex/cola`.

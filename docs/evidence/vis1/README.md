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

CI ARM `52444567903`: las dos capturas fallaron porque el tamaño de contenido nativo quedó en 1280×686. La prueba ahora conserva el viewport del renderer 1280×720 y todas las comprobaciones de formato, foco y menú. Repetición local: seis casos aprobados, 13,6 s, sin reintentos. Un intento anterior del caso oscuro falló al conectar con Electron (`socket hang up`, antes de la ventana); su causa no está acreditada y su evidencia se conserva fuera del repositorio. Ubuntu hereda el fallo CJK de PDF-1; no se declara verde global.

APP-01 M5 tenía un orden asíncrono sin confirmar: el callback del menú no espera la selección del renderer. Retener 200 ms la entrega de Seleccionar todo reproduce el mismo `undefined` en Copiar. Se esperan las cuatro celdas seleccionadas y Copiar rango habilitado; las aserciones exactas del portapapeles simulado, historial y original permanecen. Rojo 1/1 → verde 3/3, 5,2 s, sin reintentos ni cambios de producto/plazos. La demora es del emisor simulado de la prueba, no una espera añadida a la app.

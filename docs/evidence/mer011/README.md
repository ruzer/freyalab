# MER-011 · Cierre y línea de apertura

La [captura a 1280×720](cierre-mermaid-1280x720.png) muestra el aviso, «Ubicación» y la marca del editor en la línea 2. La revisión de UX y la CI permanecen pendientes.

Comprobación local en macOS Apple silicon, Node 24.22.1 y Mermaid 12.2.0, después de incorporar FAL-1 `834e323b` por merge normal:

- Rojo previo al cambio: 39 fallos de 86 unitarias; los dos E2E nuevos también fallaron por señalar una línea posterior.
- Verde: `npm run check` sin errores ni advertencias, build y 144 unitarias enfocadas de errores, diagnósticos y marcas.
- E2E nuevos: 2/2, 17,9 s; 32 reparaciones reales entre `.mmd` y Markdown, LF/CRLF, flowchart/graph y cuatro cierres. Cada SVG tiene tres cajas y dos flechas.
- E2E existentes de errores y diagnósticos: 27/27, 37,0 s. Ambas ejecuciones sin reintentos; se conservan las comprobaciones de otros avisos, exportación, generaciones y contraste.

Los registros completos de rojo, verde y comandos se conservan fuera del repositorio. Estos resultados son locales y enfocados; no acreditan la suite completa de integración, paquete, CI, aprobación de UX ni publicación.

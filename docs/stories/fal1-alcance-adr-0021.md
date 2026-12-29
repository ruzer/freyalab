# FAL-1 · Alcance y ADR 0021

Base: `main a80743b0bf2b5e2f9234c412da79bffc640fc8ec`. Rama independiente `codex/fal1-fallos-visibles`. Primer commit: historia íntegra del issue #255, SHA-256 `86395701136ae2012200daf053f8caf91685934decec3552017b4d2fa2d5c6ef`.

## Cambio mínimo completo

- Barra de pestañas: mantener la selección completa dentro de su área desplazable, sin barra visible ni pérdida de altura; lista de desbordamiento con el ContextMenu existente. Se conservan las activaciones actuales y el movimiento reducido.
- Markdown: pegar imágenes sin texto y soltar imágenes sobre el editor reutiliza una operación limitada de activos. El proceso principal valida documento, revisión, rango, tipo y tamaño antes de escribir exclusivamente bajo su `.assets`; no acepta una ruta de destino del renderer. Se reutilizan la cola de Documents y los parches de activos para una sola transacción deshacible. El archivo original no se guarda ni modifica en disco. Las imágenes permanecen después de deshacer.
- Privacidad: corregir el catálogo y contrastarlo con las pruebas de red existentes, sin cambiar el comportamiento de actualizaciones.

## Siete respuestas del ADR 0021

1. **¿Existe una herramienta que lo haga?** El DOM aporta desplazamiento y observación del tamaño; FreyaLab ya tiene ContextMenu, CodeMirror, una sesión Markdown canónica y escritura segura de activos. Se reutilizan sin otra biblioteca.
2. **¿Hay una skill reutilizable?** Las instrucciones de cambio mínimo, pruebas antes del cambio, accesibilidad y validación documental guían el desarrollo. No se incorporan a la aplicación como dependencias.
3. **¿Se integra por CLI, API o MCP?** Mediante componentes y APIs internas existentes. La inserción añade una operación explícita al puente validado: id de documento, revisión, rango y bytes de imagen con tipo acotado. Main elige carpeta y nombre; no hay acceso genérico al disco, portapapeles del sistema ni red nuevos.
4. **¿Madurez, seguridad, mantenimiento y licencia?** Se conservan versiones y licencias. Main impone el bloqueo/solo lectura antes de efectos, el máximo existente de 8 MiB, comprobación de tipo, exclusividad de escritura y contención sin enlaces simbólicos. El texto del portapapeles tiene prioridad. El pegado no interpreta HTML.
5. **¿Qué mantenimiento añade?** Un control de desbordamiento, la adaptación de los eventos de imagen y una operación de activos común para pegar/soltar y el futuro selector de FMT-1. Sin implementar aún ese selector, SES-1, PEG-1 ni reordenar pestañas.
6. **¿Cuál es el pegamento mínimo?** Conservar la navegación y el estilo de pestañas; observar qué cabe y desplazar solo el contenedor. Para imágenes, drenar ediciones pendientes con la barrera existente, validar y publicar un activo nuevo, y adoptar el parche mediante assetTransaction con selección en el texto alternativo. No se duplica el historial ni la copia de activos.
7. **¿Aporta valor escribir código propio?** Sí: evita que una acción quede invisible, hace alcanzables las pestañas y añade la interacción solicitada conservando archivos, sesión, límites y seguridad.

## Fronteras de prueba autorizadas por la historia

La sección 5 del issue acuerda las fronteras: app real con perfil aislado (geometría, teclado, lista, eventos simulados de pegado y caída, vista previa, deshacer, lectura e IME) y API pública Documents/activos (tipo falso, límite, permiso y enlaces simbólicos). Las pruebas de red existentes verifican la afirmación de Privacidad. Se conserva el rojo antes de cada cambio y se prueba cada frontera de manera incremental; no se inspeccionan métodos privados ni se usa el portapapeles real.

Al tocar archivos compartidos, al cierre se ejecutan check, unitarias completas, E2E completas y build. Los resultados locales, omisiones, CI y comprobaciones no realizadas se distinguen en la evidencia y el PR. Las pruebas nuevas no se marcan como package-smoke. Capturas 1280×720 en claro/oscuro de pestañas, lista e imagen insertada.

## Límites

Solo FAL-1. No se fusiona, publica ni actualiza la app instalada. No se añaden dependencias, no se cambia el contenido de Privacidad mediante un comportamiento nuevo de red y no se modifica el archivo fuente de una imagen. PNG conserva el nombre solicitado `imagen-AAAA-MM-DD-HHMMSS.png`; los demás tipos admitidos conservan su extensión correspondiente y sus bytes, sin convertir ni comprimir imágenes. Un sufijo evita sobrescribir cuando el segundo o el nombre coinciden.

## Objetivo posterior de la cola

El propietario sustituyó el flujo de entrega: este PR apunta a `codex/cola`, donde se autoriza integrarlo con commit de merge tras validar su CI; nunca se fusiona `main`. Las correcciones de revisión bloquean la inserción de texto por caídas de archivos que no son una imagen insertable, explican el nombre de carpeta que debe corregirse, admiten DOCTYPE SVG sin resolver recursos y avisan ante varias imágenes. Se continúa la siguiente historia desde la punta anterior mientras se valida. Solo el PR final cola→main permanece como entrega conjunta en borrador; el objetivo no termina con FAL-1.

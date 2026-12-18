# LEC-1 · Alcance y ADR 0021

Base: `main 83843dc86a2da2bf12bd499605286655fc560812`. Rama `codex/lec1-modo-lectura`, checkout independiente. El primer commit conserva la historia sin cambios; SHA-256 `4d1907c2bdab550c937746a15d3c1f20cf384eb2245b4be396c0af13b5f6bf89`.

## Cambio mínimo completo

Bloqueo de lectura por documento, independiente de las muestras y de las fuentes protegidas. Una preferencia decide únicamente las aperturas del sistema; Abrir, recientes, árbol, proyectos, arrastrar, Nuevo y recuperación mantienen su conducta de edición. Se reutilizan las colas de documentos, el puente IPC validado, los compartimentos readOnly de CodeMirror, las guardas CSV, el menú nativo y el diálogo de ajustes. No se crean procesos ni motores nuevos, ni asociaciones predeterminadas del sistema.

`ApplicationUiState.locked` ya representa ocupado/cierre y no se reutiliza para el bloqueo del documento. Guardar un borrador previo, Guardar como, copiar, buscar y analizar siguen disponibles. Antes de activar lectura se confirma el buffer pendiente mediante la preparación existente; no se descarta texto rechazado.

## Siete respuestas del ADR 0021

1. **¿Existe una herramienta que lo haga?** CodeMirror ya dispone de readOnly; FreyaLab ya centraliza las mutaciones en Documents, serializa por documento y distingue las muestras readonly. Basta extender estas piezas, sin otra biblioteca.
2. **¿Hay una skill reutilizable?** Ponytail limita el cambio completo; TDD guía rojo→verde en las fronteras indicadas por la historia; accesibilidad guía foco, controles nativos y anuncios. Son herramientas de desarrollo, no dependencias del producto.
3. **¿Se integra por CLI, API o MCP?** A través del puente interno existente: una operación fija setLocked(id, boolean), validada con zod y el remitente habitual. La procedencia del sistema la asigna main; el renderer no recibe una API genérica de archivos ni de privilegios.
4. **¿Madurez, seguridad, mantenimiento y licencia?** Se conservan todas las versiones y licencias instaladas. El bloqueo se impone antes de mutar contenido, copiar activos o aplicar transformaciones; las lecturas y exportaciones no se convierten en muestras. Sin dependencia ni red nuevas.
5. **¿Qué mantenimiento añade?** Un campo booleano por documento, una preferencia dentro del esquema y parche existentes, un elemento del menú y una franja por documento. Se comprueban las vías de apertura y los consumidores actuales, sin duplicar motores ni catálogos.
6. **¿Cuál es el pegamento mínimo?** Guarda de contenido compartida, cambio serializado del estado, procedencia común para tres aperturas OS, estado efectivo de vista y controles/foco. La preferencia no persiste bloqueos individuales; la recuperación pendiente se identifica por ruta canónica, no por nombre.
7. **¿Aporta valor escribir código propio?** Sí: permite leer sin editar accidentalmente y volver a editar en una acción, manteniendo la integridad del documento y las capacidades completas de análisis.

## Fronteras de pruebas acordadas en la historia

- SettingsStore y sus esquemas: ajustes antiguos, parche parcial, persistencia y errores sin escritura.
- API pública Documents: bloqueo/desbloqueo, texto, historial, tabla, guardar, recuperación e independencia de readonly.
- Puente y menú de aplicación: remitente/argumentos validados y casilla según el documento activo.
- App real con perfil aislado: aperturas OS frente a internas, Markdown renderizado, CSV sin edición con SQL completo, teclado, foco y anuncios.

La historia autoriza estas fronteras explícitamente; no se prueban métodos privados. Cada bloque conserva su fallo real antes de implementarse. Se ejecutan casos enfocados durante el desarrollo y check, unitarias completas, E2E completas y build al cierre, por tocar archivos compartidos. Capturas claro/oscuro sobre Markdown y CSV a 1280×720.

## Límites de la entrega

No se fusiona, publica ni cambia la aplicación instalada. No se añaden dependencias, diálogos por apertura, procesos ligeros, red ni registro de aplicación predeterminada. Los resultados de comprobaciones y los límites no verificados se documentarán al cierre; este alcance no declara pruebas aprobadas.

## Hallazgos necesarios para conservar el contrato

La preparación espera las ediciones pendientes. Durante esa espera se congela temporalmente la entrada antes de drenar la cola: una prueba con la respuesta IPC retenida reprodujo pérdida de texto sin esta barrera. El bloqueo final sigue siendo por documento.

La búsqueda anterior dependía del editor de código, que en lectura queda desmontado (Markdown) u oculto (Mermaid). Se conserva Buscar mediante un control compartido acotado al texto renderizado, literal y sensible a mayúsculas, sin reemplazo, IPC adicional ni cambios del HTML exportado. Solo crea el Range activo y no acumula todos los resultados de un documento grande. En Mermaid se conserva copiar/seleccionar el texto del dibujo sin habilitar su edición.

Volver a abrir una pestaña existente conserva su bloqueo y sus cambios; la preferencia decide únicamente el estado inicial de un documento nuevo. La recuperación pendiente se comprueba antes de publicarlo; un error de acceso a ella aborta la apertura, en lugar de ocultarlo.

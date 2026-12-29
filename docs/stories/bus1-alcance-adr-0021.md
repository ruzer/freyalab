# BUS-1 · Alcance y ADR 0021

Historia íntegra del issue #257. Rama `codex/cola-bus1` desde el backend SES-1 `fdd5317c57d75bbeb05e2fa408ea6986c07f09fa`. La base final es `codex/cola`, según el objetivo vigente del propietario; no se modifica main. Antes de calificar el head se incorpora SES-1 final mediante merge normal. VIS-1 aporta la vista rápida de resultados cuando esté integrada.

## Cambio mínimo completo

Búsqueda literal de contenido desde el explorador y una acción del catálogo existente, con resultados progresivos, cancelación y límites. Conserva la búsqueda de nombres/etiquetas como opción inicial. No añade regex, reemplazo en carpeta, índice persistente ni abrir rápido con Mod+P. El contenido sin guardar es la fuente de los documentos abiertos; CSV reutiliza el motor y su buscador, sin cambiar sus valores.

## Siete respuestas

1. **Herramienta existente.** Se reutilizan `Documents.scanFiles`, las autorizaciones y controles de rutas/lectura, la detección de codificación, el motor CSV, CodeMirror, los menús y ajustes versionados. El recorrido conserva su tope de mil carpetas y no sigue enlaces simbólicos.
2. **Instrucciones reutilizables.** Cortes verticales con rojo reproducible antes del cambio; comparación con búsquedas actuales, guardas de lectura y documento sin guardar. Se comprueba el archivo real y la navegación, además de las respuestas IPC.
3. **CLI, API o MCP.** Operaciones locales de propósito específico a través del puente validado. Una generación identifica cada búsqueda y sus lotes; escribir de nuevo, cancelar o cambiar de carpeta invalida resultados anteriores. No se ofrece lectura genérica del sistema al renderer.
4. **Madurez, seguridad y licencia.** Versiones, licencias y dependencias actuales intactas. Sin red ni ejecución de documentos. Se revalidan permiso, contención, tipo de archivo y enlaces en torno a la lectura; los errores de lectura se cuentan como omitidos. Las coincidencias se dibujan como texto escapado.
5. **Mantenimiento.** Un comparador literal compartido conserva el mapa de posiciones originales para mayúsculas, acentos, CRLF y emoji. La opción Nombre/Contenido se guarda en el esquema existente, sin almacenar consultas, rutas adicionales ni contenido. El catálogo de acciones, la traducción y los estados accesibles siguen los mecanismos actuales.
6. **Pegamento mínimo.** Consumidor de `scanFiles` con lectura acotada, coincidencias y contexto recortado; lotes progresivos por archivo, hasta mil coincidencias y diez MB por archivo. Se cede el turno durante el recorrido y el análisis; no se bloquea el proceso principal con bucles largos. La activación abre la selección original; CSV recibe la consulta en su buscador.
7. **Valor del código propio.** Encuentra contenido sin crear otro motor de documentos, otro índice ni un formato de persistencia. El código propio se limita a comparar, acotar, comunicar progreso y conectar resultados con la navegación existente.

## Dependencias y validación

Se lee H13-4 como antecedente recortado por BUS-1, H14-3/SES-1 para la sesión y FMT-1 para el catálogo/atajos. Mod+Shift+F conserva Reemplazar; la acción nueva no tiene atajo. La integración final respeta las rutas de apertura y vista rápida de SES-1/VIS-1.

Fixtures sintéticos: unicornio en alfa.md; acentos y mayúsculas; CRLF; UTF-16 y Windows-1252; línea larga y emoji; CSV con una celda multilínea; cambios sin guardar; enlaces fuera de raíz, permisos y borrado durante la búsqueda; cancelación/reinicio/cambio de raíz; límites y resultados parciales. La medida de dos mil archivos registra primer resultado y fin, sin inventar un umbral CI.

Entrega local con tipos, unitarias y flujos consumidores afectados; suite integral y CI al cierre de la cola. Capturas pedidas 1280×720 claro/oscuro: resultados, vacío y omitidos. Logs y medidas completos fuera del repositorio. Textos nuevos en es/en y en-XA generado, sin etiqueta package-smoke. El primer commit solo conserva historia y este alcance; no acredita implementación ni pruebas verdes.

## Resolución implementada de la navegación

La apertura del resultado espera `activate(target.id)` después de `openPath`, por lo que conserva el drenaje de SES-1 antes de seleccionar. En Markdown y Mermaid bloqueados se muestra temporalmente la fuente de sólo lectura junto a la vista previa, con aviso y retorno a la lectura renderizada; se mantiene `locked` y el modo global guardado. Esto permite seleccionar los offsets verificados sin atribuir a Markdown o SVG una correspondencia de posiciones que no tienen.

CSV recibe el fragmento original de la coincidencia, conservando NFC/NFD, y comprueba filas reales de la vista aplicada; una vista indexada debe completar su recorrido antes de interpretar cero filas. Si la sintaxis serializada o una cabecera no corresponden a filas visibles, se selecciona el rango verificado en CSV Texto con un aviso. Los cambios pendientes conservan la confirmación normal de guardar, descartar o cancelar en ambos sentidos. No se cambian el motor de consultas ni los filtros globales. Los resultados usan la selección, vista rápida y menú contextual existentes de VIS-1. Las comprobaciones y la medida de dos mil archivos están en [la evidencia local](../evidence/bus1/README.md).

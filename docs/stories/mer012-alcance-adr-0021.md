# MER-012 · Alcance y ADR 0021

Base de trabajo: `codex/cola-mer011`, `356d6940609841cb7cb155a1afff4af7323b195d`, con MER-011 y FAL-1 incorporadas. La autorización vigente permite anticipar la siguiente historia desde la punta anterior mientras se verifica CI, integrar solo en `codex/cola` y dejar un PR final en borrador hacia main, sin fusionar main. La mención antigua a main en la historia no introduce una parada adicional.

## Cambio mínimo completo

Conservar `explainDiagramError(message, source): DiagramError` y traducir las ubicaciones del texto procesado por Mermaid a las líneas originales. Las heurísticas de tipo, signos y subgraph recorren ese texto limpio; las posiciones de apertura de MER-011 se mapean una sola vez. EOF señala el último contenido y no un comentario final. Se reconoce `end` tras un separador de instrucciones sin contar texto entre comillas como una instrucción. El mensaje técnico original permanece exacto.

El propietario añadió a esta historia el aviso de valor negativo en un gráfico pie. Se reconoce el error semántico real del motor antes del fallback genérico y se explica que los valores deben ser iguales o mayores que cero. Solo esas cadenas nuevas se añaden a es/en; en-XA usa el generador existente. No se inventa una ubicación para un mensaje que no contiene línea y cuya asociación no es inequívoca.

## Siete respuestas del ADR 0021

1. **¿Existe una herramienta que lo haga?** Mermaid ya limpia cabeceras, directivas, comentarios y blancos. Su mensaje no conserva el mapa de líneas original requerido por FreyaLab. Se reproduce únicamente esa transformación local y su mapa en el helper existente, sin cambiar el motor.
2. **¿Hay una skill reutilizable?** El trabajo por cortes verticales y las pruebas de comportamiento guían la implementación. No se incorporan como dependencias de la aplicación.
3. **¿Se integra por CLI, API o MCP?** Por la API interna `explainDiagramError` que ya consumen Diagram y Preview. No cambian IPC, App, Editor, render, exportación ni la configuración de seguridad de Mermaid.
4. **¿Madurez, seguridad, mantenimiento y licencia?** Se conserva Mermaid 12.2.0 y las dependencias/licencias actuales. La limpieza se contrasta con esa versión y los casos de motor real. No se ejecutan directivas ni HTML en el helper, no hay red y el detalle se conserva como texto en los consumidores existentes.
5. **¿Qué mantenimiento añade?** Un mapa de origen acotado al preprocesamiento del motor y una clasificación semántica de pie negativo. Las regresiones ejercitan cabecera, directivas multilínea, comentarios, blancos, comillas, CRLF y EOF para detectar cambios del motor.
6. **¿Cuál es el pegamento mínimo?** Normalizar el texto con posiciones originales, traducir la línea del parser al construir la ubicación y usar el mismo mapa al capturar aperturas de MER-011. El resultado público sigue conteniendo líneas del original; Preview mantiene su conversión de línea relativa de bloque a absoluta del documento.
7. **¿Aporta valor escribir código propio?** Sí: permite que aviso, Ubicación y marca señalen la línea corregible sin otra biblioteca o visor, preservando el contrato de MER-011 y los documentos originales.

## Fronteras de prueba autorizadas

La historia acuerda la función pública `explainDiagramError` y la app real con renderer Mermaid incluido: aviso, Ubicación y `data-diagram-line` en `.mmd` y bloques Markdown. El extra pie se prueba por esas mismas fronteras. Se conserva rojo antes del cambio; no se inspeccionan métodos privados ni se simulan respuestas internas del parser para acreditar la integración.

Se ejecutan check, unitarias afectadas y E2E `mermaid-errors`/`mermaid-diagnostics` con build actual. La integración final de la cola conserva sus suites completas y CI por SHA, coordinadas por el agente principal. Logs completos fuera del repositorio; evidencia breve dentro. No se etiqueta ningún caso como package-smoke.

## Límites

Solo MER-012 y pie negativo autorizado. No cambiar textos heredados salvo los parámetros de ubicación; no migrar IDI-1, no añadir dependencias, no tocar App/Editor/seguridad/red. No publicar, crear PR remoto, fusionar main ni modificar la app instalada. La comprobación local no acredita otros sistemas o CI.

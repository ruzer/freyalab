# MER-011 · Alcance y ADR 0021

Issue #264. Rama `codex/cola-mer011`, base FAL-1 `12d20424`. La historia se conserva íntegra en `historia-mer011-cierre-mermaid-diseno-para-codex.md`.

Antes de la validación se incorporó FAL-1 `834e323bf3b34f213b7fb29d12d2f546873829ca` mediante el merge normal `9a46d4cb`, sin conflictos ni reescritura de historia.

El propietario autorizó desarrollar la cola sin esperar a CI: donde la historia exige `main`, se usa `codex/cola`; después de su puerta final continúa el siguiente issue. Esta autorización sustituye el requisito de esperar a FAL-1 en `main`, la base y el DETENTE de la historia. No autoriza fusionar en `main`, publicar ni actualizar la instalación. Las correcciones posteriores de FAL-1 se incorporan mediante un merge normal antes de validar este head.

## Cambio mínimo completo

El recorrido actual de `explainDiagramError` conserva la línea de cada signo abierto y las líneas con comillas impares. Un cierre de etiqueta señala la apertura original; las llaves de bloques de clases o estados conservan la ubicación al final. Los avisos ambiguos de comillas conservan su comportamiento, sin atribuirles una apertura nueva. No se añade otro analizador ni cambia la interfaz `DiagramError`.

Los consumidores actuales de `line` y `atEnd` presentan la ubicación y la marca del editor tanto en `.mmd` como en una valla Markdown. El mapeo existente convierte la línea relativa del diagrama en la línea real del documento Markdown. El detalle técnico conserva literalmente el mensaje del motor.

## Siete respuestas del ADR 0021

1. **¿Existe una herramienta que lo haga?** Ya existen el recorrido de signos, Mermaid 12.2.0, `DiagramError`, los avisos y el mapeo de marcas. Se amplía la información que guarda ese recorrido y se reutilizan sus consumidores.
2. **¿Hay una skill reutilizable?** Se conserva el flujo de prueba roja, cambio mínimo y prueba verde, junto con los helpers actuales de Vitest y Playwright/Electron. No se incorpora una herramienta de desarrollo al producto.
3. **¿Se integra por CLI, API o MCP?** La función pública `explainDiagramError(message, source)` basta. Las pruebas llaman esa función o ejercitan el editor y el renderizador reales. No se añade puente, acceso al disco ni red.
4. **¿Madurez, seguridad, mantenimiento y licencia?** Se conservan las versiones y licencias actuales. El motor real sigue bajo la configuración local estricta existente; no se ejecuta contenido del documento ni se interpreta HTML del detalle técnico.
5. **¿Qué mantenimiento añade?** Metadatos de línea en el recorrido actual y regresiones de cierres y ubicación. Los demás avisos, la clasificación de errores y la API de los consumidores conservan su contrato.
6. **¿Cuál es el pegamento mínimo?** Asociar cada apertura a su línea, elegir la ubicación del aviso y conservar el final en bloques. Las pruebas aplican el cierre en la línea indicada y comprueban tres cajas y dos flechas en el SVG del Mermaid incluido.
7. **¿Aporta valor escribir código propio?** Sí: seguir el aviso debe recuperar el diagrama esperado y evitar que un cierre al final absorba relaciones dentro de una etiqueta. Rehacer Mermaid, su parser, el editor o el mapeo de Markdown no aporta valor.

## Fronteras y validación

- Unitarias sobre `explainDiagramError`: tabla completa con LF/CRLF, apertura en línea 2 de seis, un signo cerrado antes en la misma línea, comillas escapadas, signos entre comillas y comentarios `%%`. Cada conducta nueva falla antes del cambio.
- Las dos fuentes que contienen `\\n` literal en las unitarias de #263 se corrigen a saltos reales. La historia permite que estos dos arreglos no tengan una prueba roja previa.
- E2E con app y Mermaid reales: aviso, ubicación y marca concordantes en `.mmd` y Markdown; aplicar la corrección preserva el número esperado de cajas y flechas, además de eliminar el aviso. Sin mocks del motor ni nuevas dependencias.
- Una captura solicitada de aviso y marca a 1280×720; evidencia breve en el repositorio y registros completos fuera de él. No se usan etiquetas `@package-smoke`.
- No se cambia la clasificación de otros errores ni se adelantan MER-012, MMD-1 o IDI-1. `diagram-errors.ts` ya pertenece a la lista heredada de fuentes pendientes de traducción y la historia excluye su migración de catálogos.

Tipos, unitarias y E2E enfocadas durante el bloque; al cierre de la integración, tipos, unitarias completas, E2E completas y build según CONTRIBUTING. La CI debe calificar el SHA final; un resultado local no acredita CI, paquete, aprobación de UX ni publicación.

# MDR-2 · Alcance y ADR 0021

Propuesta autorizada para la cola de trabajo, rama `codex/cola-mdr2` desde `7dd81e31`. Se adelanta la implementación mientras se valida MER012; su SHA final se integrará normalmente antes de validar esta entrega. No se modifica main ni se publica.

## Siete respuestas

1. **¿Existe una herramienta?** remark/GFM/math y los plugins propios ya reconocen los contextos; se amplían sin reemplazar el parser. Pandoc ya exporta los formatos, pero sus reglas deben acotarse mediante posiciones.
2. **¿Hay una skill reutilizable?** El flujo de pruebas verticales y validación de documentos guía la evidencia; no se incorpora como dependencia.
3. **¿CLI, API o MCP?** Plugins internos compartidos por preview/exportación y Pandoc local existente. gemoji se incorpora como datos MIT fijados a una revisión, sin red de ejecución.
4. **¿Madurez, seguridad, mantenimiento y licencia?** Se preservan versiones/sandbox, lista de HTML permitida y originales. Reconocimiento por AST y offsets; sólo alias/carácter MIT de gemoji con su aviso original y carga diferida.
5. **¿Qué mantenimiento añade?** Un plugin de formas extendidas, datos/loader emoji y conexión de la marca TOC con el índice existente. No incluye wiki, abreviaturas, contenedores, autocompletado ni dependencias.
6. **¿Pegamento mínimo?** Conservar posiciones y protecciones, reutilizar freyaInline/scriptText para mark/sup y el índice existente. Un contexto común lleva marca TOC, emojis y traducciones por posición a main.
7. **¿Aporta valor código propio?** Sí: conserva exactamente los casos comunes en preview/PDF/HTML/Word y evita conversiones accidentales del lector Pandoc sin otra biblioteca.

## Fronteras y comprobaciones

Las fronteras autorizadas por #251 son markdownHTML/prepareReportMarkdown y DOCX XML real, corpus previo exacto, documentos hostiles, aplicación real con perfil aislado y artefactos PDF/HTML/Word, originales intactos y medición comparable de 1 MB. Cada bloque conserva rojo antes del cambio y verde enfocado. No se amplían plazos, etiquetas o dependencias.

Al terminar se ejecutan check, unitarias completas, E2E completas y build sobre fuentes integradas. Logs fuera del repositorio; docs/evidence conserva sólo capturas solicitadas y README breve. No se confunden comprobaciones locales, CI, merge o publicación. Root coordina GUI e integración de la cola; no push ni PR desde este carril.

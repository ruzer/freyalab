# MDR-1 · Alcance y ADR 0021

Base: `main 5bc1bb484cc2542ec971ea09b374b9050b4cdbc6`. Rama independiente `codex/mdr1-markdown-github`, sin modificar el checkout del propietario. El primer commit conserva íntegro el cuerpo del issue #247.

## Cambio mínimo completo

Se amplía el árbol Markdown existente con una lista cerrada de etiquetas y los cinco avisos de GitHub. El mismo árbol aporta posiciones a la preparación de Word; HTML y PDF reutilizan la vista previa y el saneado actuales. Las imágenes HTML se convierten en nodos de imagen y pasan por el cargador local autorizado, sin habilitar recursos de red. Las fórmulas que ocupan un párrafo completo se distinguen de las que aparecen dentro de una frase. Mostrar y exportar no modifica el documento original.

## Siete respuestas del ADR 0021

1. **¿Existe una herramienta que lo haga?** Los parsers de unified/remark, el saneado y Pandoc ya están instalados. `remark-details.ts` resuelve el patrón de transformar una lista cerrada en nodos; se extiende ese patrón sin incorporar HTML arbitrario ni otro motor.
2. **¿Hay una skill reutilizable?** Las instrucciones disponibles de TDD, cambio mínimo y validación documental se aplican a las fronteras especificadas por la historia: HTML generado, aplicación real y partes XML del DOCX. No son dependencias del producto.
3. **¿Se integra por CLI, API o MCP?** Se usan las funciones internas `markdownHTML`, `prepareReportMarkdown` y `cleanExportMarkup`, y la invocación de Pandoc existente. No hay IPC, acceso al sistema ni capacidades de red nuevos.
4. **¿Madurez, seguridad, mantenimiento y licencia?** Las versiones y licencias fijadas quedan intactas. Los atributos ajenos a la lista se descartan; permanecen `rehype-sanitize`, el saneado de exportación, el bloqueo de imágenes remotas y las reglas de rutas locales. No se añade `rehype-raw` ni se habilita `allowDangerousHtml`.
5. **¿Qué mantenimiento añade?** Un transformador acotado y sus traducciones a la sintaxis que ya entiende Pandoc, estilos compartidos de documento y pruebas que comparan las salidas. Los ejemplos cubren anidación incorrecta, código literal, idiomas y contenido hostil.
6. **¿Cuál es el pegamento mínimo?** Conservar las posiciones originales en los nodos para que Word sustituya marcadores en una copia en memoria, como ya hace la numeración. Los nodos de imagen reutilizan la carga y los avisos existentes. Los avisos toman `lang` con el mismo criterio que los rótulos de informes.
7. **¿Aporta valor escribir código propio?** Sí: resuelve las diferencias acotadas entre el Markdown de GitHub y los lectores instalados, preservando contenido, seguridad y la identidad del archivo, sin otro renderizador ni dependencias.

## Fronteras y validación

La sección 6 del issue autoriza las pruebas del HTML público, exportación saneada, XML de Word y aplicación real. Cada bloque conserva su salida roja antes de implementar y sus resultados reales al pasar. No se confunde compilar con verificar un PDF o DOCX. Se inspeccionan los archivos exportados; las capturas se realizan a 1280×720 en claro y oscuro. Las tareas, posiciones y desplazamiento mantienen sus pruebas de regresión.

Al cierre se ejecutan check, unitarias completas, E2E y build según CONTRIBUTING; cualquier fallo, omisión o plataforma no ejecutada se informa. La CI debe comprobar el head del PR. Este documento fija el alcance, no anticipa resultados.

## Límites

Solo MDR-1. No se implementan MDR-2, FMT-1, PDF-1, VIS-1 ni REC-1, ni se fusiona este PR. No se añaden dependencias, no se cambian fuentes de usuario, guardado o contratos CSV, y no se modifican releases ni la aplicación instalada.

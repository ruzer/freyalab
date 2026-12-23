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

## Continuación Word después de #253

Base: `main d77c0b28a0a43d6b4c3af760cdc1d8b0d26b7036`; rama independiente `codex/mdr1-word-composicion`. La historia original ya está conservada íntegra en el primer commit de #253. Esta continuación completa la equivalencia pendiente de MDR-1 y mantiene abierto #247 hasta su revisión; no comienza MDR-2.

La combinación de subíndice y tachado se resuelve dentro de la preparación existente: el formato vertical se aplica a las hojas del árbol y los otros formatos siguen envolviéndolas. Las referencias virtuales conservan su destino. Dos capas de entidades escapan el texto literal porque Pandoc vuelve a parsear el interior de subíndices/superíndices; se comprueban caracteres reservados, espacios, comillas y citas escapadas en DOCX real. No se añade un rechazo al usuario ni se cambia el lector seguro para ocultar el problema.

Las citas bibliográficas conservan posiciones de sus segmentos de texto, como las referencias numeradas existentes. Este metadato permite aplicar formato al texto anterior y posterior sin alterar su contenido, claves, destino ni estilo bibliográfico. La cita final conserva su semántica de citeproc.

Las siete respuestas anteriores siguen vigentes para este ajuste:

1. **Herramienta existente:** se reutilizan Pandoc, remark y los cambios por posiciones, sin otro conversor.
2. **Instrucciones reutilizables:** prueba roja antes del cambio, modificación mínima y revisión independiente de seguridad, texto y propiedades del DOCX.
3. **Integración:** las mismas funciones internas y la misma invocación de Pandoc; ningún canal, permiso, proceso adicional ni API nueva.
4. **Seguridad y licencia:** no cambian versiones, licencias, lector, sandbox, acceso a archivos ni política de imágenes. Los caracteres de texto permanecen literales y no se convierten en citas, HTML activo o instrucciones.
5. **Mantenimiento:** un formateador acotado al formato vertical y los metadatos de posición que necesita; se conservan los casos anteriores y los fallos originales como historia.
6. **Pegamento mínimo:** propagar el formato a las hojas ya reconocidas y componerlo con los marcadores que Pandoc ya entiende. No se serializa arbitrariamente todo Markdown ni se implementa un motor nuevo.
7. **Valor:** Word conserva los formatos simultáneos y el texto visible, incluido el código y las referencias, sin pedir al estudiante que los elimine.

Las pruebas observan `prepareReportMarkdown`, el HTML público y las partes XML de DOCX reales. Las sondas previas no sustituyen las pruebas del producto: los casos se ejecutan primero contra `main` para conservar el rojo. Se contrasta también Pandoc 3.10.2, versión fijada en CI, con un ejecutable temporal oficial verificado, sin instalarlo ni añadirlo a la app.

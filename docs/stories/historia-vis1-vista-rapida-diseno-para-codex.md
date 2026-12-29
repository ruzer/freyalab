OBJETIVO · FreyaLab · Historia VIS-1 · Vista rápida: ver archivos sin abrirlos para editar

Autor del diseño: Claude (diseño UX/UI y criterios). Implementa Codex. Decide y fusiona el propietario.

## 0. Por qué (guía las decisiones dudosas)
El propietario quiere mirar archivos con rapidez cuando no va a editar nada. Hoy, en alpha.5, cada clic en el explorador abre otra pestaña editable (tres archivos, tres pestañas) y las flechas no pasan de un archivo a otro.
Regla de oro: **mirar diez archivos deja una sola pestaña, ningún cambio y ningún rastro; pasar a editar cuesta una acción.**

## 1. Alcance (un PR en borrador, base main; DETENTE al terminar)
Incluye: A) teclado en el explorador, B) una pestaña de vista rápida reutilizable, C) acceso por menú y ratón.
NO incluye: formatos nuevos (solo los que ya abre la app: Markdown, texto, Mermaid, CSV y TSV), miniaturas, extensión de Vista Rápida para Finder (es un componente nativo aparte), un ajuste nuevo, el panel de proyectos, dependencias ni red.
Responde las 7 preguntas del ADR 0021 en `docs/stories/vis1-alcance-adr-0021.md`.

## 2. Reutiliza lo que ya existe
- Modo lectura de LEC-1: `docs.open(path, view, true)` ya abre bloqueado. La vista rápida es ese estado más la marca «reutilizable». No crees otro visor.
- La franja «Modo lectura. Los cambios están bloqueados.» con **Editar**.
- El árbol accesible de `ProjectPanel.svelte` (`role="treeitem"`, un solo punto de tabulación, flechas) es el patrón para `Tree.svelte`.
- `CsvFileMenu.svelte` es el menú contextual del explorador, también para archivos que no son CSV.

## 3. A) Teclado en el explorador

| Tecla | Acción |
|---|---|
| ↑ / ↓ | Mueve la selección. Si la vista rápida está a la vista, muestra ese archivo |
| → / ← | Despliega o pliega la carpeta; ← en un archivo va a su carpeta |
| Inicio / Fin | Primero / último |
| Espacio | Abre la vista rápida del archivo; otra vez, la cierra. En una carpeta, la despliega o pliega |
| Intro | Abre el archivo para editar |
| Esc | Cierra la vista rápida |

- El foco se queda en el explorador mientras se recorren archivos. Al cerrar, vuelve al mismo archivo.
- Funciona igual en el árbol, con filtro y en los resultados de búsqueda.
- Al mantener pulsada una flecha solo se carga el último archivo: espera 150 ms y descarta lo que llegue tarde.

## 4. B) Pestaña de vista rápida
- Hay una como máximo. Al ver otro archivo, sustituye su contenido y libera el anterior, incluido su CSV en el proceso de tablas.
- Se distingue por el icono de ojo, el nombre en cursiva y el texto accesible «Vista rápida: {nombre}». La cursiva sola no basta.
- Se abre en modo lectura: Markdown y Mermaid en vista previa, CSV en tabla y texto en texto. Se puede buscar, seleccionar, copiar, exportar y analizar.
- **Editar** en la franja, Intro en el explorador o doble clic en la pestaña la convierten en una pestaña normal y editable, en el mismo sitio y sin volver a cargar.
- Analizar un CSV también la convierte en pestaña normal, pero sigue en modo lectura.
- Si el archivo ya está abierto, se activa su pestaña tal como está. No se duplica ni se bloquea.
- No entra en Recientes, no crea recuperación y no pregunta al cerrar.
- Un archivo que no se puede leer muestra el motivo dentro de la pestaña, sin ventana de error, para poder seguir con las flechas.

## 5. C) Menú y ratón
Ninguna acción existe solo como tecla.
- Clic derecho en un archivo del explorador: **Vista rápida** (Espacio) y **Abrir para editar** (Intro), arriba del todo. En CSV se conservan «Abrir como tabla» y «Abrir como texto».
- **Ver → Vista rápida**, para el archivo seleccionado en el explorador. Sin selección queda deshabilitado. No le asignes el acelerador Espacio: en macOS dejaría de escribirse en toda la app.
- Un clic abre para editar, como hoy. Solo cuando la vista rápida es la pestaña visible, un clic muestra ahí el archivo y un doble clic lo abre para editar.
- Ayuda → Atajos de teclado: sección «Explorador» con las teclas de la tabla.

## 6. Textos e idiomas
Todas las cadenas en `src/shared/i18n/es.json` y `en.json`, más el en-XA generado. Actualiza `docs/EDITOR-MENUS.md`.

## 7. Pruebas (cada una falla primero)
- E2E con teclado: Espacio y nueve veces ↓ por archivos de los cuatro formatos → una pestaña, foco en el explorador, ningún archivo modificado y Recientes sin cambios.
- E2E: mantener ↓ sobre un CSV grande y acabar en un Markdown → se ve el Markdown y el CSV no aparece después.
- E2E: Editar, Intro y doble clic conservan contenido y posición, y permiten escribir.
- E2E con ratón: clic sin vista rápida abre para editar; con vista rápida visible, clic muestra y doble clic edita.
- E2E: archivo ya abierto con cambios sin guardar → se activa su pestaña y conserva los cambios.
- Unitaria del proceso principal: escribir en un documento de vista rápida se rechaza; al sustituirlo se cierran su vigilante de archivo y su tabla.
- Accesibilidad: árbol con `role="tree"`, nivel, posición y estado desplegado.
- Rendimiento: en la carpeta de prueba, un Markdown de 8 KB se ve en menos de 200 ms desde que se suelta la flecha, sin contar los 150 ms de espera. Mide y pon el dato en el PR; no lo conviertas en una prueba de CI.
- No etiquetes estas pruebas como `@package-smoke`.

## 8. Entrega
PR en borrador con capturas a 1280×720 en claro y oscuro: vista rápida de cada formato, menú contextual y Ver desplegado. Claude revisa la UX antes de que el propietario lo fusione.

## Al empezar
Primer commit: copia este texto, sin cambios, a `docs/stories/historia-vis1-vista-rapida-diseno-para-codex.md`.

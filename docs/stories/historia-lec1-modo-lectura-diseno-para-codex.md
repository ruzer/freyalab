OBJETIVO · FreyaLab · Historia LEC-1 · Modo lectura y apertura desde el sistema

Autor del diseño: Claude (diseño UX/UI y criterios). Implementa Codex. Decide y fusiona el propietario.

## 0. Por qué (guía las decisiones dudosas)
El propietario vio que PyCharm, al abrir un archivo desde fuera, ofrece un modo ligero de solo lectura y otro completo. En FreyaLab el modo ligero no ahorraría recursos: no indexa nada, y lo pesado (proceso CSV, DuckDB, Mermaid, gráficos, Pandoc) ya se carga solo cuando se usa. Lo que sí aporta es **leer sin miedo a cambiar algo sin querer** y pasar a editar con un clic.
Regla de oro: **quien abre un .md desde Finder para leerlo lo ve renderizado y no puede alterarlo por accidente; quien quiere editar lo consigue en una acción.**

## 1. Alcance (un PR en borrador, base main; DETENTE al terminar)
Incluye: A) bloqueo de lectura por documento, B) ajuste de apertura desde el sistema, C) sección de README para usar FreyaLab como app predeterminada.
NO incluye: preguntar en cada apertura (el diálogo de PyCharm añade un clic cada vez), recordar el bloqueo por archivo entre sesiones, un modo o proceso «ligero» aparte, registrar FreyaLab como predeterminada por código (macOS pide confirmación, Windows no lo permite y Electron no tiene API para tipos de archivo), dependencias nuevas, red.
Responde las 7 preguntas del ADR 0021 en `docs/stories/lec1-alcance-adr-0021.md`, como en las historias anteriores.

## 2. Modelo: un campo nuevo, no reutilizar `readonly`
- `readonly` ya significa «muestra parcial» (texto > 10 MB, muestra CSV). Activa avisos «Solo muestra», bloquea exportar el archivo completo y cambia el alcance de análisis. **No lo toques.**
- Añade `locked:boolean` a `DocumentInfo` (`src/shared/types.ts`). Editable = `!readonly && !locked`.
- El bloqueo se impone en el proceso principal, no solo en la interfaz: con `locked`, toda operación que cambie el contenido falla con «El documento está en modo lectura.». Puntos conocidos: `updateNow`, `undoNow` (también rehacer) en `src/main/documents.ts`, y las ediciones de tabla (celdas, filas, columnas, pegar, transformaciones, columnas calculadas, vaciado) que pasan por `table-engine`. Busca el resto con `rg`.
- Siguen permitidos con `locked`: buscar, seleccionar, copiar, «Guardar como», exportar, imprimir, Análisis, SQL, gráficos, perfiles. «Guardar» sigue disponible solo si había cambios sin guardar antes de bloquear.
- Nueva operación IPC `setLocked(id, boolean)` validada con zod como las demás.
- Un documento con `readonly` (muestra) nunca muestra «Editar»: ya no es editable por otra razón.

## 3. Interfaz
### 3.1 Barra de lectura (solo con `locked`)
- Franja fina encima del documento, dentro de la zona del documento (no global): «Modo lectura. Los cambios están bloqueados.» + botón **Editar** (botón normal de la casa, no enlace).
- «Editar» quita el bloqueo, devuelve el foco al editor o a la tabla y anuncia «Modo lectura desactivado» en la región aria-live existente.
- Barra de estado: añade «Lectura» junto a la codificación mientras dure.

### 3.2 Activar y desactivar
- Menú **Ver → Modo lectura** (casilla marcada según el documento activo). Sin atajo nuevo.
- Los botones de formato (negrita, cursiva, tarea, tabla, Mermaid, encabezados) y Deshacer/Rehacer quedan deshabilitados con `!editable`, igual que hoy con `readonly`.

### 3.3 Qué se ve en lectura, por tipo
- Markdown y Mermaid: vista previa a todo el ancho. El selector Editar/Dividida/Vista previa queda deshabilitado con `title` «Sal del modo lectura para cambiar la vista». No cambies el modo global `mode`: calcula un modo efectivo para el documento activo, para que las demás pestañas conserven el suyo. Al pulsar «Editar» se vuelve al modo que tenía la app.
- Texto: el editor con `EditorState.readOnly` (ya existe la reconfiguración en `Editor.svelte`).
- CSV: tabla sin edición (doble clic, escribir o pegar en una celda no hace nada y la barra de lectura sigue visible). Análisis, SQL y gráficos funcionan igual y **no** muestran los avisos de «Solo muestra».

## 4. Ajuste de apertura desde el sistema
- `settings.ts`: `abrirDesdeSistema: z.enum(['editar','leer']).default('editar')` y su parche. Un archivo de ajustes viejo sin el campo carga con `'editar'`: el comportamiento actual no cambia.
- Ajustes → Archivos: «Al abrir un archivo desde fuera de FreyaLab» con **Editar** / **Leer**. Texto de ayuda: «Se aplica al abrir con doble clic desde Finder, el Explorador o el gestor de archivos.»
- Cuenta como apertura desde el sistema: `open-file` (macOS), `second-instance` y los archivos del primer arranque (`process.argv` y `FREYALAB_TEST_OPEN`; hoy el primer arranque llama a `openPaths` directo, así que unifica las tres vías con una sola marca).
- No cuenta (abre siempre editable): Abrir…, recientes, barra lateral y proyectos, arrastrar a la ventana, Nuevo y recuperación.
- Si el archivo tiene una recuperación pendiente, se abre editable aunque el ajuste diga «Leer», para no esconder trabajo sin guardar.

## 5. README: usar FreyaLab como app predeterminada (solo texto)
Sección «Abrir tus archivos con FreyaLab»: FreyaLab ya se registra para .md, .markdown, .mmd, .mermaid, .csv, .tsv y .txt, pero la app predeterminada la elige cada persona:
- macOS: clic derecho en un archivo → Obtener información → Abrir con: FreyaLab → «Cambiar todo…». Repetir por extensión.
- Windows: clic derecho → Abrir con → Elegir otra aplicación → FreyaLab → «Siempre».
- Linux (.deb): menú contextual del gestor de archivos o `xdg-mime default`.
Menciona en una línea el ajuste del §4.

## 6. Textos e idiomas
Todas las cadenas en `src/shared/i18n/es.json` y `en.json`. Actualiza `docs/EDITOR-MENUS.md` con el elemento nuevo de Ver.

## 7. Pruebas (cada una falla primero)
- Unitarias: ajustes viejos sin `abrirDesdeSistema` → `'editar'`; con `locked`, actualizar texto, deshacer y una edición de tabla fallan con el mensaje; tras `setLocked(false)` funcionan; `readonly` y `locked` son independientes.
- E2E (`FREYALAB_USER_DATA` aislado, como el resto):
  1. Ajuste «Leer» + `FREYALAB_TEST_OPEN` con un .md → vista previa y barra de lectura; teclear no cambia el texto; «Editar» → el texto se puede cambiar y se guarda.
  2. Ajuste «Leer» + un CSV del sistema → no se edita una celda; SQL sobre el archivo funciona y no aparece «Solo muestra».
  3. Ajuste «Editar» (predeterminado) → comportamiento actual, sin barra.
  4. Ver → Modo lectura en un documento abierto con Abrir… lo bloquea y lo desbloquea.
- No etiquetes estas pruebas como `@package-smoke`.
- Ejecuta las pruebas enfocadas y la suite del área afectada antes de pedir revisión.

## 8. Entrega
PR en borrador con capturas en claro y oscuro de la barra de lectura sobre un .md y un CSV, a 1280×720. Claude revisa la UX antes de que el propietario lo fusione.

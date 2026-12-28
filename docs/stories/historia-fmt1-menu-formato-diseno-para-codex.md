OBJETIVO · FreyaLab · Historia FMT-1 · Todo el formato Markdown desde el menú y con atajos

Autor del diseño: Claude (diseño UX/UI y criterios). Implementa Codex. Decide y fusiona el propietario.

## 0. Por qué (guía las decisiones dudosas)
El propietario quiere usar todo lo que Markdown puede hacer sin memorizar símbolos. Hoy la barra de menús no tiene ninguna acción de formato, solo hay atajos para negrita, cursiva, tachado, párrafo y títulos 1-3, y ninguno aparece en Ayuda → Atajos de teclado.
Regla de oro: **ninguna acción existe solo como atajo. Todo está en el menú, con su atajo al lado si lo tiene; el menú es donde se descubre y se aprende.**

## 1. Alcance (un PR en borrador, base main; DETENTE al terminar)
Incluye: A) menús Formato e Insertar, B) atajos, C) barra, menú contextual y Ayuda.
Requiere MDR-1 y MDR-2 fusionadas: el menú no debe ofrecer nada que luego no se vea.
NO incluye: salto de página e Imprimir (van en PDF-1), editor visual, menú `/`, atajos configurables, dependencias ni red.
Responde las 7 preguntas del ADR 0021 en `docs/stories/fmt1-alcance-adr-0021.md`.

## 2. Una sola lista
- Declara las acciones en `applicationCommands` (`src/main/application-menu.ts`), con dos grupos nuevos: `format` e `insert`. El menú, la Ayuda, los títulos de la barra y el menú contextual leen de ahí. No crees otra lista.
- Cada acción llega al editor por `applicationCommand` → `editor.format(…)`. Reutiliza `markdownCommands`; añade ahí las que faltan.
- Una pulsación aplica la acción **una sola vez**. El menú y CodeMirror pueden recibir la misma tecla y el orden depende del sistema: compruébalo con teclas reales en los tres.

## 3. A) Menús
Van entre Edición y Ver, en este orden: **Formato** e **Insertar**.

**Formato**

| Acción | macOS | Escribe |
|---|---|---|
| Párrafo | ⌘⌥0 (existe) | |
| Título 1 a 6 | ⌘⌥1 a ⌘⌥6 (1-3 existen) | `#` a `######` |
| — | | |
| Negrita | ⌘B (existe) | `**x**` |
| Cursiva | ⌘I (existe) | `*x*` |
| Subrayado | ⌘U | `<ins>x</ins>` |
| Tachado | ⌘⇧X (existe) | `~~x~~` |
| Resaltado | ⌘⇧H | `<mark>x</mark>` |
| Código | ⌘E | `` `x` `` |
| Subíndice, Superíndice, Tecla | sin atajo | `<sub>`, `<sup>`, `<kbd>` |
| — | | |
| Lista numerada | ⌘⌥7 | `1.` |
| Lista con viñetas | ⌘⌥8 | `-` |
| Lista de tareas | ⌘⌥9 | `- [ ]` |
| Cita | ⌘⇧B | `>` |

**Insertar**

| Acción | macOS | Notas |
|---|---|---|
| Salto de línea | sin atajo | `<br>` |
| Separador | sin atajo | existe en la barra |
| — | | |
| Enlace | ⌘K | existe en la barra |
| Imagen… | ⌘⇧I | no existe: ver la nota de abajo |
| Tabla | ⌘⌥T | existe en la barra |
| Nota al pie | ⌘⌥F | `[^n]` con el siguiente número libre y su definición al final; el cursor queda en la definición |
| Aviso ▸ Nota, Consejo, Importante, Advertencia, Precaución | sin atajo | `> [!NOTE]`… |
| Sección desplegable | sin atajo | `<details>` con `<summary>` |
| — | | |
| Bloque de código | ⌘⌥C | |
| Fórmula | sin atajo | `$$` |
| Diagrama Mermaid | sin atajo | existe en la barra |
| — | | |
| Índice | sin atajo | escribe `[TOC]` en su propio párrafo |
| Lista de definiciones | sin atajo | `Término` y debajo `: Definición` |
| Emoji… | sin atajo | `app.showEmojiPanel()`, el panel del sistema; oculto si `app.isEmojiPanelSupported()` es falso |
| Fecha de hoy, Fecha y hora | sin atajo | existen en la barra |

- Los formatos en línea alternan, como negrita hoy: con texto seleccionado lo envuelven, sin selección actúan en la palabra del cursor, y repetir los quita.
- **Imagen…** abre el mismo diálogo y sigue las mismas reglas de ruta que `locateImageNow` (`src/main/documents.ts`), que hoy solo repara una imagen que falta. Extrae la parte común; no hagas otro diálogo. En un documento sin guardar muestra el aviso que ya existe: «Guarda el documento para poder insertar imágenes». El cursor queda en el texto alternativo.
- El menú no marca los formatos del cursor: reconstruirlo con cada movimiento frenaría la escritura, y la barra ya los muestra.
- Se habilitan con un Markdown editable en Editar o Dividido. Con CSV, texto, Mermaid, vista previa, muestra o modo lectura quedan deshabilitados, no ocultos.
- **Ver → Modo lectura** recibe ⌘⇧R. Esto sustituye el «sin atajo nuevo» de LEC-1 por petición del propietario.

## 4. B) Atajos sin romper el teclado
- En Windows y Linux, ⌘ es Ctrl y ⌘⌥ es Ctrl+Alt.
- **Ctrl+Alt equivale a AltGr en Windows.** Escribir `@`, `#`, `~`, `€`, `[`, `]`, `{` o `}` con teclado español o alemán tiene que seguir funcionando. Para los atajos Ctrl+Alt usa `registerAccelerator:false` en Windows y Linux y deja que los atienda CodeMirror, que ya distingue ese caso.
- ⌘K sigue abriendo la paleta en CSV y ⌘B sigue mostrando el explorador fuera del editor: usa el mismo mecanismo condicional que ya tiene `accelerator()`.
- ⌘U y ⌘⇧U son hoy deshacer y rehacer la selección en CodeMirror. En Markdown, ⌘U pasa a Subrayado; ⌘⇧U no cambia.
- ⌘D conserva «seleccionar la siguiente coincidencia». ⌘↵ queda reservado para el salto de página de PDF-1: no lo uses para otra cosa.
- Comprueba con `rg` que ningún atajo nuevo choque con otro del menú, del editor, de la búsqueda o de la tabla. Si alguno choca, detente y propón otro en el PR.
- El propietario prueba a mano con teclado español en macOS; dilo en el PR.

## 5. C) Barra, menú contextual y Ayuda
- El selector de bloque añade Título 4, 5 y 6.
- **Insertar** de la barra ofrece lo mismo que el menú Insertar, agrupado igual. Los títulos de los botones muestran el atajo leído de la lista.
- Clic derecho en el editor: **Formato ▸** e **Insertar ▸** debajo de las acciones de edición.
- Ayuda → Atajos de teclado muestra una sección «Markdown» con las acciones que tienen atajo, incluido el buscador.

## 6. Textos e idiomas
Todas las cadenas en `src/shared/i18n/es.json` y `en.json`, más el en-XA generado. Actualiza `docs/EDITOR-MENUS.md`: tabla de menús y atajos.

## 7. Pruebas (cada una falla primero)
- Unitarias: toda acción de `format` e `insert` tiene manejador, texto en los dos idiomas y lugar en el menú; ningún atajo se repite dentro del mismo contexto.
- Unitarias de cada comando nuevo: sin selección, con palabra, con varias líneas, alternar para quitar, CRLF, y dentro de cita, lista y código.
- E2E con teclas reales: cada atajo nuevo cambia el texto **una vez** y ⌘Z lo deshace en un paso; la misma acción desde el menú da el mismo texto.
- E2E de estados: Formato e Insertar deshabilitados en CSV, vista previa y modo lectura.
- No etiquetes estas pruebas como `@package-smoke`.

## 8. Entrega
PR en borrador con capturas a 1280×720 en claro y oscuro: los dos menús desplegados, Insertar de la barra y la sección «Markdown» de la Ayuda. Claude revisa la UX antes de que el propietario lo fusione.

## Al empezar
Primer commit: copia este texto, sin cambios, a `docs/stories/historia-fmt1-menu-formato-diseno-para-codex.md`.

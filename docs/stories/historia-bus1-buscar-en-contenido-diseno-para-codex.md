OBJETIVO · FreyaLab · Historia BUS-1 · Buscar texto dentro de los archivos de una carpeta

Autor del diseño: Claude (diseño UX/UI, pruebas y criterios). Implementa Codex. Decide y fusiona el propietario.

Orden: después de SES-1. Empieza solo cuando la anterior esté en `main`.

## 0. Por qué (guía las decisiones dudosas)
El buscador del explorador solo encuentra nombres y etiquetas. En la prueba, buscar «unicornio», que está dentro de `alfa.md`, dio «0 archivos encontrados». Ya se diseñó como **H13-4** en `docs/stories/historia-13-editor-base-diseno-para-codex.md` y no se llegó a hacer.
Regla de oro: **encuentras una frase aunque no recuerdes en qué archivo está, sin que la app se detenga.**

## 1. Alcance (un PR en borrador, base main; DETENTE al terminar)
Incluye: búsqueda de texto literal en los formatos de la app (Markdown, texto, Mermaid, CSV y TSV).
Recorta H13-4: sin expresiones regulares, sin reemplazar en carpeta y sin abrir rápido con ⌘P, que será Imprimir en PDF-1. Tampoco índice en disco, dependencias ni red.

## 2. Diseño
- El campo del explorador gana dos opciones visibles: **Nombre** (la de hoy, por defecto) y **Contenido**. Se recuerda la última elegida.
- **Edición → Buscar → Texto en la carpeta…** abre el explorador en Contenido con el foco en el campo. Sin atajo: ⌘⇧F ya es Reemplazar. Si no hay carpeta abierta, pide una, como hoy hace «Archivo en la carpeta…».
- Resultados agrupados por archivo, con su recuento; debajo, hasta cinco líneas con el número de línea y la coincidencia resaltada, y «Ver más» si hay más.
- Intro o clic abre el archivo en esa línea con la coincidencia seleccionada. En CSV abre la tabla con el texto puesto en su buscador. Las flechas recorren los resultados.
- Con VIS-1 fusionada, Espacio muestra el resultado en la vista rápida.
- Sin distinguir mayúsculas ni acentos: «indice» encuentra «Índice». Una casilla «Coincidir exactamente» lo cambia.

## 3. Reglas
- Reutiliza `scanFiles` de `src/main/documents.ts`: mismos permisos, sin enlaces simbólicos, cancelable y con el mismo tope de carpetas.
- Los resultados aparecen según se encuentran. Escribir otra vez cancela la búsqueda anterior.
- Topes: 10 MB por archivo, 1.000 coincidencias en total. Lo omitido se dice: «3 archivos no se revisaron por su tamaño».
- Respeta la codificación que detecta la app. Un archivo que no se puede leer cuenta como omitido, sin error.
- Un documento abierto con cambios sin guardar se busca con su contenido actual, no con el del disco.
- La interfaz sigue respondiendo durante la búsqueda: nada de recorridos largos en el proceso principal sin ceder el turno.

## 4. Pruebas (cada una falla primero)
- «unicornio» en `alfa.md`; acentos y mayúsculas; CRLF; UTF-16 y Windows-1252; coincidencias en una línea muy larga (se recorta alrededor); emoji; CSV con salto de línea dentro de una celda.
- Cancelar, buscar otra vez antes de terminar y cambiar de carpeta no mezclan resultados.
- Enlace simbólico fuera de la carpeta, carpeta sin permiso y archivo borrado durante la búsqueda.
- Documento abierto con cambios.
- Accesibilidad: resultados con teclado y recuento anunciado sin repetirse en cada lote.
- Mide 2.000 archivos y pon en el PR el tiempo hasta el primer resultado y hasta el final.

## 5. Entrega
PR en borrador con capturas a 1280×720 en claro y oscuro: resultados, sin resultados y archivos omitidos. Claude revisa la UX antes de que el propietario lo fusione.

## Al empezar
Primer commit: copia este texto, sin cambios, a `docs/stories/historia-bus1-buscar-en-contenido-diseno-para-codex.md`. Responde las 7 preguntas del ADR 0021 en `docs/stories/bus1-alcance-adr-0021.md`. Los textos nuevos van en `es.json` y `en.json`, más el en-XA generado. No etiquetes las pruebas como `@package-smoke`.

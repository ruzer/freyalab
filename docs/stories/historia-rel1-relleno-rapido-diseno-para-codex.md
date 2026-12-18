OBJETIVO · FreyaLab · Historia REL-1 · Escribir en muchas celdas a la vez y descubrir cómo

Autor del diseño: Claude (diseño UX/UI y criterios). Implementa Codex. Decide y fusiona el propietario.

## 0. Por qué (guía las decisiones dudosas)
El propietario quiso escribir «ok» en la columna K de la fila 1 a la 200 y no encontró cómo. La función existe: seleccionar el rango y ⌘/Ctrl + Intro abre «Rellenar rango…». Pero nada en pantalla lo dice, y la lista de Ayuda → Atajos de teclado solo muestra los atajos del menú, no los de la tabla.
Regla de oro: **quien selecciona celdas y empieza a escribir consigue rellenarlas todas sin leer nada; quien quiere saber qué más puede hacer lo ve en la barra de estado.**

## 1. Alcance (un PR en borrador, base main; DETENTE al terminar)
Incluye: A) escribir sobre la selección, B) pista de la barra de estado, C) sección «Tabla CSV» en Atajos de teclado, D) Rellenar hacia abajo (⌘/Ctrl + D), E) Rellenar serie…
NO incluye: arrastrar la esquina de la celda (como Excel); las acciones D y E dan el mismo resultado con teclado y menú. Tampoco incluye series de texto («Lunes, Martes…»), formatos de fecha distintos de AAAA-MM-DD, cambios en el motor de deshacer, dependencias ni red.
Responde las 7 preguntas del ADR 0021 en `docs/stories/rel1-alcance-adr-0021.md`.
Si LEC-1 (modo lectura, PR #236) ya está en main, todas las acciones nuevas respetan `doc.locked` igual que `readonly`: deshabilitadas con el motivo «Sal del modo lectura para editar este documento.» y bloqueadas en el proceso principal.

## 2. Reutiliza lo que ya existe
- Rellenar usa `CsvRangePreview` con `{type:'range',operation:'fill'}`: ya cuenta «N celdas cambiarán», solo toca las filas visibles del rango y deja un paso de deshacer. No crees otro diálogo.
- Supr/Retroceso ya vacía el rango y ⌘/Ctrl + Intro ya abre Rellenar. No cambies esos atajos.
- La barra de estado ya muestra «Rango: filas…, columnas…». La pista va ahí.
- Las operaciones nuevas de D y E se añaden a `TableRangeEdit.operation`, al `z.enum` de `rangeEdit` en `src/main/index.ts` y a `table-engine`, con la misma validación y el mismo deshacer que `fill`.

## 3. A) Escribir sobre la selección
- **Dos o más celdas** seleccionadas y una tecla imprimible sin ⌘/Ctrl/Alt (Mayús sí): abre `CsvRangePreview` en modo Rellenar con esa tecla ya escrita en «Valor del rango» y el cursor al final. El título pasa a «Escribir en {n} celdas». Intro aplica y Esc cancela sin cambios.
- **Una sola celda** y una tecla imprimible: empieza a editar esa celda con esa tecla en lugar del contenido (como Excel). Hoy esa tecla no hace nada, así que no se rompe ningún hábito.
- Las teclas muertas del teclado español (´ ¨ ^ `) no deben perder el acento: «ó» o «ü» tienen que llegar completos al campo. Si el navegador no deja reenviar la composición, abre el campo vacío y enfocado en la tecla muerta para que la siguiente pulsación componga bien. El propietario lo comprueba a mano con teclado español; dilo en el PR.
- Espacio, Intro, Tab, flechas, Supr, Esc y los atajos actuales conservan su comportamiento. Comprueba con `rg` que ninguna tecla sola sin modificador tiene ya otra función en la tabla.
- Muestra, solo lectura, proyecto protegido o tabla ocupada: no se abre nada; la barra de estado dice el motivo, como hoy.

## 4. B) Pista en la barra de estado
Con dos o más celdas seleccionadas y la tabla editable, a continuación del texto del rango:
«{n} celdas · Escribe para rellenar · ⌘↵ Rellenar · ⌘D Hacia abajo · Supr Vaciar»
- En Windows y Linux usa «Ctrl+Intro» y «Ctrl+D»; reutiliza el formateador de atajos que ya usa el diálogo de atajos.
- Sin rango, con una sola celda o con la tabla no editable, no se muestra la pista.
- Es texto, no botones; no la anuncies en aria-live en cada cambio de selección. Los lectores de pantalla la encuentran en la barra de estado.
- Si no cabe a 1280 px, recorta por la derecha: el conteo de celdas y «Escribe para rellenar» nunca se cortan.

## 5. C) Atajos de teclado: sección «Tabla CSV»
- Ayuda → Atajos de teclado añade una sección «Tabla CSV» debajo de las del menú, con el mismo buscador.
- Filas: Escribir (rellena la selección), ⌘↵ Rellenar rango, ⌘D Rellenar hacia abajo, Supr Vaciar rango, ⌘A Seleccionar todas las celdas, ⌘C Copiar, ⌘X Cortar, ⌘⇧T Transformar y Esc Quitar la selección. ⌘K y ⌘G ya salen en la sección del menú; no los repitas.
- Una sola lista compartida (`src/shared`) alimenta el diálogo y la pista. Una prueba unitaria comprueba que cada atajo de la lista lo maneja `gridKey` o el menú, para que la ayuda no mienta.
- En la paleta ⌘K, las acciones de rango muestran su atajo a la derecha si la paleta ya muestra atajos para otras acciones.

## 6. D) Rellenar hacia abajo (⌘/Ctrl + D)
- Rango de dos o más filas: en cada columna del rango, la primera fila visible se copia a las demás filas visibles del rango. Las filas ocultas por filtros no se tocan.
- Se aplica al momento, sin diálogo, con un solo paso de deshacer y el anuncio «Rellenadas {n} celdas hacia abajo. ⌘Z deshace.» en la región aria-live existente.
- Más de 10 000 celdas: pasa por `CsvRangePreview`, como Rellenar.
- Una sola fila o una sola celda: no hace nada y la barra de estado dice «Selecciona dos o más filas para rellenar hacia abajo.».
- También aparece en el menú contextual del rango como «Rellenar hacia abajo», con su atajo.

## 7. E) Rellenar serie…
- Menú contextual del rango y paleta ⌘K: «Rellenar serie…». Solo con un rango de **una columna** y dos o más filas; si no, deshabilitado con «Selecciona una sola columna con dos o más filas.».
- Diálogo: `CsvRangePreview` con dos campos, «Empieza en» e «Incremento», y la vista previa de las primeras y últimas celdas. Para fechas añade «Unidad»: días o meses.
- Valores por defecto: «Empieza en» toma la primera celda del rango. «Incremento» se deduce de las dos primeras celdas si ambas son números o fechas; si no, vale 1.
- Números: usa el mismo reconocimiento numérico que ya usa el análisis, sin crear otro. Respeta los decimales del inicio y del incremento (1,5 + 0,5 → 2,0) y el separador decimal del archivo.
- **Ceros a la izquierda:** «007» sigue con «008» y «009». Si el número crece, gana dígitos («099» → «100») sin truncar.
- Fechas: solo AAAA-MM-DD. Si se suman meses a un día 31, se usa el último día del mes («2026-01-31» + 1 mes → «2026-02-28»). Dilo en el diálogo.
- Cualquier otro valor inicial: el botón Aplicar queda deshabilitado con «La serie necesita un número o una fecha AAAA-MM-DD.».
- Solo filas visibles, un paso de deshacer y el anuncio «Serie aplicada a {n} celdas.».

## 8. Textos e idiomas
Todas las cadenas en `src/shared/i18n/es.json` y `en.json`, más el en-XA generado. Actualiza `docs/EDITOR-MENUS.md` y la sección CSV del README (una línea: «Selecciona celdas y escribe para rellenarlas»).

## 9. Pruebas (cada una falla primero)
- Unitarias de `table-engine`: rellenar hacia abajo con varias columnas, filas ocultas intactas, deshacer de un paso; serie numérica con decimales, ceros a la izquierda y crecimiento de dígitos; fechas por días y meses, incluido el 31; valor no válido rechazado; muestra o solo lectura rechazadas en el proceso principal.
- Unitaria de la lista de atajos: cada entrada tiene manejador.
- E2E (`FREYALAB_USER_DATA` aislado):
  1. Seleccionar K1:K200 con Mayús+clic, teclear «ok», Intro → las 200 celdas dicen «ok»; ⌘Z las devuelve.
  2. Una celda, teclear «x» → editor abierto con «x»; Intro guarda.
  3. La pista aparece con un rango y desaparece con una celda.
  4. ⌘D en un rango de 3 columnas × 50 filas con un filtro activo → solo cambian las visibles.
  5. Rellenar serie desde «001» con incremento 1 en 120 filas → «001»…«120».
  6. Ayuda → Atajos de teclado → buscar «rellenar» muestra las tres acciones.
- No etiquetes estas pruebas como `@package-smoke`.

## 10. Entrega
PR en borrador con capturas a 1280×720, en claro y oscuro: la pista con un rango seleccionado, el diálogo «Escribir en 200 celdas» y el de «Rellenar serie…». Claude revisa la UX antes de que el propietario lo fusione.


## Al empezar
Primer commit: copia este texto, sin cambios, a `docs/stories/historia-rel1-relleno-rapido-diseno-para-codex.md`.

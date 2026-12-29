# Edición con menús

Estas funciones se incorporan después de v0.1.0-alpha.1. No cambian los binarios de esa versión.

## Markdown

La vista previa y las exportaciones HTML, PDF y Word admiten `<br>`, `<kbd>`, `<mark>`, `<sub>`, `<sup>`, `<ins>` y `<u>`, sin atributos. `<mark>` resalta y `<u>` subraya en FreyaLab; GitHub conserva su texto sin esos formatos. Una etiqueta sin cerrar o mal anidada conserva el texto sin aplicar formato. Las etiquetas escritas dentro de código se muestran literalmente. No se admite HTML arbitrario.

Las imágenes `<img>` admiten `src`, `alt`, `title`, `width` y `height`; las dimensiones son enteros de 1 a 4096. Usan las mismas rutas locales, límites y avisos que `![](imagen.png)`; no cargan imágenes remotas. Los demás atributos se ignoran.

Las citas cuyo primer renglón es `[!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]` o `[!CAUTION]` se muestran con icono, título y borde de color. El título sigue `lang` del documento, como los rótulos de informes; una variante desconocida permanece como cita normal. En Word conservan el título en negrita dentro de la cita.

Un párrafo que contiene solo `$$…$$` es una fórmula de bloque centrada, también en una sola línea. Dentro de una frase la fórmula continúa en línea. `~texto~` y `~~texto~~` indican tachado, también en Word; para subíndices usa `<sub>texto</sub>`. Mostrar y exportar no reescribe el archivo Markdown.

En **Editar** o **Dividido**, los menús **Formato** e **Insertar**, entre Edición y Ver, permiten escribir sin memorizar las marcas de Markdown. La barra conserva sus posiciones y el menú contextual del editor ofrece ambos grupos. El selector de bloque llega de **Párrafo** a **Título 6**. Los formatos en línea actúan sobre la selección o la palabra del cursor; recortan espacios exteriores y se aplican por segmento de línea. Repetirlos los quita. Los títulos, listas y citas actúan sobre las líneas; una selección que cruza una valla de código permanece intacta.

| Menú Formato | Atajo macOS | Windows/Linux |
| --- | --- | --- |
| Párrafo; Títulos 1–6 | ⌘⌥0; ⌘⌥1…6 | Ctrl+Alt+0; Ctrl+Alt+1…6 |
| Negrita; Cursiva; Subrayado | ⌘B; ⌘I; ⌘U | Ctrl+B; Ctrl+I; Ctrl+U |
| Tachado; Resaltado; Código | ⌘⇧X; ⌘⇧H; ⌘E | Ctrl+Mayús+X; Ctrl+Mayús+H; Ctrl+E |
| Subíndice; Superíndice; Tecla | Sin atajo | Sin atajo |
| Lista numerada; viñetas; tareas | ⌘⌥7; ⌘⌥8; ⌘⌥9 | Ctrl+Alt+7; Ctrl+Alt+8; Ctrl+Alt+9 |
| Cita | ⌘⇧B | Ctrl+Mayús+B |

| Menú Insertar | Atajo macOS | Windows/Linux |
| --- | --- | --- |
| Salto de línea; Separador | Sin atajo | Sin atajo |
| Enlace; Imagen…; Tabla; Nota al pie | ⌘K; ⌘⇧I; ⌘⌥T; ⌘⌥F | Ctrl+K; Ctrl+Mayús+I; Ctrl+Alt+T; Ctrl+Alt+F |
| Aviso (Nota, Consejo, Importante, Advertencia, Precaución); Sección desplegable | Sin atajo | Sin atajo |
| Bloque de código; Fórmula; Diagrama Mermaid | ⌘⌥C para código | Ctrl+Alt+C para código |
| Índice; Lista de definiciones; Emoji…; Fecha de hoy; Fecha y hora | Sin atajo | Sin atajo |

**Insertar** de la barra ofrece las mismas entradas y agrupación que el menú, con lenguaje para el bloque de código: `text`, `bash`, `python`, `javascript`, `typescript`, `json`, `yaml`, `sql` o `go`. **Tarea**, **Tabla** y **Mermaid** conservan su acceso rápido. La nota al pie elige el siguiente número libre y deja el cursor en su definición al final. **Imagen…** comparte el selector y las validaciones de imágenes locales con la reparación de una imagen; conserva los bytes, escribe bajo la carpeta `.assets` y deja el cursor en el texto alternativo. Un documento sin guardar debe guardarse primero. **Emoji…** solo aparece cuando el sistema admite su panel.

Tab, Enter y las flechas de menú permiten alcanzar las acciones. Ayuda → Atajos de teclado incluye **Markdown**. Todas las etiquetas de atajo se derivan del mismo catálogo. CodeMirror atiende las teclas de formato; Electron las muestra sin registrarlas por duplicado. Así Ctrl+Alt no captura AltGr fuera del editor. ⌘/Ctrl+K sigue siendo la paleta CSV y ⌘/Ctrl+B, el explorador fuera del editor Markdown. ⌘/Ctrl+D y ⌘/Ctrl+Mayús+U conservan la selección múltiple y rehacer selección; ⌘/Ctrl+U subraya en Markdown. ⌘/Ctrl+Intro se reserva a salto de página de la historia PDF-1.

Cada acción devuelve el foco al editor y se deshace en un paso. La composición de texto en curso no se interrumpe. No hay cambios en el renderizador ni reconstrucción del menú por cada movimiento del cursor.

La vista previa oculta la barra. Los documentos de solo lectura desactivan todos sus controles. Se conservan los saltos CRLF o LF del documento Markdown.

**Edición avanzada Markdown.** Alt+clic añade un cursor y Ctrl/⌘+D selecciona la siguiente coincidencia. Escribir afecta a las selecciones y se deshace en un paso. La barra sigue la selección principal y aplica el formato solamente a ella; las secundarias conservan sus posiciones. Se mantienen al cambiar de pestaña o pasar por la vista previa.

Las flechas de los encabezados permiten plegar secciones sin cambiar el texto ni el estado de guardado. Con el cursor en el encabezado, usa Ctrl+Mayús+[ / Ctrl+Mayús+] en Windows/Linux, o ⌘+Alt+[ / ⌘+Alt+] en macOS para plegar/desplegar. El widget indica «Sección plegada» y el editor anuncia las líneas afectadas. Intro continúa listas, tareas y citas; en un elemento vacío sale de la lista. Retroceso elimina el marcador vacío. CSV-texto y texto plano mantienen su comportamiento propio.

## Modo lectura

**Ver → Modo lectura** bloquea los cambios del documento activo sin convertirlo en una muestra. La marca del menú sigue a cada pestaña; ⌘/Ctrl+Mayús+R alterna el modo lectura. En Markdown y Mermaid muestra la vista previa a todo el ancho; al salir se recupera la vista de edición anterior.

El aviso **Modo lectura. Los cambios están bloqueados.** incluye **Editar** para desbloquear el documento. Mientras está activo, puedes buscar, seleccionar y copiar, analizar un CSV, exportar o usar **Guardar como**. **Guardar** solo está disponible si ya había cambios pendientes antes de activar el modo. Los documentos que ya eran de solo lectura conservan su restricción y no ofrecen **Editar**.

En **Ajustes → Archivos**, **Al abrir un archivo desde fuera de FreyaLab** permite elegir **Editar** o **Leer**. Solo afecta a la apertura desde el sistema; **Abrir…**, recientes, explorador, proyectos, arrastrar archivos y recuperación conservan la apertura editable.

## Vista rápida del explorador

**Espacio**, **Ver → Vista rápida** o **Vista rápida** en el menú contextual muestran el archivo seleccionado en una única pestaña transitoria, con ojo, nombre en cursiva y nombre accesible «Vista rápida: archivo». Markdown y Mermaid usan la vista previa; texto usa el editor bloqueado y CSV/TSV, la tabla. Permite buscar, seleccionar, copiar, exportar y analizar sin modificar el original. La vista rápida no añade recientes ni recuperación, y se cierra sin pregunta.

El explorador tiene una sola parada de Tab. **↑/↓** recorren los archivos y actualizan la vista rápida visible; al repetir esperan 150 ms y descartan respuestas antiguas. **→/←** despliegan o pliegan carpetas, y **←** desde un hijo vuelve a su carpeta. **Inicio/Fin** van al primer o último elemento. **Espacio** también pliega una carpeta y vuelve a cerrar la vista del mismo archivo; **Esc** cierra la vista rápida y conserva el foco en el archivo. El mismo recorrido funciona con el filtro y los resultados. Las teclas se muestran en **Ayuda → Atajos de teclado → Explorador**.

**Editar** en la franja de lectura, **Intro** en el explorador o doble clic en la pestaña convierten la vista en una pestaña editable, con la misma identidad, contenido y posición. **Analizar** un CSV la fija y mantiene el modo lectura. Si el archivo ya estaba abierto, se activa esa pestaña con su borrador y bloqueo actuales. Un fallo de lectura se explica dentro de la pestaña y permite continuar con las flechas.

El clic normal sigue abriendo para editar. Mientras la vista rápida es la pestaña visible, un clic muestra allí el archivo y un doble clic lo abre para editar. El menú contextual ofrece **Vista rápida (Espacio)** y **Abrir para editar (Intro)** antes de las acciones CSV existentes. **Ver → Vista rápida** necesita un archivo seleccionado; no asigna Espacio como acelerador global.

## Exportación PDF

**Archivo → Exportar → Documento PDF** y el botón **Exportar** crean una copia del contenido actual de Markdown, Mermaid o texto plano, también en modo lectura y con cambios sin guardar. Exportar no guarda ni modifica el original. Texto plano ofrece solo PDF: conserva sus espacios y líneas con letra monoespaciada, y ajusta las líneas largas.

El PDF y el HTML autónomo usan el `title` y el `lang` del encabezado YAML. Sin título, Markdown usa su primer título de nivel 1; después se usa el nombre del archivo sin extensión. Los PDF incluyen marcadores y etiquetas semánticas. Las imágenes y los diagramas altos se ajustan a la página; las tablas de nueve columnas o más usan un tamaño compacto al imprimir el HTML o generar el PDF. La vista previa mantiene su tamaño habitual.

El diálogo **Imprimir** y la inserción de saltos de página pertenecen al segundo corte de PDF-1 y todavía no están disponibles.

## Barra de estado del editor de texto

Markdown, texto plano, Mermaid y CSV en modo Texto muestran la línea física y columna visible del cursor, la extensión de la selección y la sangría de Ajustes. En una selección, un salto CRLF cuenta como un carácter y una letra combinada o emoji se cuenta como una unidad visual.

El selector de fin de línea muestra LF, CRLF, CR o Mixtos según el documento. Elegir LF o CRLF convierte los saltos del borrador en un paso reversible y devuelve el foco al editor. Esto incluye saltos dentro de campos entrecomillados si el documento es CSV Texto. El archivo cambia al pulsar Guardar. En un documento sin saltos, la elección se usa para el próximo salto que escribas.

## CSV y TSV

Selecciona una fila pulsando su número. Ctrl/⌘ o Mayús añade o retira filas individuales; Mayús no selecciona un rango. Las casillas de encabezado seleccionan columnas.

En **Operaciones**:

- **Quitar espacios al inicio y final**, **Convertir a mayúsculas** y **Convertir a minúsculas**: actúan sobre las filas seleccionadas y las columnas marcadas. Sin columnas marcadas, actúan sobre todas las columnas de esas filas. No modifican encabezados ni celdas ausentes de filas irregulares. Sin filas seleccionadas están desactivadas.
- **Duplicar filas seleccionadas**: coloca cada copia inmediatamente después de su original en el documento. Conserva sus valores y asigna un identificador propio a cada copia. La ordenación de la vista puede situarlas de otra manera.
- **Duplicar columna seleccionada**: requiere exactamente una columna marcada. Añade la copia a su derecha, con el sufijo «(copia)». Cambiar el número de columnas, incluido deshacer/rehacer, restablece los filtros por columna, el orden y las columnas seleccionadas. La búsqueda global se conserva.

Las operaciones actúan por identidad de fila, también con filtros u ordenación activos; no modifican otras filas. Cada operación se deshace en un paso. Guardar sigue siendo una acción independiente y conserva el orden del documento. Los ceros iniciales no se convierten a números.

Cambiar mayúsculas/minúsculas usa las reglas Unicode del motor JavaScript, independientes de la configuración regional; por ejemplo `ß` pasa a `SS`. Para recuperar exactamente el original usa **Deshacer**, porque convertir después a minúsculas no revierte todos los cambios. La codificación elegida se comprueba antes de guardar y puede rechazar caracteres que no pueda representar.

Al pegar un bloque tabular, sus filas siguen el orden de la vista mostrada, también con búsqueda, filtros y ordenación. Las filas ocultas no se modifican y el orden original del documento se conserva. El bloque debe caber en las filas visibles de la vista y en las columnas existentes; si no cabe o la tabla cambió desde que se mostró, se rechaza completo, sin cambios parciales. El pegado se deshace en un paso y se incluye en la recuperación local.

Al exportar, **Documento completo** incluye todas las filas y columnas en el orden original, aunque haya búsqueda, filtros, orden o columnas marcadas. **Filas filtradas** exporta todas las columnas de las filas que coinciden, en el orden mostrado. Solo **Selección** limita la exportación a las filas y columnas marcadas; sin columnas marcadas incluye todas las columnas de esas filas. Exportar no guarda ni descarta los cambios pendientes.

Las muestras de archivos grandes siguen siendo de solo lectura. Se mantienen los límites de edición y del historial; un cambio que excede el presupuesto de deshacer se rechaza antes de aplicarse.

## Rangos de celdas CSV

Pulsa una celda y arrastra para seleccionar un rectángulo. Mayús + clic extiende desde la primera celda; Mayús + flechas permite hacerlo por teclado. Las flechas mueven el foco; Inicio/Fin van al extremo de la fila, Ctrl/⌘ + Inicio/Fin al extremo de la tabla, y Re Pág/Av Pág desplazan una pantalla. Ctrl/⌘ + A selecciona la tabla de la vista actual. La selección puede cruzar páginas virtualizadas sin cargar todo el documento en la ventana. Al arrastrar junto al borde se desplaza la tabla.

El pie indica filas, columnas y número de celdas. Con dos o más celdas editables muestra «Escribe para rellenar» y los atajos de relleno, relleno hacia abajo y vaciado. La ayuda de atajos incluye una sección «Tabla CSV», con el mismo buscador que los comandos de menú. **Rango** y clic derecho ofrecen las mismas acciones. Mayús + F10 abre el menú desde el teclado; flechas, Inicio/Fin y Escape permiten recorrerlo y cerrarlo. Transformar documento puede abrirse mientras se carga otra página: abrir el asistente no modifica los datos. Las otras acciones del rango esperan a que termine la carga. Si la acción enfocada se deshabilita, el foco pasa a una disponible; Escape conserva el rango y devuelve el foco a la celda. La selección rectangular y la selección de filas son alcances distintos; elegir una fila o una columna termina el rectángulo. Las columnas marcadas para estadísticas se conservan al seleccionar/editar celdas, pero no restringen las operaciones del rectángulo.

| Acción | Acceso y comportamiento |
|---|---|
| Copiar | Ctrl/⌘ + C; TSV textual en el orden visible, sin encabezados |
| Cortar | Ctrl/⌘ + X; vista previa y confirmación; primero copia, después vacía; si falla la copia o se cancela antes del borrado no modifica datos |
| Pegar | Ctrl/⌘ + V o menú; vista previa. Desde una sola celda, el bloque se extiende a la derecha/abajo dentro de la vista; en un rectángulo mayor, las dimensiones deben coincidir exactamente |
| Rellenar | Ctrl/⌘ + Intro o menú; introduce texto, incluso con saltos de línea, para todas las celdas |
| Escribir sobre una selección | Dos o más celdas: empieza a escribir, revisa «Escribir en N celdas» y pulsa Intro; Escape cancela. Una celda: sustituye su contenido en el editor de celda. Espacio conserva su comportamiento. Mayús + Intro permite saltos de línea en el relleno. |
| Rellenar hacia abajo | Ctrl/⌘ + D o menú; copia la primera fila visible de cada columna a las demás filas visibles. Más de 10 000 celdas pide vista previa. Una sola fila no se modifica. |
| Rellenar serie… | Menú de rango o paleta; una columna y al menos dos filas. Inicio e incremento numéricos conservan decimales y ceros iniciales. Fechas AAAA-MM-DD por días o meses; si el día no existe, usa el último del mes. |
| Vaciar | Supr/Retroceso o menú; conserva filas/columnas y vacía solo el rectángulo |
| Limpiar / reemplazar | Quitar espacios, mayúsculas, minúsculas o reemplazo literal, con vista previa sobre el rango |

La vista previa muestra el recuento completo de cambios y hasta ocho ejemplos, abreviados a 256 caracteres; no aplica cambios. Cambiar los valores exige una vista previa nueva. **Cancelar preparación** interrumpe el cálculo en el proceso de datos y permite volver a preparar. Cancelar/Escape durante una vista previa la cierra y cancela su trabajo. Durante la aplicación solicita cancelación y espera el resultado real antes de cerrar: el cambio final es completo y, si ya se confirmó, se puede deshacer. En Cortar, cancelar mientras se copia impide el borrado posterior; la copia al portapapeles ya iniciada puede terminar. Si falla la copia, no se borra nada. Aplicar usa un solo paso de deshacer/rehacer y la recuperación CSV existente. No modifica el archivo guardado hasta pulsar Guardar. Después de aplicar o cambiar la revisión/consulta se elimina el rectángulo para evitar reutilizar coordenadas de otra vista.

Filtrar u ordenar no cambia el orden físico. El rango congela la consulta y la revisión de la vista; el motor resuelve sus filas antes de editar. Una revisión obsoleta, bloque irregular, dimensiones excedidas, valor mayor de 1 MiB o cambio superior a 20 MiB de historial se rechaza íntegramente. No añade filas/columnas al pegar automáticamente. Ceros iniciales, identificadores largos, Unicode, comillas y campos multilínea siguen siendo texto. No se evalúan fórmulas ni se alteran mediante apóstrofos automáticos.

**Copiar como Markdown** usa el rectángulo activo con encabezados. **Exportar → Selección** conserva sus columnas y orden visible en CSV/TSV; Documento completo y Filas filtradas mantienen sus alcances anteriores. Copiar filas marcadas sin rectángulo usa el orden original del documento. El portapapeles nativo admite hasta 8 MiB por copia/pegado; para más datos, exporta. Las muestras siguen siendo de solo lectura y no permiten exportar/copiar selecciones como si fueran archivos completos.

Esta entrega admite un rectángulo continuo a la vez. Las estadísticas por columna conservan su alcance explícito; no se convierten automáticamente en estadísticas del rectángulo. La paleta de comandos se describe abajo; rangos discontinuos y la ampliación de alcance de transformaciones quedan pendientes; dividir/combinar/mover se ofrecen en el diálogo Transformar documento, con los alcances documentados.

## Consulta avanzada CSV

**Consulta avanzada** abre un formulario de condiciones y criterios de orden. Añadir o cambiar campos no modifica la vista hasta pulsar **Aplicar consulta**. **Cancelar** o Escape descartan el borrador y devuelven el foco. Hay hasta 20 condiciones y 20 criterios; el panel se desplaza y los botones de aplicar/cancelar permanecen visibles.

- Texto: contiene, es igual, no es igual, empieza por y termina en. Por defecto no distingue mayúsculas; cada condición puede activarlo. La igualdad no quita espacios automáticamente.
- Vacíos: cadena vacía, espacios o campo ausente. «No está vacío» es su inverso.
- Números: mayor, mayor o igual, menor y menor o igual; usa punto decimal y admite exponentes. Compara con `decimal.js` conservando todos los dígitos, sin convertir el contenido ni perder ceros iniciales. Las celdas no numéricas no coinciden.
- Fechas: anterior, igual y posterior; solo AAAA-MM-DD válidas. No se adivina si `01/02/2026` es enero o febrero. Las fechas de celda con formato distinto no coinciden.
- Expresiones regulares: RE2 mediante `re2js`, sin referencias hacia atrás ni lookaround. Máximo 256 caracteres de patrón, 1,000 instrucciones compiladas y 65,536 caracteres por campo evaluado; exceder un límite rechaza la consulta, sin devolver silenciosamente un resultado incompleto.

Elige **Todas (Y)** o **Cualquier (O)** para combinar condiciones. La búsqueda global y los filtros de encabezado siguen aplicándose mediante Y. **Quitar filtros y orden** borra ambas búsquedas, condiciones y ordenaciones.

En **Orden por prioridad**, cada criterio elige columna, dirección y orden textual o **Numérico exacto**. Los no numéricos van al final en ambas direcciones. Los empates conservan el orden original del documento. También puedes usar Mayús + clic en un encabezado para añadir un criterio; un clic normal vuelve al orden de una sola columna. La casilla de la barra **Orden numérico** controla el orden simple y los criterios que añadas desde encabezados; en el formulario puedes elegir el tipo de cada criterio.

Ordenar y filtrar solo cambian la vista. Guardar conserva el orden original; exportar **Filas filtradas** respeta todos los criterios de orden. Pegado y selección mantienen la identidad de las filas mostradas, sin cambiar las ocultas. Cambiar la estructura de columnas, incluso al deshacer, restablece la consulta para no aplicarla sobre otra columna por accidente.

Una consulta inválida muestra un mensaje y conserva la última vista válida. La edición queda bloqueada hasta corregir/limpiar la consulta y cargar un resultado válido; **Reintentar consulta** permite repetirla. No se pierde el documento ni su historial. Las reglas no se guardan dentro del CSV. Las muestras siguen identificadas como parciales.

## Estadísticas por columna

El botón **Estadísticas** del CSV abre un panel de consulta con cuatro alcances:

- **Todas las columnas:** todas las filas del documento, incluidas las ocultas por búsqueda/filtros; excluye encabezados.
- **Columnas marcadas:** las columnas elegidas con sus casillas y todas las filas del documento.
- **Celdas del rango:** un único resumen del rectángulo seleccionado en la vista capturada, respetando sus filtros y orden. No incluye filas ocultas.
- **Rango por columnas:** un resumen independiente por cada columna de ese rectángulo, con las mismas filas capturadas.

En archivos parciales, el panel y cada resultado indican **Solo muestra / muestra limitada**: no son estadísticas globales. La selección de filas y columnas se fija al iniciar; la revisión y el alcance aparecen en el resultado. Cambiar la selección usada o editar datos descarta resultados y exige analizar de nuevo. Desplazar la grilla o cambiar el tema conserva un resultado válido. Si se pierde el rango o la vista queda inválida, Analizar se deshabilita sin ampliar silenciosamente el alcance.

Muestra celdas, vacíos, únicos, numéricos, suma, media, extremos, mediana, desviaciones poblacional (n) y muestral (n−1), ausentes, solo espacios y excluidos. La desviación muestral requiere dos números; para una columna constante la poblacional es cero. **—** indica datos insuficientes o no representables. La ayuda «Cómo interpretar los resultados» mantiene las aclaraciones fuera de la barra. La primera columna permanece visible al desplazar horizontalmente el resumen; el espacio del resultado del rango permanece estable para editar celdas con doble clic.

Vacíos incluye campos ausentes o con espacios; únicos compara texto exacto y agrupa un campo ausente con la cadena vacía, como el resumen anterior. Ausentes y Solo espacios son subconjuntos de Vacíos. Excluidos cuenta textos no numéricos y enteros fuera del rango numérico seguro. Los valores admiten punto decimal/notación exponencial; se conservan como texto y no se redondean identificadores grandes dentro del CSV. Los cálculos son aproximados, compartidos con el perfil de columna; no aritmética decimal exacta. Analizar incluye datos pendientes y no cambia datos, guardado, recuperación ni historial.

**Cancelar análisis** interrumpe la recogida entre bloques, descarta resultados y evita iniciar la siguiente columna. Los cálculos síncronos de la biblioteca pueden terminar antes de descartarse. Escape cierra y devuelve el foco al botón. Las consultas antiguas del pie siguen funcionando y no cancelan la petición del panel.

Límites: 100 resultados por consulta visual; Celdas del rango puede resumir más de 100 columnas en un solo resultado. Cada resumen admite hasta dos millones de celdas lógicas, incluidos campos ausentes: superar el límite se rechaza sin devolver totales parciales. El resumen no incorpora el límite de 100 000 valores distintos del explorador de frecuencias. Se mantienen los límites del editor y de sus muestras. Pivot y SQL se abren en Análisis.

## Siguientes entregas propuestas

Mover filas/columnas está incluido en la entrega de orden. Transponer tablas o selecciones permanece pendiente; los informes de estadísticas se abren como Markdown editable. No se presenta esta entrega como equivalente a todas las operaciones de Modern CSV. Referencia funcional: [Modern CSV](https://www.moderncsv.com/).


## Explorar columnas CSV

Abre **Estadísticas → Explorar una columna: frecuencias, calidad y distribución**. Elige columna y alcance (documento completo o vista filtrada) y pulsa **Explorar columna**. Los encabezados repetidos se distinguen por número. «Volver a estadísticas generales» recupera el panel anterior; cerrar/cambiar de documento cancela la exploración.

- **Perfil:** conteos, calidad, ceros iniciales, longitudes, suma/media/mediana/extremos y desviación poblacional (divisor n) o muestral (n−1, requiere al menos dos números).
- **Frecuencias:** 50 valores por página, recuento, porcentaje sobre las filas analizadas y primera fila original sin encabezado. Los empates mantienen orden de primera aparición original. «Solo valores repetidos» limita la lista, sin cambiar los totales del perfil. Un grupo repetido tiene más de una fila; «repeticiones adicionales» excluye una fila de cada grupo.
- **Distribución:** intervalos numéricos de igual amplitud; incluye el límite inferior y excluye el superior, salvo el último, que incluye el máximo. Una columna constante tiene un intervalo. Cambiar el número de intervalos exige volver a explorar.
- **Correlación:** elige la segunda columna y vuelve a explorar. Pearson usa pares numéricos de la misma fila; muestra cuántos se excluyeron. Menos de dos pares, columnas constantes o resultados no representables muestran «—» con explicación.

Las operaciones no cambian celdas, filtros, orden, historial ni archivo. Los datos pendientes de guardar sí se incluyen. Cambiar datos/filtros/opciones borra el resultado anterior; el desplazamiento de la tabla lo conserva. Una muestra siempre se identifica, incluso al elegir todo su contenido.

Límites: 100 000 valores distintos por exploración; superar ese límite devuelve un error completo y pide filtrar, sin presentar resultados parciales como totales. Las frecuencias comparan el texto completo exacto y distinguen mayúsculas, espacios y ceros. Las vistas previas de valores largos muestran solo las primeras 256 unidades UTF-16, indicadas explícitamente. Vacíos incluye campos vacíos, ausentes o solo espacios; cero no es vacío. La lista de faltantes muestra hasta 20 números de fila original. Las longitudes se miden en unidades UTF-16 del texto sin recortar.

Los cálculos numéricos son aproximados, con punto decimal. Se excluyen texto, fechas y enteros fuera del rango numérico seguro; el perfil muestra las exclusiones y posibles ceros iniciales. Nada se convierte al guardar. Cancelar detiene la recogida entre bloques y descarta resultados tardíos; los cálculos matemáticos síncronos terminan antes de descartarse. Esta exploración no añade gráficos; SQL y tablas dinámicas tienen un panel independiente descrito abajo. Los informes de estos análisis se abren como Markdown editable; explorar frecuencias por claves compuestas queda pendiente.


## Análisis SQL, agrupaciones, tablas dinámicas y cruces

Desde un CSV/TSV, **Análisis** abre DuckDB local de solo lectura. Funciona sin DuckDB instalado ni conexión a Internet. Elige **Asistentes** para agrupar, pivotar o cruzar; prepara SQL visible y pulsa **Ejecutar consulta** (Ctrl/⌘ + Enter). Preparar no ejecuta ni modifica el archivo. Escape cierra el panel y devuelve el foco. Estadísticas y Análisis comparten el espacio contextual.

- **Agrupar:** selecciona una columna y contar, sumar o promediar. Para números eliges columna y 0–12 decimales explícitos; valores no convertibles se omiten y el asistente de agrupación cuenta las omisiones. La conversión puede redondear a esos decimales; AVG usa aritmética aproximada de DuckDB. No cambia el CSV.
- **Tabla dinámica:** columna de filas, columna de categorías y hasta 20 categorías escritas, una por línea. Las demás categorías no aparecen. Elige contar/sumar/promediar. No se infieren categorías ni tipos.
- **Cruzar:** en «Archivos y nombres para SQL», marca hasta tres CSV adicionales abiertos. Elige archivo y claves, y conservar filas sin coincidencia (LEFT) o solo coincidencias (INNER). Las claves se comparan como texto exacto; las vacías/ausentes no coinciden. Repetidas pueden multiplicar filas.
- **SQL directo:** la tabla principal se llama `datos`; las adicionales, `tabla_2` a `tabla_4`, en orden de selección. Consulta el mapa de columnas: encabezados vacíos, repetidos o de más de 128 unidades UTF-16 reciben nombres SQL inequívocos. Los encabezados originales siguen intactos. Se acepta una sola consulta que pueda usarse como relación, incluidas CTE y PIVOT; no comandos de escritura, configuración ni extensiones.

Para documentos editables analiza todos los registros, incluidos cambios pendientes, sin aplicar los filtros ni la ordenación de la tabla. Todas las columnas entran como texto; `00123`, identificadores largos, fechas y fórmulas siguen siendo texto. Campo ausente es NULL, celda vacía es `''`. Los resultados muestran tipo SQL y valores exactos convertidos por DuckDB a texto; no se redondean BIGINT/DECIMAL mediante JavaScript.

Si el editor muestra una **muestra**, Análisis vuelve a leer el archivo completo en segundo plano, con la codificación/delimitador/encabezados elegidos. Verifica estructura y cambios externos; ante error no entrega un resultado parcial como completo. El editor sigue mostrando su muestra de 200 registros y no se habilita el guardado. Los resultados identifican cada fuente, revisión, filas completas y lectura desde disco.

Límites iniciales: hasta cuatro fuentes; 256 MiB físicos y de texto decodificado por fuente; dos millones de filas, 200 columnas y registros de 1 MiB; ocho millones de celdas entre todas las fuentes. Se rechazan límites o estructura incompatibles, sin truncar la fuente. Resultado: primeras 10 000 filas, hasta 200 columnas y 8 MiB de texto; páginas de 100. La marca «Vista parcial del resultado» se refiere solo al resultado conservado. Añade ORDER BY si necesitas un orden reproducible.

Cancelar o cerrar destruye el proceso de consulta; el límite de tiempo es de dos minutos. Una edición/cambio de fuentes invalida los resultados; hay que volver a ejecutar. El borrador SQL y las fuentes elegidas se conservan durante la sesión al cerrar/reabrir el panel, sin guardarse como archivo. Una fuente cerrada exige revisar la selección; no se sustituye por otro archivo.

No hay acceso SQL a archivos arbitrarios, red ni extensiones. Si la app se inicia con `--no-sandbox`, SQL se rechaza; no desactives las protecciones para usarlo. DuckDB se ejecuta en WebAssembly en una ventana Chromium aislada, sin Node ni el puente de FreyaLab. Se limita su gestor de memoria a 384 MB; esto **no** limita la RAM total de Electron. No hay análisis de GB. Los resultados SQL pueden abrirse como informes Markdown editables, descritos abajo; exportación directa CSV/JSON del resultado pendiente. [Arquitectura, mediciones y comprobaciones](evidence/duckdb-wasm-2026-10-21.md).


## Gráficos CSV

La entrega de desarrollo añade **Gráficos** junto a Análisis/Estadísticas. Incluye histogramas, barras, líneas, dispersión, mapa de calor y cajas con selectores, tabla accesible y exportación. DW-01 añade nombres reales en ejes, elección de cálculo y documento completo/vista filtrada, con ayuda y tratamiento numérico explícito; empieza contando sin convertir códigos. Consulta [métodos, alcance y límites](CHARTS.md); no se presenta como función publicada en alpha.1.


## Transformar el documento CSV

**Operaciones → Transformar documento…**, menú contextual del rango o Ctrl/⌘ + Mayús + T desde la tabla. Divide/combina columnas conservando originales, elimina duplicados por claves compuestas, normaliza Unicode/encabezados, mueve filas/columnas y fija el orden de la vista en el documento. Los movimientos usan destinos originales; tras aplicar limpian filtros/orden de vista. Guardar sigue siendo independiente. [Alcance completo, vista previa, cancelación, límites y deshacer](TRANSFORMS.md). Entrega de desarrollo; no función publicada en alpha.1.

### Cómo escribir fórmulas

Abre **Añadir columna calculada…** desde **Filas y columnas** o desde la paleta CSV con **Ctrl/⌘ + K**. Para insertar el resultado junto a una columna concreta, abre el menú de su encabezado con clic derecho o **Mayús + F10** y elige **Calcular columna a la derecha**.

- Usa los nombres que aparecen en **Columnas**. La lista inserta los nombres entre comillas dobles. Escribe `"Precio unitario"` si contiene espacios y duplica cualquier comilla interna, como en `"Precio ""lista"""`. Usa comillas simples para texto literal, como `'Mayorista'`.
- En **Cómo leer**, elige **Número** y sus decimales para operar con cantidades o **Fecha AAAA-MM-DD** para fechas ISO. La lectura de fechas ignora el espacio exterior sin modificar el dato original. Usa **Texto** para nombres y códigos con ceros iniciales. Los ejemplos eligen columnas según su perfil y ajustan la lectura para esa fórmula.
- Usa `+`, `-`, `*` y `/` para operaciones aritméticas, `=`, `<>`, `<` y `>` para comparar, `||` para unir texto y paréntesis para indicar qué se calcula primero. **Funciones disponibles** agrupa las funciones permitidas.

| Para calcular | Fórmula de ejemplo |
| --- | --- |
| Importe | `"Precio unitario" * "Cantidad"` |
| Porcentaje y redondeo | `round("Parte" / "Total" * 100, 2)` |
| Año o mes | `year("Fecha")` o `month("Fecha")` |
| Nombre completo | `"Nombre" \|\| ' ' \|\| "Apellido"` |
| Categoría | `if("Cantidad" > 10, 'Mayorista', 'Minorista')` |
| Valor para una celda vacía leída como Número | `coalesce("Importe", 0)` |

La fórmula se evalúa por fila con expresiones de DuckDB. Los agregados, las ventanas y las referencias a otras tablas se rechazan porque requieren datos de fuera de la fila. También se rechazan subconsultas y funciones de acceso a archivos. En **Vista previa**, «(vacío)» representa una celda presente sin texto y «(sin campo)» indica que el registro termina antes de esa columna. **Aplicar** añade los resultados como valores y **Guardar** escribe el CSV.

## Informes de estadísticas en Markdown

Después de completar **Analizar** o **Explorar columna**, **Abrir informe Markdown** crea una pestaña editable y sin guardar. Reutiliza el guardado, la recuperación local y las exportaciones PDF/HTML de documentos; no guarda, ordena ni transforma el CSV. En estadísticas generales incluye todos los resultados completados; en el explorador incluye la vista actual (perfil, frecuencias, distribución o Pearson). Una consulta incompleta, cancelada o invalidada no permite crear el informe.

Cada informe conserva el nombre de archivo (sin ruta privada), revisión de la sesión, alcance, fecha UTC y presencia de cambios sin guardar al iniciar. Para rangos/vistas filtradas guarda también búsqueda, condiciones y orden capturados, sin los controles de paginación. Es una fotografía estática: los cambios posteriores no recalculan el documento. Las cifras se escriben sin el redondeo visual del panel, aunque los cálculos siguen siendo aproximados.

**Frecuencias** incluye únicamente la página cargada (hasta 50 valores). Advierte **VISTA PARCIAL** si faltan páginas o se abreviaron textos; identifica los valores recortados a 256 unidades UTF-16, su longitud mostrada y primera fila original. Una lista completa se refiere solo al alcance analizado. Los ejemplos de filas con vacíos se limitan a los primeros 20. Los textos se representan como cadenas JSON en código literal para preservar controles, comillas, ceros iniciales y evitar enlaces automáticos o HTML activo.

Los informes de muestras llevan **MUESTRA LIMITADA** y pueden guardarse/exportarse como documentos independientes. Esto no habilita guardar/exportar el CSV parcial ni atribuye resultados al archivo completo. El límite del editor Markdown es 10 MiB; un informe mayor pide reducir el alcance antes de crear la pestaña. Los cambios del informe deben guardarse con un nombre propio; no se escribe sobre el CSV.

## Informes de resultados SQL en Markdown

Después de **Ejecutar consulta**, **Abrir informe Markdown** reúne todas las páginas conservadas del resultado (no solo la página visible) y crea un documento independiente sin guardar. Incluye consulta ejecutada, fecha UTC de finalización, versión DuckDB, fuentes por nombre/revisión/filas/origen y tipos de columnas. Reutiliza edición, recuperación, Guardar y exportaciones HTML/PDF de Markdown. No escribe sobre el CSV ni ejecuta de nuevo la consulta.

Los resultados limitados llevan **RESULTADO PARCIAL** dentro del documento: incluye las primeras 10 000 filas conservadas, no todas las filas que la consulta podría devolver. Una fuente que se abrió como muestra puede analizarse completa; el informe distingue ese origen desde disco de un resultado SQL limitado. Un resultado sin filas se documenta expresamente.

NULL sin comillas representa un nulo SQL. Los otros valores aparecen entre comillas y con escapes JSON: `""` es texto vacío y `"NULL"` es texto. Se conservan orden, encabezados repetidos por posición, ceros iniciales, identificadores largos, Unicode y campos multilínea. Los datos se muestran literalmente, sin activar enlaces, imágenes, fórmulas ni HTML presentes en celdas o encabezados.

Durante la preparación se muestra el recuento de filas y se puede **Cancelar informe**; cerrar el panel también descarta la preparación. Cada página valida que las fuentes sigan abiertas y con la misma revisión, y comprueba tamaño/fecha de las fuentes leídas desde disco. Si el resultado ya no existe o una fuente cambia, se pide repetir el análisis y no se crea un documento parcial. La generación final del texto es síncrona y acotada por el resultado SQL; cancelar interrumpe entre páginas. El límite de edición Markdown sigue siendo 10 MiB: un informe mayor pide reducir la consulta antes de crear una pestaña. No se amplían los límites de DuckDB ni del editor CSV.

## Buscar y reemplazar en CSV

**Ctrl/⌘ + F** enfoca la búsqueda global y selecciona el texto para cambiarlo. La búsqueda no distingue mayúsculas y filtra filas; las celdas que contienen el texto se marcan con fondo y subrayado en claro/oscuro. Se resalta la celda completa, no posiciones de caracteres. Las marcas corresponden a la última búsqueda aplicada correctamente, también mientras se prepara otra página o si una consulta posterior falla. Limpiar la búsqueda elimina las marcas. Los filtros por columna y las condiciones avanzadas conservan su interfaz y no se resaltan en esta entrega.

**Reemplazar** o **Ctrl/⌘ + Mayús + F** abre el formulario y enfoca Buscar; toma el texto de la búsqueda como valor inicial si el borrador está vacío. El reemplazo es literal y distingue mayúsculas. Actúa en el **documento completo, incluidas filas ocultas** por filtros/búsqueda; una sola columna marcada limita el alcance a ella, y sin una sola columna marcada abarca todas. No cambia encabezados. El formulario indica este alcance antes de preparar el cambio.

**Vista previa del reemplazo** abre el diálogo compartido de rangos: calcula cuántas celdas cambiarán y hasta ocho ejemplos, abreviados a 256 caracteres. Solo **Aplicar cambio** modifica datos; Cancelar/Escape conserva el documento y devuelve el foco al formulario. Editar Buscar/Reemplazar dentro del diálogo invalida la preparación y pide una nueva vista previa. El cambio completo se deshace en un paso y usa la recuperación existente. Guardar sigue siendo independiente.

Para reemplazar únicamente dentro de la vista o de una selección, usa **Rango → Reemplazar en el rango…**, cuyo alcance se mantiene separado. Las muestras permanecen de solo lectura. Estos atajos no interceptan los editores CodeMirror de SQL, Markdown o Mermaid ni los diálogos; cada editor conserva su búsqueda propia. Los textos encontrados se muestran como texto, sin interpretar HTML, enlaces ni fórmulas CSV. No hay motor nuevo, IPC ni cambios de formato/guardado.

## Paleta de comandos CSV

**Comandos**, junto a Operaciones, o **Ctrl/⌘ + K** desde el espacio CSV abre un diálogo de búsqueda. Escribe palabras sin necesidad de acentos: busca en nombre y descripción (por ejemplo, «mayusculas rango», «mover filas», «tabla dinamica» o «filtrar fecha»). Los editores CodeMirror y los diálogos conservan sus propios atajos.

Incluye búsqueda/reemplazo, filtros/orden de vista, análisis SQL/asistentes, estadísticas/exploración, gráficos, el asistente Transformar, filas/columnas, limpieza de filas marcadas, rangos, copiar Markdown y deshacer/rehacer. Los comandos de análisis abren o cierran los paneles existentes. Transformar abre el asistente: la operación específica se elige dentro y conserva su vista previa. No añade motores ni funciones distintas de las ofrecidas por los botones.

**↑/↓** recorre los comandos habilitados; Home/End recorre extremos cuando un comando tiene el foco. Enter en el buscador ejecuta el primer resultado habilitado; desde un botón ejecuta ese comando. Tab usa el recorrido nativo del diálogo. Escape o × cierra y devuelve el foco al control de origen, o a Comandos si el origen ya no existe. Buscar sin resultados o con todos deshabilitados no ejecuta nada.

La selección se conserva al abrir/buscar/cerrar la paleta. Las operaciones de filas necesitan marcas por número; las de columna necesitan exactamente una columna marcada cuando lo indica el comando; las de rango necesitan un rectángulo. La paleta muestra el contexto actual y mantiene visibles las acciones deshabilitadas con su descripción. Las muestras bloquean edición y copia tabular, como el motor; Análisis/Estadísticas/Gráficos conservan sus propios alcances. Cargar otra página deshabilita temporalmente las acciones del rango y devuelve el foco al buscador si el comando enfocado deja de estar disponible; Transformar no depende de esa carga.

Paleta, botones, menú del rango y atajos usan el mismo registro/funciones, permisos contextuales, vista previa, historial y recuperación. Abrir o buscar comandos no modifica documentos. No se añaden accesos a archivos, IPC, dependencias, comandos CLI ni publicación de versión.

## Menús contextuales de filas y columnas

Clic derecho sobre un **número de fila** abre Acciones de filas; sobre un **encabezado de columna** abre Acciones de columnas. También puedes enfocar el número de fila, la casilla de columna o su botón de orden y pulsar **Mayús + F10**. Los campos de filtro/edición de encabezado conservan su interacción de texto; no se interceptan con estos menús.

Al abrir dentro de filas/columnas ya marcadas, conserva la selección múltiple. Fuera de ella, marca solo la fila/columna indicada. Los rectángulos de celdas se desactivan al cambiar a un menú estructural; el clic derecho de celdas conserva su menú de rango. La cabecera del menú indica el número de filas y columnas marcadas. Las limpiezas de filas respetan las columnas marcadas, o todas si no se marcó ninguna.

- **Insertar fila arriba/abajo:** necesita exactamente una fila marcada. Inserta antes/después de su identidad en el orden del documento, también con filtro u orden de vista; una fila nueva vacía puede quedar oculta por el filtro activo. No modifica la fila original. El botón + Fila conserva su comportamiento anterior (tras la última marca o al final).
- **Insertar columna a izquierda/derecha:** necesita una columna marcada y conserva las celdas existentes. Al cambiar la cantidad de columnas se restablecen los filtros por columna y el orden, como en las operaciones existentes.
- **Duplicar/eliminar/limpiar:** reutiliza las operaciones de filas/columnas marcadas, con su historial. Transformar abre el asistente existente con la selección, sin ejecutar una transformación. Copiar Markdown usa el alcance indicado por la selección actual.
- **Orden ascendente/descendente (vista):** necesita una columna marcada y usa el tipo elegido por Orden numérico. Sustituye los criterios de orden por ese criterio; Guardar conserva el orden del documento. Las muestras permiten ordenar su vista, sin habilitar edición o exportación.

Las inserciones relativas se ofrecen también en Comandos, con el mismo bloqueo contextual. Cada cambio de datos se deshace en un paso y conserva el formato/recuperación existentes. Abrir/cerrar el menú o cambiar marcas no cambia datos. Escape devuelve foco al origen; si desapareció al desplazarse la tabla, vuelve a Comandos. Flechas/Home/End recorren opciones habilitadas. Las muestras y las consultas inválidas conservan sus bloqueos; las solicitudes que indiquen antes y después a la vez se rechazan.

## Mermaid: errores

Si la definición tiene un problema, el aviso explica en español qué revisar y qué probar. Muestra la línea y, cuando Mermaid la proporciona, la columna. Si el analizador señala más allá del final del texto, el aviso indica la última línea existente y omite una columna fuera de rango; **Ver detalle técnico** conserva el mensaje original y su numeración exacta. Comienza plegado y se abre con Enter al enfocarlo mediante Tab.

En archivos `.mmd` o `.mermaid`, el último dibujo válido permanece atenuado y marcado como **Mostrando la última versión válida**. Sus controles de zoom e interacción quedan deshabilitados mientras haya un error. SVG, PNG y PDF se bloquean con **Corrige el diagrama antes de exportar.**; nunca exportan ese dibujo anterior como si correspondiera al texto actual. Sin versión válida se muestra un ejemplo mínimo seleccionable y copiable con teclado. El código del usuario no se sustituye.

Dentro de Markdown, cada bloque inválido muestra la misma explicación y su ubicación se indica como **línea N del diagrama**, relativa al bloque. Los demás bloques siguen renderizándose. Los mensajes técnicos se insertan como texto, sin interpretar su HTML. El anuncio accesible contiene solo la explicación y cambia cuando cambia el diagnóstico; no repite el detalle técnico mientras se escribe. La actualización conserva el retardo de 150 ms y descarta resultados antiguos. Al corregir la definición, el aviso desaparece.

Mermaid 12.2.0 sustituye una definición excesiva por un SVG con un aviso en inglés. Para impedir que ese aviso se guarde en caché o se exporte como dibujo válido, se comprueba el límite configurado del motor antes de renderizar (actualmente 50 000 unidades UTF-16). Es una comprobación conservadora: cuenta también comentarios y frontmatter; no amplía el límite ni modifica la configuración de seguridad. Si se supera, la pista propone dividir el diagrama y conserva el texto del usuario.

Esta entrega cubre la parte de errores de UX-10 y F06. No añade plantillas, navegación a la línea, asistentes ni confirmaciones de exportación Markdown.

Una definición vacía se presenta como estado inicial neutro, sin color de error ni detalle técnico; conserva la explicación y el ejemplo para comenzar. Lo mismo se aplica a un bloque Mermaid vacío dentro de Markdown.

## Codificación de Markdown, texto y Mermaid

La barra de estado muestra la codificación y, cuando existe, la firma BOM. UTF-8 válido y los archivos con BOM de UTF-8 o UTF-16 LE/BE se abren directamente. Si el texto no es UTF-8 y carece de BOM, la vista propone Windows-1252 en solo lectura. Pulsa **Confirmar codificación…**, elige Windows-1252 o Latin-1 según el texto que esperas y pulsa **Reabrir con codificación…**. Puedes abrir el mismo diálogo desde la barra de estado. Reabrir conserva el archivo en disco y, si hay cambios pendientes, pide confirmación antes de reemplazar la edición.

**Guardar** conserva la codificación actual. En el diálogo, **Guardar con codificación…** escribe el documento en la codificación que elegiste. Las conversiones a UTF-16 incluyen BOM para que se detecte al abrir. Si el original tiene BOM, elige una codificación Unicode para conservarlo. Si algún carácter no se puede representar o el resultado supera 10 MiB, se rechaza el guardado antes de escribir. Los saltos de línea del texto guardado se conservan en una conversión de codificación.

Windows-1252 y Latin-1 pueden representar los mismos bytes con caracteres distintos. Confirma cómo leer el archivo la próxima vez que abras uno sin BOM cuando la detección no pueda resolverlo.

## Qué Markdown entiende FreyaLab

| Forma | FreyaLab (vista previa, HTML, PDF y Word) | GitHub |
| --- | --- | --- |
| Títulos, énfasis, listas, citas, código y enlaces | Sí | Sí |
| Tablas, tareas, tachado `~texto~`/`~~texto~~`, notas al pie | Sí | Sí |
| Fórmulas `$…$` y `$$…$$` | Sí | Sí |
| Nombres gemoji `:smile:` | Unicode local; desconocidos y `:octocat:` siguen literales | Sí; sus emojis propios pueden usar imágenes |
| `[TOC]` como párrafo | Primer marcador: índice en ese lugar; segunda marca literal; no duplica `toc: true` | No genera un índice con esta marca |
| `Término` seguido inmediatamente por `: Definición` | Lista de definiciones; término en negrita, definición de un párrafo con sangría | No |
| `==resaltado==` | Resaltado | No |
| `x^2^` | Superíndice, sin espacio interior junto a las marcas | No |
| `<sub>`, `<sup>`, `<mark>`, `<kbd>`, `<ins>`, `<u>`, `<br>`, `<img>` | Lista HTML restringida; sin eventos ni estilos del documento | Admite parte de este HTML; su filtrado puede diferir |
| Figuras/tablas numeradas, citas bibliográficas y YAML de reporte | Formato académico de FreyaLab | No aplica esas reglas académicas |
| `[[wiki]]`, abreviaturas y bloques `:::` | No se convierten | No son formas GFM generales |

Las formas nuevas no se interpretan dentro de código, fórmulas, destinos de enlaces, HTML ni YAML. El formato de la etiqueta Markdown de un enlace sí puede mostrarse. `a == b == c`, `a ^ b ^ c`, las notas `[^1]`, las horas y los nombres emoji desconocidos conservan su significado. El subíndice se escribe con `<sub>`; un solo `~` continúa siendo tachado.

El índice Word es el índice nativo de Pandoc y se coloca al principio, incluso cuando la marca `[TOC]` aparece en otra posición. Word puede actualizar sus campos al abrirlo. Una definición `[TOC]: dirección` es un enlace, no una orden de índice. Mostrar o exportar nunca reescribe el Markdown original.

Los nombres emoji provienen de github/gemoji, revisión `fadaeaf1f1a9be82b321316a6c5502e43138b2f6`, MIT. Sólo se incluyen alias y caracteres; el catálogo se carga cuando aparece un candidato y no se consulta la red.

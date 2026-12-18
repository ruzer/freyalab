# FreyaLab 0.1.0-alpha.5

## Qué archivo descargar

![Mac con chip Apple M1, M2, M3, M4 o M5: descarga el archivo que termina en mac-apple-silicon.dmg. Mac con procesador Intel: descarga el que termina en mac-intel.dmg. Para saberlo, abre el menú Apple y elige Acerca de este Mac.](https://github.com/ruzer/freyalab/raw/v0.1.0-alpha.5/docs/design/descarga-que-mac-tengo.svg)

| Tu Mac dice en «Acerca de este Mac» | Descarga |
|---|---|
| Chip: Apple M1, M2, M3, M4 o M5 | `…-mac-apple-silicon.dmg` |
| Procesador: Intel | `…-mac-intel.dmg` |
| Windows 11 | `…-win-x64.exe` |
| Ubuntu 24.04 | `…-linux-amd64.deb` o `…-linux-x86_64.AppImage` |

Descarga los archivos de esta versión en [GitHub Releases](https://github.com/ruzer/freyalab/releases/tag/v0.1.0-alpha.5).

## Cambios

Estas notas de preparación reúnen los cambios desde [FreyaLab v0.1.0-alpha.4](https://github.com/ruzer/freyalab/releases/tag/v0.1.0-alpha.4). Las comprobaciones de los paquetes de alpha.5 se recogerán en la evidencia final antes de publicar.

### Leer sin cambiar el documento por accidente

- **Ver → Modo lectura** bloquea los cambios solo en el documento activo. Markdown y Mermaid se muestran en vista previa; texto y CSV se pueden consultar sin editar. El botón **Editar** permite volver a trabajar en el documento.
- En modo lectura puedes buscar, seleccionar, copiar, exportar, imprimir y analizar un CSV. El bloqueo no convierte el archivo en una muestra ni cambia el alcance de sus análisis.
- En **Ajustes → Archivos**, **Al abrir un archivo desde fuera de FreyaLab** permite elegir **Leer** para los archivos que abres desde Finder, el Explorador o el gestor de archivos. **Editar** sigue siendo la opción inicial. **Abrir…**, recientes, proyectos y arrastrar archivos conservan la apertura editable; una recuperación pendiente también se abre para editar.

### Rellenar celdas y crear series

- Selecciona varias celdas de un CSV y empieza a escribir: se abre **Escribir en N celdas** para introducir el mismo valor en todas. **Intro** aplica y **Esc** cancela. Si seleccionas una sola celda, escribir inicia la sustitución de su contenido.
- **⌘/Ctrl + D · Rellenar hacia abajo** copia, en cada columna seleccionada, la primera fila visible a las siguientes filas visibles del rango. Necesita al menos dos filas; por encima de 10.000 celdas pide una vista previa.
- **Rellenar serie…**, en el menú del rango o la paleta de acciones, crea secuencias en una columna con al menos dos filas. Puedes elegir el inicio y el incremento para números o fechas **AAAA-MM-DD**. Conserva decimales y ceros iniciales, como `007`, `008`, `009`. Las fechas avanzan por días o meses; si un mes no tiene el día indicado, se usa su último día.
- La barra de estado muestra cuántas celdas seleccionaste, **Escribe para rellenar** y los atajos del rango. La separación entre el texto y los atajos mejora su lectura. **Ayuda → Atajos de teclado** añade la sección **Tabla CSV**.
- Estas operaciones respetan los filtros: solo cambian las filas visibles del rango y se pueden deshacer en un paso. Los cambios llegan al archivo al pulsar **Guardar**. En modo lectura, muestras o fuentes protegidas, las acciones de edición permanecen bloqueadas.

### Elegir la versión adecuada para tu Mac

- Los DMG ahora se llaman **FreyaLab-0.1.0-alpha.5-mac-apple-silicon.dmg** y **FreyaLab-0.1.0-alpha.5-mac-intel.dmg**. Al abrirlos, el volumen también indica **Apple silicon** o **Intel**. Usa la guía al principio de estas notas para elegir.
- **Acerca de → Arquitectura** distingue **Apple silicon (arm64)**, **Intel (x64)** e **Intel (x64) con Rosetta**. Rosetta permite ejecutar la versión Intel en un Mac con chip Apple; para ese Mac se recomienda la versión Apple silicon, que evita esa traducción y ofrece mejor rendimiento.
- Si abres la versión Intel con Rosetta, aparece un aviso con **Descargar la versión para Apple silicon**. El botón abre la página de esta versión en el navegador; la descarga y la instalación son manuales. **Ahora no** lo oculta hasta el siguiente arranque. Tras tres aplazamientos deja de aparecer; la recomendación sigue en **Acerca de**.

## Límites y comprobaciones pendientes

- Se mantienen los [límites de tamaño, edición y análisis de alpha.4](https://github.com/ruzer/freyalab/blob/v0.1.0-alpha.4/docs/releases/v0.1.0-alpha.4.md#límites). El modo lectura no elimina esos límites ni permite editar una muestra parcial. El bloqueo por documento no se conserva entre sesiones.
- Las series admiten números y fechas **AAAA-MM-DD**; no generan secuencias de texto como «lunes, martes…». Las acciones de relleno no incluyen arrastrar la esquina de una celda.
- **Mac Intel real:** sigue pendiente una prueba de usuario en ese equipo. La ejecución de la versión Intel con Rosetta en un Mac con chip Apple y las pruebas de un equipo Intel de CI se registran por separado. Rosetta no acredita la experiencia de usuario en un Mac Intel real; tampoco sustituye la comprobación de Apple silicon nativo.
- **Gatekeeper:** pendiente comprobar los DMG finales de alpha.5 mediante una descarga real con cuarentena, después de firmarlos y notarizarlos.
- **Windows:** pendiente comprobar el aviso y la experiencia de SmartScreen con el instalador descargado realmente.
- **Linux:** pendientes el montaje normal de AppImage con FUSE y la integración del escritorio, incluidos accesos y asociaciones de archivos. Extraer un AppImage o ejecutar la aplicación no acredita esas comprobaciones.

## Paquetes y firma

Objetivos: macOS 14+ con DMG para Apple silicon e Intel, Windows 11 x64 con instalador y Ubuntu 24.04 x64 con AppImage y DEB.

Antes de publicar alpha.5, **los dos DMG de macOS deben estar firmados con Developer ID y notarizados por Apple**. Estas notas de preparación no declaran esas comprobaciones aprobadas: la evidencia final indicará el resultado de la firma, la notarización y las pruebas de los paquetes entregados.

El instalador de Windows y los paquetes de Linux no tienen firma comercial. SmartScreen puede mostrar una advertencia en Windows; conserva las protecciones del sistema y comprueba el origen y los SHA-256 de los archivos.

## Evidencia del candidato

Los adjuntos **SHA256SUMS.txt**, **VERIFICATION.json** y **RELEASE-EVIDENCE.md** identificarán la revisión comprobada, los cinco paquetes finales y sus resultados por plataforma. Distinguirán las pruebas automatizadas de las comprobaciones manuales realizadas y las que sigan pendientes. Una construcción o una CI aprobada no acredita por sí sola la instalación ni los avisos que verá cada persona en su equipo.

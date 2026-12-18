# REL-1 · Alcance y reutilización (ADR 0021)

Base: main `ede103770f0d7c7edb630d23b6e8dd2afe1644a3`. Historia original conservada sin cambios en el primer commit `dfd7489`.

## Cambio más pequeño completo

Un solo PR: entrada por teclado sobre la selección, pista de atajos y ayuda compartidas, rellenar hacia abajo y series numéricas/fechas. Se reutilizan CsvTable, CsvRangePreview, el puente rangePreview/tableEdit, el motor tabular y su historial. No se crea otro diálogo, detector numérico, motor de deshacer ni canal IPC. TableRangeEdit amplía sus operaciones cerradas con fillDown y series, validadas en main y en el motor. No cambia el archivo hasta guardar.

LEC-1 (#236) sigue abierto y no está en esta base; no se incorpora ni se modifica. Las acciones respetan las protecciones de main (muestra, solo lectura y fuente protegida) y el estado ocupado. Los cambios de CsvTable deberán revisarse al integrar LEC-1.

## Siete respuestas del ADR 0021

1. **¿Ya existe una herramienta?** Sí: CsvRangePreview y table-engine ya resuelven selección, preparación cancelable, edición atómica y deshacer. Se amplían, sin introducir otra tabla.
2. **¿Podemos reutilizar una skill?** Se aplican planificación de cambio mínimo, TDD y revisión de accesibilidad durante el desarrollo. Son herramientas de desarrollo; no entran en la app.
3. **¿CLI, API o MCP?** El puente limitado existente basta. No hacen falta procesos, red ni API nueva; main valida los parámetros adicionales del contrato cerrado.
4. **¿Madurez, seguridad, mantenimiento y licencia?** Se conserva el árbol de dependencias fijado y MIT del proyecto. decimal.js ya se usa en table-query y permite aritmética decimal sin pérdida por suma binaria. El reconocimiento numeric existente se comparte sin cambiar qué reconoce el análisis. No se añade dependencia ni permiso.
5. **¿Costo de mantenimiento?** Dos operaciones en el mismo recorrido/historial, un generador puro de series y una lista compartida de atajos. Una sola lista alimenta ayuda y pista; pruebas de contrato evitan divergencias.
6. **¿Adaptación mínima?** Capturar teclas imprimibles en el grid, reutilizar el diálogo de rango, añadir acciones de menú y aplicar el plan con la misma revisión y cancelación.
7. **¿Aporta valor el código propio?** Solo conecta la intención de escribir con los datos textuales y las garantías de FreyaLab. Incorporar otra plataforma duplicaría selección, historial y validación.

## Semántica de series

El índice avanza por filas visibles, después de filtros y orden. El primer valor pertenece a la primera fila visible; las ocultas quedan intactas. El incremento de dos fechas se deduce en días; en meses se calcula cada fecha desde el inicio, evitando acumular el recorte de febrero: 2026-01-31 → 2026-02-28 → 2026-03-31. Los decimales de inicio e incremento fijan la precisión visible; coma decimal se normaliza para el reconocedor existente y se conserva en la salida. No se interpretan separadores de miles mezclados. Los ceros iniciales fijan un ancho mínimo que puede crecer.

La tecla muerta abre el campo vacío y enfocado; la composición de un teclado español físico queda para comprobación manual del propietario. Espacio, navegación y atajos existentes conservan su comportamiento.

## Verificación

Pruebas rojas antes de cada bloque, unitarias del motor y contrato, E2E reales con perfiles aislados y capturas 1280×720 en ambos temas. Cierre: tipos, todas las unitarias, unión completa de E2E rápidas y seriales y build. CI de las tres plataformas del PR sobre su head; Intel no se ejecuta en PR. Sin fusionar, publicar ni actualizar la aplicación instalada. Detenerse para revisión UX.

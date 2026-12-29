# CEL-1 · Alcance y ADR 0021

Dos cortes: A, resumen de la selección con el motor existente; B/C, anchos de columnas y primera fija. Base de integración codex/cola, sin main ni aplicación instalada. Este primer PR solo hace A. Se incorpora BUS-1 final por merge normal antes de calificar.

1. **¿Existe una herramienta?** TableEngine.stats ya admite rangos filtrados y ordenados y usa la estadística compartida. Se reutiliza; no se suman celdas en Svelte ni se añade un motor.
2. **¿Hay instrucciones reutilizables?** Desarrollo mínimo completo, pruebas antes del cambio, revisión de fronteras, accesibilidad y datos numéricos reales. Las herramientas de desarrollo no entran al producto.
3. **¿CLI, API o MCP?** Puente actual stats/cancelAnalysis, con un carril de selección acotado y validado que no sustituye las consultas del panel. No se incorpora un servicio ni acceso genérico al portapapeles/disco.
4. **¿Madurez, seguridad, mantenimiento y licencia?** Las mismas versiones, licencias MIT/Apache y aislamiento. Se respetan revisión, consulta, límite de celdas y calidad de muestra. Cancelar o cerrar libera su propia solicitud; respuestas obsoletas se descartan.
5. **¿Costo de mantenimiento?** Una pequeña coordinación del pie y una identidad de petición independiente dentro del motor actual; en el segundo corte, estado de presentación temporal por documento. Sin persistencia, cambios de CSV ni historial nuevos.
6. **¿Pegamento mínimo?** Programar el cálculo 150 ms tras terminar la selección, omitirlo durante arrastre, botón por encima de un millón, y usar el formateador de Análisis. Un menú copia el valor completo sin formatearlo. Se conservan Rango y sus acciones.
7. **¿Aporta valor el código propio?** Sí: adapta el motor ya existente a la selección que la persona ve, sin cambiar datos ni presentar una muestra como análisis completo.

## Frontera y evidencia

Primero rojo de concurrencia panel/pie; pruebas de números, filtros/orden y revisiones; luego E2E con selección real, teclado, arrastre y copia. Capturas 1280×720 claro/oscuro y README corto. No se amplían límites ni plazos ni se etiquetan casos nuevos como package-smoke. Check, unitarias completas y E2E completas al cierre de la integración; cada PR conserva su calificación propia. La siguiente parte no se da por terminada por completar el pie.

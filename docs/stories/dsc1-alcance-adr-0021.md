# DSC-1 · Alcance y ADR 0021

Base: `ede103770f0d7c7edb630d23b6e8dd2afe1644a3`. Un PR en borrador, base main; sin fusionar, publicar ni actualizar la aplicación instalada.

## Alcance antes de la interfaz

Reutilizar electron-builder para nombres y volúmenes por arquitectura; conservar las carpetas internas y las firmas actuales. Añadir una guía accesible en README y una plantilla para notas futuras, sin modificar alpha.4 publicada. Acerca de y su copia explican la arquitectura. Una franja informativa ofrece ir a GitHub cuando macOS ejecuta la versión Intel bajo Rosetta. No descarga ni instala nada.

Decisión del propietario: «Ahora no» aplaza hasta el siguiente arranque. Tras **tres pulsaciones**, no reaparece desde el cuarto arranque. La recomendación sigue disponible en Acerca de. Recargar la interfaz no cuenta como reiniciar la aplicación.

LEC-1 no está en main; la franja usa las superficies y colores informativos existentes. El contador vive en el esquema y almacén de ajustes actual; el aplazamiento de la ventana es transitorio. Un perfil anterior adquiere el valor inicial al leerlo, sin reescribirlo. Una fila informativa en Ajustes muestra el contador de Mac; no se añade otro interruptor ni otra fuente permanente de preferencias.

## Siete respuestas

1. **¿Existe una herramienta?** Sí: electron-builder 26.15.3 ya configura artifactName y dmg.title. Electron ya expone runningUnderARM64Translation, shell.openExternal y la información de la aplicación. Se reutilizan el almacén de ajustes, Acerca de y los catálogos existentes.
2. **¿Existe una guía reutilizable?** Se aplican las guías instaladas de cambio mínimo, pruebas primero y accesibilidad durante el desarrollo. No forman parte del producto.
3. **¿CLI, API o MCP?** El lanzador usa la API y el analizador de argumentos instalados de electron-builder por arquitectura. La aplicación usa los puentes limitados de información, ajustes y abrir enlace que ya existen. No hay IPC ni red nuevos. La historia llama releaseUrl a un constructor; en el código real updates.ts tiene un validador booleano, no un constructor: se centraliza la URL de la versión para Acerca de y el aviso.
4. **¿Madurez, seguridad, licencia?** Se conserva exactamente el lockfile y las versiones existentes de Electron/electron-builder/Svelte/Zod. No se adopta una biblioteca ni se cambia su licencia. La simulación requiere FREYALAB_TEST=1, FREYALAB_TEST_ROSETTA=1 y macOS; Windows ARM no muestra el aviso. Ningún dato de documentos entra en diagnósticos o ajustes.
5. **¿Coste de mantenimiento?** Una correspondencia arm64/x64 para los paquetes Mac, un contador validado 0–3 y una franja traducida. Los consumidores enumeran extensiones y no nombres antiguos. Se añaden pruebas de compatibilidad de nombres, configuración, perfiles antiguos y enlaces.
6. **¿Adaptación mínima?** Configurar un build por arquitectura, añadir texto legible y enlace en Acerca de, y persistir el contador mediante settings:set existente. Mantener el aplazamiento solo durante la ventana; no crear descargador, instalador, migrador ni detector de CPU.
7. **¿Aporta valor escribir código propio?** Solo la política de tres aplazamientos y las etiquetas legibles, específicas de FreyaLab. El empaquetado, la detección, el navegador y la persistencia se delegan a lo existente.

## Discrepancias y límites explícitos

- La redacción original de la prueba «al tercer arranque» contradice tres cierres; se aplica la decisión posterior del propietario: tres pulsaciones y ausencia desde el cuarto arranque.
- No existe generador de notas: se añade una plantilla mínima y su referencia en la distribución. Las notas y assets publicados de alpha.4 conservan sus nombres antiguos, explicados en la guía.
- La configuración del repositorio conserva firma ad hoc; la frase Developer ID/notarización se refiere a los DMG alpha.4 publicados el 2026-12-17, sin prometer firma de futuras versiones.
- El candidato solo admite main calificado. La comprobación del candidato se acreditará cuando el propietario integre y lo lance; no se cambia ese control ni se fabrica un verde.

# DSC-1 · Descargar la versión correcta para Mac

Issue [#238](https://github.com/ruzer/freyalab/issues/238), entrega en borrador [#240](https://github.com/ruzer/freyalab/pull/240). Base `ede103770f0d7c7edb630d23b6e8dd2afe1644a3`. Código de interfaz: `1aece0d7a52f5c12aafe308c624c674067dae57f`; ajuste de copia del paquete: `c2221bde5eb74b23f611e86563cedf8b9699840f`.

El head de entrega y la calificación completa por SHA se registran en el PR, sin crear commits únicamente para cambiar el estado de la CI. Este documento conserva el contrato, las reproducciones y las comprobaciones locales del bloque; por sí solo no acredita una CI en verde.

## Original y decisión del propietario

El primer commit `747fe671` conserva la historia original y el SVG, quitando únicamente de la historia el envoltorio del SVG. SHA-256 del archivo original: `ccf49bdc4043235fe5e193f7259e9486035027f62c3d08a4ace9ca337abaa3b6`.

Decisión posterior del propietario: tres pulsaciones de «Ahora no», no tres arranques. Después de cada una se oculta hasta el siguiente arranque; tras la tercera no aparece desde el cuarto arranque. Recargar la interfaz no lo recupera en esa sesión. Acerca de sigue ofreciendo la recomendación. Todo enlace lleva a la página de GitHub de la versión instalada; la aplicación no descarga ni instala nada.

Las siete respuestas y el alcance previo a la interfaz están en [dsc1-alcance-adr-0021.md](../stories/dsc1-alcance-adr-0021.md).

## Rojo → verde

| Bloque | Antes | Comprobación posterior |
|---|---|---|
| Nombre, volumen, ZIP y blockmap | 7 fallos conductuales con los nombres originales; rojo ampliado con el builder instalado | 14 aprobadas y 1 omitida exclusiva de Windows en las dos suites enfocadas de empaquetado |
| Guía y plantilla | 7 comprobaciones documentales fallaban por contenido ausente | 22 comprobaciones de estructura, nombres y enlaces nuevos aprobadas; captura real de GitHub |
| Arquitectura y copia | 19 casos nuevos fallaban; 15 anteriores aprobaban | 34/34 de app-info aprobadas |
| Perfil antiguo y contador | 2 fallos reales: valor inicial ausente y parche rechazado | 55/55 de ajustes aprobadas en la ejecución completa; política pura con 9 casos |
| Aviso y Acerca de | 2 E2E fallaban antes de la implementación | 22/22 consumidoras enfocadas aprobadas; posteriormente 5/5 DSC-1 con teclado y capturas definitivas, sin reintentos |
| Cambio de tema en la prueba | Tras cambiar la clase del tema, el contraste cruzaba temporalmente 4,5 y la lectura siguiente daba 3,33 | Se espera por condición a que terminen las transiciones y aparezca Arquitectura, sin sleeps ni ampliación de plazos; 5/5 en 11,0 s |
| Copia de ambos DMG | La segunda copia sobre la misma carpeta mezclaba recursos y fallaba codesign, aunque las dos aplicaciones de origen verificaban | Carpetas separadas por artefacto: las dos firmas copiadas verifican antes de abrir; véase la limitación Intel/Rosetta debajo |

Los logs están en [dsc1-2026-12-18](dsc1-2026-12-18/). Se sustituyó la ruta del worktree por `<worktree>` y se retiraron códigos de color del terminal; no se alteraron resultados. Las comprobaciones documentales no cuentan como pruebas unitarias del producto. La prueba de independencia de nombres de assets caracteriza comportamiento existente: sus cuatro casos pasaron desde el primer intento, sin fabricar un rojo.

## Comandos y resultados locales

Mac Apple silicon, Node 24.22.1, Electron 44.9.2, electron-builder 26.15.3. Se reutilizan las versiones fijadas: el lockfile y las dependencias no cambian.

| Comando | Resultado registrado |
|---|---|
| `npm run check` | 0 errores y 0 advertencias de Svelte; TypeScript aprobado |
| `npm test` | 3.412 aprobadas, 2 omisiones preexistentes; 185 archivos aprobados y 1 omitido, 23,38 s con instalación local limpia |
| `npm run build` | Aprobado, incluida compilación del SHA de los paquetes |
| `npx playwright test tests/e2e/mac-download.spec.ts tests/e2e/commands.spec.ts tests/e2e/updates.spec.ts --project=shell --grep 'DSC-1\|APP-02\|APP-03\|APP-04\|SEG-S5b' --workers=1 --retries=0` | 22 aprobadas, 0 omitidas, 0 flaky; 54,20 s de Playwright / 55,02 s de pared |
| `npx playwright test tests/e2e/mac-download.spec.ts --project=shell --workers=1 --retries=0` | 5 aprobadas en 11,0 s tras reforzar teclado y las esperas por condición |
| `CSC_IDENTITY_AUTO_DISCOVERY=false node scripts/package.mjs --arm64 --x64 --publish never` | Dos DMG y sus blockmaps generados localmente; firma ad hoc existente conservada |
| `node scripts/package-smoke.mjs` | Apple silicon 10/10, 24,4 s. Intel bajo Rosetta 9/10, un fallo de gráficos a la espera existente de 15 s; **no es verde** |
| `python3 /private/tmp/freyalab-dsc1-evidence/verify-volumes.py` | Títulos exactos de los dos volúmenes comprobados con diskutil, montajes temporales desmontados |
| `node scripts/checksums.mjs` | Acepta ambos nombres finales; manifiesto y sumas locales generados, no publicados |

La suite completa de cierre, su resultado y la CI del head congelado se consolidan en [el PR](https://github.com/ruzer/freyalab/pull/240). No se transfiere un verde de otro SHA. El inventario pasa de 944 a 949 identidades: cinco casos nuevos Shell, sin pérdidas, duplicados ni movimientos de proyecto. La partición comprobada conserva 875 rápidas y 74 perf/solo, intersección cero. No se añaden etiquetas package-smoke ni se eliminan pruebas; cuatro escenarios específicos de Rosetta se ejecutan sólo en macOS y el escenario multiplataforma comprueba que otras plataformas ignoran la simulación.

## Paquetes locales y límites de validación

Estos archivos son pruebas locales del código DSC-1, **no reemplazos de los assets publicados de alpha.4**.

| Arquitectura | DMG | Volumen real | Bytes | SHA-256 |
|---|---|---|---:|---|
| arm64 | `FreyaLab-0.1.0-alpha.4-mac-apple-silicon.dmg` | `FreyaLab 0.1.0-alpha.4 (Apple silicon)` | 224063507 | `08a9e891c10bb37f889dd85a063dc85650d2f7b2863595cf347f52309fe69a93` |
| x64 | `FreyaLab-0.1.0-alpha.4-mac-intel.dmg` | `FreyaLab 0.1.0-alpha.4 (Intel)` | 230944896 | `989c7deab1d6480eb5262751b36c24deb22adec652726ccb2b97d940be197948` |

Los blockmaps tienen el mismo prefijo y `.dmg.blockmap`. ZIP no es un target actual; si se solicita hereda el nombre legible. Las carpetas internas siguen siendo `release/mac-arm64` y `release/mac`; Windows/Linux conservan sus nombres. `latest-mac.yml` es una salida interna del builder que se sobrescribe al construir las dos arquitecturas en una carpeta; el candidato no la publica, no entra en SHA256SUMS y la aplicación no usa autoUpdater ni ese manifiesto.

Los consumidores usan extensiones: candidate.yml sube `release/*.dmg`; package-smoke enumera todos los DMG; checksums enumera los paquetes finales. No hay un generador de VERIFICATION.json en el repositorio que dependa de los nombres anteriores. La comprobación de actualizaciones abre la página, independientemente de assets viejos, nuevos, arbitrarios o ausentes.

La primera construcción local usó un node_modules enlazado a dependencias compartidas: ambos ASAR omitían chokidar y csv-parse, aunque el proceso principal los importaba. Esa construcción se descartó. Se quitó sólo el enlace del worktree y `npm ci --prefer-offline` creó una instalación propia sin cambiar el lockfile: 17.555 entradas por ASAR y ambos módulos presentes. No se modificó la carpeta compartida. Después se detectó el problema independiente de copiar dos arquitecturas sobre el mismo destino temporal; la corrección conserva la verificación estricta y la limpieza global. Un intento intermedio se descartó además porque los paquetes conservaban el SHA anterior al ajuste del script: la aserción de Acerca de se mantuvo y los paquetes se recompilaron sobre c2221bde.

### Intel bajo Rosetta: fallo conservado

AN-1b, `csv-summary.spec.ts:27`, esperaba el SVG en 15 s. La traza mostraba «Preparando motor local», sin SVG. En una sonda posterior, sobre el mismo paquete x64 y fixture de ocho filas, se guardó contador 3 antes de analizar y se comprobó que no había franja. A los 15 s seguía preparando; el primer SVG apareció a los **24,547 s**, y el resultado terminó con ocho filas y cuatro grupos, sin errores de página y con CSV intacto. El arranque hasta interfaz tardó 42,161 s. Es una sola observación, no una mediana ni un benchmark.

Esto reproduce la demora también sin aviso y muestra terminación en esa ejecución; no aísla una causa única ni convierte la prueba fallida en aprobada. No se modificaron el motor, la prueba de gráficos, sus 15 s, reintentos ni aserciones. No se ha probado este paquete en hardware Intel nativo.

## Capturas y accesibilidad

Capturas a 1280×720, es/en/en-XA, claro/oscuro: simulación autorizada `FREYALAB_TEST=1` + `FREYALAB_TEST_ROSETTA=1` sobre Apple silicon, compilación c2221bde. La sonda x64 real anterior se conserva por separado. Contraste final mínimo: aviso **12,65:1**, Acerca de **4,63:1**, contra la superficie efectiva. El aviso es no modal, con role=status y aria-live=polite; botones y enlace probados con Enter. La fila informativa del contador sólo aparece en Ajustes de Mac.

![Aviso claro](dsc1-2026-12-18/dsc1-es-light-rosetta-1280x720.png)
![Aviso oscuro](dsc1-2026-12-18/dsc1-es-dark-rosetta-1280x720.png)
![Acerca de claro](dsc1-2026-12-18/dsc1-es-light-about-1280x720.png)
![Acerca de oscuro](dsc1-2026-12-18/dsc1-es-dark-about-1280x720.png)
![README renderizado en GitHub, guía y tabla](dsc1-2026-12-18/dsc1-readme-github.jpg)

## Qué no se verificó o cambió

- No se lanzó Release candidate: exige main calificado. Tras integrar, sus jobs `macos-15 / arm64` y `macos-15-intel / x64` deben comprobar los nombres, la copia y ejecución en sus arquitecturas; no se da por hecho ese resultado futuro.
- No se probaron localmente Windows, Linux ni hardware Intel nativo; sus estados de CI se registran por head en el PR.
- No se hizo una prueba manual de Gatekeeper, notarización, SmartScreen ni integración de escritorio. Las firmas locales son ad hoc; la frase Developer ID del README se refiere únicamente a alpha.4 publicada desde el 2026-12-17.
- No se modificaron la release ni las notas publicadas de alpha.4, la versión, dependencias, workflows, guardado, motor CSV, contratos de análisis ni aplicación instalada. La guía distingue los nombres futuros de los nombres arm64/x64 de la publicación actual.
- No existe generador de notas: se añadió una plantilla mínima y su referencia en DISTRIBUTION. No se prometen futuras firmas comerciales.
- No se fusionó ni marcó listo el PR; se detiene para revisión UX. Los resultados pendientes o fallidos siguen identificados como tales.

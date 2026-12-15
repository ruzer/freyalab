# Contribuir

Usa Node.js 24 LTS y `npm ci`. Lee `AGENTS.md`, `docs/PLAN.md` y el render de referencia antes de cambiar la interfaz.

1. Crea una rama `codex/<cambio>` desde `main` actualizado.
2. Mantén el cambio pequeño y enlaza la entrega del plan que resuelve.
3. Añade pruebas que comprueben el comportamiento: especialmente persistencia, CSV, IPC y exportación. Usa datos sintéticos; no publiques documentos privados.
4. Trabaja por bloques: conserva la prueba roja antes del cambio y ejecuta pruebas enfocadas hasta verde. Al cierre de la rama de integración ejecuta `npm run check`, `npm test` completo (incluye CSV), `npm run test:e2e` completo y `npm run build`. Documenta plataforma, comandos y resultados reales; repite una suite ya verificada solo si un cambio o hallazgo lo justifica.
5. Abre un PR describiendo problema, resultado y comprobaciones. Conserva la referencia visual; explica cualquier diferencia.

## Comprobaciones locales

Durante cada bloque ejecuta las unitarias y E2E de los archivos o flujos afectados. Los scripts `npm run test:e2e*` construyen la app; una ejecución enfocada directa con `npx playwright test` requiere un build actualizado de la misma fuente. No valides cambios nuevos contra un build antiguo.

| Cambio | Pruebas durante el desarrollo del bloque |
| --- | --- |
| Solo Markdown o Mermaid (`render.ts`, `Preview`, `Diagram`, `markdown-commands`, `MarkdownToolbar`) | Casos afectados; `npm run test:e2e:md` (`shell` + `md`) para comprobar el área |
| Solo CSV (`Csv*.svelte`, motor de tablas) | Casos afectados; `npm run test:e2e:csv` (`shell` + `csv`) para comprobar el área |
| Archivos compartidos (`App.svelte`, `Editor.svelte`, `style.css`, `src/main/**`, `src/preload/**`, `src/shared/**`, `Icon.svelte`, `Tree.svelte`) | Flujos consumidores afectados; suite completa al cerrar la integración |
| Render, editor o motor de tablas con efecto en rendimiento | Además los límites afectados; `npm run test:e2e:perf` cuando corresponda |

Al cierre de la rama de integración y de la última tarea del lote: `npm run check`, `npm test` completo, `npm run test:e2e` completo y `npm run build`. La CI de los PR verifica las áreas seleccionadas en Linux, Windows y macOS Apple silicon. Los push a `main` ejecutan la suite completa en esas tres plataformas. macOS Intel ejecuta la misma cobertura cada noche o mediante el lanzamiento manual de CI sobre `main`; no se incluye en los push.

Congela el SHA enviado a CI. Mientras se califica, continúa el código en otra rama y worktree; no cambies el head evaluado ni sus fuentes de medición. Un nuevo SHA o una integración diferente necesita su propia calificación. Registra el resultado de CI en el PR sin crear un commit solo para cambiar su estado en la evidencia.

Las unitarias funcionales y sus hooks comparten un límite de bloqueo de **120 segundos**, tanto localmente como en CI, definido en `tests/helpers/blocking-timeout.ts`. No añadas plazos por caso ni por plataforma. Las esperas internas de operaciones pesadas usan ese mismo límite y reservan un segundo para cerrar recursos; una prueba termina en cuanto completa sus comprobaciones, sin esperar al límite. Este temporizador detecta bloqueos: los requisitos de velocidad, cancelación y memoria se comprueban con aserciones independientes y conservan sus límites. Si un trabajo correcto agota el límite común, diagnostica o divide el escenario antes de proponer otra política; no encadenes excepciones por prueba. Esta regla no cambia los plazos de Playwright ni los del producto.

`npm run test:e2e:fast` ejecuta las E2E salvo `@perf` y `@solo`. La CI ejecuta después `npm run test:e2e:perf` en solitario con un worker. La fase rápida conserva dos workers en macOS Apple silicon y uno en Windows, Linux y macOS Intel.

Cada ejecución de Playwright en CI se detiene tras tres fallos definitivos. El cierre de Electron de prueba intenta salir normalmente y, tras cinco segundos sin confirmación, termina el proceso de esa prueba si sigue activo.

En los PR solo documentales, Gate comprueba el plan y que Verify se haya omitido. Las capturas y otros resultados de evidencia cuentan como documentación. Para cambios de código, unitarias o entradas de pruebas, Verify ejecuta tipos y todas las unitarias una vez por plataforma en `shell-md`, además de las E2E de `shell`. El mapa añade Markdown o CSV según los cambios. Los cambios transversales o sin clasificar ejecutan los tres proyectos y el paquete. Un cambio de CSV en `src/main` también activa las pruebas del paquete. Para reproducir los proyectos elegidos desde la rama de un PR a `main`, con la base actualizada:

```bash
set -o pipefail
plan=$(git diff --name-only --no-renames -z origin/main...HEAD | node scripts/ci-areas.mjs --stdin) &&
  npm run test:e2e:area -- "$plan"
```

Ubuntu reparte los PR y `main` en `shell-md` y `csv`. En los PR, cada parte intersecta sus proyectos con las áreas seleccionadas; `csv-package` sustituye a `csv` cuando se necesita el paquete Linux; en `main` siempre se usa `csv-package`. La fase perf/solo completa del plan corre una sola vez en `shell-md`, incluso si ese PR no selecciona rápidas de CSV. Las dos partes Ubuntu tienen 60 minutos por job. Si el paquete Linux está requerido pero sus rápidas CSV se omiten por el plan, esa máquina construye antes de empaquetar; no depende del build de la otra parte. Windows y macOS Apple silicon también reparten las rápidas por proyecto; su fase serial permanece en `shell-md`.

El propietario debe configurar **Gate** como check requerido en la protección de `main`. Gate exige un plan válido y, cuando corresponde Verify, el éxito de las seis partes de desarrollo de las tres plataformas, además del resultado global de la matriz que incluye los paquetes requeridos. Solo en PR, si la API del intento actual demuestra que una parte macOS ARM terminó cancelada sin recibir máquina, Gate la difiere con el aviso «macOS sin máquina; se verificará en main». Ubuntu, Windows y todos los trabajos que sí se ejecutaron deben aprobar; un fallo real, un tiempo agotado o metadatos incompletos siguen bloqueando. La excepción no se aplica a push, Intel ni candidatos: esas comprobaciones mantienen su exigencia de macOS en verde. La aceptación de CI-1b no modifica la protección.

Cada noche a las 07:23 UTC (01:23 en Ciudad de México) se ejecuta sólo Intel sobre `main`. También puede lanzarse el workflow CI a mano (`workflow_dispatch`), seleccionando `main`; usa la misma matriz Intel de tres jobs paralelos que la nocturna. `shell-md` ejecuta tipos, unitarias, rápidas de Shell/Markdown y toda la fase perf/solo; `csv` ejecuta solo las rápidas de CSV, y `package` construye y prueba la aplicación empaquetada. Intel conserva 90 minutos por parte. Las ejecuciones de `main` tienen grupos independientes. Un commit nuevo en un PR cancela las corridas anteriores de ese PR.

Antes de construir un Release candidate, la puerta exige dos ejecuciones aprobadas sobre el SHA actual exacto de `main`: la última de push para Linux, Windows y macOS Apple silicon, y la última de Intel entre las nocturnas y las manuales. Una ejecución posterior fallida, cancelada o en curso bloquea el candidato aunque exista otra anterior verde. Si falta Intel sobre ese SHA, lanza CI a mano sobre `main` y espera a que terminen sus tres partes. Un verde de otro SHA o de otra rama no acredita ninguna de estas comprobaciones.

Los grupos están en `tests/e2e/groups.ts`. `shell` y `md` enumeran archivos; `csv` contiene los demás. Cada prueba pertenece a un único proyecto en la ejecución completa. Registra los archivos nuevos en su área; un archivo sin registrar cae en `csv` y sigue protegido en CI. Cambiar de grupo no permite borrar ni debilitar aserciones.

Marca con `{tag:'@perf'}` solo pruebas cuyo propósito sea un límite de tamaño: documentos Markdown/texto de al menos 10 MiB, tablas con al menos un millón de filas de datos o archivos de más de 50 MiB. Un caso lento por sí solo no es `@perf`. Los CSV multicolumna menores de esos umbrales conservan su cobertura en `fast`, aunque prueben navegación o complejidad.

Reserva el literal `@perf` en nombres de archivo, títulos y bloques `describe`: Playwright lo interpreta como etiqueta dentro del nombre, aunque no aparezca en el objeto de metadatos. Usa la anotación del caso; no añadas un filtrador alternativo ni renombres casos existentes para segmentarlos.

Al cambiar grupos o etiquetas, conserva el listado previo y compara las identidades completas (proyecto, archivo, suites y título): misma cantidad, ninguna pérdida ni duplicado ni traslado entre proyectos. Comprueba también que `fast` y `perf/solo` son disjuntos y su unión es el completo. `@solo` se añade como metadata, conservando el nombre, sólo para recursos globales que no toleran instancias concurrentes; no significa omitir la prueba. Una cifra histórica nunca autoriza quitar casos del baseline actual.

La CI obligatoria debe pasar sobre el commit que se integra. Que compile no demuestra que el paquete abra ni que su instalador funcione. Si una comprobación no está disponible, indícalo; no la marques como aprobada. Una CI obligatoria ausente bloquea la publicación.

No añadas funciones fuera de la alfa, dependencias grandes, ejecución de contenido de documentos ni acceso genérico al sistema desde la interfaz. Las modificaciones deben preservar los valores de CSV y permitir recuperar el trabajo ante errores de guardado.

No se requieren cesiones de copyright. Al contribuir aceptas distribuir tu contribución bajo la licencia MIT de este repositorio. Los avisos de terceros no se eliminan.

## Idiomas

Desde que I18N-01 esté en `main`, toda cadena nueva visible usa `t()`, incluidas las historias de CSV y de reportes que ya estén en curso. El proceso principal importa de `src/shared/i18n`; los componentes Svelte importan de `src/renderer/lib/i18n.svelte` para actualizarse al cambiar el idioma. Los parámetros contienen datos, no fragmentos de frases traducibles; los documentos del usuario nunca se traducen. Usa `plural()` e `Intl` mediante los formatos compartidos.

Los catálogos planos `es.json` y `en.json` deben tener las mismas claves y marcadores, sin HTML. Español usa `es-MX`, inglés `en-US`. `en-XA` es solo para pruebas. El selector de idioma seguirá oculto hasta I18N-02; el almacén permanente llega con APP-03.

`src/shared/i18n/pending-files.json` es la lista de fuentes anteriores a la adopción que todavía no están completamente traducidas. Su fotografía inicial documenta `main` y los carriles que ya estaban en curso; no reserva archivos futuros. Solo se retiran rutas: no se añaden para saltarse la comprobación. Al terminar de migrar un archivo, retíralo y comprueba que no vuelvan los literales visibles. Los archivos nuevos nacen traducibles.

El guard usa los AST de Svelte y TypeScript instalados: texto y atributos visibles, expresiones de plantilla, variables locales simples y puntos de salida conocidos de mensajes, errores y diálogos. No trata los identificadores, CSS ni unidades técnicas como frases; los datos no vinculados a una salida visible conocida no se catalogan. No hace análisis semántico de flujos arbitrarios: las cadenas construidas mediante funciones ajenas o accesos dinámicos, los nombres sombreados y los valores reutilizados como dato y etiqueta requieren también revisión de código. Esta limitación no permite añadir literales nuevos ni ampliar la lista pendiente.

## Ajustes

Un ajuste nuevo requiere una entrada en el esquema versionado de `src/shared/settings.ts`, su valor por omisión en la tabla `defaultSettings()`, una fila accesible y traducida en el diálogo y una prueba de su comportamiento y persistencia. No añadas opciones sin un comportamiento que las respalde ni otra fuente permanente de preferencias en el renderer.

El proceso principal valida y guarda `settings.json`; los componentes solicitan parches mediante el puente limitado. No incluyas rutas de documentos, nombres de usuario ni contenido. Conserva los archivos de una versión futura en modo de sólo lectura y las copias de recuperación existentes; una migración debe comprobarse con un perfil anterior.

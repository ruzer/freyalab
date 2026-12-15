# Gate de PR: macOS ARM sin máquina

Fecha: 2026-12-14. Base: `1ba1004be9b108d94cf4636613000719663a8362`. Rama: `codex/ci-gate-macos-sin-maquina`. Cambio B, separado de la clasificación de notas del cambio A (#226).

## Incidentes comprobados

Se consultó la API de **cada intento**, sin mezclar trabajos por fecha de inicio. GitHub conserva fechas de éxitos anteriores al recrearlos en el intento actual. Los nueve trabajos de #224 y los ocho de #225 declaran el intento y head correctos.

| PR | Corrida / intento | Trabajo ARM cancelado | runner_name / runner_id / steps | Resultado agregado visto por Gate |
| --- | --- | --- | --- | --- |
| #224 | [49323029524 / 3](https://github.com/ruzer/freyalab/actions/runs/49323029524/attempts/3) | Verify macos-15 (csv), 151954468931 | cadena vacía / 0 / [] | abandoned |
| #225 | [49373203378 / 2](https://github.com/ruzer/freyalab/actions/runs/49373203378/attempts/2) | Verify macos-15 (shell-md), 151962830590 | cadena vacía / 0 / [] | abandoned |

Los demás trabajos requeridos aprobaron. El código admite el agregado `abandoned` **solo cuando** los trabajos de la API demuestran la excepción; por sí solo nunca acredita éxito. No se verificó el recuento diario de 9/16 comunicado en el encargo.

## Cambio y límites

`scripts/ci-gate.mjs` separa una decisión pura y la consulta de todas las páginas de `/actions/runs/{run}/attempts/{attempt}/jobs`. Comprueba identidad de corrida, intento y **head del PR**, recuento y nombres exactos de matriz, paquetes requeridos y las seis confirmaciones de éxitos. No utiliza el SHA del merge de prueba como identidad de los jobs.

Solo admite diferir un trabajo llamado exactamente `Verify macos-15 (shell-md)`, `(csv)` o `(package)`, completado con conclusión `cancelled`, `runner_name: ''`, `runner_id: 0` y pasos explícitos sin ejecución. Datos ausentes o contradictorios, fallos reales y tiempos agotados bloquean. Ubuntu, Windows e Intel no reciben esa excepción. Solo documentación exige plan aprobado, Verify omitido por ese motivo y confirmaciones vacías; no necesita una matriz expandida de trabajos omitidos.

El comando produce una anotación `::warning::` y un resumen visible: **«macOS sin máquina; se verificará en main»**. La razón aclara que ARM queda pendiente. La API es de solo lectura; el token no se registra, y un error API mantiene Gate en rojo. Solo el job Gate recibe `actions: read`, además de `contents: read` para checkout; usa Node de `.nvmrc`, sin instalar dependencias.

Permanecen intactos triggers y `paths-ignore` de push, matriz y pasos Verify, workers, pruebas de producto, plazos y reintentos. No cambian `candidate.yml`, `ci-retry.yml` ni `scripts/require-main-ci.mjs`. Main y la calificación Intel del candidato conservan las comprobaciones completas. La excepción de PR no califica ningún SHA para una publicación.

## Rojo → verde real

Node 24.22.1, macOS ARM local, worktree aislado. Primero se escribieron los casos; no se modificaron aserciones para conseguir verde.

| Comando / etapa | Resultado |
| --- | --- |
| `npx vitest run tests/ci-gate.test.ts`, sin módulo | Rojo: módulo todavía inexistente |
| Misma prueba con decisión anterior extraída, antes de la excepción | Rojo: 2 fallidas / 13 aprobadas; ARM sin máquina seguía bloqueando |
| Prueba de integración del workflow antes de sustituir el bash | Rojo: 1 fallida / 33 aprobadas |
| Nuevos casos de metadatos ausentes o paso sin estado, antes del cierre de ese caso | Rojo: 4 fallidas / 34 aprobadas |
| `npx vitest run tests/ci-gate.test.ts tests/ci-windows-package.test.ts tests/ci-arm-package.test.ts tests/ci-int.test.ts tests/release-main-ci.test.ts` | Verde: 111/111, 5 archivos, 10,07 s |
| `npm run check` | Código 0; Svelte 0 errores y 0 avisos, TypeScript aprobado |
| `npm test` completo, incluido CSV | Código 0; 3355 aprobadas, 2 omisiones preexistentes, 183 archivos aprobados y 1 omitido; 18,95 s |
| `npm run build` | Código 0; compilación completada |
| `git diff --check` | Código 0 |

La prueba del comando real ejecuta Node con una respuesta API simulada: comprueba anotación y resumen, sin exponer la credencial canario. Los casos cubren paginación, respuestas incompletas, errores HTTP/red/JSON, mezcla de intentos y heads, documentación, paquetes y rechazos de otras plataformas. Se conservaron los nueve títulos/casos de las pruebas Windows; su adaptador ahora comprueba la decisión del script en lugar del formato del antiguo `case` de bash.

Revisión independiente offline: las respuestas reales de ambos incidentes pasan por decisión y adaptador; 25 mutaciones críticas se rechazan. Tras corregir el hallazgo de metadatos ausentes, se rechazan también 34 variantes adicionales de campos omitidos, nulos, tipos erróneos y pasos malformados. Sin modificar la app ni provocar cancelaciones remotas.

## Salidas conservadas

Los logs locales están en `/private/tmp/freyalab-ci-gate-*.log`. Sus SHA-256 permiten identificar las ejecuciones:

| Log | SHA-256 |
| --- | --- |
| red-policy | 1014d224493cf5e4f412a71b8377a8c5556c6bb413e82fcfddef0a726010edd3 |
| red-workflow | 95b413d077ce7288a7193f70c5a0026a484a7e136e9ffad2d1525dd69f6bcfa3 |
| red-metadata | d1b8ffc8cc3818222ce65d665f55526e2e67b2ebb1c1fc99843cdb248923d957 |
| green-final | 8e60a1ce30828ace77bb1462e2e6725602279f3f4e6b927bd07974e5c29749f4 |
| check-final | 4ae0ea9dcc8dac4eff456cfd86cba543481472092d7e55df3cad9cdfa893e9d0 |
| unit-final | e93074d5f172f3764d0d49957229e991750be86c2ab7ae34e0fb1a4d5816f39f |
| build-final | 0a755f0c11c977b732384bbdc04030c6c47b46e498b16b95448ef0af19fb69da |

## No verificado al crear esta evidencia

- La CI remota del nuevo head todavía no ha terminado; se informará en la descripción del PR sin atribuirle verde anticipado.
- No se ejecutó Electron/Playwright localmente: este cambio afecta al Gate y sus pruebas, y la matriz remota conserva toda la cobertura de integración.
- No se provocó artificialmente una falta de capacidad de GitHub. Se reprodujo la política con los metadatos reales y se probó el comando con un transporte simulado.
- No se lanzó push, Intel manual ni candidato; tampoco se calificó un SHA para alpha.4. No se fusionó ningún PR, no se publicó y no se modificó la app instalada.
- La actualización de #224 espera la integración de A por el propietario: primero `git pull` en `codex/alpha4-notas` para conservar `472ee76`, después merge de main y push. No se adelantó esa secuencia.

# Candidato descartado — FreyaLab v0.1.0-alpha.4

> **Descartado el 2026-12-15 por firma macOS inválida.** La corrida `49471713406` y los hashes de `2caed46` descritos abajo siguen siendo evidencia histórica de esos bytes, pero no autorizan publicar sus paquetes. La app ARM no sella recursos ni enlaza Info.plist; la x64 no está firmada. Ambas fallan `codesign --verify --deep --strict`. [Rojo y verificación del arreglo](macos-adhoc-2026-12-15.md). El borrador remoto aún contiene esos archivos: se sustituirán los cinco paquetes y los tres adjuntos de evidencia únicamente tras fusionar el arreglo, calificar el nuevo SHA de main en push e Intel y generar un candidato nuevo. Las compilaciones locales del arreglo no son ese candidato.

Commit de código y notas: `2caed46fdde6a79e3a141658c7e24067941b2dce`. Binarios originales del candidato, sin reconstrucción local ni modificación de contenido.

- [CI push de main](https://github.com/ruzer/freyalab/actions/runs/49445268532): SUCCESS, intento 1, siete Verify de Linux, Windows y macOS ARM.
- [CI Intel manual](https://github.com/ruzer/freyalab/actions/runs/49446310584): SUCCESS, intento 1, mismo SHA.
- [Última CI Intel usada por la compuerta](https://github.com/ruzer/freyalab/actions/runs/49457716563): schedule, SUCCESS, intento 1, mismo SHA. No se sustituye por la manual anterior para ocultar sus reintentos.
- [Release candidate](https://github.com/ruzer/freyalab/actions/runs/49471713406): SUCCESS, intento 1; verify-main y los cuatro trabajos de paquetes aprobados.

## Archivos comprobados

Los cuatro ZIP se conservaron por separado; se contrastaron commit, plataforma, arquitectura, inventario de `candidate.json` y resultados de `test-results/package-smoke.json`. Los cinco SHA-256 de los binarios descargados coinciden con sus originales del candidato y se recalcularon sobre el staging final. El digest de un ZIP de Actions no se confunde con el del binario.

| Archivo | Bytes | SHA-256 | Extracción/instalación | Humo: aprobadas / omitidas / fallidas / flaky / reintentos |
| --- | --- | --- | --- | --- |
| FreyaLab-0.1.0-alpha.4-linux-amd64.deb | 170248428 | `e87c9ced4686e8fafa82d40d22fdb0b2ec37f70af9c3df7c1eadb80ccf14153b` | passed: apt installation | 10 / 0 / 0 / 0 / 0 |
| FreyaLab-0.1.0-alpha.4-linux-x86_64.AppImage | 215566361 | `115cde7d1c6f5a902f4f96ddb68cd18d52e1a77400a55064105db25c2c942e9a` | passed: AppImage extraction | 10 / 0 / 0 / 0 / 0 |
| FreyaLab-0.1.0-alpha.4-mac-arm64.dmg | 225356200 | `f3e53b5ba504323edd40abd9194453f905ba09e2ea4505d52715624bd7d6e242` | passed: copied application with preserved symlinks; source DMG detached before launch | 10 / 0 / 0 / 0 / 0 |
| FreyaLab-0.1.0-alpha.4-mac-x64.dmg | 229104344 | `c9dabedf78b7d395b61ad1d22d06030b16890a949e60488102a9a8bc6a585450` | passed: copied application with preserved symlinks; source DMG detached before launch | 10 / 0 / 0 / 0 / 0 |
| FreyaLab-0.1.0-alpha.4-win-x64.exe | 179741821 | `1342030ae5d667232bd6cf18af1a4ca1d8a0ee8d5b1e92888d5b311eaae6962b` | passed: silent installation and uninstallation in temporary directory | 10 / 0 / 0 / 0 / 0 |

Los cinco formatos registraron 10/10: 50 ejecuciones aprobadas, sin omisiones, fallos ni reintentos en esa selección.

La selección de humo no sustituye la CI general ni las E2E CSV del paquete. Tampoco acredita exhaustivamente cada función de Proyectos. Los recuentos de instalación/extracción son automatizados en runners; no equivalen a Gatekeeper, SmartScreen, FUSE ni integración manual del escritorio.

## CI del SHA final

### Push Linux / Windows / macOS ARM

| Trabajo | Unitarias / omitidas | Rápidas / omitidas | Perf/solo / omitidas | CSV del paquete / omitidas | Duración del job |
| --- | --- | --- | --- | --- | --- |
| [Verify macos-15 (csv)](https://github.com/ruzer/freyalab/actions/runs/49445268532/job/152204673665) | En otro job / no ejecutado en este carril | 497 / 0 omitidas | En otro job / no ejecutado en este carril | En otro job / no ejecutado en este carril | 32m43s |
| [Verify macos-15 (package)](https://github.com/ruzer/freyalab/actions/runs/49445268532/job/152204673333) | En otro job / no ejecutado en este carril | En otro job / no ejecutado en este carril | En otro job / no ejecutado en este carril | 114 / 1 omitidas | 18m05s |
| [Verify macos-15 (shell-md)](https://github.com/ruzer/freyalab/actions/runs/49445268532/job/152204673825) | 3350 / 11 omitidas | 366 / 7 omitidas | 74 / 0 omitidas | En otro job / no ejecutado en este carril | 28m43s |
| [Verify ubuntu-24.04 (csv-package)](https://github.com/ruzer/freyalab/actions/runs/49445268532/job/152204673520) | En otro job / no ejecutado en este carril | 497 / 0 omitidas | En otro job / no ejecutado en este carril | 114 / 1 omitidas | 30m18s |
| [Verify ubuntu-24.04 (shell-md)](https://github.com/ruzer/freyalab/actions/runs/49445268532/job/152204673735) | 3350 / 11 omitidas | 366 / 7 omitidas | 74 / 0 omitidas | En otro job / no ejecutado en este carril | 24m35s |
| [Verify windows-2025 (csv)](https://github.com/ruzer/freyalab/actions/runs/49445268532/job/152204673780) | En otro job / no ejecutado en este carril | 497 / 0 omitidas | En otro job / no ejecutado en este carril | En otro job / no ejecutado en este carril | 28m55s |
| [Verify windows-2025 (shell-md)](https://github.com/ruzer/freyalab/actions/runs/49445268532/job/152204673704) | 3347 / 14 omitidas | 370 / 7 omitidas | 74 / 0 omitidas | 114 / 1 omitidas | 33m22s |

### Intel manual solicitado

| Trabajo | Unitarias / omitidas | Rápidas / omitidas | Perf/solo / omitidas | CSV del paquete / omitidas | Duración del job |
| --- | --- | --- | --- | --- | --- |
| [Verify macos-15-intel (csv)](https://github.com/ruzer/freyalab/actions/runs/49446310584/job/152208280750) | En otro job / no ejecutado en este carril | 497 / 0 omitidas | En otro job / no ejecutado en este carril | En otro job / no ejecutado en este carril | 58m20s |
| [Verify macos-15-intel (package)](https://github.com/ruzer/freyalab/actions/runs/49446310584/job/152208280868) | En otro job / no ejecutado en este carril | En otro job / no ejecutado en este carril | En otro job / no ejecutado en este carril | 114 / 1 omitidas | 22m28s |
| [Verify macos-15-intel (shell-md)](https://github.com/ruzer/freyalab/actions/runs/49446310584/job/152208280340) | 3350 / 11 omitidas | 366 / 7 omitidas | 74 / 0 omitidas | En otro job / no ejecutado en este carril | 53m36s |

### Intel posterior, usado por la compuerta del candidato

| Trabajo | Unitarias / omitidas | Rápidas / omitidas | Perf/solo / omitidas | CSV del paquete / omitidas | Duración del job |
| --- | --- | --- | --- | --- | --- |
| [Verify macos-15-intel (csv)](https://github.com/ruzer/freyalab/actions/runs/49457716563/job/152246809940) | En otro job / no ejecutado en este carril | 497 / 0 omitidas | En otro job / no ejecutado en este carril | En otro job / no ejecutado en este carril | 65m12s |
| [Verify macos-15-intel (package)](https://github.com/ruzer/freyalab/actions/runs/49457716563/job/152246809554) | En otro job / no ejecutado en este carril | En otro job / no ejecutado en este carril | En otro job / no ejecutado en este carril | 114 / 1 omitidas | 24m58s |
| [Verify macos-15-intel (shell-md)](https://github.com/ruzer/freyalab/actions/runs/49457716563/job/152246809917) | 3350 / 11 omitidas | 365 + 1 al reintento / 7 omitidas | 74 / 0 omitidas | En otro job / no ejecutado en este carril | 54m19s |

### Reintentos observados

- [Verify macos-15-intel (shell-md), corrida 49457716563](https://github.com/ruzer/freyalab/actions/runs/49457716563):
  - 2026-12-15T04:05:36.0565450Z   ✘   95 [shell] › tests/e2e/project-source.spec.ts:135:1 › el análisis distingue una fuente completa protegida de una muestra, incluso con el proyecto cerrado (25.9s)
  - 2026-12-15T04:05:55.7338180Z   ✓   96 [shell] › tests/e2e/project-source.spec.ts:135:1 › el análisis distingue una fuente completa protegida de una muestra, incluso con el proyecto cerrado (retry #1) (17.9s)

SUCCESS no significa cero flaky. Las omisiones de unitarias (incluidas las pruebas reales de Pandoc no disponibles y diferencias de plataforma), las siete rápidas de shell/md y la del CSV empaquetado se conservan como omisiones, no como aprobadas. Los recuentos de los jobs de CI son distintos de los del humo del candidato.

## Trabajos del candidato

verify-main aprobado sobre el SHA indicado; los cuatro trabajos ejecutaron tipos, unitarias, licencias y empaquetado antes del humo. Las cantidades y duraciones se tomaron de sus resúmenes inspeccionados:

| Trabajo | Unitarias aprobadas / omitidas | Duración del job |
| --- | --- | --- |
| [Package macos-arm64](https://github.com/ruzer/freyalab/actions/runs/49471713406/job/152293568623) | 3350 / 11 | 6m31s |
| [Package macos-x64](https://github.com/ruzer/freyalab/actions/runs/49471713406/job/152293568598) | 3350 / 11 | 14m33s |
| [Package ubuntu-x64](https://github.com/ruzer/freyalab/actions/runs/49471713406/job/152293568535) | 3350 / 11 | 6m26s |
| [Package windows-x64](https://github.com/ruzer/freyalab/actions/runs/49471713406/job/152293568650) | 3347 / 14 | 6m09s |

El workflow sube artefactos con `if: always()`: no se usó la mera existencia de un ZIP como prueba de aprobación. Los archivos JSON y checksums identifican el mismo corte; no se mezclaron corridas ni arquitecturas.

## Candidato anterior no utilizado

[Corrida 49444226025](https://github.com/ruzer/freyalab/actions/runs/49444226025), SHA `cdc4641b18b45dee36cc7a027dbfd86b4da0e7a3`: el DMG Intel falló en `hdiutil` con `Resource busy` antes de las pruebas de humo y main avanzó. Este candidato no se utiliza, sus binarios no se reutilizan y su calificación no se transfiere a `2caed46fdde6a79e3a141658c7e24067941b2dce`. Alpha.3 permanece como borrador independiente sin cambios; alpha.1 es la última versión publicada y alpha.2/alpha.3 fueron candidatos sin publicar.

## Puertas manuales y límites

- Pendiente del propietario: Gatekeeper y cuarentena de una descarga real de ambos DMG.
- Pendiente del propietario: SmartScreen con la descarga real del instalador Windows.
- Pendiente del propietario: montaje de AppImage mediante FUSE; el candidato prueba extracción squashfs.
- Pendiente del propietario: integración del escritorio Linux, accesos y asociaciones; Xvfb no es un escritorio de usuario.
- Pendiente tras publicar: abrir las notas desde Ayuda y Acerca de en la app instalada. Antes de publicar se contrastó el destino previsto, no la resolución pública de una etiqueta aún inexistente.
- Publicación por el propietario: no realizada por la preparación de estos archivos. No se creó manualmente la etiqueta.

Los paquetes carecen de firma comercial y notarización. Los runners macOS 15/Windows Server 2025/Ubuntu 24.04 no acreditan pruebas manuales en macOS 14 o Windows 11. Los hashes verifican correspondencia de bytes y no sustituyen una firma comercial. No se incluyen secretos, perfiles ni URLs temporales firmadas.

Estos archivos describen los binarios verificados localmente y las corridas públicas; su generación no afirma que ya estén adjuntos a un borrador remoto. El operador confirma después el inventario remoto de ocho adjuntos, destino exacto y estado draft/prerelease en el checklist.

## Cierre automatizado y borrador remoto

- [x] Push aprobado en el SHA final y resultados inspeccionados.
- [x] Intel manual aprobado en el mismo SHA y resultado posterior Intel registrado sin ocultar su flaky.
- [x] verify-main y cuatro jobs del candidato aprobados en el mismo SHA.
- [x] Cinco binarios e identidades contrastados, hashes originales/staging verificados.
- [x] Resultados de cada formato contrastados con sus logs y smoke JSON; omisiones/reintentos separados.
- [x] `SHA256SUMS.txt`, `VERIFICATION.json` y `RELEASE-EVIDENCE.md` preparados con datos reales; sin afirmar que ya estén subidos.
- [x] [Borrador alpha.4](https://github.com/ruzer/freyalab/releases/tag/untagged-00a873fd504960856598) verificado por API: destino `2caed46fdde6a79e3a141658c7e24067941b2dce`, tag_name `v0.1.0-alpha.4`, draft y prerelease. Ocho adjuntos con nombres, tamaños y SHA-256 del servidor cotejados con staging; cuerpo igual a las notas aprobadas. Alpha.3 permanece intacta. Sin publicación y sin referencia de etiqueta creada.

## Manual pendiente del propietario

- [ ] Gatekeeper/cuarentena: DMG ARM e Intel descargados realmente.
- [ ] SmartScreen: instalador Windows descargado realmente.
- [ ] AppImage: montaje FUSE.
- [ ] Escritorio Linux: accesos/asociaciones.
- [ ] Después de publicar: enlaces de notas en Ayuda y Acerca de de la app instalada.
- [ ] Publicación por el propietario.

Este registro conserva el corte descartado de `2caed46fdde6a79e3a141658c7e24067941b2dce`; el destino y los ocho adjuntos del reemplazo están pendientes del nuevo candidato calificado. La checklist anterior de alpha.3 se conserva íntegra en [su archivo histórico](release-v0.1.0-alpha.3-candidato.md).

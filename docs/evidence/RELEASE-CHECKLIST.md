# FreyaLab v0.1.0-alpha.5 — checklist de preparación

**Estado:** paso 1 de [ALFA5 #243](https://github.com/ruzer/freyalab/issues/243), pendiente de revisión y fusión del PR de versión. No hay todavía un SHA calificado ni un candidato alpha.5.

Base de preparación: `98cf4023a521a28e2f23814c15aa0bfa8368a813`, con LEC-1 (#236), REL-1 (#239), DSC-1 (#240) y el espaciado de la pista de rango (#241). La [CI de push de esta base](https://github.com/ruzer/freyalab/actions/runs/50410675848) no sustituye la calificación de la futura fusión del PR de versión. El propietario autorizó preparar este PR mientras esa CI termina; si falla, se detiene la preparación y se informa del trabajo fallido.

## Versión y notas

- [x] Versión `0.1.0-alpha.5` en `package.json` y los dos campos de versión del paquete raíz del lockfile; sin cambios de dependencias.
- [ ] Notas [v0.1.0-alpha.5](../releases/v0.1.0-alpha.5.md), desde la plantilla, revisadas por Claude.
- [ ] PR de versión revisado y fusionado por el propietario.

El **SHA calificado será el SHA completo de main después de fusionar el PR de versión**. La base anterior, el head del PR y las aprobaciones de otras revisiones no lo sustituyen. Esta preparación no afirma que los paquetes ya estén construidos, firmados, notarizados o publicados. El registro de alpha.4 que sigue se conserva sin cambios y no acredita alpha.5.

## Corridas del SHA calificado

| Comprobación | SHA completo | Corrida y resultado |
| --- | --- | --- |
| Fusión del PR de versión en main | Pendiente | Pendiente |
| Última CI push de main | Pendiente | Pendiente |
| Última CI Intel manual o programada | Pendiente | Pendiente |
| Release candidate: verify-main y cuatro trabajos de paquetes | Pendiente | Pendiente |

- [ ] Push aprobado en Linux, Windows y macOS Apple silicon sobre el SHA final de main.
- [ ] Intel aprobado sobre ese mismo SHA; si falta, el propietario lanza CI manual sobre main.
- [ ] Entregar al propietario el SHA completo para que lance Release candidate. No lanzarlo ni relanzarlo desde esta preparación.
- [ ] Registrar por plataforma trabajos, duraciones, omisiones y reintentos del candidato. Un archivo subido por un job fallido no acredita aprobación.

## Cinco paquetes del candidato

Los nombres son los esperados; tamaños y hashes permanecen pendientes hasta descargar y comprobar el candidato verde. Los hashes de los DMG del candidato se conservan separados de los hashes finales después de firmar.

| Paquete esperado | Bytes finales | SHA-256 final | Resultado |
| --- | --- | --- | --- |
| `FreyaLab-0.1.0-alpha.5-mac-apple-silicon.dmg` | Pendiente | Pendiente | Pendiente |
| `FreyaLab-0.1.0-alpha.5-mac-intel.dmg` | Pendiente | Pendiente | Pendiente |
| `FreyaLab-0.1.0-alpha.5-win-x64.exe` | Pendiente | Pendiente | Pendiente |
| `FreyaLab-0.1.0-alpha.5-linux-amd64.deb` | Pendiente | Pendiente | Pendiente |
| `FreyaLab-0.1.0-alpha.5-linux-x86_64.AppImage` | Pendiente | Pendiente | Pendiente |

## Auditoría de los dos DMG

| DMG | Volumen esperado | Firma estricta | Notarización app y DMG | Contenido del candidato |
| --- | --- | --- | --- | --- |
| Apple silicon | `FreyaLab 0.1.0-alpha.5 (Apple silicon)` | Pendiente | Pendiente | Pendiente |
| Intel | `FreyaLab 0.1.0-alpha.5 (Intel)` | Pendiente | Pendiente | Pendiente |

- [ ] Confirmar nombres y volúmenes al montar ambos DMG; no inferirlos de la configuración.
- [ ] Firma Developer ID Application del equipo `3UJ75XWK5W` y notarización, como en alpha.4. Si FIR-1 (#242) ya está integrado y el candidato los entrega notarizados, verificar sin repetir la firma local.
- [ ] Comparar con el candidato: `app.asar` idéntico y mismo contenido de los binarios salvo la firma; registrar los hashes antes y después.
- [ ] `codesign --verify --deep --strict` aprobado en ambas apps.
- [ ] `spctl` identifica app y DMG como `Notarized Developer ID` en ambas arquitecturas.
- [ ] `stapler validate` aprobado en las dos apps y los dos DMG.

## Prueba de humo de los DMG finales

| Entorno | Pruebas esperadas | Resultado real |
| --- | --- | --- |
| Apple silicon nativo, perfil aislado | 10 pruebas `@package-smoke` | Pendiente |
| Intel bajo Rosetta, perfil aislado | Misma selección, sin modificar esperas | Pendiente |
| Runner macOS Intel del candidato | Prueba de humo del paquete x64 | Pendiente |

Si el gráfico AN-1b bajo Rosetta sigue en «Preparando motor local» a los 15 s, conservar ese fallo y su resultado real; no ampliar esperas ni sustituir la prueba por otra revisión. Rosetta no acredita una prueba de usuario en un Mac Intel real.

## Evidencia y borrador remoto

- [ ] Regenerar `SHA256SUMS.txt`, `VERIFICATION.json` y `RELEASE-EVIDENCE.md` con los cinco paquetes finales y sus resultados reales; sin secretos, URLs firmadas ni nombre de cuenta.
- [ ] Crear únicamente la prerelease en borrador `v0.1.0-alpha.5`, dirigida al SHA calificado, con las notas aprobadas como cuerpo.
- [ ] Exactamente ocho adjuntos: cinco paquetes y los tres archivos de evidencia. No adjuntar `latest-mac.yml`.
- [ ] Cotejar por API nombres, tamaños y digests del servidor con los locales.
- [ ] Verificar `draft=true`, `prerelease=true`, destino correcto y ausencia de publicación. No crear la etiqueta manualmente.
- [ ] Detenerse para la revisión de Claude y las comprobaciones del propietario. No publicar ni modificar releases o assets publicados; alpha.4 permanece intacta.

## Comprobaciones manuales del propietario

Estas comprobaciones de alpha.5 no heredan resultados de alpha.4 ni de un build local distinto del candidato final.

- [ ] Gatekeeper y cuarentena: descarga real de los dos DMG finales y apertura con doble clic por el propietario.
- [ ] Mac Intel real: prueba de usuario, separada del runner y de Rosetta.
- [ ] SmartScreen: descarga real del instalador Windows.
- [ ] AppImage: montaje mediante FUSE.
- [ ] Escritorio Linux: accesos y asociaciones.
- [ ] Verificación final del borrador y publicación por el propietario.
- [ ] Después de publicar: notas desde Ayuda y Acerca de en la app instalada; PR de documentación para cerrar la checklist y actualizar la frase de firma del README si lo indica el propietario.

---

# FreyaLab v0.1.0-alpha.4 — checklist de la publicación

Commit calificado: `32889ae4e769847281aa269f9927c4e19585f70c`. Candidato: [49721709313](https://github.com/ruzer/freyalab/actions/runs/49721709313).

Pruebas del reemplazo: [resumen](alpha4-candidato-32889ae4-2026-12-16/RELEASE-EVIDENCE.md), [verificación completa](alpha4-candidato-32889ae4-2026-12-16/VERIFICATION.json), [verificación remota](alpha4-candidato-32889ae4-2026-12-16/remote-release-verification.json) y [auditoría macOS](alpha4-candidato-32889ae4-2026-12-16/audit/macos-signature-audit.json).

## Sustitución de los DMG macOS, 2026-12-17

Con autorización del propietario, los dos DMG macOS de la release publicada se sustituyeron por los mismos binarios del candidato, re-firmados con Developer ID Application (equipo `3UJ75XWK5W`) y notarizados por Apple. Se mantuvieron los nombres de archivo. También se actualizaron `SHA256SUMS.txt`, `VERIFICATION.json`, `RELEASE-EVIDENCE.md` y la frase de las notas sobre firma. Las tablas de abajo describen los DMG ad-hoc originales.

- [x] arm64: `c32d6f4f…69d9` → `86952673ba3dca13b4637f24d6f0f87272df908aa682f2353918c879fd47aa18` (224170919 bytes).
- [x] x64: `494ca7b0…ff13` → `39275ca4fd1a6585e06e0401ebef6975467911422109154521d6fd971a31fa74` (231032771 bytes).
- [x] Firma y notarización: `codesign --verify --deep --strict`, `spctl` (app y DMG: *Notarized Developer ID*) y `stapler validate` (app y DMG) aprobados en ambos.
- [x] Mismo contenido: 264 de 281 archivos idénticos, incluido `app.asar`; los 14 Mach-O tienen el mismo código sin firma (como mucho cambia el vmsize de `__LINKEDIT`).
- [x] Release tras la sustitución: sigue publicada como prerelease y la etiqueta apunta a `32889ae4`. Los ocho digests del servidor coinciden con staging y los cinco paquetes, con `SHA256SUMS.txt`. El cuerpo coincide con las notas actualizadas.
- [x] Descarga pública sin sesión del DMG arm64: HTTP 200, SHA-256 correcto, `spctl` *Notarized Developer ID* y ticket válido.
- [x] Gatekeeper con descarga real de ambos DMG notarizados, 2026-12-17, Mac Apple silicon con macOS 27.0.1. Los dos se descargaron en Chrome desde la release publicada. Sus SHA-256 coinciden (`86952673…aa18` y `39275ca4…fa74`) y ambos llevan `com.apple.quarantine` `0081` de Chrome. Según el propietario, las dos apps abrieron sin problema con doble clic; no se registró el texto exacto del aviso. La copia x64 instalada en Aplicaciones conserva la cuarentena, `spctl` la acepta como *Notarized Developer ID* y `stapler validate` aprueba.
- [x] Apertura del DMG x64 en Apple silicon, 2026-12-17: al abrir la copia x64 (`x86_64`), el Mac instaló Rosetta 2 (21:10Z) y la app arrancó. Corre traducida por Rosetta, así que no acredita un Mac Intel real.
- [x] Prueba de humo del paquete x64 notarizado bajo Rosetta 2, 2026-12-17: pasan las 10 pruebas `@package-smoke` del commit `32889ae4`, con la app copiada del DMG descargado y un perfil aislado. En la primera corrida fallaron dos por causas ajenas a la app. «HTML autónomo» necesita `out/renderer/assets` y pasó tras `electron-vite build`. El gráfico de AN-1b no salió de «Preparando motor local» en 15 s. Con esperas de hasta 240 s, ese gráfico pasó en 1,1 min; la misma prueba tarda 6,3 s con el paquete arm64 en el mismo Mac. DuckDB arranca unas diez veces más lento bajo Rosetta. En la CI del candidato, el paquete x64 con firma ad-hoc ya había pasado la prueba de humo en un runner `macos-15-intel`.

## Corridas del SHA calificado

- [CI push de main — 49710611066](https://github.com/ruzer/freyalab/actions/runs/49710611066): SUCCESS, evento `push`, intento 1, SHA `32889ae4e769847281aa269f9927c4e19585f70c`.
- [CI Intel manual — 49710727084](https://github.com/ruzer/freyalab/actions/runs/49710727084): SUCCESS, evento `workflow_dispatch`, intento 1, SHA `32889ae4e769847281aa269f9927c4e19585f70c`.
- [Última CI Intel usada por la compuerta — 49710727084](https://github.com/ruzer/freyalab/actions/runs/49710727084): SUCCESS, evento `workflow_dispatch`, intento 1, SHA `32889ae4e769847281aa269f9927c4e19585f70c`.
- [Release candidate — 49721709313](https://github.com/ruzer/freyalab/actions/runs/49721709313): SUCCESS, evento `workflow_dispatch`, intento 1, SHA `32889ae4e769847281aa269f9927c4e19585f70c`.

## Auditoría individual de ambos DMG

Inspección local de los hashes del candidato mediante montaje de solo lectura, sin abrir la aplicación. La firma ad-hoc no acredita notarización ni sustituye las comprobaciones manuales de descarga.

| DMG | SHA-256 | codesign estricto | Recursos / Info.plist | syspolicy salida | Diagnósticos observados |
| --- | --- | --- | --- | --- | --- |
| FreyaLab-0.1.0-alpha.4-mac-arm64.dmg | `c32d6f4ff1f84fb0be7ab3e8c860b5bfa7a7787e6a8e7ea48ca5e4b7566f69d9` | salida 0 | Sealed Resources v2; Info.plist enlazado | 70 | Warning: Adhoc Signed App; Fatal: Notary Ticket Missing |
| FreyaLab-0.1.0-alpha.4-mac-x64.dmg | `494ca7b0b253904689803b6620457b5ae615a1a4d59f3c222638b9832dc2ff13` | salida 0 | Sealed Resources v2; Info.plist enlazado | 70 | Warning: Adhoc Signed App; Fatal: Notary Ticket Missing |

## Verificación automatizada y borrador remoto

- [x] Push final e Intel manual/último Intel aprobados en el mismo SHA; logs, flaky y omisiones conservados en la evidencia del candidato.
- [x] verify-main y cuatro trabajos del candidato aprobados; cinco binarios originales con hashes y tamaños coincidentes.
- [x] Ambos DMG acreditan codesign --verify --deep --strict; recursos sellados e Info.plist enlazado. Auditoría local de solo lectura, sin abrir la aplicación.
- [x] syspolicy conserva salida 70: Fatal Notary Ticket Missing y Warning Adhoc Signed App. Firma ad-hoc sin notarización.
- [x] SHA256SUMS.txt, VERIFICATION.json y RELEASE-EVIDENCE.md preparados antes de subir; los adjuntos permanecen idénticos después de la comprobación remota.
- [x] [Destino estable v0.1.0-alpha.4](https://github.com/ruzer/freyalab/releases/tag/v0.1.0-alpha.4) verificado por API como release ID `482835567`; la URL estará disponible después de publicar. No se afirma que el enlace público resuelva mientras siga en borrador.
- [x] API comprobada a `2026-12-16T05:40:09.102363+00:00`: destino exacto `32889ae4e769847281aa269f9927c4e19585f70c`, tag_name `v0.1.0-alpha.4`, draft=true, prerelease=true, published_at=null; cuerpo idéntico a las notas del SHA aprobado.
- [x] Exactamente ocho adjuntos cotejados por nombre, tamaño y SHA-256 del servidor con staging; alpha.3 permanece idéntica al snapshot previo. Sin publicación ni referencia de etiqueta creada.

| Adjunto | ID remoto | Bytes | SHA-256 |
| --- | --- | --- | --- |
| FreyaLab-0.1.0-alpha.4-linux-amd64.deb | 888808217 | 170291568 | `9ccead322b99ffb88a9ca4b40b9e87d101190b4d549c79f14bf4c269c436a4a4` |
| FreyaLab-0.1.0-alpha.4-linux-x86_64.AppImage | 888816799 | 215566360 | `3f04623a668b3790038a86ab83892a8f38f4a77989d15370d5147cc96fb739fc` |
| FreyaLab-0.1.0-alpha.4-mac-arm64.dmg | 888842738 | 225369287 | `c32d6f4ff1f84fb0be7ab3e8c860b5bfa7a7787e6a8e7ea48ca5e4b7566f69d9` |
| FreyaLab-0.1.0-alpha.4-mac-x64.dmg | 888851380 | 230954601 | `494ca7b0b253904689803b6620457b5ae615a1a4d59f3c222638b9832dc2ff13` |
| FreyaLab-0.1.0-alpha.4-win-x64.exe | 888863759 | 179741903 | `8f5ece78812784a789e271401f4c69b73fed2f29c8dbce96132b6a1d31443dcd` |
| RELEASE-EVIDENCE.md | 888871309 | 21369 | `76dc98830a062acf020114eb5658c21cbb381a4f8a0ca48999209ce0eca1847c` |
| SHA256SUMS.txt | 888871444 | 521 | `b1633639c721328c174aff652c28da0843549aceabb4816d74314fc71a8d5eb1` |
| VERIFICATION.json | 888871644 | 47737 | `ca1bd9207d0414cc839ea514ff5cbe2d184db5d94dc6e87c4df2aaa92b282ba1` |

Prueba remota separada: [remote-release-verification.json](alpha4-candidato-32889ae4-2026-12-16/remote-release-verification.json), SHA-256 `b87bc6082177eb0e4b34778a230d1fbffd1872048c0f75b33e64d20fb18d549c`. Esta checklist no forma parte de los ocho adjuntos y no provoca un ciclo de digests.

## Puertas manuales del propietario

- [x] Gatekeeper/cuarentena ARM, 2026-12-16, Mac Apple silicon con macOS 27.0.1: descarga real del borrador en Chrome; SHA-256 `c32d6f4ff1f84fb0be7ab3e8c860b5bfa7a7787e6a8e7ea48ca5e4b7566f69d9` coincide; `com.apple.quarantine` presente (`0081`, Chrome) y heredado por la app copiada al Escritorio. Al abrirla, macOS avisó que no podía verificarla y el propietario la abrió con «Abrir igualmente» en Privacidad y seguridad. No apareció «está dañada». «Acerca de»: 0.1.0-alpha.4, compilación `32889ae`, arm64. Un `open` lanzado antes desde una terminal automatizada arrancó la app sin aviso; no cuenta como prueba de usuario.
- [x] Gatekeeper/cuarentena Intel, 2026-12-17: el DMG x64 notarizado pasó Gatekeeper en Apple silicon con Rosetta 2 (ver «Sustitución de los DMG macOS»).
- [ ] Ejecución en un Mac Intel real: pendiente. Hay prueba de humo en el runner Intel de la CI (ad-hoc) y bajo Rosetta 2 (notarizado), pero ninguna prueba de usuario en hardware Intel.
- [ ] SmartScreen: instalador Windows descargado realmente.
- [ ] AppImage: montaje FUSE.
- [ ] Escritorio Linux: accesos y asociaciones.
- [x] Después de publicar, 2026-12-16: «Notas de la versión» de Acerca de y de Ayuda abre `https://github.com/ruzer/freyalab/releases/tag/v0.1.0-alpha.4`, que responde 200 sin sesión. También responden 200 «Código fuente», la documentación, `SECURITY.md` y los nueve enlaces de las notas; «Reportar problema» lleva al inicio de sesión de GitHub. La URL se tomó del código de la app (`AboutDialog.svelte` y el menú Ayuda de `App.svelte`) y se comprobó por HTTP, sin pulsarla en una app instalada. La búsqueda de actualizaciones (`selectRelease`) ofrece alpha.4 a una instalación de alpha.2 con la respuesta pública de la API.
- [x] Publicación: prerelease publicada el 2026-12-16T14:45:23Z por Codex, con autorización escrita del propietario. La etiqueta `v0.1.0-alpha.4` apunta a `32889ae4e769847281aa269f9927c4e19585f70c`. Los ocho adjuntos conservan sus digests, el borrador de alpha.3 se eliminó y alpha.1 sigue publicada.

Decisión del propietario, 2026-12-16: publicar alpha.4 con Gatekeeper Intel, SmartScreen, AppImage FUSE y escritorio Linux pendientes, como en alpha.1. Siguen sin acreditar hasta que se comprueben.

## HISTÓRICO DESCARTADO — corte 2026-12-15, conservado el 2026-12-16

> El contenido siguiente corresponde exclusivamente al candidato descartado `2caed46fdde6a79e3a141658c7e24067941b2dce`. Sus checks marcados y afirmaciones remotas describen aquel corte y no acreditan el reemplazo. Se preserva su advertencia de firma inválida. El antiguo enlace untagged se cambió por https://github.com/ruzer/freyalab/releases/tag/v0.1.0-alpha.4, disponible después de publicar.

### Candidato descartado — FreyaLab v0.1.0-alpha.4

> **Descartado el 2026-12-15 por firma macOS inválida.** La corrida `49471713406` y los hashes de `2caed46` descritos abajo siguen siendo evidencia histórica de esos bytes, pero no autorizan publicar sus paquetes. La app ARM no sella recursos ni enlaza Info.plist; la x64 no está firmada. Ambas fallan `codesign --verify --deep --strict`. [Rojo y verificación del arreglo](macos-adhoc-2026-12-15.md). El borrador remoto aún contiene esos archivos: se sustituirán los cinco paquetes y los tres adjuntos de evidencia únicamente tras fusionar el arreglo, calificar el nuevo SHA de main en push e Intel y generar un candidato nuevo. Las compilaciones locales del arreglo no son ese candidato.

Commit de código y notas: `2caed46fdde6a79e3a141658c7e24067941b2dce`. Binarios originales del candidato, sin reconstrucción local ni modificación de contenido.

- [CI push de main](https://github.com/ruzer/freyalab/actions/runs/49445268532): SUCCESS, intento 1, siete Verify de Linux, Windows y macOS ARM.
- [CI Intel manual](https://github.com/ruzer/freyalab/actions/runs/49446310584): SUCCESS, intento 1, mismo SHA.
- [Última CI Intel usada por la compuerta](https://github.com/ruzer/freyalab/actions/runs/49457716563): schedule, SUCCESS, intento 1, mismo SHA. No se sustituye por la manual anterior para ocultar sus reintentos.
- [Release candidate](https://github.com/ruzer/freyalab/actions/runs/49471713406): SUCCESS, intento 1; verify-main y los cuatro trabajos de paquetes aprobados.

#### Archivos comprobados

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

#### CI del SHA final

##### Push Linux / Windows / macOS ARM

| Trabajo | Unitarias / omitidas | Rápidas / omitidas | Perf/solo / omitidas | CSV del paquete / omitidas | Duración del job |
| --- | --- | --- | --- | --- | --- |
| [Verify macos-15 (csv)](https://github.com/ruzer/freyalab/actions/runs/49445268532/job/152204673665) | En otro job / no ejecutado en este carril | 497 / 0 omitidas | En otro job / no ejecutado en este carril | En otro job / no ejecutado en este carril | 32m43s |
| [Verify macos-15 (package)](https://github.com/ruzer/freyalab/actions/runs/49445268532/job/152204673333) | En otro job / no ejecutado en este carril | En otro job / no ejecutado en este carril | En otro job / no ejecutado en este carril | 114 / 1 omitidas | 18m05s |
| [Verify macos-15 (shell-md)](https://github.com/ruzer/freyalab/actions/runs/49445268532/job/152204673825) | 3350 / 11 omitidas | 366 / 7 omitidas | 74 / 0 omitidas | En otro job / no ejecutado en este carril | 28m43s |
| [Verify ubuntu-24.04 (csv-package)](https://github.com/ruzer/freyalab/actions/runs/49445268532/job/152204673520) | En otro job / no ejecutado en este carril | 497 / 0 omitidas | En otro job / no ejecutado en este carril | 114 / 1 omitidas | 30m18s |
| [Verify ubuntu-24.04 (shell-md)](https://github.com/ruzer/freyalab/actions/runs/49445268532/job/152204673735) | 3350 / 11 omitidas | 366 / 7 omitidas | 74 / 0 omitidas | En otro job / no ejecutado en este carril | 24m35s |
| [Verify windows-2025 (csv)](https://github.com/ruzer/freyalab/actions/runs/49445268532/job/152204673780) | En otro job / no ejecutado en este carril | 497 / 0 omitidas | En otro job / no ejecutado en este carril | En otro job / no ejecutado en este carril | 28m55s |
| [Verify windows-2025 (shell-md)](https://github.com/ruzer/freyalab/actions/runs/49445268532/job/152204673704) | 3347 / 14 omitidas | 370 / 7 omitidas | 74 / 0 omitidas | 114 / 1 omitidas | 33m22s |

##### Intel manual solicitado

| Trabajo | Unitarias / omitidas | Rápidas / omitidas | Perf/solo / omitidas | CSV del paquete / omitidas | Duración del job |
| --- | --- | --- | --- | --- | --- |
| [Verify macos-15-intel (csv)](https://github.com/ruzer/freyalab/actions/runs/49446310584/job/152208280750) | En otro job / no ejecutado en este carril | 497 / 0 omitidas | En otro job / no ejecutado en este carril | En otro job / no ejecutado en este carril | 58m20s |
| [Verify macos-15-intel (package)](https://github.com/ruzer/freyalab/actions/runs/49446310584/job/152208280868) | En otro job / no ejecutado en este carril | En otro job / no ejecutado en este carril | En otro job / no ejecutado en este carril | 114 / 1 omitidas | 22m28s |
| [Verify macos-15-intel (shell-md)](https://github.com/ruzer/freyalab/actions/runs/49446310584/job/152208280340) | 3350 / 11 omitidas | 366 / 7 omitidas | 74 / 0 omitidas | En otro job / no ejecutado en este carril | 53m36s |

##### Intel posterior, usado por la compuerta del candidato

| Trabajo | Unitarias / omitidas | Rápidas / omitidas | Perf/solo / omitidas | CSV del paquete / omitidas | Duración del job |
| --- | --- | --- | --- | --- | --- |
| [Verify macos-15-intel (csv)](https://github.com/ruzer/freyalab/actions/runs/49457716563/job/152246809940) | En otro job / no ejecutado en este carril | 497 / 0 omitidas | En otro job / no ejecutado en este carril | En otro job / no ejecutado en este carril | 65m12s |
| [Verify macos-15-intel (package)](https://github.com/ruzer/freyalab/actions/runs/49457716563/job/152246809554) | En otro job / no ejecutado en este carril | En otro job / no ejecutado en este carril | En otro job / no ejecutado en este carril | 114 / 1 omitidas | 24m58s |
| [Verify macos-15-intel (shell-md)](https://github.com/ruzer/freyalab/actions/runs/49457716563/job/152246809917) | 3350 / 11 omitidas | 365 + 1 al reintento / 7 omitidas | 74 / 0 omitidas | En otro job / no ejecutado en este carril | 54m19s |

##### Reintentos observados

- [Verify macos-15-intel (shell-md), corrida 49457716563](https://github.com/ruzer/freyalab/actions/runs/49457716563):
  - 2026-12-15T04:05:36.0565450Z   ✘   95 [shell] › tests/e2e/project-source.spec.ts:135:1 › el análisis distingue una fuente completa protegida de una muestra, incluso con el proyecto cerrado (25.9s)
  - 2026-12-15T04:05:55.7338180Z   ✓   96 [shell] › tests/e2e/project-source.spec.ts:135:1 › el análisis distingue una fuente completa protegida de una muestra, incluso con el proyecto cerrado (retry #1) (17.9s)

SUCCESS no significa cero flaky. Las omisiones de unitarias (incluidas las pruebas reales de Pandoc no disponibles y diferencias de plataforma), las siete rápidas de shell/md y la del CSV empaquetado se conservan como omisiones, no como aprobadas. Los recuentos de los jobs de CI son distintos de los del humo del candidato.

#### Trabajos del candidato

verify-main aprobado sobre el SHA indicado; los cuatro trabajos ejecutaron tipos, unitarias, licencias y empaquetado antes del humo. Las cantidades y duraciones se tomaron de sus resúmenes inspeccionados:

| Trabajo | Unitarias aprobadas / omitidas | Duración del job |
| --- | --- | --- |
| [Package macos-arm64](https://github.com/ruzer/freyalab/actions/runs/49471713406/job/152293568623) | 3350 / 11 | 6m31s |
| [Package macos-x64](https://github.com/ruzer/freyalab/actions/runs/49471713406/job/152293568598) | 3350 / 11 | 14m33s |
| [Package ubuntu-x64](https://github.com/ruzer/freyalab/actions/runs/49471713406/job/152293568535) | 3350 / 11 | 6m26s |
| [Package windows-x64](https://github.com/ruzer/freyalab/actions/runs/49471713406/job/152293568650) | 3347 / 14 | 6m09s |

El workflow sube artefactos con `if: always()`: no se usó la mera existencia de un ZIP como prueba de aprobación. Los archivos JSON y checksums identifican el mismo corte; no se mezclaron corridas ni arquitecturas.

#### Candidato anterior no utilizado

[Corrida 49444226025](https://github.com/ruzer/freyalab/actions/runs/49444226025), SHA `cdc4641b18b45dee36cc7a027dbfd86b4da0e7a3`: el DMG Intel falló en `hdiutil` con `Resource busy` antes de las pruebas de humo y main avanzó. Este candidato no se utiliza, sus binarios no se reutilizan y su calificación no se transfiere a `2caed46fdde6a79e3a141658c7e24067941b2dce`. Alpha.3 permanece como borrador independiente sin cambios; alpha.1 es la última versión publicada y alpha.2/alpha.3 fueron candidatos sin publicar.

#### Puertas manuales y límites

- Pendiente del propietario: Gatekeeper y cuarentena de una descarga real de ambos DMG.
- Pendiente del propietario: SmartScreen con la descarga real del instalador Windows.
- Pendiente del propietario: montaje de AppImage mediante FUSE; el candidato prueba extracción squashfs.
- Pendiente del propietario: integración del escritorio Linux, accesos y asociaciones; Xvfb no es un escritorio de usuario.
- Pendiente tras publicar: abrir las notas desde Ayuda y Acerca de en la app instalada. Antes de publicar se contrastó el destino previsto, no la resolución pública de una etiqueta aún inexistente.
- Publicación por el propietario: no realizada por la preparación de estos archivos. No se creó manualmente la etiqueta.

Los paquetes carecen de firma comercial y notarización. Los runners macOS 15/Windows Server 2025/Ubuntu 24.04 no acreditan pruebas manuales en macOS 14 o Windows 11. Los hashes verifican correspondencia de bytes y no sustituyen una firma comercial. No se incluyen secretos, perfiles ni URLs temporales firmadas.

Estos archivos describen los binarios verificados localmente y las corridas públicas; su generación no afirma que ya estén adjuntos a un borrador remoto. El operador confirma después el inventario remoto de ocho adjuntos, destino exacto y estado draft/prerelease en el checklist.

#### Cierre automatizado y borrador remoto

- [x] Push aprobado en el SHA final y resultados inspeccionados.
- [x] Intel manual aprobado en el mismo SHA y resultado posterior Intel registrado sin ocultar su flaky.
- [x] verify-main y cuatro jobs del candidato aprobados en el mismo SHA.
- [x] Cinco binarios e identidades contrastados, hashes originales/staging verificados.
- [x] Resultados de cada formato contrastados con sus logs y smoke JSON; omisiones/reintentos separados.
- [x] `SHA256SUMS.txt`, `VERIFICATION.json` y `RELEASE-EVIDENCE.md` preparados con datos reales; sin afirmar que ya estén subidos.
- [x] [Borrador alpha.4](https://github.com/ruzer/freyalab/releases/tag/v0.1.0-alpha.4) verificado por API: destino `2caed46fdde6a79e3a141658c7e24067941b2dce`, tag_name `v0.1.0-alpha.4`, draft y prerelease. Ocho adjuntos con nombres, tamaños y SHA-256 del servidor cotejados con staging; cuerpo igual a las notas aprobadas. Alpha.3 permanece intacta. Sin publicación y sin referencia de etiqueta creada.

#### Manual pendiente del propietario

- [ ] Gatekeeper/cuarentena: DMG ARM e Intel descargados realmente.
- [ ] SmartScreen: instalador Windows descargado realmente.
- [ ] AppImage: montaje FUSE.
- [ ] Escritorio Linux: accesos/asociaciones.
- [ ] Después de publicar: enlaces de notas en Ayuda y Acerca de de la app instalada.
- [ ] Publicación por el propietario.

Este registro conserva el corte descartado de `2caed46fdde6a79e3a141658c7e24067941b2dce`; el destino y los ocho adjuntos del reemplazo están pendientes del nuevo candidato calificado. La checklist anterior de alpha.3 se conserva íntegra en [su archivo histórico](release-v0.1.0-alpha.3-candidato.md).

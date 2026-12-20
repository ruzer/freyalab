# FreyaLab v0.1.0-alpha.5 — publicada (2026-12-20)

**Estado:** prerelease publicada el 2026-12-20 a las 22:37:01 UTC, verificada por API: `draft=false`, `prerelease=true`, `published_at=2026-12-20T22:37:01Z`. SHA calificado y destino de la etiqueta `v0.1.0-alpha.5`: `5654de71b81e9d82df3c33965dceb6ed236012c2`. Release ID: `490274143`. [Release publicada](https://github.com/ruzer/freyalab/releases/tag/v0.1.0-alpha.5).

El propietario confirmó la revisión final de Claude y la prueba de Gatekeeper en Apple silicon. Siguen pendientes las comprobaciones manuales indicadas al final. Esta sección registra los paquetes publicados de alpha.5; el bloque histórico de alpha.4 se conserva byte a byte. La [evidencia conservada](alpha5/README.md) describe la preparación del candidato y las verificaciones realizadas antes de publicar; sus estados de borrador son históricos.

La publicación conserva el SHA calificado indicado arriba. Integrar esta documentación o nuevos cambios en main no cambia el destino de la etiqueta ni transfiere las CI del candidato a otro SHA.

## Versión y cuerpo del release

- [x] Versión `0.1.0-alpha.5` y destino `5654de71b81e9d82df3c33965dceb6ed236012c2` correspondientes al candidato aprobado.
- [x] [Original de notas del SHA conservado](alpha5/release-notes-original-5654de71.md): SHA-256 `9503a3526d389239db78feb814e51187ebade016ca9c06141cdb4339429e5883`.
- [x] [Notas finales](../releases/v0.1.0-alpha.5.md) iguales al cuerpo cotejado con la API: SHA-256 `526d4da3886fe09a2cb09a2bb3b8f0b69a98ea2bddbc4a4ca30302cec7b030cd`.
- [x] Exactamente seis diferencias autorizadas entre las notas del SHA y el cuerpo remoto:

1. Introducción: «Cambios desde [FreyaLab v0.1.0-alpha.4](https://github.com/ruzer/freyalab/releases/tag/v0.1.0-alpha.4).».
2. Eliminada únicamente la frase «La separación entre el texto y los atajos mejora su lectura.».
3. Evidencia en presente: «identificarán» → «identifican» y «Distinguirán» → «Distinguen».
4. Párrafo de preparación de firma sustituido entero por «Los DMG de macOS están firmados con Developer ID y notarizados por Apple.».
5. Imagen de la guía fijada al commit calificado: `https://raw.githubusercontent.com/ruzer/freyalab/5654de71b81e9d82df3c33965dceb6ed236012c2/docs/design/descarga-que-mac-tengo.svg`.
6. Durante la preparación del borrador, selflink de la versión aún no publicada sustituido por «Descarga los archivos adjuntos en la sección **Assets**, al final de esta página.».

- [x] Ningún otro cambio de palabras o formato en el cuerpo. La copia de las notas originales conserva exactamente los bytes del commit calificado; las notas finales del repositorio reproducen el cuerpo de la release publicada.

## Corridas del SHA calificado

| Comprobación | Corrida | Resultado |
|---|---|---|
| CI push de main | [50548662368](https://github.com/ruzer/freyalab/actions/runs/50548662368) | success, intento 1; mismo SHA |
| Intel manual complementaria | [50567341948](https://github.com/ruzer/freyalab/actions/runs/50567341948) | success, intento 1; mismo SHA |
| Última Intel, nocturna | [50631479787](https://github.com/ruzer/freyalab/actions/runs/50631479787) | success, intento 1; mismo SHA |
| Release candidate | [50646777528](https://github.com/ruzer/freyalab/actions/runs/50646777528) | success, intento 1; mismo SHA |

- [x] Siete partes Verify del push y tres partes de cada CI Intel aprobadas. La última Intel es la nocturna, posterior a la manual.
- [x] Compuerta de main y cuatro jobs de paquetes del candidato aprobados.
- [x] Conservado el flaky de Windows CSV: `sim3b-column-cleaning.spec.ts:142`; primer intento sin estado de vista previa tras 15.000 ms; retry #1 aprobado. Resultado final: 510 aprobadas y 1 flaky, sin fallo final. No se atribuye una causa.
- [x] Omisiones y resultados de las trece partes conservados en [VERIFICATION.json](alpha5/VERIFICATION.json) y [RELEASE-EVIDENCE.md](alpha5/RELEASE-EVIDENCE.md); no se presentan las omisiones como pruebas ejecutadas.

## Cinco paquetes finales

| Paquete | Bytes finales | SHA-256 original | SHA-256 final |
|---|---:|---|---|
| `FreyaLab-0.1.0-alpha.5-mac-apple-silicon.dmg` | 224206552 | `1286aabcd38a5d61fe7b087ade844dc47e10ff4801229b7ee521600a5940a186` | `cda617f551db8effd3fb363f432a329d3884d034a7169d1a8644c1e8908f4356` |
| `FreyaLab-0.1.0-alpha.5-mac-intel.dmg` | 231044732 | `188553d5ffbf5c4eb9078a98915a199f234aa9980eb21a391bb652ea254eb246` | `ad4aae5a2e34c6be2773482f7038444e26296b28427335f15fcff41c851374d9` |
| `FreyaLab-0.1.0-alpha.5-win-x64.exe` | 179759089 | `4b7eea198f14df06dc259d87e151973f42c23e8ec3df4d169c8e2a269165821c` | `4b7eea198f14df06dc259d87e151973f42c23e8ec3df4d169c8e2a269165821c` |
| `FreyaLab-0.1.0-alpha.5-linux-amd64.deb` | 170263084 | `51819546eb30570654f0df3d9b8b647fc3ecbc538930f291e35a1eecff09775a` | `51819546eb30570654f0df3d9b8b647fc3ecbc538930f291e35a1eecff09775a` |
| `FreyaLab-0.1.0-alpha.5-linux-x86_64.AppImage` | 215595008 | `603fed20624de49c2b9f90ecadae86b01b21251d323b1d5e13eb6d4d5b5f01c2` | `603fed20624de49c2b9f90ecadae86b01b21251d323b1d5e13eb6d4d5b5f01c2` |

- [x] Windows y Linux permanecen idénticos a sus originales del candidato.
- [x] Los cinco formatos originales registraron 10/10 de humo cada uno: 50 ejecuciones sin omisiones, fallos ni flaky. Los DMG originales tenían firma ad hoc y notarización omitida.

## Validaciones de macOS y contenido preservado

- [x] Apps y DMG finales con Developer ID Application, equipo `3UJ75XWK5W`, timestamp y firma estricta aprobados; ninguna identidad personal se registra aquí.
- [x] Notarización Accepted y SHA-256 del archivo subido cotejado con el log en ambas apps y ambos DMG.
- [x] Staple y validación de tickets aprobados; `spctl` identifica app y DMG como `Notarized Developer ID`.
- [x] `hdiutil verify` y copia final de ambos DMG con hashes coincidentes.
- [x] Aplicación sin recompilar; `app.asar`, Info.plist, entitlements, enlaces y otros recursos preservados. Auditoría nativa independiente: 14/14 objetos por arquitectura.
- [x] Contenedor creado desde esas mismas apps, con identidad entre fuente y app montada y nombres de volumen comprobados.

| Arquitectura | Volumen verificado | app.asar SHA-256 | Código nativo | Avisos notarización app/DMG |
|---|---|---|---|---|
| arm64 | FreyaLab 0.1.0-alpha.5 (Apple silicon) | `e16d5680aae1fcc1712701bb02663d8ec3920e74c8c8be9c123290b926f68fc7` | 14/14 | 0/0 |
| x64 | FreyaLab 0.1.0-alpha.5 (Intel) | `e16d5680aae1fcc1712701bb02663d8ec3920e74c8c8be9c123290b926f68fc7` | 14/14 | 0/0 |

## Humo de los DMG finales

| Entorno | Expected | Unexpected | Skipped | Flaky | Resultado real |
|---|---:|---:|---:|---:|---|
| Apple silicon nativo | 10 | 0 | 0 | 0 | passed |
| Intel bajo Rosetta | 9 | 1 | 0 | 0 | RECORDED_ROSETTA_LIMITATION |

AN-1b bajo Rosetta conserva el fallo real del matcher del gráfico a los 15 s. El contexto de esa tentativa acredita «Preparando motor local». Se registra la limitación permitida por ALFA5 #243; no se amplió la espera ni se transforma 9/10 en 10/10. La prueba Intel válida del candidato original aprobó 10/10 en su runner.

## Verificación remota anterior a la publicación

- [x] Antes de publicar, la API registró `draft=true`, `prerelease=true`, `published_at=null`, etiqueta `v0.1.0-alpha.5` y destino SHA calificado. Ese estado se conserva como evidencia histórica, no como estado actual.
- [x] Exactamente ocho adjuntos: cinco paquetes y tres metadatos, sin `latest-mac.yml`.
- [x] Antes de publicar se cotejaron nombres, tamaños y los ocho digests de la API con los archivos locales finales.
- [x] El 2026-12-20 a las 21:57:34 UTC, la [comprobación API final](alpha5/final-verification.json) registró main en el SHA calificado y las releases publicadas sin cambios. Esta observación precede a la integración de esta documentación y no describe un futuro head de main.
- [x] La corrección de los dos enlaces conservó el mismo release ID y los ocho activos con sus identidades y bytes. La ruta provisional privada generada entonces por GitHub permanece solo en los informes históricos; la tabla siguiente usa las URL públicas estables.
- [x] Cadena externa conservada en [remote-release-verification.json](alpha5/remote-release-verification.json), con la [corrección del cuerpo](alpha5/body-fix-verification.json). Esta checklist queda fuera de los ocho adjuntos y evita ciclos de hashes de los metadatos.

Tras publicar se verificaron por API los mismos ocho asset ID, tamaños y digests. La tabla usa las ocho URL públicas estables bajo `v0.1.0-alpha.5`, comprobadas con peticiones HEAD sin autenticación y sin volver a descargar los paquetes. Los informes anteriores conservan las rutas provisionales del borrador como historia; no se reescriben ni describen el estado actual.

| Adjunto | Bytes | SHA-256 local y del servidor |
|---|---:|---|
| [FreyaLab-0.1.0-alpha.5-linux-amd64.deb](https://github.com/ruzer/freyalab/releases/download/v0.1.0-alpha.5/FreyaLab-0.1.0-alpha.5-linux-amd64.deb) | 170263084 | `51819546eb30570654f0df3d9b8b647fc3ecbc538930f291e35a1eecff09775a` |
| [FreyaLab-0.1.0-alpha.5-linux-x86_64.AppImage](https://github.com/ruzer/freyalab/releases/download/v0.1.0-alpha.5/FreyaLab-0.1.0-alpha.5-linux-x86_64.AppImage) | 215595008 | `603fed20624de49c2b9f90ecadae86b01b21251d323b1d5e13eb6d4d5b5f01c2` |
| [FreyaLab-0.1.0-alpha.5-mac-apple-silicon.dmg](https://github.com/ruzer/freyalab/releases/download/v0.1.0-alpha.5/FreyaLab-0.1.0-alpha.5-mac-apple-silicon.dmg) | 224206552 | `cda617f551db8effd3fb363f432a329d3884d034a7169d1a8644c1e8908f4356` |
| [FreyaLab-0.1.0-alpha.5-mac-intel.dmg](https://github.com/ruzer/freyalab/releases/download/v0.1.0-alpha.5/FreyaLab-0.1.0-alpha.5-mac-intel.dmg) | 231044732 | `ad4aae5a2e34c6be2773482f7038444e26296b28427335f15fcff41c851374d9` |
| [FreyaLab-0.1.0-alpha.5-win-x64.exe](https://github.com/ruzer/freyalab/releases/download/v0.1.0-alpha.5/FreyaLab-0.1.0-alpha.5-win-x64.exe) | 179759089 | `4b7eea198f14df06dc259d87e151973f42c23e8ec3df4d169c8e2a269165821c` |
| [RELEASE-EVIDENCE.md](https://github.com/ruzer/freyalab/releases/download/v0.1.0-alpha.5/RELEASE-EVIDENCE.md) | 7722 | `5753d9523d23a8c9552f8bd62c0a40a8025994862c84cb109ae7bf419cf47bf8` |
| [SHA256SUMS.txt](https://github.com/ruzer/freyalab/releases/download/v0.1.0-alpha.5/SHA256SUMS.txt) | 531 | `e9da3430ad000168e7836e2a64b797abf5199ea8a48de7dc098a5c500430cf91` |
| [VERIFICATION.json](https://github.com/ruzer/freyalab/releases/download/v0.1.0-alpha.5/VERIFICATION.json) | 23466 | `32c5d570ddb25a52f75ceaf2b663bbe3598ae9a6f530ed38b33f169b1f8dd51e` |

## Enlaces, imagen y descargas reales anteriores a la publicación

- [x] Los tres destinos del cuerpo respondieron HTTP 200: SVG fijado al SHA, release alpha.4 y documento alpha.4. El fragmento `#límites` corresponde al permalink real de GitHub. Se conservan las comprobaciones [antes](alpha5/body-links-red.json) y [después de la corrección](alpha5/body-links-green.json).
- [x] [Chrome, dentro del borrador autenticado](alpha5/browser-verification.json): guía cargada con tamaño natural 760 × 340 y ocho adjuntos visibles.
- [x] Descarga real de `SHA256SUMS.txt` en Chrome: 531 bytes; SHA-256 `e9da3430ad000168e7836e2a64b797abf5199ea8a48de7dc098a5c500430cf91`, idéntico al archivo esperado.
- [x] Ocho descargas reales por API autenticada y asset ID inmutable: tamaños y SHA-256 descargados coinciden con los digests de la API y los ocho archivos finales. Los IDs se reconciliaron con el snapshot del borrador de ese momento, aunque la ruta provisional cambió.
- [x] [Informe canónico de las descargas](alpha5/downloaded-assets-verification.json): status passed, downloadCount=8 y passedCount=8. El primer intento sin red, con cero bytes, permanece en el archivo local de trabajo, fuera de esta evidencia integrada, y no acredita esta comprobación.
- [x] [Enlaces de los tres metadatos descargados](alpha5/downloaded-metadata-links-verification.json): cuatro URL públicas de las corridas verificadas, sin tokens. Esto acredita disponibilidad de los enlaces, sin volver a calificar las CI.

Estas descargas y la visualización del borrador no ejecutan los instaladores ni sustituyen Gatekeeper, SmartScreen o las demás pruebas manuales de usuario.


## Revisión final, publicación y comprobaciones manuales

Las evaluaciones locales `spctl` no sustituyen una descarga real con cuarentena. La CI Intel y Rosetta no acreditan un Mac Intel de usuario. Los resultados comunicados por el propietario se distinguen de las comprobaciones por API.

- [x] Revisión final de Claude aprobada, según confirmó el propietario: los DMG descargados conservaron sus digests y los nombres de volumen previstos; `codesign`, `spctl` y `stapler` aprobaron. Esto no acredita por sí solo Gatekeeper Intel.
- [x] Gatekeeper y cuarentena Apple silicon, 2026-12-20, según el propietario: descarga real del DMG arm64 en Chrome con cuarentena, apertura con el aviso normal de aplicación descargada de Internet e instalación de FreyaLab `0.1.0-alpha.5` arm64. No se atribuye esta experiencia al paquete Intel.
- [x] Publicación autorizada por el propietario: prerelease publicada el 2026-12-20T22:37:01Z. La API confirma release ID `490274143`, `draft=false`, `prerelease=true`, etiqueta `v0.1.0-alpha.5` dirigida a `5654de71b81e9d82df3c33965dceb6ed236012c2` y los mismos ocho adjuntos, asset ID, tamaños y digests.
- [x] Documentación de publicación actualizada: estado público, ocho URL de descarga estables y frase de firma del README referida a alpha.5. Cierre de ALFA5 #243 autorizado por el propietario al fusionar este PR; las comprobaciones pendientes conservan su estado.
- [ ] Gatekeeper y cuarentena Intel: descarga real del DMG Intel y apertura con doble clic, separada del resultado Apple silicon y de las evaluaciones `spctl`.
- [ ] Mac Intel real: prueba de usuario, separada del runner y de Rosetta.
- [ ] SmartScreen: descarga real del instalador Windows.
- [ ] AppImage: montaje normal mediante FUSE.
- [ ] Escritorio Linux: accesos y asociaciones.
- [ ] Después de publicar: comprobar las notas desde Ayuda y Acerca de en la app instalada. No se ha comunicado una prueba de esos enlaces en alpha.5.

Integridad histórica: el bloque alpha.4 que sigue conserva SHA-256 `258e7763eae25af9f03b480f4c8965eac89f3fba5cc4688b70793ccd0887a3f1`.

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

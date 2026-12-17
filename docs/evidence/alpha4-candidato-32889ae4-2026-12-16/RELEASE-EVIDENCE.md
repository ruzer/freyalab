# FreyaLab v0.1.0-alpha.4 — evidencia de la publicación

## Sustitución de los DMG macOS, 2026-12-17

Los dos DMG macOS de la release se sustituyeron por los mismos binarios del candidato, re-firmados con **Developer ID Application** (equipo `3UJ75XWK5W`) y **notarizados por Apple**, con el ticket grabado en la app y en el DMG. No se recompiló nada. Los demás paquetes no cambian.

| Archivo | SHA-256 anterior (ad-hoc) | SHA-256 actual (notarizado) | Bytes actuales |
| --- | --- | --- | --- |
| FreyaLab-0.1.0-alpha.4-mac-arm64.dmg | `c32d6f4ff1f84fb0be7ab3e8c860b5bfa7a7787e6a8e7ea48ca5e4b7566f69d9` | `86952673ba3dca13b4637f24d6f0f87272df908aa682f2353918c879fd47aa18` | 224170919 |
| FreyaLab-0.1.0-alpha.4-mac-x64.dmg | `494ca7b0b253904689803b6620457b5ae615a1a4d59f3c222638b9832dc2ff13` | `39275ca4fd1a6585e06e0401ebef6975467911422109154521d6fd971a31fa74` | 231032771 |

- `codesign --verify --deep --strict`, `spctl` (app y DMG: *Notarized Developer ID*) y `stapler validate` aprobados en ambos.
- Contenido frente al DMG ad-hoc: 264 de 281 archivos idénticos, incluido `app.asar`. Los 14 Mach-O solo cambian por la firma: sin firma, su código es idéntico.
- Ejecución empaquetada: arm64 10/10; x64 no ejecutada por falta de Rosetta.
- Gatekeeper con una descarga real del DMG notarizado: pendiente.

Detalle en `macosNotarizedReplacement` de VERIFICATION.json. Lo que sigue es la evidencia original del candidato y describe los DMG ad-hoc.

## Candidato con firma ad-hoc

Commit de código y notas: `32889ae4e769847281aa269f9927c4e19585f70c`. Cinco binarios originales del candidato, sin reconstrucción local ni modificación de contenido.

- [CI push de main](https://github.com/ruzer/freyalab/actions/runs/49710611066): SUCCESS, evento `push`, intento 1, SHA `32889ae4e769847281aa269f9927c4e19585f70c`.
- [CI Intel manual](https://github.com/ruzer/freyalab/actions/runs/49710727084): SUCCESS, evento `workflow_dispatch`, intento 1, SHA `32889ae4e769847281aa269f9927c4e19585f70c`.
- [Última CI Intel usada por la compuerta](https://github.com/ruzer/freyalab/actions/runs/49710727084): SUCCESS, evento `workflow_dispatch`, intento 1, SHA `32889ae4e769847281aa269f9927c4e19585f70c`.
- [Release candidate](https://github.com/ruzer/freyalab/actions/runs/49721709313): SUCCESS, evento `workflow_dispatch`, intento 1, SHA `32889ae4e769847281aa269f9927c4e19585f70c`.

## Archivos comprobados

Se contrastaron los cuatro candidate.json completos y los cuatro package-smoke.json; se preservan por separado en candidateIdentities de VERIFICATION.json, con sus hashes de entrada. Las identidades proyectadas se conservan además en projectedOriginalCandidates. Los cinco binarios coinciden por tamaño y SHA-256 con sus originales y con SHA256SUMS.txt. Los digests de ZIP de Actions son distintos de los digests de sus paquetes.

| Archivo | Bytes | SHA-256 | Extracción/instalación | Humo: aprobadas / omitidas / fallidas / flaky / reintentos |
| --- | --- | --- | --- | --- |
| FreyaLab-0.1.0-alpha.4-linux-amd64.deb | 170291568 | `9ccead322b99ffb88a9ca4b40b9e87d101190b4d549c79f14bf4c269c436a4a4` | passed: apt installation | 10 / 0 / 0 / 0 / 0 |
| FreyaLab-0.1.0-alpha.4-linux-x86_64.AppImage | 215566360 | `3f04623a668b3790038a86ab83892a8f38f4a77989d15370d5147cc96fb739fc` | passed: AppImage extraction | 10 / 0 / 0 / 0 / 0 |
| FreyaLab-0.1.0-alpha.4-mac-arm64.dmg | 225369287 | `c32d6f4ff1f84fb0be7ab3e8c860b5bfa7a7787e6a8e7ea48ca5e4b7566f69d9` | passed: copied application with preserved symlinks; source DMG detached before launch | 10 / 0 / 0 / 0 / 0 |
| FreyaLab-0.1.0-alpha.4-mac-x64.dmg | 230954601 | `494ca7b0b253904689803b6620457b5ae615a1a4d59f3c222638b9832dc2ff13` | passed: copied application with preserved symlinks; source DMG detached before launch | 10 / 0 / 0 / 0 / 0 |
| FreyaLab-0.1.0-alpha.4-win-x64.exe | 179741903 | `8f5ece78812784a789e271401f4c69b73fed2f29c8dbce96132b6a1d31443dcd` | passed: silent installation and uninstallation in temporary directory | 10 / 0 / 0 / 0 / 0 |

Total del humo del candidato: 50 aprobadas, 0 omitidas, 0 fallidas, 0 flaky, 0 reintentos.

La selección de humo no sustituye la CI general, las E2E CSV del paquete ni las puertas manuales de distribución.

## Firma de ambos DMG

Los dos package-smoke.json registran exactamente `passed: codesign --verify --deep --strict` antes de ejecutar el humo. La auditoría local inspeccionó los mismos hashes mediante montaje de solo lectura, sin abrir la aplicación.

| DMG | codesign estricto | Recursos e Info.plist | syspolicy_check distribution |
| --- | --- | --- | --- |
| FreyaLab-0.1.0-alpha.4-mac-arm64.dmg | salida 0 | Sealed Resources v2; Info.plist enlazado; hardened runtime | salida 70: Fatal Notary Ticket Missing; Warning Adhoc Signed App |
| FreyaLab-0.1.0-alpha.4-mac-x64.dmg | salida 0 | Sealed Resources v2; Info.plist enlazado; hardened runtime | salida 70: Fatal Notary Ticket Missing; Warning Adhoc Signed App |

La firma ad-hoc sella recursos e Info.plist y la verificación estricta aprueba; no es firma comercial ni notarización. El resultado de distribución conserva el rechazo por ticket de notarización ausente y la advertencia ad-hoc. Gatekeeper/cuarentena con una descarga real permanece pendiente.

## CI del SHA final

### Push Linux / Windows / macOS ARM

Corrida [49710611066](https://github.com/ruzer/freyalab/actions/runs/49710611066), intento 1, push, SUCCESS.

| Trabajo | Unitarias A/O/F | Rápidas A/O/F | Perf/solo A/O/F | CSV paquete A/O/F | Duración |
| --- | --- | --- | --- | --- | --- |
| [Verify macos-15 (csv)](https://github.com/ruzer/freyalab/actions/runs/49710611066/job/153129982719) | En otro carril | 497 / 0 / 0 | En otro carril | En otro carril | 27m18s |
| [Verify macos-15 (package)](https://github.com/ruzer/freyalab/actions/runs/49710611066/job/153129983034) | En otro carril | En otro carril | En otro carril | 114 / 1 / 0 | 14m52s |
| [Verify macos-15 (shell-md)](https://github.com/ruzer/freyalab/actions/runs/49710611066/job/153129983006) | 3350 / 11 / 0 | 366 / 7 / 0 | 74 / 0 / 0 | En otro carril | 28m55s |
| [Verify ubuntu-24.04 (csv-package)](https://github.com/ruzer/freyalab/actions/runs/49710611066/job/153129983020) | En otro carril | 497 / 0 / 0 | En otro carril | 114 / 1 / 0 | 34m07s |
| [Verify ubuntu-24.04 (shell-md)](https://github.com/ruzer/freyalab/actions/runs/49710611066/job/153129983100) | 3350 / 11 / 0 | 366 / 7 / 0 | 74 / 0 / 0 | En otro carril | 16m23s |
| [Verify windows-2025 (csv)](https://github.com/ruzer/freyalab/actions/runs/49710611066/job/153129983041) | En otro carril | 496 / 0 / 1 | En otro carril | En otro carril | 25m33s |
| [Verify windows-2025 (shell-md)](https://github.com/ruzer/freyalab/actions/runs/49710611066/job/153129983134) | 3347 / 14 / 0 | 370 / 7 / 0 | 74 / 0 / 0 | 114 / 1 / 0 | 30m20s |

A/O/F: aprobadas / omitidas / flaky. En otro carril indica una fase que ese job no ejecutó.

### Intel manual

Corrida [49710727084](https://github.com/ruzer/freyalab/actions/runs/49710727084), intento 1, workflow_dispatch, SUCCESS.

| Trabajo | Unitarias A/O/F | Rápidas A/O/F | Perf/solo A/O/F | CSV paquete A/O/F | Duración |
| --- | --- | --- | --- | --- | --- |
| [Verify macos-15-intel (csv)](https://github.com/ruzer/freyalab/actions/runs/49710727084/job/153130362204) | En otro carril | 497 / 0 / 0 | En otro carril | En otro carril | 62m50s |
| [Verify macos-15-intel (package)](https://github.com/ruzer/freyalab/actions/runs/49710727084/job/153130361893) | En otro carril | En otro carril | En otro carril | 114 / 1 / 0 | 21m12s |
| [Verify macos-15-intel (shell-md)](https://github.com/ruzer/freyalab/actions/runs/49710727084/job/153130362425) | 3350 / 11 / 0 | 366 / 7 / 0 | 74 / 0 / 0 | En otro carril | 60m39s |

A/O/F: aprobadas / omitidas / flaky. En otro carril indica una fase que ese job no ejecutó.

### Intel seleccionado por la compuerta

Corrida [49710727084](https://github.com/ruzer/freyalab/actions/runs/49710727084), intento 1, workflow_dispatch, SUCCESS.

| Trabajo | Unitarias A/O/F | Rápidas A/O/F | Perf/solo A/O/F | CSV paquete A/O/F | Duración |
| --- | --- | --- | --- | --- | --- |
| [Verify macos-15-intel (csv)](https://github.com/ruzer/freyalab/actions/runs/49710727084/job/153130362204) | En otro carril | 497 / 0 / 0 | En otro carril | En otro carril | 62m50s |
| [Verify macos-15-intel (package)](https://github.com/ruzer/freyalab/actions/runs/49710727084/job/153130361893) | En otro carril | En otro carril | En otro carril | 114 / 1 / 0 | 21m12s |
| [Verify macos-15-intel (shell-md)](https://github.com/ruzer/freyalab/actions/runs/49710727084/job/153130362425) | 3350 / 11 / 0 | 366 / 7 / 0 | 74 / 0 / 0 | En otro carril | 60m39s |

A/O/F: aprobadas / omitidas / flaky. En otro carril indica una fase que ese job no ejecutó.

### Flaky, reintentos y omisiones

- [Verify macos-15 (csv) — fast](https://github.com/ruzer/freyalab/actions/runs/49710611066/job/153129982719): 497 aprobadas, 0 omitidas, 0 flaky.
- [Verify macos-15 (package) — package](https://github.com/ruzer/freyalab/actions/runs/49710611066/job/153129983034): 114 aprobadas, 1 omitidas, 0 flaky.
  - Omisión: -    1 [shell] › tests/e2e/commands.spec.ts:49:1 › APP-01 M4: Word se descubre al iniciar y el menú exporta un DOCX real sin abrir la barra
- [Verify macos-15 (shell-md) — unit](https://github.com/ruzer/freyalab/actions/runs/49710611066/job/153129983006): 3350 aprobadas, 11 omitidas, 0 flaky.
  - Omisión: ↓ tests/pandoc-real.test.ts (9 tests \| 9 skipped)
  - Omisión: ✓ tests/package-smoke.test.ts (2 tests \| 1 skipped) 3ms
  - Omisión: ↓ tests/files-windows-rename-native.test.ts (1 test \| 1 skipped)
- [Verify macos-15 (shell-md) — fast](https://github.com/ruzer/freyalab/actions/runs/49710611066/job/153129983006): 366 aprobadas, 7 omitidas, 0 flaky.
  - Omisión: -   26 [shell] › tests/e2e/commands.spec.ts:49:1 › APP-01 M4: Word se descubre al iniciar y el menú exporta un DOCX real sin abrir la barra
  - Omisión: -  146 [md] › tests/e2e/academic-word.spec.ts:48:1 › AC-04 D1/D2 · reporte real en DOCX, HTML y PDF con fuentes, índices, figuras y páginas
  - Omisión: -  147 [md] › tests/e2e/academic-word.spec.ts:98:40 › SEG-S2a · metadatos XML imposibles conservan el documento
  - Omisión: -  148 [md] › tests/e2e/academic-word.spec.ts:98:40 › SEG-S2a · estilos y metadatos XML imposibles conservan el documento
  - Omisión: -  149 [md] › tests/e2e/academic-word.spec.ts:145:1 › SEG-S2a · sustitutos sueltos de custom-style se exportan como U+FFFD sin alterar el original
  - Omisión: -  150 [md] › tests/e2e/academic-word.spec.ts:169:1 › SEG-S2b · límites nombran el campo en español e inglés sin DOCX parcial ni pérdida de texto
  - Omisión: -  151 [md] › tests/e2e/academic-word.spec.ts:208:1 › SEG-S2d · Pandoc real avisa del TeX degradado y el control limpio conserva el resultado habitual
- [Verify macos-15 (shell-md) — serial](https://github.com/ruzer/freyalab/actions/runs/49710611066/job/153129983006): 74 aprobadas, 0 omitidas, 0 flaky.
- [Verify ubuntu-24.04 (csv-package) — fast](https://github.com/ruzer/freyalab/actions/runs/49710611066/job/153129983020): 497 aprobadas, 0 omitidas, 0 flaky.
- [Verify ubuntu-24.04 (csv-package) — package](https://github.com/ruzer/freyalab/actions/runs/49710611066/job/153129983020): 114 aprobadas, 1 omitidas, 0 flaky.
  - Omisión: -    1 [shell] › tests/e2e/commands.spec.ts:49:1 › APP-01 M4: Word se descubre al iniciar y el menú exporta un DOCX real sin abrir la barra
- [Verify ubuntu-24.04 (shell-md) — unit](https://github.com/ruzer/freyalab/actions/runs/49710611066/job/153129983100): 3350 aprobadas, 11 omitidas, 0 flaky.
  - Omisión: ↓ tests/pandoc-real.test.ts (9 tests \| 9 skipped)
  - Omisión: ✓ tests/package-smoke.test.ts (2 tests \| 1 skipped) 4ms
  - Omisión: ↓ tests/files-windows-rename-native.test.ts (1 test \| 1 skipped)
- [Verify ubuntu-24.04 (shell-md) — fast](https://github.com/ruzer/freyalab/actions/runs/49710611066/job/153129983100): 366 aprobadas, 7 omitidas, 0 flaky.
  - Omisión: -   29 [shell] › tests/e2e/commands.spec.ts:49:1 › APP-01 M4: Word se descubre al iniciar y el menú exporta un DOCX real sin abrir la barra
  - Omisión: -  146 [md] › tests/e2e/academic-word.spec.ts:48:1 › AC-04 D1/D2 · reporte real en DOCX, HTML y PDF con fuentes, índices, figuras y páginas
  - Omisión: -  147 [md] › tests/e2e/academic-word.spec.ts:98:40 › SEG-S2a · metadatos XML imposibles conservan el documento
  - Omisión: -  148 [md] › tests/e2e/academic-word.spec.ts:98:40 › SEG-S2a · estilos y metadatos XML imposibles conservan el documento
  - Omisión: -  149 [md] › tests/e2e/academic-word.spec.ts:145:1 › SEG-S2a · sustitutos sueltos de custom-style se exportan como U+FFFD sin alterar el original
  - Omisión: -  150 [md] › tests/e2e/academic-word.spec.ts:169:1 › SEG-S2b · límites nombran el campo en español e inglés sin DOCX parcial ni pérdida de texto
  - Omisión: -  151 [md] › tests/e2e/academic-word.spec.ts:208:1 › SEG-S2d · Pandoc real avisa del TeX degradado y el control limpio conserva el resultado habitual
- [Verify ubuntu-24.04 (shell-md) — serial](https://github.com/ruzer/freyalab/actions/runs/49710611066/job/153129983100): 74 aprobadas, 0 omitidas, 0 flaky.
- [Verify windows-2025 (csv) — fast](https://github.com/ruzer/freyalab/actions/runs/49710611066/job/153129983041): 496 aprobadas, 0 omitidas, 1 flaky.
  - Fallo inicial: 2026-12-16T03:45:30.6786756Z   x  210 [csv] › tests/e2e/empty-values.spec.ts:156:1 › LIM-1 Cantidad respeta espacios y el valor anterior usa el orden del archivo (31.9s)
  - Reintento: 2026-12-16T03:45:33.2702514Z   ok 211 [csv] › tests/e2e/empty-values.spec.ts:156:1 › LIM-1 Cantidad respeta espacios y el valor anterior usa el orden del archivo (retry #1) (2.3s)
- [Verify windows-2025 (shell-md) — unit](https://github.com/ruzer/freyalab/actions/runs/49710611066/job/153129983134): 3347 aprobadas, 14 omitidas, 0 flaky.
  - Omisión: ✓ tests/document-assets.test.ts (41 tests \| 2 skipped) 3074ms
  - Omisión: ↓ tests/pandoc-real.test.ts (9 tests \| 9 skipped)
  - Omisión: ✓ tests/document-tags.test.ts (55 tests \| 2 skipped) 15137ms
  - Omisión: ✓ tests/project-sources.test.ts (9 tests \| 1 skipped) 473ms
- [Verify windows-2025 (shell-md) — fast](https://github.com/ruzer/freyalab/actions/runs/49710611066/job/153129983134): 370 aprobadas, 7 omitidas, 0 flaky.
  - Omisión: -   29 [shell] › tests/e2e/commands.spec.ts:49:1 › APP-01 M4: Word se descubre al iniciar y el menú exporta un DOCX real sin abrir la barra
  - Omisión: -  146 [md] › tests/e2e/academic-word.spec.ts:48:1 › AC-04 D1/D2 · reporte real en DOCX, HTML y PDF con fuentes, índices, figuras y páginas
  - Omisión: -  147 [md] › tests/e2e/academic-word.spec.ts:98:40 › SEG-S2a · metadatos XML imposibles conservan el documento
  - Omisión: -  148 [md] › tests/e2e/academic-word.spec.ts:98:40 › SEG-S2a · estilos y metadatos XML imposibles conservan el documento
  - Omisión: -  149 [md] › tests/e2e/academic-word.spec.ts:145:1 › SEG-S2a · sustitutos sueltos de custom-style se exportan como U+FFFD sin alterar el original
  - Omisión: -  150 [md] › tests/e2e/academic-word.spec.ts:169:1 › SEG-S2b · límites nombran el campo en español e inglés sin DOCX parcial ni pérdida de texto
  - Omisión: -  151 [md] › tests/e2e/academic-word.spec.ts:208:1 › SEG-S2d · Pandoc real avisa del TeX degradado y el control limpio conserva el resultado habitual
- [Verify windows-2025 (shell-md) — serial](https://github.com/ruzer/freyalab/actions/runs/49710611066/job/153129983134): 74 aprobadas, 0 omitidas, 0 flaky.
- [Verify windows-2025 (shell-md) — package](https://github.com/ruzer/freyalab/actions/runs/49710611066/job/153129983134): 114 aprobadas, 1 omitidas, 0 flaky.
  - Omisión: -    1 [shell] › tests/e2e/commands.spec.ts:49:1 › APP-01 M4: Word se descubre al iniciar y el menú exporta un DOCX real sin abrir la barra
- [Verify macos-15-intel (csv) — fast](https://github.com/ruzer/freyalab/actions/runs/49710727084/job/153130362204): 497 aprobadas, 0 omitidas, 0 flaky.
- [Verify macos-15-intel (package) — package](https://github.com/ruzer/freyalab/actions/runs/49710727084/job/153130361893): 114 aprobadas, 1 omitidas, 0 flaky.
  - Omisión: -    1 [shell] › tests/e2e/commands.spec.ts:49:1 › APP-01 M4: Word se descubre al iniciar y el menú exporta un DOCX real sin abrir la barra
- [Verify macos-15-intel (shell-md) — unit](https://github.com/ruzer/freyalab/actions/runs/49710727084/job/153130362425): 3350 aprobadas, 11 omitidas, 0 flaky.
  - Omisión: ↓ tests/pandoc-real.test.ts (9 tests \| 9 skipped)
  - Omisión: ✓ tests/package-smoke.test.ts (2 tests \| 1 skipped) 9ms
  - Omisión: ↓ tests/files-windows-rename-native.test.ts (1 test \| 1 skipped)
- [Verify macos-15-intel (shell-md) — fast](https://github.com/ruzer/freyalab/actions/runs/49710727084/job/153130362425): 366 aprobadas, 7 omitidas, 0 flaky.
  - Omisión: -   29 [shell] › tests/e2e/commands.spec.ts:49:1 › APP-01 M4: Word se descubre al iniciar y el menú exporta un DOCX real sin abrir la barra
  - Omisión: -  146 [md] › tests/e2e/academic-word.spec.ts:48:1 › AC-04 D1/D2 · reporte real en DOCX, HTML y PDF con fuentes, índices, figuras y páginas
  - Omisión: -  147 [md] › tests/e2e/academic-word.spec.ts:98:40 › SEG-S2a · metadatos XML imposibles conservan el documento
  - Omisión: -  148 [md] › tests/e2e/academic-word.spec.ts:98:40 › SEG-S2a · estilos y metadatos XML imposibles conservan el documento
  - Omisión: -  149 [md] › tests/e2e/academic-word.spec.ts:145:1 › SEG-S2a · sustitutos sueltos de custom-style se exportan como U+FFFD sin alterar el original
  - Omisión: -  150 [md] › tests/e2e/academic-word.spec.ts:169:1 › SEG-S2b · límites nombran el campo en español e inglés sin DOCX parcial ni pérdida de texto
  - Omisión: -  151 [md] › tests/e2e/academic-word.spec.ts:208:1 › SEG-S2d · Pandoc real avisa del TeX degradado y el control limpio conserva el resultado habitual
- [Verify macos-15-intel (shell-md) — serial](https://github.com/ruzer/freyalab/actions/runs/49710727084/job/153130362425): 74 aprobadas, 0 omitidas, 0 flaky.
- `intelLatestUsedByGate` usa la misma corrida 49710727084; sus resultados no se suman dos veces.


SUCCESS no significa cero flaky. Los recuentos se conservan tal como se inspeccionaron; una omisión no se presenta como aprobada. Los reintentos no acreditan una causa raíz.

## Trabajos y humo del candidato

verify-main [153166598970](https://github.com/ruzer/freyalab/actions/runs/49721709313/job/153166598970) aprobado.

| Trabajo | Unitarias aprobadas / omitidas | Duración |
| --- | --- | --- |
| [Package macos-arm64](https://github.com/ruzer/freyalab/actions/runs/49721709313/job/153166728341) | 3350 / 11 | 5m41s |
| [Package macos-x64](https://github.com/ruzer/freyalab/actions/runs/49721709313/job/153166728317) | 3350 / 11 | 13m30s |
| [Package ubuntu-x64](https://github.com/ruzer/freyalab/actions/runs/49721709313/job/153166728323) | 3350 / 11 | 6m45s |
| [Package windows-x64](https://github.com/ruzer/freyalab/actions/runs/49721709313/job/153166728294) | 3347 / 14 | 5m10s |

| Formato | Job de origen | Casos declarados / líneas de éxito / workers | Asociación de logs |
| --- | --- | --- | --- |
| FreyaLab-0.1.0-alpha.4-linux-amd64.deb | [153166728323](https://github.com/ruzer/freyalab/actions/runs/49721709313/job/153166728323) | 10 / 10 / 1 | first AppImage, then DEB: scripts/package-smoke.mjs smoke calls at lines 68 and 73 plus actual builder artifact names |
| FreyaLab-0.1.0-alpha.4-linux-x86_64.AppImage | [153166728323](https://github.com/ruzer/freyalab/actions/runs/49721709313/job/153166728323) | 10 / 10 / 1 | first AppImage, then DEB: scripts/package-smoke.mjs smoke calls at lines 68 and 73 plus actual builder artifact names |
| FreyaLab-0.1.0-alpha.4-mac-arm64.dmg | [153166728341](https://github.com/ruzer/freyalab/actions/runs/49721709313/job/153166728341) | 10 / 10 / 1 | single artifact named in actual builder log; smoke executed by scripts/package-smoke.mjs |
| FreyaLab-0.1.0-alpha.4-mac-x64.dmg | [153166728317](https://github.com/ruzer/freyalab/actions/runs/49721709313/job/153166728317) | 10 / 10 / 1 | single artifact named in actual builder log; smoke executed by scripts/package-smoke.mjs |
| FreyaLab-0.1.0-alpha.4-win-x64.exe | [153166728294](https://github.com/ruzer/freyalab/actions/runs/49721709313/job/153166728294) | 10 / 10 / 1 | single artifact named in actual builder log; smoke executed by scripts/package-smoke.mjs |

- `FreyaLab-0.1.0-alpha.4-linux-amd64.deb`: 2026-12-16T04:59:07.8780767Z   10 passed (21.5s)
- `FreyaLab-0.1.0-alpha.4-linux-x86_64.AppImage`: 2026-12-16T04:58:11.9520593Z   10 passed (37.3s)
- `FreyaLab-0.1.0-alpha.4-mac-arm64.dmg`: 2026-12-16T04:58:22.7495320Z   10 passed (1.0m)
- `FreyaLab-0.1.0-alpha.4-mac-x64.dmg`: 2026-12-16T05:05:37.8815300Z   10 passed (1.9m)
- `FreyaLab-0.1.0-alpha.4-win-x64.exe`: 2026-12-16T04:57:38.6222281Z   10 passed (38.6s)

El workflow conserva artefactos con if: always(); su existencia no acredita éxito. Se exige el candidato completo y sus jobs aprobados.

## Candidato descartado

La [corrida 49471713406](https://github.com/ruzer/freyalab/actions/runs/49471713406), SHA `2caed46fdde6a79e3a141658c7e24067941b2dce`, queda descartada por firma macOS inválida: ARM no sellaba recursos ni enlazaba Info.plist; x64 sin firma. Ambos fallaban codesign estricto. Sus hashes son históricos; ningún binario ni calificación se reutiliza.

## Puertas manuales y estado remoto

- [ ] Gatekeeper/cuarentena: descarga real de ambos DMG.
- [ ] SmartScreen: descarga real del instalador Windows.
- [ ] AppImage: montaje mediante FUSE.
- [ ] Escritorio Linux: accesos y asociaciones.
- [ ] Después de publicar: notas desde Ayuda y Acerca de en la app instalada.
- [ ] Publicación por el propietario.

Los runners no acreditan las pruebas manuales de usuario en macOS 14 o Windows 11. No se abrió la app instalada en la auditoría local ni se creó una etiqueta.

Destino estable de las notas: [v0.1.0-alpha.4](https://github.com/ruzer/freyalab/releases/tag/v0.1.0-alpha.4); estará disponible después de publicar. La resolución pública del enlace no se da por aprobada.

Esta evidencia se genera antes de adjuntarse: no afirma que los ocho archivos ya estén subidos ni que alpha.3 se haya verificado después de la sustitución. La prueba posterior de API se registra por separado en remote-release-verification.json y en RELEASE-CHECKLIST.md, sin modificar los adjuntos ya subidos.

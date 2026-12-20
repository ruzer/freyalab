# FreyaLab 0.1.0-alpha.5 — evidencia de los paquetes

**Estado documental: VERIFIED_WITH_RECORDED_ROSETTA_LIMITATION.**

Revisión fuente: `5654de71b81e9d82df3c33965dceb6ed236012c2`. Equipo de firma: `3UJ75XWK5W`. Esta evidencia reúne comprobaciones locales ejecutadas y sus reportes. El ensamblador solo lee archivos y coteja hashes; no firma, no consulta servicios ni publica.

## CI y candidato originales

Instantánea de CI consultada: 2026-12-20 17:11:38 UTC. Todas las corridas siguientes corresponden al mismo SHA.

| Función | Corrida | Resultado |
|---|---|---|
| push | [50548662368](https://github.com/ruzer/freyalab/actions/runs/50548662368) | success, intento 1 |
| intelManual | [50567341948](https://github.com/ruzer/freyalab/actions/runs/50567341948) | success, intento 1 |
| intelLatest | [50631479787](https://github.com/ruzer/freyalab/actions/runs/50631479787) | success, intento 1 |
| candidate | [50646777528](https://github.com/ruzer/freyalab/actions/runs/50646777528) | success, intento 1 |

**El push conserva 1 flaky en Windows CSV**, no una ejecución sin reintentos. `sim3b-column-cleaning.spec.ts:142` falló esperando 15.000 ms el estado del diálogo de limpieza de rango; el retry #1 pasó. Resultado: 510 aprobadas y 1 flaky; sin fallo final. No se atribuye una causa.

| Parte CI | Corrida | Unitarias aprobadas/omitidas | Fases: aprobadas/omitidas/flaky |
|---|---:|---|---|
| Verify ubuntu-24.04 (shell-md) | 50548662368 | 3521/11 | fast: 377/11/0; perf-solo: 74/0/0 |
| Verify macos-15 (csv) | 50548662368 | — | fast: 511/0/0 |
| Verify macos-15 (package) | 50548662368 | — | packaged-csv: 114/1/0 |
| Verify macos-15 (shell-md) | 50548662368 | 3521/11 | fast: 381/7/0; perf-solo: 74/0/0 |
| Verify windows-2025 (shell-md) | 50548662368 | 3518/14 | fast: 381/11/0; perf-solo: 74/0/0; packaged-csv: 114/1/0 |
| Verify ubuntu-24.04 (csv-package) | 50548662368 | — | fast: 511/0/0; packaged-csv: 114/1/0 |
| Verify windows-2025 (csv) | 50548662368 | — | fast: 510/0/1 |
| Verify macos-15-intel (package) | 50631479787 | — | packaged-csv: 114/1/0 |
| Verify macos-15-intel (shell-md) | 50631479787 | 3521/11 | fast: 381/7/0; perf-solo: 74/0/0 |
| Verify macos-15-intel (csv) | 50631479787 | — | fast: 511/0/0 |
| Verify macos-15-intel (shell-md) | 50567341948 | 3521/11 | fast: 381/7/0; perf-solo: 74/0/0 |
| Verify macos-15-intel (csv) | 50567341948 | — | fast: 511/0/0 |
| Verify macos-15-intel (package) | 50567341948 | — | packaged-csv: 114/1/0 |

Los paquetes originales del candidato registran **50 ejecuciones de humo aprobadas**, diez por formato, sin omisiones, fallos ni flaky. Los DMG originales tenían firma ad hoc y notarización omitida; sus resultados no se transfieren automáticamente a los DMG finales.

| Paquete original | Job | Humo aprobado/omitido/fallido/flaky | Duración |
|---|---:|---|---|
| `FreyaLab-0.1.0-alpha.5-mac-intel.dmg` | 156279193179 | 10/0/0/0 | 1.3m |
| `FreyaLab-0.1.0-alpha.5-linux-x86_64.AppImage` | 156279193194 | 10/0/0/0 | 22.8s |
| `FreyaLab-0.1.0-alpha.5-linux-amd64.deb` | 156279193194 | 10/0/0/0 | 21.6s |
| `FreyaLab-0.1.0-alpha.5-win-x64.exe` | 156279193197 | 10/0/0/0 | 39.4s |
| `FreyaLab-0.1.0-alpha.5-mac-apple-silicon.dmg` | 156279193209 | 10/0/0/0 | 44.4s |

## Cinco paquetes finales

Los SHA-256 siguientes corresponden a los binarios reales, no al ZIP de Actions. Los hashes originales se conservan separados. Windows y Linux deben permanecer idénticos a sus originales.

| Archivo | Bytes originales | SHA-256 original | Bytes finales | SHA-256 final |
|---|---:|---|---:|---|
| `FreyaLab-0.1.0-alpha.5-mac-apple-silicon.dmg` | 225400879 | `1286aabcd38a5d61fe7b087ade844dc47e10ff4801229b7ee521600a5940a186` | 224206552 | `cda617f551db8effd3fb363f432a329d3884d034a7169d1a8644c1e8908f4356` |
| `FreyaLab-0.1.0-alpha.5-mac-intel.dmg` | 230953573 | `188553d5ffbf5c4eb9078a98915a199f234aa9980eb21a391bb652ea254eb246` | 231044732 | `ad4aae5a2e34c6be2773482f7038444e26296b28427335f15fcff41c851374d9` |
| `FreyaLab-0.1.0-alpha.5-win-x64.exe` | 179759089 | `4b7eea198f14df06dc259d87e151973f42c23e8ec3df4d169c8e2a269165821c` | 179759089 | `4b7eea198f14df06dc259d87e151973f42c23e8ec3df4d169c8e2a269165821c` |
| `FreyaLab-0.1.0-alpha.5-linux-amd64.deb` | 170263084 | `51819546eb30570654f0df3d9b8b647fc3ecbc538930f291e35a1eecff09775a` | 170263084 | `51819546eb30570654f0df3d9b8b647fc3ecbc538930f291e35a1eecff09775a` |
| `FreyaLab-0.1.0-alpha.5-linux-x86_64.AppImage` | 215595008 | `603fed20624de49c2b9f90ecadae86b01b21251d323b1d5e13eb6d4d5b5f01c2` | 215595008 | `603fed20624de49c2b9f90ecadae86b01b21251d323b1d5e13eb6d4d5b5f01c2` |

## Firma, notarización y preservación de macOS

Ambas apps y ambos DMG cuentan con firma estricta, equipo y timestamp comprobados, notarización Accepted, ticket válido y evaluación `spctl` como `Notarized Developer ID`, según los informes ejecutados. Los archivos subidos a Apple conservan el SHA-256 cotejado con sus logs. Los DMG finales se cotejan con sus hashes reales.

| Arquitectura | Volumen verificado | Código nativo conservado | app.asar conservado | Avisos app/DMG |
|---|---|---|---|---|
| arm64 | FreyaLab 0.1.0-alpha.5 (Apple silicon) | 14/14 | `e16d5680aae1fcc1712701bb02663d8ec3920e74c8c8be9c123290b926f68fc7` | 0/0 |
| x64 | FreyaLab 0.1.0-alpha.5 (Intel) | 14/14 | `e16d5680aae1fcc1712701bb02663d8ec3920e74c8c8be9c123290b926f68fc7` | 0/0 |

No se recompiló la aplicación. Se preservaron `app.asar`, Info.plist, recursos restantes, enlaces y entitlements; la auditoría independiente conserva 14 objetos Mach-O por arquitectura. El contenedor DMG se preparó desde esas mismas apps, con identidad comprobada entre la app fuente y la montada. `codesign`, `stapler`, `spctl` y `hdiutil verify` constan por separado en VERIFICATION.json. Esto no acredita por sí solo una descarga de usuario con cuarentena.

## Humo sobre los DMG finales

| Entorno | Expected | Unexpected | Skipped | Flaky | Resultado real |
|---|---:|---:|---:|---:|---|
| Apple silicon nativo | 10 | 0 | 0 | 0 | passed |
| Intel bajo Rosetta | 9 | 1 | 0 | 0 | RECORDED_ROSETTA_LIMITATION |

Rosetta: AN-1b no adjuntó el gráfico en la espera original de 15 s; el contexto de esa tentativa acredita «Preparando motor local». Se conserva como fallo real y limitación permitida por ALFA5 #243, sin ampliar esperas ni convertirlo en 10/10. La prueba Intel válida del candidato original pasó 10/10 en su runner.

## Límites y comprobaciones manuales

Windows y Linux no tienen firma comercial. No se acredita aquí SmartScreen ni se recomienda desactivar protecciones del sistema. La ejecución Intel bajo Rosetta no sustituye la experiencia de usuario en hardware Intel. AppImage extraída no acredita montaje FUSE.

- **Pendiente:** Gatekeeper/cuarentena. Descarga real y apertura con doble clic de ambos DMG finales por el propietario.
- **Pendiente:** Mac Intel real de usuario. Separado del runner Intel de CI y de Rosetta en Apple silicon.
- **Pendiente:** Windows SmartScreen. Descarga real del instalador de Windows.
- **Pendiente:** AppImage FUSE. Montaje normal mediante FUSE; extraer el archivo es otra comprobación.
- **Pendiente:** Escritorio Linux. Accesos del escritorio y asociaciones de archivos.

Las comprobaciones locales del candidato están registradas arriba. El estado remoto PENDING se refiere únicamente a los ocho adjuntos del futuro borrador. Después de subirlos, nombres, tamaños y digests se certificarán mediante la API en la checklist y en `remote-release-verification.json`, fuera de estos tres metadatos. Esa cadena externa evita ciclos de hashes. Estos adjuntos no anticipan un resultado satisfactorio de la API ni afirman una publicación remota.

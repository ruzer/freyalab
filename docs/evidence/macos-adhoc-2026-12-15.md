# macOS: firma ad-hoc íntegra antes de alpha.4 — 2026-12-15

Base: `b7fcb9ed81b02e9c01338c8556a7b453a2138ca1` (`main`, incluye #228). Rama: `codex/macos-adhoc-signing`. Pruebas ejecutadas con los dos cambios de distribución descritos aquí, antes del commit de documentación. Host: macOS 27.0.1, Apple silicon; Node.js 24.22.1, electron-builder 26.15.3 del lockfile, instalación limpia con `npm ci`.

## Causa y cambio mínimo

`build.mac.identity: null` hace que electron-builder omita la firma del paquete. En el candidato [49471713406](https://github.com/ruzer/freyalab/actions/runs/49471713406), SHA `2caed46fdde6a79e3a141658c7e24067941b2dce`, ARM conserva solo la firma del enlazador de Electron: `Identifier=Electron`, `Info.plist=not bound`, `Sealed Resources=none`. x64 no está firmada. Poder ejecutar el humo en un runner no había probado la integridad del paquete frente a Gatekeeper.

1. Primero se añadió a `scripts/package-smoke.mjs` la comprobación real `codesign --verify --deep --strict` después de copiar la app del DMG y desmontarlo, antes de Playwright. Se ejecutó contra el DMG ARM original: falló con el diagnóstico esperado. [Salida roja, rutas temporales sustituidas](macos-adhoc-2026-12-15/red.txt).
2. Después, únicamente `build.mac.identity` cambia de `null` a `"-"`. La firma integrada de electron-builder 26.15.3 firma los componentes y finalmente el paquete. No hace falta afterPack ni un firmador propio. Se conserva hardened runtime y sus permisos de Electron; no se modifican entitlements.
3. El resultado de humo solo registra `codeSignature: passed: codesign --verify --deep --strict` cuando la comprobación y la ejecución terminan correctamente.

Sin dependencias nuevas, sin cambios del lockfile, fuentes de la app, IPC, guardado, CSV, workflows, plazos o reintentos. La app instalada y el checkout del propietario no se tocaron. No se utilizaron certificados ni credenciales de Apple.

## Rojo → verde real

Se montaron los cuatro DMG en modo de solo lectura, se copió cada app conservando enlaces y se desmontó el DMG **antes** de inspeccionar la copia. [Auditoría estructurada completa](macos-adhoc-2026-12-15/signature-audit.json).

| Paquete | `codesign --verify --deep --strict` | Identidad / Info.plist / recursos |
| --- | --- | --- |
| Candidato 2ca ARM | **Rojo**, exit 1: `code has no resources but signature indicates they must be present` | Electron; no enlazado; sin sello |
| Candidato 2ca x64 | **Rojo**, exit 1: `code object is not signed at all` | Sin firma |
| Compilación local corregida ARM | **Verde**, exit 0 | FreyaLab; enlazado (33 entradas); sello v2 |
| Compilación local corregida x64 | **Verde**, exit 0 | FreyaLab; enlazado (33 entradas); sello v2 |

En ambos paquetes corregidos: `Identifier=io.github.ruzer.freyalab`, `Signature=adhoc`, `TeamIdentifier=not set`, flags `adhoc,runtime`. Se comprobaron `allow-jit`, `allow-unsigned-executable-memory` y `disable-library-validation` presentes; se conservan los de la plantilla de electron-builder. No se desactiva hardened runtime ni ninguna protección del sistema.

### Política de distribución: resultado separado

`syspolicy_check distribution "$APP" --json` devolvió **exit 70 en los cuatro casos**. Antes incluía dos errores `Codesign Error` con severidad `Fatal`. Después no queda ningún `Codesign Error`, pero sí:

- `Adhoc Signed App`: **Warning**.
- `Notary Ticket Missing`: **Fatal**, según esta versión de macOS. No fue una advertencia y no se presenta el comando como aprobado.

La reparación acredita una firma íntegra, no una identidad Developer ID ni notarización. La interfaz de Gatekeeper con cuarentena de una descarga real y el acceso «Abrir igualmente» siguen **sin verificar manualmente**. No se han eliminado atributos de cuarentena ni cambiado ajustes de Gatekeeper para hacer pasar una prueba.

## Comandos y resultados

| Comprobación | Resultado real |
| --- | --- |
| `node "$WORKTREE/scripts/package-smoke.mjs"` con `release/` que contiene el DMG ARM original | Rojo, exit 1 en la nueva comprobación; no ejecuta Playwright |
| `npm ci --prefer-offline --no-audit --no-fund` | Instalación limpia, exit 0 |
| `npm run check` | Exit 0; Svelte: 0 errores y 0 avisos; TypeScript aprobado |
| `npm test` completo | Exit 0; **3359 aprobadas, 2 omitidas**; 183 archivos aprobados y 1 omitido; 26.40 s |
| `npx vitest run tests/package-smoke.test.ts tests/release-main-ci.test.ts` | Exit 0; **25 aprobadas, 1 omitida** (solo Windows); 2 archivos aprobados |
| `npm run dist -- --arm64 --publish never` | Exit 0; ejecuta `npm run build`, firma ad-hoc y genera DMG ARM |
| `node scripts/package-smoke.mjs` con solo el DMG ARM corregido en `release/` | Exit 0; firma estricta y **10/10** de humo, **0 reintentos**, 28.8 s; [JSON](macos-adhoc-2026-12-15/package-smoke-arm64.json) |
| `npm run dist -- --x64 --publish never` | Exit 0; ejecuta `npm run build`, firma ad-hoc y genera DMG x64 |
| `codesign --verify --deep --strict "$APP"`, ambas copias de los DMG corregidos | Exit 0, en las dos arquitecturas |
| `codesign -dv --verbose=4 "$APP"` y `codesign -d --entitlements - --xml "$APP"` | Identidad, sello, Info.plist, runtime y permisos comprobados en ambas |
| `syspolicy_check distribution "$APP" --json`, antes y después | Exit 70; detalle anterior, sin errores de firma después |

Las compilaciones se ejecutaron con `CSC_IDENTITY_AUTO_DISCOVERY=false`, sin `GITHUB_BASE_REF` y sin variables de certificados o notarización de Apple. El log del firmador confirma `identityName=- identityHash=none provisioningProfile=none`; notarización omitida porque no hay opciones. Un primer build exploratorio usó dependencias compartidas y mostró avisos de resolución; **no** es el usado para el verde: se reinstaló y se reconstruyó en limpio.

### Hashes de los DMG locales de prueba

No son artefactos oficiales del candidato ni deben adjuntarse a la release en su lugar.

| Arquitectura | SHA-256 local |
| --- | --- |
| ARM | `5c6a6b1a94f5e90a36ec5429d8700b7837f8bd4ec8cdcf6dcdba325da313c03e` |
| x64 | `2bf37c70ea24783c3bac2d6b9a86029784ef619e850f7607b21d5cf0e3715653` |

### Huellas de los logs originales conservados fuera del repositorio

Se adjuntan los resultados sanitizados; no se copian rutas personales ni salidas del entorno al repositorio.

| Registro | SHA-256 |
| --- | --- |
| Rojo real del humo | `229db4b82cef35266643a1865ff147acee1482156220256425a32bc5c85562b3` |
| Check | `0cea54092ed9f3aac09dcf0b79b986fab72e3bb8ba55cacea51d05100bd73aa5` |
| Unitarias completas | `6fb38aae4ea37c3d400d827d8958f0d6f5c0c8401bd8d52433e1106cca2ebb75` |
| Build ARM limpio | `b326d0841946a70f3bf02666cad62c798c1e55068dd5bc57ae52e251c7ab34b1` |
| Build x64 limpio | `3ee6d020a5cd2042b10cb0f14a2fddde92fde2b7ecdc53e4898bd6b050c5085e` |
| Humo ARM verde | `2fa6ab58275da2c4785760eddd0421556bda38272b19e39d3c9d95a2ab99154c` |
| Salida original de la auditoría (log de cuatro líneas) | `02b862e94556eb2dd47bf5c92a110478516605bec48d1734c78b39f08af06454` |
| JSON de auditoría adjunto | `09a56b27425f331349f36c7abc827ee04f5004b88e4763026a5df769dae797f7` |

## Lo no verificado y el reemplazo de alpha.4

- No se ejecutó la interfaz x64: este Mac ARM no tiene Rosetta (`arch -x86_64 /usr/bin/true`: `Bad CPU type in executable`). La firma x64 sí se verificó; el humo Intel nativo queda pendiente de la CI correspondiente.
- No se ejecutó localmente toda la suite E2E de fuentes ni en Windows/Linux. El humo del DMG no las sustituye; se conserva la CI completa correspondiente al PR y la calificación final de main.
- electron-builder omite firma en contexto de PR (`GITHUB_BASE_REF`); no se activa `CSC_FOR_PULL_REQUEST`. Un PR verde por sí solo no acredita el DMG firmado. Main y el candidato fuera de ese contexto deben ejecutar la firma, y el candidato tendrá la nueva comprobación obligatoria.
- Pendientes manuales: Gatekeeper/cuarentena de ambos DMG, SmartScreen, FUSE e integración de escritorio Linux. No se atribuye un resultado positivo a ninguno.
- El candidato **49471713406 / 2caed46 queda descartado para publicación por firma macOS inválida**, aunque sus checks anteriores de ejecución y sus hashes fueran correctos. Se conservan los originales como evidencia del rojo.
- El propietario debe fusionar el PR del arreglo. Después se califica **el nuevo SHA actual de main** con push e Intel manual, se ejecuta Release candidate y se reemplazan en el mismo borrador alpha.4 los **cinco paquetes y los tres adjuntos** (SHA256SUMS.txt, VERIFICATION.json, RELEASE-EVIDENCE.md), actualizando destino y checklist con esa evidencia. No se ha realizado aún ese reemplazo; no se reutilizará el verde ni los binarios de 2ca.
- Alpha.3 permanece intacta; no se publicó ni se creó una etiqueta manualmente.

## Fuentes técnicas contrastadas

- [electron-builder v26: firma macOS](https://www.electron.build/v26/docs/features/code-signing/code-signing-mac/): `null` omite la firma; `"-"` pide firma ad-hoc. El comportamiento se confirmó con 26.15.3 instalado y con los dos builds, sin un hook nuevo.
- [Apple TN2206](https://developer.apple.com/library/archive/technotes/tn2206/_index.html): integridad de código y recursos del paquete; no equivale a confianza de distribución.
- Código instalado revisado: `app-builder-lib/out/macPackager.js` (null y contexto PR), `out/mac/MacTargetHelper.js` (identidad y permisos), `templates/entitlements.mac.plist` y `@electron/osx-sign/dist/cjs/sign.js` (firma de componentes antes del paquete y verificación).

# Evidencia del borrador alpha.5

**Estado:** candidato y prerelease en borrador; sin publicar. Refs [ALFA5 #243](https://github.com/ruzer/freyalab/issues/243). Release ID `490274143`, destino `5654de71b81e9d82df3c33965dceb6ed236012c2`.

Estos archivos conservan la evidencia de los paquetes de ese SHA. La integración de esta documentación en main no reconstruye los paquetes, no cambia el destino del borrador y no acredita las CI de un SHA posterior. La frase de firma del README principal sigue referida a la alpha.4 publicada.

## Metadatos originales de los adjuntos

Los tres archivos se copiaron byte a byte de los metadatos finales del borrador; no se regeneraron para esta integración. Sus hashes coinciden con los digests registrados por la API y con las descargas reales.

| Archivo | SHA-256 |
|---|---|
| [SHA256SUMS.txt](SHA256SUMS.txt) | `e9da3430ad000168e7836e2a64b797abf5199ea8a48de7dc098a5c500430cf91` |
| [VERIFICATION.json](VERIFICATION.json) | `32c5d570ddb25a52f75ceaf2b663bbe3598ae9a6f530ed38b33f169b1f8dd51e` |
| [RELEASE-EVIDENCE.md](RELEASE-EVIDENCE.md) | `5753d9523d23a8c9552f8bd62c0a40a8025994862c84cb109ae7bf419cf47bf8` |

Su alcance sigue siendo el que declaran: la verificación remota se conserva en informes separados para evitar un ciclo de hashes. No se incluyen los cinco paquetes binarios en el repositorio.

## Informes posteriores del borrador

Los informes son copias exactas de registros ya saneados. Sus fechas y afirmaciones sobre main, la etiqueta o el borrador describen el momento de cada comprobación, antes de integrar esta documentación. Los nombres de rutas de trabajo dentro de los JSON son procedencia histórica; la tabla siguiente enlaza los archivos conservados aquí.

| Informe | Comprobación conservada |
|---|---|
| [Verificación remota](remote-release-verification.json) | SHA de destino, estado de borrador, ocho tamaños y digests; registro del 2026-12-20 a las 21:53:40 UTC. |
| [Enlaces antes de corregir](body-links-red.json) | Dos destinos alpha.5 devolvían 404; este resultado fallido se conserva. |
| [Enlaces corregidos](body-links-green.json) | Los tres destinos restantes respondieron HTTP 200. |
| [Corrección del cuerpo](body-fix-verification.json) | SVG fijado al SHA y texto de Assets; mismo release ID y mismos bytes de los ocho adjuntos. |
| [Ocho descargas reales](downloaded-assets-verification.json) | GET autenticado por asset ID inmutable; 8/8 tamaños y SHA-256 coincidentes; finalizó el 2026-12-20 a las 21:56:38 UTC. |
| [Enlaces de los metadatos descargados](downloaded-metadata-links-verification.json) | Cuatro URL públicas de corridas, sin recalificar las CI ni sus logs. |
| [Comprobación en Chrome](browser-verification.json) | Guía 760 × 340, ocho adjuntos y descarga de SHA256SUMS.txt; no ejecutó Gatekeeper. |
| [Comprobación final](final-verification.json) | Ocho descargas recalculadas, borrador sin publicar, sin etiqueta Git; registro del 2026-12-20 a las 21:57:34 UTC. |

Las rutas provisionales `untagged-…` son URL canónicas devueltas por GitHub para el borrador, sin firmas ni tokens. Requieren una sesión con acceso mientras siga en borrador. Las rutas bajo `v0.1.0-alpha.5` de los informes describen el destino previsto al publicar; no prueban disponibilidad pública actual.

## Notas y comprobación de esta integración

La [copia original de las notas](release-notes-original-5654de71.md) coincide con el archivo de `5654de71b81e9d82df3c33965dceb6ed236012c2` y conserva SHA-256 `9503a3526d389239db78feb814e51187ebade016ca9c06141cdb4339429e5883`. Sus enlaces alpha.5 se conservan como historia anterior a la corrección y no deben usarse como comprobación actual.

Las [notas finales](../../releases/v0.1.0-alpha.5.md) reproducen exactamente el cuerpo corregido del borrador, con SHA-256 `526d4da3886fe09a2cb09a2bb3b8f0b69a98ea2bddbc4a4ca30302cec7b030cd`. La [checklist](../RELEASE-CHECKLIST.md) enumera sus seis diferencias autorizadas respecto del original.

La [verificación de documentación](documentation-verification.json) registra la validez de los JSON, las copias exactas, los hashes de las ocho descargas locales, las referencias internas y la integridad del bloque alpha.4. No vuelve a ejecutar la aplicación ni las CI y no sustituye las pruebas manuales.

Los enlaces internos nuevos de alpha.5 tienen su destino en el repositorio. Siete referencias del bloque histórico alpha.4 apuntan a seis archivos presentes en el árbol Git del SHA original, aunque excluidos de la copia parcial de trabajo utilizada para esta integración. Se verificó su presencia en Git y se conserva el bloque sin cambiar sus bytes.

## Pendientes del propietario

Siguen pendientes la revisión final de Claude, la descarga con cuarentena y apertura de ambos DMG para Gatekeeper, y la decisión de publicar. Se conservan como limitaciones independientes la experiencia en un Mac Intel real, SmartScreen, AppImage con FUSE y la integración del escritorio Linux. Después de publicar quedan las comprobaciones desde Ayuda y Acerca de, el cierre de la checklist y la actualización del README que indique el propietario. Esta integración no cierra #243.

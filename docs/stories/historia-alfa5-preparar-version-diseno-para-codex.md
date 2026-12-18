Historia para Codex. Diseño de Claude; decisión del propietario: preparar alpha.5 con lo que ya está en main.

## 0. Por qué (guía las decisiones dudosas)
LEC-1 (#236), REL-1 (#239), DSC-1 (#240) y la pista de rango (#241) están en main, pero nadie los usa hasta que haya una versión. alpha.5 es además la primera con los nombres nuevos de los DMG, así que es la prueba real de DSC-1. Ante la duda, mejor no publicar que publicar con una comprobación fingida.

## 1. Alcance
- Un PR en borrador, base main, con tres cambios:
  - la versión 0.1.0-alpha.5 en `package.json` y su lockfile;
  - las notas `docs/releases/v0.1.0-alpha.5.md`;
  - una sección alpha.5 al principio de `docs/evidence/RELEASE-CHECKLIST.md`. Lo de alpha.4 queda debajo, sin cambios.
- Después del candidato: firmar y notarizar los dos DMG en local, como en alpha.4, y crear la prerelease **en borrador**.
- Fuera: cambiar `candidate.yml` o la puerta de main, la firma en la CI (FIR-1, #242), alpha.4 y alpha.1, y firmar Windows o Linux.
- Si FIR-1 (#242) ya está en main y el candidato entrega los DMG notarizados, salta la firma local y solo verifica.

## 2. Reutiliza lo que ya existe
- `docs/DISTRIBUTION.md` → «Procedimiento de release».
- `docs/releases/TEMPLATE.md`, que ya trae la guía «Qué archivo descargar».
- La estructura de la checklist de alpha.4: corridas del SHA calificado, auditoría de los DMG, verificación remota y puertas manuales del propietario.
- `scripts/require-main-ci.mjs`: el candidato exige que en el mismo SHA hayan pasado la CI del push a main y una CI Intel (manual o programada).
- Para la firma local, lo mismo que la sección «Sustitución de los DMG macOS, 2026-12-17»: Developer ID Application, equipo `3UJ75XWK5W`, notarización y staple de la app y del DMG.

## 3. Pasos (DETENTE en cada parada)
1. **PR de versión.** Las notas salen de la plantilla con `${version}` sustituido. La imagen apunta a la etiqueta `v0.1.0-alpha.5`.
   - «Cambios», en palabras de usuario:
     - modo lectura por documento, con la opción de abrir en lectura lo que se abre desde Finder o el Explorador;
     - escribir en muchas celdas, ⌘/Ctrl + D y series;
     - el nombre del DMG dice para qué Mac es;
     - el aviso cuando la versión Intel corre con Rosetta.
   - «Límites»: lo que sigue sin acreditar (Mac Intel real, SmartScreen, AppImage con FUSE y escritorio Linux).
   - La frase de firma solo describe los DMG de macOS.
   - **Parada:** Claude revisa los textos y el propietario fusiona.
2. **SHA calificado.** Comprueba que la CI del push a main pasó en el SHA de la fusión. Pide al propietario que lance «CI» manual sobre main, para la parte Intel, y luego **Release candidate** con ese SHA completo. No lances ni relances ninguna CI tú.
3. **Artefactos del candidato.** Comprueba los cinco paquetes:
   - `FreyaLab-0.1.0-alpha.5-mac-apple-silicon.dmg`
   - `…-mac-intel.dmg`
   - `…-win-x64.exe`
   - `…-linux-amd64.deb`
   - `…-linux-x86_64.AppImage`

   Comprueba también que los volúmenes se llaman «FreyaLab 0.1.0-alpha.5 (Apple silicon)» y «… (Intel)». `latest-mac.yml` no se adjunta.
4. **Firma local.** Vuelve a firmar los mismos binarios del candidato con Developer ID y notarízalos. Registra en la checklist:
   - el mismo contenido que el candidato, con `app.asar` idéntico;
   - `codesign --verify --deep --strict` aprobado;
   - `spctl` «Notarized Developer ID» en la app y en el DMG;
   - `stapler validate` aprobado en los dos.
5. **Prueba de humo** `@package-smoke` sobre los DMG firmados, con perfil aislado:
   - arm64 nativo: 10 de 10;
   - x64 bajo Rosetta: si el gráfico de AN-1b se queda en «Preparando motor local» a los 15 s, regístralo tal cual y no cambies esperas. La prueba Intel válida es la del runner `macos-15-intel` del candidato.
6. **Borrador del release.**
   - Regenera `SHA256SUMS.txt`, `VERIFICATION.json` y `RELEASE-EVIDENCE.md` con los hashes finales.
   - Crea la prerelease en borrador: etiqueta `v0.1.0-alpha.5`, destino el SHA calificado, cuerpo igual a las notas y ocho adjuntos (cinco paquetes y tres de evidencia).
   - Comprueba por la API que los digests del servidor coinciden con los locales.
   - **Parada:** Claude verifica, y el propietario prueba Gatekeeper con una descarga real y publica.
7. **Después de publicar:** un PR de documentación cierra la checklist y actualiza la frase de firma del README a alpha.5. Lo hace quien indique el propietario.

## 4. Reglas
- Nada de secretos, URLs firmadas, URLs de logs con token, contenido de .p12 o .p8 ni el nombre de la cuenta en commits, logs, documentos o el cuerpo del release. Identifica la firma por el equipo `3UJ75XWK5W`.
- No publiques, no borres releases y no cambies assets publicados.
- Ninguna CI se lanza, relanza ni cancela sin aprobación del propietario.
- Sin dependencias nuevas.
- Si una comprobación falla, detente y explica qué falló. No la sustituyas por un build local de otra revisión.

## Al empezar
Primer commit del PR de versión: copia este texto, sin cambios, a `docs/stories/historia-alfa5-preparar-version-diseno-para-codex.md`.

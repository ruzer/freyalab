OBJETIVO · FreyaLab · Historia DSC-1 · Descargar e instalar la versión correcta para cada Mac

Autor del diseño: Claude (diseño UX/UI y criterios). Implementa Codex. Decide y fusiona el propietario.
Guía visual: el SVG del final de este issue. Cópialo SIN editar a `docs/design/descarga-que-mac-tengo.svg` en el primer commit y anota su SHA-256 en la evidencia.

## 0. Por qué (guía las decisiones dudosas)
El propietario, con un Mac Apple silicon, instaló dos veces el DMG Intel: los dos archivos terminan en «64» (`mac-arm64` y `mac-x64`). Además, el volumen del DMG Intel ni siquiera dice la arquitectura. Con Rosetta la app funciona, pero en un CSV de 600 filas tarda 26–55 s en abrir, frente a 1,5–1,9 s, y 1,7–2,3 s por edición, frente a 0,04 s. Nadie avisa.
Regla de oro: **cualquiera elige el archivo correcto sin saber qué es arm64, y si se equivoca, la app se lo dice con un camino de un clic para arreglarlo.**

## 1. Alcance (un PR en borrador, base main; DETENTE al terminar)
Incluye: A) nombres de archivo y volúmenes, B) guía en README y notas, C) arquitectura legible en Acerca de, D) aviso único bajo Rosetta, E) corregir la frase del README sobre firma.
NO incluye: DMG universal (duplica el tamaño, unos 450 MB), cambiar Windows o Linux, tocar la release alpha.4 ya publicada, red nueva ni dependencias.
Responde las 7 preguntas del ADR 0021 en `docs/stories/dsc1-alcance-adr-0021.md`.

## 2. A) Nombres que se entienden
- DMG de Apple silicon: `FreyaLab-${version}-mac-apple-silicon.dmg`. DMG Intel: `FreyaLab-${version}-mac-intel.dmg`. Windows y Linux no cambian.
- `artifactName` (`package.json`) solo tiene la macro `${arch}`. Haz el cambio en un solo sitio, el que prefieras entre la configuración por arquitectura de electron-builder y un renombrado determinista justo después de empaquetar, antes de calcular `SHA256SUMS.txt`. Todo lo que lista adjuntos (`candidate.yml`, `package-smoke.mjs`, verificación de la release, VERIFICATION.json) debe aceptar los nombres nuevos. Busca con `rg "mac-arm64|mac-x64|\.dmg"`.
- Volumen montado: «FreyaLab ${version} (Apple silicon)» y «FreyaLab ${version} (Intel)». Hoy el Intel no dice nada.
- Si electron-builder genera otros adjuntos por arquitectura (zip, blockmap), aplica la misma regla o explica en el PR por qué no existen.
- `updates.ts` no lee nombres de adjuntos (abre la página de la release); confírmalo con una prueba que no dependa del nombre.

## 3. B) Guía en README y en las notas de la versión
- README, sección «Descargas y compatibilidad»: arriba, la imagen `docs/design/descarga-que-mac-tengo.svg` con `alt` completo, seguida de esta tabla (la imagen no basta para lectores de pantalla):

| Tu Mac dice en «Acerca de este Mac» | Descarga |
|---|---|
| Chip: Apple M1, M2, M3, M4 o M5 | `…-mac-apple-silicon.dmg` |
| Procesador: Intel | `…-mac-intel.dmg` |
| Windows 11 | `…-win-x64.exe` |
| Ubuntu 24.04 | `…-linux-amd64.deb` o `…-linux-x86_64.AppImage` |

- Plantilla de las notas de la versión (busca dónde nacen `docs/releases/*.md`): la misma sección «Qué archivo descargar», al principio. Como las notas viven en GitHub Releases, la imagen va con URL absoluta a la etiqueta: `https://github.com/ruzer/freyalab/raw/v${version}/docs/design/descarga-que-mac-tengo.svg`. No edites las notas ya publicadas de alpha.4.

## 4. C) Acerca de: arquitectura en palabras
En «Arquitectura» de Acerca de (y en el texto que copia «Copiar información»):
- arm64 nativo en macOS: «Apple silicon (arm64)».
- x64 en macOS sin traducción: «Intel (x64)».
- x64 con `app.runningUnderARM64Translation === true` en macOS: «Intel (x64) con Rosetta: descarga la versión para Apple silicon». La segunda parte es un enlace a la página de la release de esta versión, igual que «Notas de la versión».
- Windows y Linux: como hoy.

## 5. D) Aviso único bajo Rosetta (solo macOS)
- Al iniciar, si `process.platform==='darwin'` y `app.runningUnderARM64Translation`, la ventana principal muestra una franja informativa (no un modal) sobre el contenido:
  «Estás usando la versión para Intel en un Mac con chip Apple. La versión para Apple silicon es mucho más rápida.» con los botones **Descargar la versión para Apple silicon** y **Ahora no**.
- «Descargar…» abre en el navegador la página de la release de esta versión (`releaseUrl`, ya existe), donde está la guía. No descargues ni instales nada desde la app.
- «Ahora no» oculta la franja hasta el siguiente arranque. Al tercer cierre, el aviso deja de salir. Guarda el conteo en ajustes con un campo nuevo con valor por defecto; un perfil viejo carga sin cambios.
- Windows en ARM también devuelve `true`, pero no hay build arm64 de Windows: allí no se muestra nada.
- La franja usa los mismos componentes y colores que la de LEC-1 si ya está en main. Si no lo está, usa un estilo informativo, no de error. Contraste ≥ 4,5:1 en claro y oscuro.
- Para probar sin Rosetta, admite `FREYALAB_TEST_ROSETTA=1` solo cuando `FREYALAB_TEST==='1'`, igual que las otras variables de prueba.

## 6. E) README: firma
Hoy la línea 61 dice que los binarios de alfa no llevan firma comercial ni notarización. Desde el 2026-12-17, los DMG de macOS de alpha.4 están firmados con Developer ID y notarizados. Windows y Linux siguen sin firma comercial. Corrige la frase sin prometer nada para versiones futuras: «Los DMG de macOS están firmados con Developer ID y notarizados por Apple. El instalador de Windows y los paquetes de Linux no tienen firma comercial y SmartScreen puede advertirlo.»

## 7. Pruebas (cada una falla primero)
- Unitarias: el texto de arquitectura para las cuatro combinaciones; el conteo de «Ahora no» y el perfil viejo sin el campo; los nombres de artefactos por arquitectura (función pura, si el renombrado es un script).
- E2E (`FREYALAB_USER_DATA` aislado): con `FREYALAB_TEST_ROSETTA=1` aparece la franja, «Ahora no» la quita y al tercer arranque ya no sale; sin la variable nunca aparece; Acerca de muestra el texto correcto.
- Empaquetado: el job de macOS del candidato lista `…-mac-apple-silicon.dmg` y `…-mac-intel.dmg`, y `package-smoke` pasa con ellos. Si no puedes correr el candidato en el PR, deja escrito qué job lo comprobará.
- No etiquetes las pruebas nuevas como `@package-smoke`.

## 8. Entrega
PR en borrador con capturas a 1280×720 en claro y oscuro de la franja de Rosetta y de Acerca de, y una captura del README renderizado en GitHub con la imagen y la tabla. Claude revisa la UX y el propietario fusiona.


## Al empezar
Primer commit: copia este texto, sin cambios, a `docs/stories/historia-dsc1-descarga-correcta-diseno-para-codex.md`. Quita solo el bloque del SVG, que va en su propio archivo.


# FAL-1 · Identidades Playwright

Comprobación mediante `playwright test --list --reporter=json` con Node 24.22.1. No se ejecutaron pruebas ni se abrió GUI.

| Fuente | Completo | Fast | Perf/solo |
| --- | ---: | ---: | ---: |
| Baseline `a80743b0` | 980 | 906 | 74 |
| Árbol de trabajo FAL-1 | 992 | 917 | 75 |

- Las 980 identidades baseline conservan proyecto, archivo, suites y título exactos.
- Sin pérdidas, duplicados ni cambios de proyecto.
- Únicas incorporaciones: 2 casos de `tabs-overflow.spec.ts` en Shell y 10 de `markdown-image-insert.spec.ts` en Markdown.
- Los casos existentes conservan también su pertenencia a fast o perf/solo.
- En ambas fuentes, fast y perf/solo son disjuntos y su unión coincide exactamente con el completo.
- Los nuevos casos suman 11 en fast y 1 en serial; no se modificó ninguna etiqueta ni grupo durante esta verificación.

Los seis JSON originales, sus seis listas normalizadas JSON y seis listas de identidades TXT están junto a `comparison.json`, que incluye hashes, manifiesto de fuentes e incorporaciones exactas. El checkout baseline queda separado en `recovery/fal1-baseline`, detached y limpio.

# MDR-1 · Continuación de equivalencia en Word

Fecha: 2026-12-23. Base: `main d77c0b28a0a43d6b4c3af760cdc1d8b0d26b7036`, fusión de #253 por el propietario. Rama: `codex/mdr1-word-composicion`. Código: `f32721fe44f0289a5400a326d56b40e1d09a888a`; [hashes de las fuentes probadas](source-hashes.json).

**Estado de esta fotografía: corrección y pruebas enfocadas aprobadas localmente; suite E2E completa y CI del head final pendientes de terminar.** Sus resultados se registran en el PR sin modificar el SHA evaluado. No se comienza MDR-2, no se fusiona ni se modifica la aplicación instalada.

## Qué cambia

Word perdía el tachado dentro de subíndices y el formato de referencias generadas. La preparación por posiciones aplica ahora el contexto sub/sup más próximo a las hojas; negrita, cursiva, tachado, código y enlaces conservan sus propios marcadores. Las citas bibliográficas y sus segmentos conservan posiciones originales. Las referencias ausentes siguen siendo texto literal, también cuando existe una clave bibliográfica con el mismo nombre.

No cambian el lector de Pandoc, `pandoc.ts`, el sandbox, los recursos DOCX, los permisos, la red, IPC, CSV, el guardado ni el Markdown del usuario. No hay dependencias nuevas ni cambios en `package.json` o el lockfile. No hizo falta añadir un rechazo al usuario ni adoptar las alternativas de conversor de las sondas anteriores.

Pandoc vuelve a interpretar el interior del sub/superíndice. Dos capas de entidades mantienen literales la puntuación, espacios ASCII, comillas y código; las citas intencionales conservan su semántica Cite mediante una capa dentro del marcador ya existente. Esto evita convertir una cita escapada en bibliografía o un superíndice en nota al pie.

## Rojo → verde

| Caso | Rojo conservado | Verde real |
| --- | --- | --- |
| Composición de sub/sup con tachado, negrita, código, enlaces y literales | 21 fallos y 1 caso ya aprobado | Los 22 casos pasan en el DOCX o guard correspondiente |
| Citas bibliográficas: simple, localizador, varias claves y narrativa, en sub y sup | 8 fallos | Las 8 composiciones conservan texto, formato y ausencia de notas accidentales |
| Referencia de figura inexistente | 2 fallos reales en DOCX, sub y sup | 2/2; texto literal completo, sin Cite ni enlace accidental |
| Exportación desde la app | Falla con la preparación de `main` | 1/1 con Pandoc 3.12.1 y 1/1 con 3.10.2, sin reintento |
| Pandoc no configurado | Comprobación de disponibilidad | 1/1: Word deshabilitado, PDF disponible y fuente intacta; no se atribuye un DOCX a este caso |

El [registro TDD](word-continuation-tdd.json) es la fotografía del agente antes del commit. Hay **34 casos unitarios nuevos: 32 DOCX reales y 2 guardas**. Se ejecutaron con Pandoc disponible: ninguna omisión en ese conjunto. [Logs originales](logs.zip), con SHA-256 de cada salida dentro del ZIP.

La prueba nueva de interfaz tuvo una expectativa intermedia incorrecta: exigía un párrafo que contuviera solo «Advertencia», cuando Word conserva el título en negrita, salto y cuerpo en el mismo párrafo. Se corrigió la expectativa, conservando las comprobaciones de título y cuerpo; no se alteró el producto para satisfacerla.

No se borraron pruebas. Solo cambian tres expectativas de serialización interna en `tests/mdr1-word.test.ts`: subíndice sencillo, superíndice sencillo y delimitadores literales. Se conservan sus comprobaciones XML y los datos originales. El nuevo archivo E2E se registra en `md`; no se etiqueta como `@package-smoke`, ni se cambian plazos, workers o reintentos.

## Comandos y resultados observados

Entorno local: macOS Apple silicon y Node 24.22.1. Los comandos usan `FREYALAB_PANDOC_TEST_PATH` cuando se acredita conversión real.

| Comando | Resultado |
| --- | --- |
| `npx vitest run tests/mdr1-word-composition.test.ts tests/mdr1-word.test.ts tests/report-markdown.test.ts tests/citations.test.ts tests/mdr1-render.test.ts` | 152/152 con Pandoc 3.12.1, sin omisiones |
| `npm test` con Pandoc 3.10.2 | 3660 aprobadas, 2 omisiones nativas de Windows; 196 archivos aprobados y 1 omitido. Incluye CSV y los 34 casos nuevos |
| `npm run check` | Aprobado; Svelte: 0 errores y 0 advertencias; tipos Node aprobados |
| `npm run build` | Aprobado sobre el código final |
| `npx playwright test tests/e2e/markdown-word-format.spec.ts --project=md --retries=0` | 1/1 con 3.12.1 (2,9 s), 1/1 con 3.10.2 (3,0 s) y 1/1 sin Pandoc configurado |
| `npm run test:e2e` con Pandoc 3.10.2 | Iniciada sobre el código final, 979 casos; resultado definitivo en el PR |

Las omisiones unitarias locales siguen siendo la prueba nativa de renombrado de Windows y la comprobación nativa de su proceso sobreviviente en el timeout del paquete. No se presentan como aprobadas en Mac. La disponibilidad de Pandoc en otros trabajos no se presupone: un check verde que compruebe Word deshabilitado no equivale a una exportación real.

### Versión fijada de Pandoc

Se descargó temporalmente el ZIP oficial ARM de **3.10.2**, la versión fijada en CI, y se comprobó su SHA-256 antes de extraer/ejecutar: `a30bd546062f0b29c25f45a71f951b7a1cf4f998d5b43974ea2c2416133f2e99`. [Origen y metadatos](pandoc-3.10.2-download.json). No se instaló ni se incorpora el binario o ZIP al repositorio. La versión instalada 3.12.1 aporta la segunda comprobación; no sustituye a la fijada.

## Artefactos y revisión

Exportaciones reales de la app: [DOCX 3.10.2](e2e-word-3.10.2-green.docx), [su XML comprimido sin modificar](e2e-word-3.10.2-green.xml.gz), [DOCX 3.12.1](e2e-word-3.12-green.docx) y [su XML](e2e-word-3.12-green.xml.gz). La E2E examina las propiedades de cada tramo, el texto literal, referencias y título del aviso; comprueba también que la fuente en disco/memoria permanece idéntica y sin cambios pendientes.

Estas dos capturas de DOCX enfocados preceden al último ajuste de dos líneas para referencias ausentes, caso que no está en su fixture y que se validó después con sus dos DOCX unitarios. El build y la suite completa posterior usan las fuentes finales indicadas arriba; sus resultados se distinguen en el PR.

Una revisión independiente comprobó [16 casos literales](word-composition-independent.json), [6 citas APA reales](word-real-citation-final-review.json) y detectó [el caso de referencia ausente](word-missing-reference-review.json), cubierto después por la prueba roja permanente. La revisión no amplía la lista de etiquetas ni la superficie de ejecución.

La [revisión estática final del commit congelado](final-security-review.json) no encontró bloqueadores en las dos fuentes modificadas. Comprueba también que las guardas de posiciones, el lector y el sandbox permanecen intactos; no se atribuye esa revisión estática como una ejecución nueva de suites o CI.

Las [8 capturas 1280×720 y los 4 PDF de la entrega original](../mdr1/README.md#capturas-y-archivos-exportados) se conservan sin regenerarlos: esta continuación no cambia HTML, CSS ni el renderizado de PDF. Los artefactos rojos originales permanecen como evidencia histórica; no se borran para presentar un verde retrospectivo.

## Discrepancia local anterior

La suite completa de #253 terminó con **969 aprobadas, 2 fallos de foco de E1 y 7 omisiones Word** en 34 minutos. Los dos fallos esperaban perder el foco de la ventana; no se capturó el foco nativo en ese instante. [Comparación reproducida](e1-baseline-comparison.json): main exacto y #253 pasan 2/2 aisladas y 7/7 con los casos precedentes, sin reintentos, con Editor y spec idénticos. No se demostró una regresión de MDR-1 ni una causa de infraestructura. No se modifican E1, sus aserciones o plazos en esta entrega. La nueva suite completa configura Pandoc explícitamente para ejecutar los casos Word.

## No verificado en esta fotografía

- Resultado final de la nueva suite E2E y de la CI: se informa en el PR sobre su head, sin trasladar el verde de #253.
- Exportación Word real de estos casos nuevos en Linux/Windows y apertura manual en Microsoft Word. Los XML reales acreditados aquí se generaron en Mac con ambas versiones de Pandoc.
- Intel, paquete instalado, instalador, candidato, firma o release; no se lanzan desde esta tarea.
- Revisión UX de Claude y aprobación del propietario. No se empieza la siguiente historia ni se fusiona.

[Manifest de SHA-256](manifest.json). Los estados anteriores están fechados y no anticipan ejecuciones futuras.

# MDR-2 · Comprobación local

Historia #251; implementación `11694627`, integración normal de MER012 `f47ac0b2`. Sin push/PR ni publicación desde este carril. Los logs y originales exportados están fuera del repositorio, en `/private/tmp/freyalab-cola/cola-audit/mdr2` y los subdirectorios `mdr2-gemoji`/`mdr2-word-composition`.

- Cortes unitarios rojo→verde por formato, Word, emojis, definiciones, TOC y protecciones. Corpus previo de seis documentos: HTML exacto conservado en `tests/fixtures/mdr2-baseline.json`.
- `npm run check`: 0 errores, 0 avisos. `NODE_OPTIONS=--max-old-space-size=2048 FREYALAB_PANDOC_TEST_PATH=/opt/homebrew/bin/pandoc npm test`: 3,810 aprobadas, dos omisiones nativas Windows. Pandoc real 3.12.1.
- Términos Word con formato inline: texto completo y negrita del estilo DefinitionTerm verificados con portada y sin ella; referencia propia regenerada con DefinitionTerm/Definition. Índice YAML/marca sin títulos suprimido en todas las salidas.
- Build aprobado. Catálogo gemoji de 1,913 aliases (42,428 bytes fuente) en chunks separados de 44.45 kB en main/renderer; los E2E acreditan cero solicitudes del chunk en documento normal y carga al mostrar un candidato. Sin solicitudes HTTP(S).
- E2E sobre build previo a MDR-2: 2/2 rojos por falta de las formas nuevas. Build integrado: 4/4 verdes, sin reintentos: dos temas con HTML/PDF/DOCX reales e integridad del `.md`, composición Word MDR-1 y reporte académico D1/D2 con sus índices/figuras/citas. La suite E2E completa se centraliza al cierre de `codex/cola` por instrucción del propietario; no se atribuye a esta rama.
- Documento normal de 1,000,000 bytes idénticos antes/después (SHA-256 `03a7eec2a67ac2ab92ef8dfeecf296e8292fa8561abba12c1f9f63042240c625`): cinco mediciones tras dos calentamientos, mediana 1,841 ms antes y 1,648 ms después. No se observa regresión; la diferencia no se presenta como mejora universal. Muestras crudas y entorno en los logs externos.

Capturas 1280×720 revisadas: vista previa claro/oscuro y página del PDF real rasterizada sobre un lienzo claro/oscuro. El contenido imprimible del PDF conserva el fondo blanco del exportador existente; el marco oscuro no representa un tema de impresión nuevo. Las cuatro formas, el índice y los caracteres emoji se ven en los artefactos. Los originales PDF/HTML/DOCX y trazas permanecen fuera del repositorio.

Faltan la revisión UX del autor del diseño y las comprobaciones finales/CI de la cola. No se han ejecutado instaladores ni actualizado la app instalada.

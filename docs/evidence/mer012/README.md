# MER-012 · Líneas originales y pie negativo

Trabajo local sobre MER-011 `356d6940609841cb7cb155a1afff4af7323b195d`, con Node 24.22.1 en macOS Apple silicon. [Historia exacta](../../stories/historia-mer012-linea-real-diseno-para-codex.md) y [alcance ADR 0021](../../stories/mer012-alcance-adr-0021.md). El primer commit documental es `7dd81e31`.

El helper mantiene el mapa del texto procesado por Mermaid 12.2.0 a las líneas del documento. Cabecera, directivas, comentarios y blancos iniciales ya no desplazan el aviso o la marca; las aperturas de MER-011 se traducen una sola vez. EOF omite los comentarios finales. `end` tras punto y coma cierra el subgraph sin contar palabras dentro de etiquetas. El detalle técnico permanece exacto y no se modifican los documentos.

El extra autorizado de pie negativo tiene aviso propio en es/en y usa el en-XA generado. Su mensaje semántico no contiene una línea: se explica cómo corregir el valor sin inventar una ubicación. No cambia el renderer, App, Editor, seguridad, dependencias, red o exportación.

## Comprobaciones reales

| Frontera | Antes del cambio | Después |
| --- | --- | --- |
| Caso exacto del issue en `.mmd` | La marca señalaba `%% c`, línea 3, en vez de la línea 6 | Aviso, Ubicación y marca señalan 6; el detalle conserva la línea 3 técnica |
| Cabecera/directiva multilínea LF y CRLF | 4 unitarias rojas | Mapa a la línea original |
| Tipos, aperturas MER-011 y parsers que preservan comentarios | 11 unitarias rojas | Pistas correctas y sin doble traducción |
| `subgraph …; end` | 2 unitarias rojas | No se atribuye el error de la flecha al grupo cerrado |
| Pie negativo | 2 unitarias rojas: aviso genérico en ambos idiomas | Corrección accionable en español e inglés, sin ubicación ficticia |

Las regresiones adicionales de EOF, comillas, cabecera con sangría y directivas se añadieron tras los cortes; no se atribuye a cada una un rojo independiente. En la primera integración, una expectativa de Markdown usaba el texto de Ubicación de `.mmd`; se ajustó al contrato existente «línea 6 del diagrama». No se cambió producto para esa corrección.

- `npm run check`: 0 errores y 0 advertencias; TypeScript aprobado.
- `npm test -- tests/diagram-errors.test.ts tests/diagram-diagnostics.test.ts tests/diagram-marks.test.ts tests/i18n.test.ts`: **210 aprobadas**, 4 archivos, sin omisiones.
- `npm run build`: aprobado antes de ejecutar Electron con las fuentes actuales.
- `npx playwright test tests/e2e/mermaid-errors.spec.ts tests/e2e/mermaid-diagnostics.spec.ts --project=md --reporter=list`: **35 aprobadas en 59,7 s**, sin reintentos ni omisiones. Incluye seis casos nuevos con Mermaid real, Markdown con línea absoluta 9 y relativa 6, cabecera/directiva CRLF, pie negativo es/en y las reparaciones de MER-011.

Logs completos y trazas se conservan fuera del repositorio en `/private/tmp/freyalab-cola/mer012/` (`01b-e2e-red`, cortes `02` a `05`, matriz/check `06`, build/integración `07` y suites completas `08`). La historia no pide una captura adicional; no se añadió ninguna.

Las pruebas usan perfiles y fuentes sintéticos y cierran Electron al terminar. No acreditan CI, otros sistemas, paquete ni aprobación UX. La comprobación integral y la CI del SHA de integración corresponden al cierre de `codex/cola`; el resultado local no se presenta como publicación, merge remoto o release.

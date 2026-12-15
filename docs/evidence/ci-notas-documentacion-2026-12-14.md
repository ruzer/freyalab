# CI · Las notas de versión son documentación

Base: `1ba1004be9b108d94cf4636613000719663a8362`. Entorno local: macOS ARM, Node `24.22.1`. Rama independiente `codex/ci-notas-documentacion`; no se modificó el checkout del propietario.

## Alcance

`docs/releases/v0.1.0-alpha.4.md` caía en la ruta desconocida del selector y ampliaba su plan a las tres áreas E2E. El cambio añade únicamente los archivos `.md` directos de `docs/releases/` a la expresión de documentación de `scripts/ci-areas.mjs`.

No se modifica `.github/workflows/ci.yml`, su `paths-ignore` de push, `scripts/require-main-ci.mjs`, el producto, los plazos ni los reintentos. El blob de `ci.yml` sigue siendo `a5812eab20b72411e4eaf9a9c5b385f78c9ee429`, igual al de la base. La fusión de las notas sigue pudiendo lanzar la CI de push exigida para calificar el candidato.

## Rojo → verde

Primero se añadieron las pruebas y se ejecutaron contra el selector sin modificar:

```sh
npx vitest run tests/ci-areas.test.ts
```

| Estado | Resultado real |
| --- | --- |
| Rojo, selector original | 2 fallidas, 52 aprobadas; salida 1; 360 ms |
| Verde, regex con notas directas | 54 aprobadas; salida 0; 339 ms |

Las dos fallidas eran la nota por sí sola (devolvía `docsOnly:false`, `full:true` y tres proyectos) y la nota junto a código Markdown (ampliaba incorrectamente a CSV). Se conservan casos negativos: ni `docs/releases/anexos/nota.md` ni `docs/releases/v0.1.0-alpha.4.json` reciben la excepción documental. Una nota junto a código no oculta ese código ni amplía su área.

Logs locales conservados:

- `/private/tmp/freyalab-ci-release-docs-red.log`, SHA-256 `72b6ecac1557a49b0183f9c31b5a063e0b7aa33ec11523502177adcc2f7516af`.
- `/private/tmp/freyalab-ci-release-docs-green.log`, SHA-256 `6dcd8e4aa19e1114a142ac28a0098f24c4d46e49e937200f53006627a2f3311a`.

El comando real del selector también se comprobó:

```sh
node scripts/ci-areas.mjs docs/releases/v0.1.0-alpha.4.md
```

Salida JSON, sin contenido en stderr:

```json
{"checks":true,"unit":true,"e2e":[],"full":false,"package":false,"specs":[],"docsOnly":true}
```

## Validación local

| Comando | Resultado |
| --- | --- |
| `npm run check` | Salida 0; 0 errores y 0 avisos de Svelte; TypeScript completado |
| `npm test` completo, incluido CSV | 3321 aprobadas, 2 omisiones preexistentes; 182 archivos aprobados y 1 omitido; 20,60 s; salida 0 |
| `npm run build` | Aprobado, salida 0 |
| `git diff --check` | Sin errores |

No se ejecutó Electron ni Playwright localmente para este cambio del selector. No se acredita aquí una corrida remota del nuevo PR, una fusión, ni la CI documental de #224 después de incorporar main: requieren las acciones y comprobaciones posteriores indicadas por el propietario. Las omisiones existentes no se presentan como cobertura aprobada.

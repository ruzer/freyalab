# FAL-1 · Corrección del oráculo de nombres en Windows

Fecha: 2026-12-28. Mismo PR #266 y rama `codex/fal1-fallos-visibles`. Rojo remoto: head `b3929f22a3eaf0b3fd5c9392550d2297015d11bd`, [corrida 52383462716, Windows shell-md](https://github.com/ruzer/freyalab/actions/runs/52383462716/job/162029767157).

## Causa comprobada

Los dos casos de `tabs-overflow.spec.ts` fallaron en el intento y el reintento, antes de medir la geometría. La pestaña mostraba correctamente `documento-16-notas-de-trabajo.md`, pero el ayudante esperaba `C:\Users\…\documento-16-notas-de-trabajo.md`. El spec extraía el nombre con `split('/')`, que no separa una ruta nativa de Windows.

Había cuatro usos: la comprobación inicial del seleccionado, dos búsquedas en el explorador y los botones Cerrar. Se sustituyen por `basename()` de `node:path`, como ya hacen otras pruebas del repositorio. No se borra ni debilita ninguna aserción de selección, cantidad, geometría, accesibilidad, desbordamiento, teclado o cierre. No se cambian plazos ni reintentos.

Los `/` de las referencias Markdown son separadores de URL y se conservan. La app no cambió en esta corrección: no es una espera insuficiente ni un fallo de su selección de pestañas.

## Rojo → verde

[Salidas y reproducción](windows-nombres.zip). El ZIP conserva el extracto del fallo real de CI, el pequeño reproductor y sus salidas, además de las validaciones locales.

El reproductor extrae y ejecuta **el ayudante `open()` real del spec**. Usa los nombres visibles comprobados en el log y las APIs `path.posix`/`path.win32` para sus rutas. El adaptador de observación solo comprueba el nombre; no simula Windows completo, el sistema de archivos ni Electron. Sirve para aislar el error del oráculo, no para acreditar una E2E nativa de Windows.

```sh
node repro-name.cjs /ruta/al/worktree
```

Antes: POSIX aprueba y Windows falla esperando la ruta entera. Después: ambos aprueban. La evidencia roja principal sigue siendo la ejecución real de Windows, repetida automáticamente por la CI.

Validación en Mac Apple silicon con Node 24.22.1:

```sh
npm run check
npm test
npm run build
npx playwright test tests/e2e/tabs-overflow.spec.ts --project=shell --repeat-each=5 --retries=0 --reporter=list
```

| Comprobación | Resultado local |
| --- | --- |
| Reproducción del ayudante con POSIX / win32 | Rojo: POSIX aprobado, Windows rechazado por ruta completa. Verde: ambos aprobados |
| `npm run check` | Aprobado, 0 errores y 0 advertencias |
| `npm test` completo | 3.704 aprobadas, 2 omisiones nativas de Windows en este Mac; 26,63 s |
| `npm run build` | Aprobado |
| Spec de pestañas, 5 repeticiones sin reintentos | 10/10 aprobadas, 1,0 min |

La CI del head corregido se informa en el PR. La ejecución inicial restringida de Vitest no pudo escribir su caché de configuración y no llegó a ejecutar pruebas; se repitió con permisos de ejecución aprobados, sin modificar fuentes ni configuración.

## Límites

- Las 992 E2E integrales anteriores corresponden a `b3929f22`; esta corrección solo cambia el oráculo de nombres y se verifica con el spec afectado. No se repite toda la suite local de 36 minutos por un cambio sin efecto en el producto.
- La CI de Windows del head nuevo debe confirmar el resultado nativo. El verde local y el reproductor no la sustituyen.
- En la corrida anterior, macOS package aprobó; las otras dos partes ARM no recibieron máquina y tuvieron cero pasos. Se conserva esa distinción y no se atribuyen a pruebas fallidas.
- Sin cambios en `src/`, dependencias, workflows o app instalada. El PR permanece en borrador para revisión UX, sin fusionar ni publicar.

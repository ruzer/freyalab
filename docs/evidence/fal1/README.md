# FAL-1 · Evidencia

Mac Apple silicon, Node 24.22.1. Base `a80743b0`; PR #266 hacia `codex/cola`. La historia original y las siete respuestas están en `docs/stories/`.

| Comprobación | Resultado real |
| --- | --- |
| Rojo inicial | 2 pruebas de pestañas; 3 de pegado/caída/Privacidad; validaciones de activos e historial |
| Corrección de nombres Windows | Dos casos fallaron en CI por `split('/')`; se usa `basename()`. Cinco repeticiones por caso: 10/10 locales |
| Revisión: caída de `.md` | Rojo: duplicaba el texto abierto. Verde: impide la inserción nativa y conserva la propagación, identidad y bytes |
| Revisión: dos SVG | Rojo: faltaba el aviso. Verde en es/en/en-XA: una imagen cada vez, sin pegar contenido ni crear activos |
| Revisión: carpeta con otras mayúsculas | 2 rojas → 2 verdes; el aviso nombra carpeta actual y esperada, sin renombrar nada |
| Revisión: SVG DOCTYPE | 6 rojas → 6 verdes; acepta simple/SYSTEM/PUBLIC, rechaza declaraciones ajenas y entidades internas. La vista previa real mide 40×20 y conserva los bytes |
| `npm run check` | 0 errores, 0 advertencias |
| Unitarias enfocadas: activos, Documents, IPC/preload e i18n | 115/115, 14,25 s |
| `npm run build` | Aprobado |
| E2E de imágenes y pestañas | 15/15, 27,1 s, sin reintentos |
| CI macOS: comparación del archivo de 8 MiB | Rojo real: heap de 2 GiB agotado; reproducido de forma aislada en 7,69 s. Se conserva la comprobación de longitud y de todos los bytes con `Buffer.equals`, sin enumerar claves. Mismo límite: 28/28 verdes, 0,85 s. Sin cambios en producto, memoria, plazos ni CI |
| Integral anterior, `b3929f22` | 3.704 unitarias aprobadas (2 omisiones Windows); 992 E2E esperadas, 0 inesperadas/flaky/omitidas, 36 min 26 s. Conserva SEG-S2e como fallo esperado |

Las salidas rojas/verdes se conservan fuera del repositorio, en `recovery/cola-audit/`. La CI del SHA final se registra en el PR; los verdes anteriores no se transfieren. La suite integral de la cola se ejecuta al final, según el objetivo vigente.

| Capturas 1280×720 | Claro | Oscuro |
| --- | --- | --- |
| Última pestaña activa | [Ver](tabs-after/tabs-light-16-last.png) | [Ver](tabs-after/tabs-dark-16-last.png) |
| Todas las pestañas | [Ver](tabs-after/tabs-light-16-list.png) | [Ver](tabs-after/tabs-dark-16-list.png) |
| Imagen pegada | [Ver](images-after/imagen-light-1280x720.png) | [Ver](images-after/imagen-dark-1280x720.png) |

Límites: IME físico, gesto real de trackpad y lector de pantalla humano no comprobados. Cuatro fixtures de enlaces simbólicos/carreras se omiten en Windows. La detección de imagen comprueba cabeceras, no decodifica completamente; el SVG no resuelve DTD ni entidades. Las revalidaciones de rutas no equivalen a confinamiento atómico `openat`. No se tocó la app instalada. Las cancelaciones sin máquina se distinguen de errores de pruebas.

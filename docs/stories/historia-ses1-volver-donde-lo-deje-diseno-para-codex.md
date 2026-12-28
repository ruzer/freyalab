OBJETIVO · FreyaLab · Historia SES-1 · Volver donde lo dejé: reabrir las pestañas

Autor del diseño: Claude (diseño UX/UI, pruebas y criterios). Implementa Codex. Decide y fusiona el propietario.

Orden: después de VIS-1 (#249). Empieza solo cuando la anterior esté en `main`.

## 0. Por qué (guía las decisiones dudosas)
Al cerrar FreyaLab y volver a abrirla no hay ninguna pestaña (comprobado en alpha.5 el 2026-12-25). Ya se diseñó como **H14-3** en `docs/stories/historia-14-pulido-edicion-diseno-para-codex.md` y no se llegó a hacer. Ese diseño es la base; esta historia lo actualiza con lo que cambió después.
Regla de oro: **abrir la app te devuelve a tu trabajo, y nunca pierde ni cambia un archivo por hacerlo.**

## 1. Alcance (un PR en borrador, base main; DETENTE al terminar)
Incluye: H14-3 completa con los cambios de la sección 2.
NO incluye: varias ventanas, sincronizar entre equipos, restaurar filtros u orden de CSV, dependencias ni red.

## 2. Cambios sobre H14-3
- Se guarda por documento: ruta, vista de CSV (tabla o texto) y modo lectura, además de modo, cursor y desplazamiento. La pestaña de **vista rápida** (VIS-1) y las de **análisis** no se guardan.
- Si estaba un proyecto o una carpeta abiertos, vuelve también, con los mismos permisos y avisos que al abrirlos a mano.
- La ventana aparece enseguida: primero se abre la pestaña activa y después las demás, en su orden. Si la persona ya está usando la app, no se le cambia la pestaña activa ni el foco.
- Máximo 20 pestañas; si había más, se conservan las usadas más recientemente.
- Abrir un archivo desde Finder o el Explorador restaura la sesión y deja activo ese archivo.
- Documentos sin título: los gestiona la recuperación que ya existe; no se crea otra copia.
- Un solo aviso para todos los archivos que falten: «No se encontraron 2 archivos», con sus nombres.
- El guardado de la sesión se hace al cambiar de pestañas, con escritura atómica y agrupando cambios, no solo al cerrar: así también vuelve tras un cierre brusco.

## 3. Menú y ajustes
- Ajustes → General: «Reabrir lo último al iniciar», activado por defecto.
- **Archivo → Reabrir pestaña cerrada**, para las diez últimas cerradas en esta sesión; también con clic derecho en una pestaña. Deshabilitado si no hay ninguna. Sin atajo: ⌘⇧T ya es Transformar documento en CSV.
- «Borrar lista» de recientes borra también la sesión guardada. Dilo en el texto del botón.

## 4. Pruebas (cada una falla primero)
- Las de H14-3, más: carpeta y proyecto; vista Texto de CSV; modo lectura; 25 pestañas; apertura desde el sistema; archivo borrado, movido y sin permiso; cierre brusco; archivo de sesión dañado o de una versión posterior (se ignora sin error).
- El archivo de sesión solo contiene rutas y posiciones, nunca contenido.
- Con el ajuste desactivado no se lee ni se escribe la sesión.
- Mide el arranque con 0 y con 20 pestañas y pon los datos en el PR.

## 5. Entrega
PR en borrador con capturas a 1280×720 del ajuste, el menú Archivo y el aviso de archivos que faltan. Claude revisa la UX antes de que el propietario lo fusione.

## Al empezar
Primer commit: copia este texto, sin cambios, a `docs/stories/historia-ses1-volver-donde-lo-deje-diseno-para-codex.md`. Responde las 7 preguntas del ADR 0021 en `docs/stories/ses1-alcance-adr-0021.md`. Los textos nuevos van en `es.json` y `en.json`, más el en-XA generado. No etiquetes las pruebas como `@package-smoke`.

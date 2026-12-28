OBJETIVO · FreyaLab · Historia FAL-1 · Tres fallos visibles: pestañas, capturas pegadas y texto de Privacidad

Autor del diseño: Claude (diseño UX/UI, pruebas y criterios). Implementa Codex. Decide y fusiona el propietario.

Orden: la primera, antes de MDR-2 (#251).

## 0. Por qué (guía las decisiones dudosas)
Probado en alpha.5 el 2026-12-25:
- Con 16 archivos abiertos en una ventana de 1440 px, la pestaña activa queda fuera de la vista (empieza en x=3903) y la barra no se desplaza. La barra de desplazamiento, además, tapa la parte baja de las pestañas.
- Pegar una captura en Markdown no hace nada ni avisa.
- Ajustes → Privacidad dice que buscar actualizaciones «estará disponible en una próxima entrega», pero ya existe.

Regla de oro: **lo que haces se ve; si no se puede, la app dice por qué.**

## 1. Alcance (un PR en borrador, base main; DETENTE al terminar)
Incluye: A) pestañas, B) pegar y soltar imágenes en Markdown, C) texto de Privacidad.
NO incluye: reordenar o fijar pestañas, recuperar pestañas (SES-1), editar o comprimir imágenes, pegar HTML (PEG-1), dependencias ni red.

## 2. A) Pestañas
- Al activar una pestaña por cualquier vía (abrir, clic, ⌃Tab, menú Ir, explorador), se desplaza hasta quedar entera a la vista. Respeta el movimiento reducido.
- La barra de desplazamiento no se ve ni ocupa alto: hoy `.tabs` mide 32 px y pierde 7. La rueda y el gesto horizontal siguen funcionando.
- Cuando no caben todas, aparece a la derecha, siempre visible, un botón «Todas las pestañas» con la lista de documentos abiertos, el activo marcado y los que tienen cambios señalados con texto accesible. Reutiliza `ContextMenu`.

## 3. B) Imágenes
- Pegar una imagen en un Markdown guardado la escribe en la carpeta que ya usa la app, `<documento>.assets/`, e inserta `![](ruta relativa)` con el cursor en el texto alternativo. Un solo paso de deshacer; el archivo de imagen no se borra al deshacer.
- Nombre: `imagen-AAAA-MM-DD-HHMMSS.png`, sin sobrescribir nunca. Reutiliza las reglas de `src/main/document-assets.ts`: tipos admitidos, 8 MB, escritura segura y contención en la carpeta.
- Documento sin guardar: muestra el aviso que ya existe, «Guarda el documento para poder insertar imágenes».
- Si el portapapeles trae texto e imagen, gana el texto, como hoy.
- Soltar un archivo de imagen sobre el editor hace lo mismo. Soltar documentos sigue abriéndolos. No se comprobó qué pasa hoy al soltar una imagen real: empieza por reproducirlo.
- Solo lectura, modo lectura y composición en curso: no se inserta nada.
- Deja la función preparada para **Insertar → Imagen…** de FMT-1, que debe usar la misma.

## 4. C) Privacidad
Sustituye `settings.privacy.updates` por: «FreyaLab solo consulta si hay una versión nueva cuando lo pides o si activas «Buscar al iniciar», que viene desactivado. No envía tus documentos.» Comprueba que es cierto con la prueba de red que ya existe y no cambies ese comportamiento.

## 5. Pruebas (cada una falla primero)
- E2E: 16 documentos; cada vía de activación deja la pestaña entera dentro de la barra; las pestañas no se recortan; la lista aparece solo cuando no caben y se maneja con teclado.
- E2E: pegar PNG en un documento guardado, sin guardar, en solo lectura y en modo lectura; dos pegados en el mismo segundo dan dos archivos; la vista previa muestra la imagen; deshacer quita el texto.
- Unitarias del proceso principal: tipo falso, más de 8 MB, carpeta sin permiso y enlace simbólico en `.assets` se rechazan con aviso.
- Usa un evento de pegado simulado; no escribas en el portapapeles real.

## 6. Entrega
PR en borrador con capturas a 1280×720 en claro y oscuro: 16 pestañas con la última activa, la lista desplegada y una imagen pegada. Claude revisa la UX antes de que el propietario lo fusione.

## Al empezar
Primer commit: copia este texto, sin cambios, a `docs/stories/historia-fal1-fallos-visibles-diseno-para-codex.md`. Responde las 7 preguntas del ADR 0021 en `docs/stories/fal1-alcance-adr-0021.md`. Los textos nuevos van en `es.json` y `en.json`, más el en-XA generado. No etiquetes las pruebas como `@package-smoke`.

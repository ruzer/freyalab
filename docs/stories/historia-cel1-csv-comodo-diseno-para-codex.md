OBJETIVO · FreyaLab · Historia CEL-1 · CSV más cómodo: suma de la selección, ancho de columnas y primera columna fija

Autor del diseño: Claude (diseño UX/UI, pruebas y criterios). Implementa Codex. Decide y fusiona el propietario.

Orden: después de BUS-1. Empieza solo cuando la anterior esté en `main`.

## 0. Por qué (guía las decisiones dudosas)
Comprobado en alpha.5 el 2026-12-25: al seleccionar celdas con el ratón, el pie dice cuántas son, pero no su suma; solo la muestra al marcar filas por su número. Todas las columnas miden 180 px y no se pueden cambiar. Al desplazarse a la derecha se pierde de vista de qué fila se trata.
Regla de oro: **las tres cosas funcionan como en Excel, y ninguna modifica el archivo.**

## 1. Alcance (dos PR en borrador, base main; DETENTE al terminar cada uno)
- PR 1: A) suma de la selección.
- PR 2: B) ancho de columnas, C) primera columna fija.

NO incluye: ocultar o reordenar columnas arrastrando, fijar varias columnas o filas, guardar anchos entre sesiones, fórmulas, dependencias ni red.

## 2. A) Suma de la selección
- El motor ya lo calcula: `stats` acepta `TableStatsOptions.range`. Úsalo; no hagas otra suma en la interfaz. Cuidado: hoy una consulta con `requestId` sustituye a la del panel de análisis. La del pie no debe cancelarla, ni al revés.
- Con dos o más celdas, el pie muestra «Suma · Media · Mín. · Máx. · Números: n de m». Sin ningún número, solo el recuento de celdas.
- Los mismos criterios que Estadísticas para decidir qué es un número y la misma forma de mostrar decimales.
- Se calcula 150 ms después de soltar o de la última flecha, y descarta los resultados viejos. Mientras se arrastra no se calcula.
- Selecciones de más de 1.000.000 de celdas: botón «Calcular» en lugar del cálculo automático.
- El pie ya lleva la pista de rellenar de REL-1. Si no cabe todo, se conserva el resumen y la pista se acorta; las acciones siguen en **Rango**.
- Clic en el resumen: menú para copiar cada valor sin formato.
- En muestras y archivos grandes, el resumen dice que es parcial, o no aparece si el motor no puede calcularlo.

## 3. B) Ancho de columnas
- Arrastrar el borde derecho del encabezado, entre 60 y 800 px. Doble clic ajusta al contenido de las filas visibles y al encabezado.
- **Menú de la columna → Ancho ▸** Ajustar al contenido, Más ancha, Más estrecha y Restablecer; también en la paleta. Con varias columnas marcadas se aplica a todas.
- El borde es un `separator` con valor, y las flechas lo mueven 10 px, como ya hace el divisor del editor.
- Los anchos duran mientras el documento está abierto, también al cambiar de pestaña. Insertar, mover o eliminar columnas conserva el ancho de las demás.
- No marca cambios ni entra en deshacer.

## 4. C) Primera columna fija
- **Menú de la columna → Fijar primera columna**, solo en la primera, y en **Filas y columnas** y la paleta. Es una casilla.
- La columna queda junto a los números de fila, con una línea que la separa. Si ocupa más de la mitad de la tabla visible, deja de estar fija mientras no quepa.
- La selección, las flechas, Buscar, Ir a la fila y la edición no dejan nunca la celda activa tapada por la columna fija.

## 5. Pruebas (cada una falla primero)
- A: enteros, decimales, negativos, vacíos, texto mezclado, ceros a la izquierda y números muy grandes; con filtro y orden activos solo cuenta lo visible; editar una celda actualiza el resumen; cambiar rápido de selección no deja un valor viejo.
- B y C con 120.000 filas y 200 columnas: desplazamiento sin huecos ni celdas descolocadas, escala de la barra incluida, y sin perder la fluidez de hoy. Pon las medidas en el PR.
- El archivo guardado es idéntico byte a byte tras cambiar anchos y fijar.
- Accesibilidad: encabezado y celda conservan sus índices con la columna fija; los colores forzados muestran la línea.

## 6. Entrega
Cada PR en borrador con capturas a 1280×720 en claro y oscuro. Claude revisa la UX antes de que el propietario lo fusione.

## Al empezar
Primer commit: copia este texto, sin cambios, a `docs/stories/historia-cel1-csv-comodo-diseno-para-codex.md`. Responde las 7 preguntas del ADR 0021 en `docs/stories/cel1-alcance-adr-0021.md`. Los textos nuevos van en `es.json` y `en.json`, más el en-XA generado. No etiquetes las pruebas como `@package-smoke`.

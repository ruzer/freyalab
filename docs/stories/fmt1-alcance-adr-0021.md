# FMT-1 · Alcance y ADR 0021

Historia íntegra del issue #248. Rama `codex/cola-fmt1`, base de integración `codex/cola`. Se desarrolla desde la punta documental de MDR-2 y se incorporará su implementación mediante merge normal antes de calificar el head final. No se fusiona main ni se añaden dependencias.

## Cambio mínimo completo

Un catálogo de acciones en `applicationCommands`, consumido por menú, ayuda, toolbar y menú contextual; adaptadores al registro puro `markdownCommands`. Se reutilizan ContextMenu, diálogo y operación limitada de activos de FAL-1, sesión de Markdown e historial. Títulos 1–6 y formatos/insertables del issue. Solo Markdown editable en Editar o Dividido; ningún cambio a CSV, render o motores.

## Siete respuestas

1. **¿Existe una herramienta?** Electron aporta menús y aceleradores, CodeMirror teclas y transacciones. FreyaLab ya dispone de catálogos, comandos puros, barra adaptable, menú contextual y ayuda. Se amplían los mismos.
2. **¿Hay instrucciones reutilizables?** Se aplican pruebas de comportamiento antes del cambio, diagnóstico y cambio mínimo. La revisión incluye teclado, nombres accesibles y estados de solo lectura.
3. **¿CLI, API o MCP?** APIs locales existentes. El catálogo del proceso principal se entrega mediante el puente ya validado; no se importa Node ni Electron ejecutable al renderer. La selección de imagen reutiliza el diálogo y validaciones existentes con una operación acotada, nunca acceso genérico a disco.
4. **¿Madurez, seguridad, licencia?** Permanecen las dependencias, versiones y licencias. Sin red ni ejecución de documentos. Guardas de formato/modo/composición y límites de activos se mantienen. Ctrl+Alt no se registra globalmente en Windows/Linux para proteger AltGr.
5. **¿Mantenimiento añadido?** Nuevos datos del catálogo y comandos de formato, con aserciones de cobertura y unicidad por contexto. No se crean listas competidoras de acciones o atajos.
6. **¿Pegamento mínimo?** Una ruta `applicationCommand` al adaptador `Editor.format`, una transacción y un paso de deshacer. La barra/contextual/ayuda leen metadatos comunes; el formato no reconstruye el menú por cada cursor.
7. **¿Valor del código propio?** Sí: hace descubrible la sintaxis que ya se renderiza y conserva la edición sin memorizar marcas, reutilizando los componentes maduros ya instalados.

## Preflight y validación

Antes de activar atajos se revisan los mapas reales de Electron, CodeMirror, búsqueda y CSV. Si se descubre un choque nuevo que no esté resuelto expresamente por el issue, se documenta como bloqueo de esa acción y continúa lo independiente. Mod+U, Mod+B/K y Ctrl+Alt siguen las decisiones explícitas del diseño. Mod+Enter se reserva a PDF-1. La prueba física del teclado español macOS queda al propietario y no se atribuye a teclas sintéticas.

Por corte: rojo reproducido, implementación y unitarias/E2E enfocadas. Se comprueban teclas reales de Playwright, una aplicación y un undo, equivalencia con el menú, estados deshabilitados y capturas 1280×720 claro/oscuro solicitadas. La CI debe acreditar las tres plataformas del PR sobre el mismo head; no se hereda el verde de MDR-2. Pruebas nuevas sin etiqueta package-smoke. La validación integral de la cola se realiza al cierre, según el objetivo vigente.

## Resultado del adaptador

El menú muestra los atajos de formato con `registerAccelerator:false`: CodeMirror es su único ejecutor de teclado, mientras los clics del menú usan el mismo despacho. Esto evita una doble transacción y conserva AltGr. El puente transmite solo metadatos del catálogo; el renderer no importa el módulo principal. Lectura conserva su acelerador nativo independiente; la comprobación física del sistema no se sustituye por un clic ni por teclas CDP. La evidencia distingue ambas rutas.

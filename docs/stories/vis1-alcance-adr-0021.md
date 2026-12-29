# VIS-1 · Alcance y ADR 0021

Se reutiliza el modo lectura actual y una única pestaña transitoria. Rama `codex/cola-vis1`, base final `codex/cola`. Se parte de la punta documental PDF-1 y se incorporará su implementación y ancestros por merge normal antes de calificar. Sin otro visor, ajuste, dependencias ni red.

1. **Herramienta existente:** Electron/CodeMirror y LEC-1 ya permiten leer cada formato; Tree y ProjectPanel aportan el patrón accesible. Se reutiliza Documents y su ciclo de vida de tablas/vigilantes.
2. **Instrucciones reutilizables:** TDD por comportamiento, cambio mínimo, navegación por teclado y revisión de seguridad/artefactos. Solo capturas solicitadas y README corto en evidencia.
3. **Integración:** operación limitada para ver un archivo ya autorizado por el explorador. Nunca se permite escritura genérica ni apertura fuera de las rutas ya permitidas. La marca transitoria existe en main y renderer; el renderer no es la autoridad del bloqueo.
4. **Madurez, seguridad y licencia:** mismas versiones y licencias. La lectura rechaza mutaciones; una vista transitoria no escribe recientes/recuperación. La sustitución libera recursos. Los errores de lectura se muestran dentro de la pestaña, sin exponer otros documentos.
5. **Mantenimiento añadido:** selección/foco del árbol y una identidad de vista reutilizable, con generación para descartar lecturas tardías. Se comparte con resultados/búsqueda, no se crean visores ni historiales competidores.
6. **Pegamento mínimo:** abrir bloqueado mediante Documents, marcar transitorio, convertir a normal sin recarga al editar/analizar, y sustituir/cerrar mediante el mismo cierre que libera tablas/watchers. Espera de 150 ms solo para recorrer, sin sleeps de pruebas.
7. **Valor del código propio:** mirar archivos de formatos existentes sin llenar pestañas ni dejar rastro, con todos los comandos accesibles en menú, ratón y teclado.

Se documenta el rojo antes de cada capacidad. Las unitarias comprueban bloqueo/cierre; E2E comprueban cuatro formatos, una sola pestaña, recientes, fuentes originales, foco y conversiones. Se mide 8 KiB sin atribuir el debounce al render ni imponer un umbral de CI. Antes de integrar se incorporan ancestros y se califica el head; no se transfiere verde. No se toca main, la app instalada ni proyectos.

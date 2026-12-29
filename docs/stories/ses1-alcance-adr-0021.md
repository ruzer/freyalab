# SES-1 · Alcance y ADR 0021

Historia #256 y H14-3 completas: restaurar pestañas, carpeta/proyecto y posiciones; inicio con recientes/Abrir último, diez pestañas cerradas reabribles y ajuste activado por defecto. Rama `codex/cola-ses1` desde la punta de VIS-1; se incorporará su interfaz final y ancestros por merge normal antes de validar. Base final `codex/cola`, nunca main.

1. **Herramienta existente:** se reutilizan Documents, SettingsStore, escritura atómica, recuperación y permisos de apertura. No se almacena texto ni se añade otra recuperación.
2. **Instrucciones reutilizables:** pruebas antes del cambio, validación por frontera, cambios pequeños y revisión de privacidad/errores. GUI aislada y una instancia de pruebas a la vez.
3. **Integración:** operaciones internas acotadas de sesión con identificadores de documentos abiertos y posiciones validadas. Main obtiene las rutas de sus propios registros; el renderer no escribe rutas arbitrarias ni contenido en el perfil. La restauración vuelve a pasar por los permisos y validaciones de apertura existentes.
4. **Madurez/seguridad/licencia:** mismas dependencias, licencias y aislamiento. El archivo solo admite versión, rutas, vistas, bloqueo, modo y posiciones; se limita a 20 documentos. Es local. Archivo futuro se ignora sin sobrescribirlo; uno inválido no bloquea el arranque. Con el ajuste apagado no se lee ni escribe sesión.
5. **Mantenimiento:** un almacén pequeño de metadatos, guardado agrupado y captura/restauración de posiciones. La sesión no contiene filtros/orden CSV, vistas rápidas, análisis ni documentos sin ruta. Los borradores siguen en la recuperación actual.
6. **Pegamento mínimo:** capturar al cambiar de pestaña y agrupar cambios; abrir activa primero y las demás después sin robar foco. Recientes y diez cerradas usan las mismas rutas conocidas. «Borrar recientes» elimina también la sesión, por decisión explícita del diseño.
7. **Valor del código propio:** devuelve a la persona a sus archivos sin cambiar ninguno y sin restaurar como editable lo que era una muestra, fuente protegida o documento bloqueado.

## Validación

Rojo→verde del almacén y ajustes; apertura/cierre normal y brusco en app real, tres documentos, CSV Texto, lectura, 25 pestañas/MRU, carpeta/proyecto, aperturas del sistema, ausentes/permisos y formatos futuros/corruptos. Medición de arranque 0/20. Capturas solicitadas y README corto; logs fuera del repositorio. No se publica, no se modifica la app instalada ni main. La suite integral se ejecuta al cierre de la cola; cada PR acredita su CI propia antes de integrarse.

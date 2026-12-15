# Trabajo con ramas y aprobaciones

Cada tarea tiene una issue con criterio de aceptación, una rama creada desde qa y un PR hacia qa. Usar nombres como feature/12-mis-tramites o fix/12-fechas y enlazar la issue en el PR.

1. Actualizar qa y crear la rama de la tarea.
2. Implementar y comprobar localmente el cambio. Registrar solo los archivos de la tarea.
3. Abrir PR a qa y explicar qué cambia, perfil, pantalla, caso y pasos de prueba.
4. Esperar validar y una revisión independiente; resolver observaciones. Los cambios nuevos requieren otra revisión.
5. Integrar a qa y esperar su publicación en Render. Los cambios del frontend generan además una propuesta de pins a backend/qa, que también requiere revisión.
6. Probar el recorrido y aprobar el entorno qa-aprobado para la versión exacta. Responsables acordadas: Lexim1, vAlp092 y CoffeLexus. La cuenta que inició el run no lo aprueba; Alexia y Aracelly deben mantener revisión entre personas, aunque Alexia tenga dos cuentas.
7. Abrir PR qa → master con enlace al run y evidencia. No llevar una feature directamente a master. Esperar CI, aprobación de QA y revisión del PR.
8. La publicación efectiva ocurre al integrar backend/master. Comprobarla y cerrar la issue cuando se cumpla el criterio de aceptación.

Si master avanzó, actualizar qa y repetir las pruebas tras resolver diferencias. No desactivar protecciones ni aprobar en nombre de otra persona. Tener el flujo preparado en una rama no equivale a tener las reglas de GitHub activadas.

Mantener estados de carga, error, ausencia de datos y resultado correcto; comprobar accesibilidad cuando corresponda. Los permisos y fechas provienen de la API según el contrato. Identificar los datos simulados y no versionar secretos.

Ver [sincronización y operación de QA](docs/sincronizacion_railway.md) y [configuración de aprobaciones](docs/configuracion_aprobaciones.md).

# Configuración de aprobaciones

Responsables acordadas: Lexim1, vAlp092 y CoffeLexus. Alexia utiliza Lexim1 y CoffeLexus; la revisión independiente debe coordinarse con Aracelly.

En qa y master, exigir PR, al menos una aprobación de otra cuenta, aprobación del último push, descartar aprobaciones al cambiar código, conversaciones resueltas, validar de GitHub Actions y prohibición de force push y eliminación. Sin actores con bypass.

Master exige además despliegue correcto al entorno qa-aprobado del candidato. Ese entorno permite exclusivamente qa, requiere revisión de una de las cuentas indicadas, impide autorrevisión y bypass de administradores. Un CI correcto sin prueba y aprobación de QA no habilita producción.

CODEOWNERS conserva las tres cuentas como propietarias. Para PR internos de Lexim1 hacia qa o master, el workflow de revisores deja únicamente a CoffeLexus en las solicitudes de revisión y retira las otras solicitudes automáticas. No modifica propuestas de otras integrantes ni emite aprobaciones. Si CoffeLexus ya aprobó el mismo commit, no vuelve a solicitar esa revisión. Los borradores y PR desde forks quedan fuera de esta automatización. GitHub solo reconoce como propietarios a cuentas con escritura; el archivo no concede acceso al repositorio.

GitHub toma CODEOWNERS de la rama destino. Si una protección previa exige exclusivamente a Lexim1, un PR de Lexim1 puede quedar bloqueado por autorrevisión. Mantenerlo pendiente y coordinar una propuesta revisada por otra integrante; no desactivar la regla para fusionarlo sin revisión.

La propietaria del repositorio conserva capacidad de editar la configuración; las reglas no impiden a una administradora cambiar las propias reglas. El equipo debe acordar que no se utilice esa capacidad para saltar QA.

La instalación debe comprobarse en Settings, en Render y con un primer run. Ver [operación del portal](sincronizacion_railway.md). Hasta completar esas comprobaciones no considerar el flujo activado.

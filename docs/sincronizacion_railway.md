# Actualización del portal pasando por QA

1. Trabajar en una rama creada desde qa y abrir un PR hacia qa.
2. Esperar validar: pruebas de sincronización, lint, contratos API y build. Obtener revisión de otra cuenta e integrar el PR.
3. Actions abre una propuesta a backend/qa actualizando FRONTEND_COMMIT en Dockerfile y Dockerfile.qa al SHA completo. Nunca propone directamente backend/master.
4. Revisar e integrar ese PR del backend. Render QA debe desplegar qa.
5. Actions comprueba que /qa/version ejecuta exactamente este frontend y que /ready responde bien. Si se agota la espera durante la revisión del PR, después del despliegue usar Re-run failed jobs en el run correspondiente.
6. Probar el recorrido: ingreso, roles, UFI, PDF/OCR, fechas, asignaciones y descarga. Después aprobar qa-aprobado en Actions → Review deployments. Responsables: Lexim1, vAlp092 y CoffeLexus. La cuenta que inició el run no puede aprobarlo. Alexia debe coordinar la revisión con Aracelly; sus dos cuentas no son dos personas independientes.
7. Actions vuelve a comprobar el SHA tras la aprobación. Si QA cambió, falla. Aprobar también el run del backend correspondiente.
8. Abrir PR qa → master en ambos repositorios y obtener revisión. Las reglas exigen CI y despliegue aprobado del candidato. Railway publica al fusionar backend/master; conserva su configuración.

Dockerfile se prepara en QA con el mismo frontend que se prueba. Cambiarlo en qa no publica producción. No cambiar el pin solo en el PR final de master sin repetir QA.

La automatización usa el secreto existente BACKEND_PR_TOKEN: solo YakuKhipu-Backend, Contents y Pull requests de escritura. El GITHUB_TOKEN del frontend no escribe en el otro repositorio. No imprimir tokens ni guardarlos en commits. Si falta o venció, corregirlo o preparar manualmente el mismo PR a backend/qa, manteniendo la revisión. No se recrea automáticamente un PR rechazado.

Se necesitan además rulesets activos para master y qa, el entorno qa-aprobado con revisión obligatoria y sin bypass, y Render conectado a GitHub/qa. El detalle está en [la guía del backend](https://github.com/Lexim1/YakuKhipu-Backend/blob/qa/docs/flujo_qa_produccion.md).

Pruebas locales: npm run test:sync, npm run lint, npm run test:contract y npm run build. No publican ni necesitan credenciales.

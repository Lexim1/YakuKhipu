# Inventario de datos de las vistas EPS

Tarea YK-C01, entrega inicial del 22 de diciembre de 2026. Indica de dónde sale cada dato que ve una EPS y qué se muestra cuando falta. Se revisó el frontend `qa` 372459a y el backend `qa` 75034ee; los números de línea corresponden a esas versiones.

## Clasificación

- **API operativa:** dato que envía el servidor sobre un trámite no simulado.
- **Sintético de QA:** dato que envía el servidor con `simulado = true`.
- **Fixture local:** ejemplo de `src/mocks/eps.ts` o `src/services/sesion.ts`. Solo se usa en desarrollo con `VITE_USAR_EJEMPLOS=true`.
- **Guía conceptual:** texto fijo que explica o acompaña. No es un dato del trámite.
- **Lo escribe la EPS:** dato que ingresa la propia usuaria.

## Resultado

Se revisaron 43 datos: 34 sin observación y 9 con observación. Se probaron 16 casos en pantalla con respuestas controladas; ningún fallo del servidor se reemplaza con un trámite de ejemplo.

No se comprobó en el portal QA con una cuenta EPS, por lo que no se confirmó qué trámites de QA están marcados como simulados. Los puntos marcados «Leído en el código» no se ejecutaron.

## Matriz

### Menú y cabecera

| Dato | Producción | QA | Desarrollo con ejemplos | Campo u origen | Archivo | Qué se ve si falta | Revisión | Nota |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Nombre de la cuenta | API operativa | Sintético de QA si simulado = true | Fixture local (services/sesion.ts) | sesion.nombre | LayoutInterno.tsx:105 | Dice "Mi cuenta" | OK |  |
| Nombre de la EPS y "Cuenta de demostración" | API operativa | Sintético de QA si simulado = true | Fixture local (services/sesion.ts) | sesion.eps, sesion.simulado | LayoutInterno.tsx:115 | Queda "Vista EPS · " sin nombre | OK | El rótulo de demostración sale solo si la cuenta es simulada |
| Trámite activo, Siguiente paso, Seguimiento y contador | API operativa (calculado en pantalla) | Sintético de QA si simulado = true | Fixture local | GET /api/eps/tramites | MenuEps.tsx | Si hay error o lista vacía, no se muestran | OK |  |
| Franja "YakuKhipu QA — Entorno de pruebas" | Guía conceptual | Guía conceptual | Guía conceptual | VITE_APP_ENV=qa | App.tsx:32 | No sale fuera de QA | OK | Avisa del entorno, no de cada dato |

### Mis trámites

| Dato | Producción | QA | Desarrollo con ejemplos | Campo u origen | Archivo | Qué se ve si falta | Revisión | Nota |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Nombre de la EPS y saludo | API operativa | Sintético de QA si simulado = true | Fixture local | items[0].eps | MisTramites.tsx:145 | Saluda "¡Hola!" sin nombre | OK |  |
| "¡Estás al día!" o número de respuestas pendientes | API operativa (calculado en pantalla) | Sintético de QA si simulado = true | Fixture local | items con pendiente | MisTramites.tsx:153 | Con lista vacía también dice "¡Estás al día!" | Ver P5 | Una lista vacía no prueba que la EPS esté al día |
| Contador Por responder | API operativa (calculado en pantalla) | Sintético de QA si simulado = true | Fixture local | items con pendiente | MisTramites.tsx:173 | Muestra 0 (cero real de la lista) | OK | Con error no se muestran los contadores |
| Contador En evaluación | API operativa (calculado en pantalla) | Sintético de QA si simulado = true | Fixture local | estado, respuesta | MisTramites.tsx:175 | Muestra 0 | OK |  |
| Contador Resueltos | API operativa (calculado en pantalla) | Sintético de QA si simulado = true | Fixture local | estado | MisTramites.tsx:183 | Muestra 0 | OK |  |
| Tarea pendiente: título | API operativa | Sintético de QA si simulado = true | Fixture local | pendiente.titulo | MisTramites.tsx:65 | No sale la franja | OK |  |
| Tarea pendiente: plazo | API operativa | Sintético de QA si simulado = true | Fixture local | pendiente.dias_restantes, fecha_detalle | plazos.ts:11 | "Plazo indicado en tu oficio" | OK | Cero días dice "Vence hoy"; no se confunde con dato ausente |
| Tarea pendiente: puntos listos y totales | API operativa | Sintético de QA si simulado = true | Fixture local | pendiente.listos, pendiente.total | MisTramites.tsx:51 | Si el total es 0, no sale el avance | OK |  |
| Respuesta presentada: documento y fecha | API operativa | Sintético de QA si simulado = true | Fixture local | respuesta.documento, fecha_texto | MisTramites.tsx:98 | No sale la franja | OK | Aclara que está pendiente de verificación, pero solo para lectores de pantalla |
| Lista: título, código, detalle y estado | API operativa | Sintético de QA si simulado = true | Fixture local | titulo, id, detalle, estado_texto | MisTramites.tsx:219 | "Todavía no tienes trámites ante Sunass" | OK |  |
| Puntitos de avance de 4 pasos | API operativa (calculado en pantalla) | Sintético de QA si simulado = true | Fixture local | estado | MisTramites.tsx:15 | Un estado desconocido se ve como "Presentado" | OK | Los nombres de los pasos son guía conceptual |
| Aviso "Datos de demostración" | Guía conceptual | Guía conceptual | Guía conceptual | texto fijo; sale si items.simulado | MisTramites.tsx:234 | No sale si nada es simulado | Ver P1 | Nombra a EPS Tacna aunque la cuenta sea de otra EPS |

### Detalle del trámite

| Dato | Producción | QA | Desarrollo con ejemplos | Campo u origen | Archivo | Qué se ve si falta | Revisión | Nota |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Código, procedimiento y resumen | API operativa | Sintético de QA si simulado = true | Fixture local | id, procedimiento, resumen | DetalleTramite.tsx:158 | El servidor siempre los envía | OK |  |
| Estado del trámite | API operativa | Sintético de QA si simulado = true | Fixture local | estado, estado_texto | DetalleTramite.tsx:163 | El servidor convierte un estado desconocido en "en evaluación" | Ver P6 | Ver caso contradictorio en Errores y vacíos |
| Anillo de pasos completados | API operativa (calculado en pantalla) | Sintético de QA si simulado = true | Fixture local | seguimiento | DetalleTramite.tsx:165 | Sin pasos, no sale el anillo | OK |  |
| Pasos del seguimiento y sus fechas | API operativa | Sintético de QA si simulado = true | Fixture local | seguimiento[].titulo, fecha_texto | comun.tsx:19 | El bloque sale vacío, sin explicación | Ver P4 | El servidor guarda la palabra "Hoy" como fecha |
| Te toca: título y botón | API operativa | Sintético de QA si simulado = true | Fixture local | siguiente_accion.titulo, texto | DetalleTramite.tsx:28 | "No tienes tareas pendientes" | OK |  |
| Te toca: fecha límite y días | API operativa | Sintético de QA si simulado = true | Fixture local | siguiente_accion.fecha_texto, dias_restantes | plazos.ts:19 | "Plazo indicado en tu oficio" | OK | Los días los calcula el servidor, solo con plazo validado |
| Te toca: puntos preparados | API operativa (calculado en pantalla) | Sintético de QA si simulado = true | Fixture local | siguiente_accion.requisitos | DetalleTramite.tsx:33 | Muestra las instrucciones | OK |  |
| Aviso de participación o trámite concluido | API operativa | Sintético de QA si simulado = true | Fixture local | aviso | comun.tsx:95 | No sale | OK |  |
| Tu respuesta: documento, fecha, canal y cargo | API operativa | Sintético de QA si simulado = true | Fixture local | respuesta_informada | DetalleTramite.tsx:73 | No sale; el cargo se omite | OK |  |
| Tu respuesta: verificada o pendiente | API operativa | Sintético de QA si simulado = true | Fixture local | respuesta_informada.verificada | DetalleTramite.tsx:79 | — | OK | Aquí sí distingue los dos casos |
| Documentos: título | API operativa | Sintético de QA si simulado = true | Fixture local | documentos[].titulo | DetalleTramite.tsx:210 | No sale el bloque | OK | El servidor filtra los que la EPS puede ver |
| Documentos: página | API operativa | Sintético de QA si simulado = true | Fixture local | documentos[].pagina | DetalleTramite.tsx:211 | Si es nula, no sale | Ver P3 | El servidor siempre envía 1; no es una página comprobada |
| Documentos: resumen | API operativa | Sintético de QA si simulado = true | Fixture local | documentos[].resumen | DetalleTramite.tsx:213 | No sale | Ver P7 | El servidor no envía este campo; solo existe en los ejemplos |
| Aviso "Datos de demostración" | Guía conceptual | Guía conceptual | Guía conceptual | texto fijo; sale si simulado | DetalleTramite.tsx:223 | No sale si no es simulado | OK |  |

### Preparar respuesta

| Dato | Producción | QA | Desarrollo con ejemplos | Campo u origen | Archivo | Qué se ve si falta | Revisión | Nota |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Título y resumen | API operativa | Sintético de QA si simulado = true | Fixture local | siguiente_accion.titulo, resumen | Respuesta.tsx:297 | "No tienes una respuesta pendiente en este trámite" | OK |  |
| Tu camino: 4 pasos | Guía conceptual | Guía conceptual | Guía conceptual | texto fijo + marcas de la EPS | Respuesta.tsx:25 | "Recibiste el oficio" siempre sale con ✓ | Ver P8 | La ✓ no viene de un dato: no acredita la notificación |
| Puntos que pide Sunass | API operativa | Sintético de QA si simulado = true | Fixture local | siguiente_accion.requisitos | Respuesta.tsx:101 | "Revisa el oficio que recibiste…" | OK |  |
| Marcas de "¡Listo!" | Lo escribe la EPS | Lo escribe la EPS | Lo escribe la EPS | solo en la pantalla | Respuesta.tsx:275 | — | OK | No se guardan ni se envían; se pierden al salir |
| Tu plazo | API operativa | Sintético de QA si simulado = true | Fixture local | dias_restantes, fecha_detalle, fecha_texto | plazos.ts:34 | "Revisa tu oficio" | OK |  |
| Fuente del plazo | API operativa | Sintético de QA si simulado = true | Fixture local | documentos[].titulo | Respuesta.tsx:376 | No sale | OK | Junta todos los documentos, no solo el que sustenta el plazo |
| Cómo presentar | Guía conceptual | Guía conceptual | Guía conceptual | texto fijo + siguiente_accion.canal | Respuesta.tsx:384 | — | OK |  |
| Formulario: documento, fecha y cargo | Lo escribe la EPS | Lo escribe la EPS | Lo escribe la EPS | POST /api/eps/tramites/{id}/respuestas | Respuesta.tsx:195 | Pide completar el dato; el cargo es opcional | OK | La fecha sugerida es hoy en Lima |
| Texto de ayuda "Ej. Oficio 1628" | Guía conceptual | Guía conceptual | Guía conceptual | texto fijo | Respuesta.tsx:202 | — | Ver P9 | El número viene del ejemplo de EPS Tacna |
| Confirmación "Respuesta informada" | API operativa | Sintético de QA si simulado = true | Fixture local | respuesta_informada | Respuesta.tsx:256 | — | OK | Aclara que Sunass debe verificar |
| Aviso cuando ya respondiste | API operativa | Sintético de QA si simulado = true | Fixture local | respuesta_informada | Respuesta.tsx:515 | Muestra el resumen | Ver P2 | Dice "Pendiente de verificación" aunque ya esté verificada |
| Aviso "Datos de demostración" | Guía conceptual | Guía conceptual | Guía conceptual | texto fijo; sale si simulado | Respuesta.tsx:413 | No sale si no es simulado | OK |  |

### Lector de documento

| Dato | Producción | QA | Desarrollo con ejemplos | Campo u origen | Archivo | Qué se ve si falta | Revisión | Nota |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Texto, páginas y PDF del documento | API operativa | Sintético de QA si simulado = true | No tiene ejemplo local | GET /api/documentos/{id}/contenido | LectorDocumento.tsx | Dice que no se entregó texto o PDF | OK | Indica si es documento ficticio de práctica |

## Errores y ausencia de datos

| Pantalla | Caso probado | Qué ve la EPS | ¿Aparece un dato de ejemplo? |
| --- | --- | --- | --- |
| Mis trámites | El servidor falla (500) | "Ocurrió un error inesperado." y botón Reintentar | No |
| Mis trámites | Sin permiso (403) | "No tienes permiso para ver esta información." | No |
| Mis trámites | Sin conexión | "No pudimos conectar con el servidor. Revisa tu conexión." y Reintentar | No |
| Mis trámites | Lista vacía | "Todavía no tienes trámites ante Sunass", junto con "¡Estás al día!" (ver P5) | No |
| Mis trámites | Datos simulados de otra EPS | Sale el aviso de demostración, pero nombra a EPS Tacna (ver P1) | Solo en el texto del aviso |
| Mis trámites | Datos no simulados | No sale el aviso de demostración | No |
| Mis trámites | Plazo sin dato | "Plazo indicado en tu oficio" | No |
| Mis trámites | Plazo de 0 días | "Vence hoy" | No |
| Detalle | No existe o es de otra EPS (404) | "No encontramos lo que buscas o no tienes acceso." | No |
| Detalle | El servidor falla (500) | "Ocurrió un error inesperado." y botón Reintentar | No |
| Detalle | Sin pasos ni documentos | "No tienes tareas pendientes"; el bloque de pasos sale vacío | No |
| Detalle | Estado y resumen se contradicen | Dice "Requiere respuesta" y a la vez "No tienes tareas pendientes" (ver P6) | No |
| Detalle | Respuesta ya verificada | "Sunass la incorporó al expediente" | No |
| Preparar respuesta | Respuesta ya verificada | Dice "Pendiente de verificación por Sunass" (ver P2) | No |
| Preparar respuesta | Tarea sin fecha, puntos ni instrucciones | "Revisa tu oficio" y "Revisa el oficio que recibiste…" | No |
| Preparar respuesta | El servidor falla (500) | "Ocurrió un error inesperado." y botón Reintentar | No |

## Pendientes

Son propuestas para las tareas indicadas; este documento no cambia el código.

| N.º | Prioridad | Qué pasa | Cómo se comprobó | Archivo | Propuesta | Tarea | A quién le toca |
| --- | --- | --- | --- | --- | --- | --- | --- |
| P1 | Alta | El aviso de demostración de Mis trámites nombra siempre a EPS Tacna | Visto en pantalla | MisTramites.tsx:234 | Usar un texto que no nombre a ninguna EPS | YK-C02 | Frontend |
| P2 | Alta | Preparar respuesta dice "Pendiente de verificación" aunque Sunass ya la verificó; el Detalle dice lo correcto | Visto en pantalla | Respuesta.tsx:518 | Mostrar el estado según respuesta_informada.verificada | YK-C04 | Frontend |
| P3 | Alta | La página de cada documento siempre es 1 porque el servidor la envía fija | Leído en el código | backend app/modules/eps.py:47 y 54 | Enviar la página real o nula | YK-C03 | Backend (Aracelly) |
| P4 | Alta | Al informar una respuesta, el servidor guarda la palabra "Hoy" como fecha del paso; días después seguirá diciendo "Hoy" | Leído en el código | backend app/modules/eps.py:140 | Guardar la fecha real | YK-C03 | Backend (Aracelly) |
| P5 | Media | Con la lista vacía dice "¡Estás al día!" | Visto en pantalla | MisTramites.tsx:153 | No afirmar que está al día si no hay trámites | YK-C03 | Frontend |
| P6 | Media | Un trámite sin ficha EPS puede decir "Requiere respuesta" y "No tienes tareas pendientes" a la vez. Un estado desconocido pasa a "en evaluación" | Pantalla con respuesta controlada; origen leído en el código | backend app/modules/eps.py:42-43 | Que el resumen dependa del estado | YK-C04 | Backend (Aracelly) |
| P7 | Media | El resumen de cada documento existe en los ejemplos, pero el servidor no lo envía | Leído en el código | backend app/modules/eps.py:54 | Acordar si se envía o se retira de la pantalla | YK-C04 | Frontend y backend |
| P8 | Media | "Recibiste el oficio" siempre sale con ✓, sin un dato que acredite la notificación | Visto en pantalla | Respuesta.tsx:27 | Cambiar el texto, por ejemplo "Sunass emitió el oficio" | YK-C04 | Frontend |
| P9 | Baja | El texto de ayuda usa "Oficio 1628", del ejemplo de EPS Tacna | Leído en el código | Respuesta.tsx:202 | Usar un número genérico | YK-C02 | Frontend |
| P10 | Alta | Los ejemplos de EPS Tacna quedan dentro del código publicado, aunque no se muestren | Buscado en el build | services/eps.ts:5 | Cargar los ejemplos solo en desarrollo | YK-C02 y YK-D09 | Frontend |

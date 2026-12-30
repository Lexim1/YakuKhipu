// Servicios de la vista EPS. Las rutas siguen docs/contrato_api.md.
// La sesión de la EPS la valida el backend: el frontend no envía qué EPS es.

import { ErrorApi, ejemplo, noEncontrado, pedirJson, usarEjemplos } from './api'
import { avisarCambio } from './tramites'
import type { ListaPaginada } from '../types/tramite'
import type { AgenteEpsRespuesta, NuevaRespuesta, TramiteEps, TramiteEpsResumen } from '../types/eps'

// Ejemplos solo en desarrollo (VITE_USAR_EJEMPLOS=true); la compilación publicada no los incluye.
const { FICHAS_EPS, FICHAS_EPS_OTROS_ESTADOS, resumirFicha } = (
  import.meta.env.DEV && import.meta.env.VITE_USAR_EJEMPLOS === 'true' ? await import('../mocks/eps') : {}
) as typeof import('../mocks/eps')

// En modo de ejemplos, las respuestas informadas viven en memoria mientras la pestaña esté abierta.
// Fuera de ese modo quedan vacíos, y la compilación publicada no incluye los ejemplos.
const fichas = new Map((usarEjemplos ? [...FICHAS_EPS, ...FICHAS_EPS_OTROS_ESTADOS] : []).map((f) => [f.id, f]))
const enLista = new Set((usarEjemplos ? FICHAS_EPS : []).map((f) => f.id))
/** Respuestas ya registradas por clave de idempotencia: repetir el mismo envío devuelve el mismo resultado. */
const enviosRegistrados = new Map<string, TramiteEps>()

export function listarMisTramites(signal?: AbortSignal): Promise<ListaPaginada<TramiteEpsResumen>> {
  if (usarEjemplos) {
    const items = [...fichas.values()].filter((f) => enLista.has(f.id)).map(resumirFicha)
    return ejemplo({ items, total: items.length }, signal)
  }
  return pedirJson('/api/eps/tramites', { signal })
}

export async function obtenerTramiteEps(id: string, signal?: AbortSignal): Promise<TramiteEps> {
  if (usarEjemplos) return ejemplo(fichas.get(id) ?? noEncontrado(), signal)
  return pedirJson(`/api/eps/tramites/${encodeURIComponent(id)}`, { signal })
}

export async function obtenerAgenteEps(id: string, signal?: AbortSignal): Promise<AgenteEpsRespuesta> {
  if (usarEjemplos) {
    const f = fichas.get(id) ?? noEncontrado()
    const fuentes = f.documentos.slice(0, 2).map((d) => ({
      documento_id: d.id,
      titulo: d.titulo,
      pagina_pdf: d.pagina ?? 1,
      extracto: d.resumen ?? null,
      enlace: `/api/documentos/${encodeURIComponent(d.id)}/contenido?pagina=${d.pagina ?? 1}`,
    }))
    return ejemplo(
      {
        tramite_id: f.id,
        ia_activa: false,
        nota: 'Sugerencias generadas con citas de tus documentos autorizados. No sustituyen la revisión del oficio ni el canal oficial de Mesa de Partes.',
        tarjetas: [
          {
            id: `orientacion-${f.id}`,
            origen: 'orientacion_expediente',
            estado: 'lista',
            titulo: f.siguiente_accion ? 'Qué debes preparar ahora' : 'Estado actual del trámite',
            resumen: f.siguiente_accion
              ? `${f.siguiente_accion.titulo}. ${f.siguiente_accion.instrucciones ?? f.resumen}`
              : `${f.estado_texto}. ${f.resumen}`,
            accion_sugerida: f.siguiente_accion
              ? `Presenta tu sustento por ${f.siguiente_accion.canal} y regístralo en «${f.siguiente_accion.texto}».`
              : 'Revisa los documentos compartidos para seguir el avance del trámite.',
            documento_id: fuentes[0]?.documento_id ?? null,
            fuentes,
            advertencias: fuentes.length === 0 ? ['Todavía no hay documentos compartidos por Sunass en este trámite.'] : [],
          },
        ],
      },
      signal,
    )
  }
  return pedirJson(`/api/eps/tramites/${encodeURIComponent(id)}/agente`, { signal })
}

/**
 * La EPS informa que ya presentó su respuesta por Mesa de Partes.
 * La clave de idempotencia evita registrar dos veces la misma respuesta si se reintenta el envío
 * (cabecera por acordar con el backend).
 */
export async function informarRespuesta(id: string, datos: NuevaRespuesta, clave: string): Promise<TramiteEps> {
  if (usarEjemplos) {
    const repetido = enviosRegistrados.get(clave)
    if (repetido) return ejemplo(repetido)
    const actual = fichas.get(id) ?? noEncontrado()
    // Otro envío distinto cuando ya no hay tarea: el backend respondería 409.
    if (!actual.siguiente_accion) {
      throw new ErrorApi(409, 'Esta respuesta ya fue informada. Revisa el seguimiento del trámite.')
    }
    const actualizada = aplicarRespuesta(actual, datos)
    fichas.set(id, actualizada)
    enviosRegistrados.set(clave, actualizada)
    avisarCambio()
    return ejemplo(actualizada)
  }
  const actualizada = await pedirJson<TramiteEps>(`/api/eps/tramites/${encodeURIComponent(id)}/respuestas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': clave },
    body: JSON.stringify(datos),
  }).catch((error: unknown) => {
    // El mensaje general habla de «ver»; aquí la persona intentaba enviar.
    if (error instanceof ErrorApi && error.estado === 403) throw new ErrorApi(403, 'No tienes permiso para enviar este aviso.')
    throw error
  })
  // El menú EPS vuelve a consultar y deja de mostrar la tarea ya informada.
  avisarCambio()
  return actualizada
}

/** Fecha corta en español: «14 ago». */
export function fechaCorta(iso: string): string {
  const [anio, mes, dia] = iso.split('-').map(Number)
  return new Date(anio, mes - 1, dia)
    .toLocaleDateString('es-PE', { day: 'numeric', month: 'short' })
    .replace('.', '')
}

/** Lo que hará el backend al recibir la respuesta: queda pendiente de verificación por SUNASS. */
function aplicarRespuesta(f: TramiteEps, datos: NuevaRespuesta): TramiteEps {
  const fecha_texto = fechaCorta(datos.fecha_presentacion)
  const pedido = f.seguimiento.findIndex((p) => p.estado === 'actual')
  const anteriores = pedido >= 0 ? f.seguimiento.slice(0, pedido) : f.seguimiento.filter((p) => p.estado === 'hecho')
  return {
    ...f,
    estado: 'en_evaluacion',
    estado_texto: 'Sunass evalúa tu respuesta',
    resumen: 'Sunass está evaluando tu respuesta. Por ahora no tienes ninguna tarea pendiente.',
    siguiente_accion: null,
    aviso: null,
    respuesta_informada: { ...datos, documento: datos.referencia_presentada ?? datos.documento ?? '', fecha_texto, verificada: false },
    seguimiento: [
      ...anteriores,
      {
        titulo: `${f.siguiente_accion?.etiqueta === 'Subsanación' ? 'Subsanaste' : 'Respondiste'} con el ${datos.referencia_presentada ?? datos.documento}`,
        fecha_texto,
        estado: 'hecho',
      },
      { titulo: 'Sunass evalúa tu respuesta', fecha_texto: 'Hoy', estado: 'actual' },
      { titulo: 'Decisión del Consejo Directivo', fecha_texto: 'Te avisaremos cuando se publique', estado: 'pendiente' },
    ],
  }
}

// Servicios técnicos exclusivos para el perfil Administración TI (OTI), sin acceso a expedientes.
import { pedirJson } from './api'

export interface PaginaTi<T> {
  items: T[]
  total: number
  page: number
  page_size: number
}

export interface EstadoTi {
  entorno: string
  base_de_datos: string
  base_de_datos_disponible?: boolean
  oidc_configurado: boolean
  altas_keycloak_configurado?: boolean
  bucket_pdf_configurado: boolean
  ia_habilitada: boolean
  chat_habilitado: boolean
  corte: string
  cola_pdf: {
    pendiente: number
    procesando: number
    listo: number
    fallido: number
    total: number
  }
  cola_propuestas: {
    pendiente: number
    procesando: number
    lista: number
    sin_evidencia: number
    fallida: number
    aceptada: number
    rechazada: number
    total: number
  }
  sesiones_activas: number
  usuarios: {
    total: number
    activos: number
    inactivos: number
    por_rol: Record<string, number>
  }
  calendario: {
    dias_validados: number
    desde: string | null
    hasta: string | null
  }
  errores_calidad_total: number
  cache_respuestas_total: number
  nota: string
}

export interface TrabajoPdfTi {
  recepcion_id: string
  estado: 'pendiente' | 'procesando' | 'listo' | 'fallido'
  intentos: number
  intentos_totales: number
  reencolados: number
  max_reencolados: number
  bytes: number
  creado: string | null
  tomado: string | null
  error: string | null
}

export interface EpsOperativaTi {
  id: string
  nombre: string
  region: string | null
}

export interface UsuarioTi {
  id: string
  nombre_visible: string
  perfil: 'sunass' | 'eps'
  rol_id: string
  eps_id: string | null
  eps: string | null
  activo: boolean
  alta_id?: string | null
  correo?: string | null
  tiene_oidc: boolean
  sesiones_activas: number
  es_propia: boolean
}

export interface AltaUsuarioEpsPayload {
  nombre_usuario: string
  correo: string
  nombres: string
  apellidos: string
  eps_id: string
}

export interface RespuestaAltaEps {
  id: string
  alta_id: string | null
  nombre_visible: string
  correo: string | null
  perfil: 'eps'
  rol_id: 'eps'
  eps_id: string
  eps: string
  activo: boolean
  tiene_oidc: boolean
  issuer: string | null
  subject: string | null
  estado_alta: 'vinculada_pendiente' | 'pendiente_vinculo'
  reintento: boolean
}

export interface SesionActivaTi {
  id: string
  usuario_id: string
  nombre_visible: string
  perfil: string | null
  rol_id: string | null
  creada: string
  vence: string
  oidc: boolean
}

export interface AuditoriaTi {
  id: number
  actor_id: string
  actor_nombre: string
  accion: string
  objetivo_tipo: string
  objetivo_id: string | null
  eps_id: string | null
  alta_id: string | null
  motivo: string
  estado_anterior: Record<string, unknown> | null
  estado_nuevo: Record<string, unknown> | null
  resultado: 'ok' | 'pendiente' | 'error' | 'rechazado'
  registrado: string
}

function queryPagina(page: number, pageSize: number): string {
  return `?page=${page}&page_size=${pageSize}`
}

export function consultarEstadoTi(signal?: AbortSignal): Promise<EstadoTi> {
  return pedirJson<EstadoTi>('/api/admin-ti/estado', { signal })
}

export function consultarColaPdfTi(page = 1, pageSize = 20, signal?: AbortSignal): Promise<PaginaTi<TrabajoPdfTi>> {
  return pedirJson<PaginaTi<TrabajoPdfTi>>(`/api/admin-ti/cola-pdf${queryPagina(page, pageSize)}`, { signal })
}

export function reencolarPdfTi(
  recepcionId: string,
  motivo: string,
): Promise<{ recepcion_id: string; estado: string; intentos: number; intentos_totales: number; reencolados: number }> {
  return pedirJson(`/api/admin-ti/cola-pdf/${encodeURIComponent(recepcionId)}/reencolar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ motivo }),
  })
}

export function limpiarCacheTi(motivo: string, confirmar = true): Promise<{ eliminadas: number }> {
  const qs = new URLSearchParams({ motivo, confirmar: String(confirmar) }).toString()
  return pedirJson(`/api/admin-ti/cache-respuestas?${qs}`, { method: 'DELETE' })
}

export function consultarEpsTi(signal?: AbortSignal): Promise<{ items: EpsOperativaTi[]; total: number }> {
  return pedirJson<{ items: EpsOperativaTi[]; total: number }>('/api/admin-ti/eps', { signal })
}

export function consultarUsuariosTi(page = 1, pageSize = 20, signal?: AbortSignal): Promise<PaginaTi<UsuarioTi>> {
  return pedirJson<PaginaTi<UsuarioTi>>(`/api/admin-ti/usuarios${queryPagina(page, pageSize)}`, { signal })
}

export function altaUsuarioEpsTi(datos: AltaUsuarioEpsPayload): Promise<RespuestaAltaEps> {
  return pedirJson<RespuestaAltaEps>('/api/admin-ti/usuarios/eps', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(datos),
  })
}

export function actualizarUsuarioTi(
  usuarioId: string,
  datos: { activo?: boolean; rol_id?: string; motivo: string },
): Promise<UsuarioTi> {
  return pedirJson(`/api/admin-ti/usuarios/${encodeURIComponent(usuarioId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(datos),
  })
}

export function consultarSesionesTi(page = 1, pageSize = 20, signal?: AbortSignal): Promise<PaginaTi<SesionActivaTi>> {
  return pedirJson<PaginaTi<SesionActivaTi>>(`/api/admin-ti/sesiones${queryPagina(page, pageSize)}`, { signal })
}

export function revocarSesionTi(sesionId: string, motivo: string): Promise<{ sesion_id: string; revocada: boolean }> {
  return pedirJson(`/api/admin-ti/sesiones/${encodeURIComponent(sesionId)}/revocar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ motivo }),
  })
}

export function consultarAuditoriaTi(page = 1, pageSize = 20, signal?: AbortSignal): Promise<PaginaTi<AuditoriaTi>> {
  return pedirJson<PaginaTi<AuditoriaTi>>(`/api/admin-ti/auditoria${queryPagina(page, pageSize)}`, { signal })
}

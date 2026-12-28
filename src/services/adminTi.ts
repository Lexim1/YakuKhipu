// Servicios técnicos exclusivos para el perfil Administrador TI (sin acceso a expedientes).
import { pedirJson } from './api'

export interface EstadoTi {
  entorno: string
  base_de_datos: string
  oidc_configurado: boolean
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
  bytes: number
  creado: string | null
  tomado: string | null
  error: string | null
}

export interface UsuarioTi {
  id: string
  nombre_visible: string
  perfil: 'sunass' | 'eps'
  rol_id: string
  eps_id: string | null
  eps: string | null
  activo: boolean
  tiene_oidc: boolean
  sesiones_activas: number
  es_propia: boolean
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

export function consultarEstadoTi(signal?: AbortSignal): Promise<EstadoTi> {
  return pedirJson<EstadoTi>('/api/admin-ti/estado', { signal })
}

export function consultarColaPdfTi(signal?: AbortSignal): Promise<{ items: TrabajoPdfTi[]; total: number }> {
  return pedirJson<{ items: TrabajoPdfTi[]; total: number }>('/api/admin-ti/cola-pdf', { signal })
}

export function reencolarPdfTi(recepcionId: string, motivo: string): Promise<{ recepcion_id: string; estado: string }> {
  return pedirJson(`/api/admin-ti/cola-pdf/${encodeURIComponent(recepcionId)}/reencolar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ motivo }),
  })
}

export function limpiarCacheTi(): Promise<{ eliminadas: number }> {
  return pedirJson('/api/admin-ti/cache-respuestas', { method: 'DELETE' })
}

export function consultarUsuariosTi(signal?: AbortSignal): Promise<{ items: UsuarioTi[]; total: number }> {
  return pedirJson<{ items: UsuarioTi[]; total: number }>('/api/admin-ti/usuarios', { signal })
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

export function consultarSesionesTi(signal?: AbortSignal): Promise<{ items: SesionActivaTi[]; total: number }> {
  return pedirJson<{ items: SesionActivaTi[]; total: number }>('/api/admin-ti/sesiones', { signal })
}

export function revocarSesionTi(sesionId: string, motivo: string): Promise<{ sesion_id: string; revocada: boolean }> {
  return pedirJson(`/api/admin-ti/sesiones/${encodeURIComponent(sesionId)}/revocar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ motivo }),
  })
}

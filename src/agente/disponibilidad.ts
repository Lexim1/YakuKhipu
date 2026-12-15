import type { Sesion } from '../types/sesion'

/** Sin confirmación explícita del backend el chat permanece retirado. */
export function chatDisponible(sesion: Sesion | null): boolean {
  return sesion?.perfil === 'sunass'
    && sesion.asistente_habilitado === true
    && sesion.permisos?.includes('agente.consultar') === true
}

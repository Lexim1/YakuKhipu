// Perfiles SUNASS del Figma (Prototipo v2): cada uno ve el menú de su ámbito.
// El menú solo ordena la navegación; los permisos reales los exige el backend en cada petición.

import { usarEjemplos } from '../services/api'
import type { Sesion } from '../types/sesion'

export type RolSunass = 'analista_srt' | 'coordinacion_dre' | 'jefatura_dre' | 'administracion_ti' | 'sin_rol'

export const ROLES_SUNASS: Record<RolSunass, { cargo: string; ambito: string; descripcion: string }> = {
  analista_srt: {
    cargo: 'Analista SRT',
    ambito: 'Solo expedientes asignados',
    descripcion: 'Valida datos y vínculos de tus casos. Las firmas y decisiones externas se consultan con su evidencia.',
  },
  coordinacion_dre: {
    cargo: 'Coordinación DRE',
    ambito: 'Cartera DRE · tres procedimientos',
    descripcion:
      'Incorpora documentos, asigna responsables y registra actos externos. La revisión técnica corresponde al analista.',
  },
  jefatura_dre: {
    cargo: 'Jefatura DRE',
    ambito: 'Toda la cartera DRE',
    descripcion:
      'Supervisa plazos, riesgos, trazabilidad y permisos. Los actos externos se registran con documento de sustento.',
  },
  administracion_ti: {
    cargo: 'Administración TI (OTI)',
    ambito: 'Operación técnica · sin expedientes',
    descripcion:
      'Supervisa salud del portal, cola PDF/OCR, sesiones, altas EPS y bitácora técnica. No accede a expedientes, PDFs ni propuestas IA.',
  },
  sin_rol: {
    cargo: 'Perfil por confirmar',
    ambito: 'Sin vistas habilitadas',
    descripcion: 'Tu cuenta no tiene un perfil SUNASS reconocido. Jefatura DRE debe revisar tu acceso.',
  },
}

const ROLES_RECONOCIDOS: RolSunass[] = ['analista_srt', 'coordinacion_dre', 'jefatura_dre', 'administracion_ti']

/**
 * Rol SUNASS de la sesión. Un rol que no se reconoce recibe el perfil mínimo («sin_rol»), sin vistas;
 * solo las cuentas de demostración del modo de ejemplos (desarrollo local) ven la vista completa.
 */
export function rolSunass(sesion: Sesion | null): RolSunass {
  const rol = sesion?.rol_id as RolSunass | undefined
  if (rol && ROLES_RECONOCIDOS.includes(rol)) return rol
  return usarEjemplos ? 'jefatura_dre' : 'sin_rol'
}

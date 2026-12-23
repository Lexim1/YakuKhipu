// Borrador del aviso «Ya presenté mi respuesta», para no perder lo escrito si la sesión vence al enviarlo.
// Vive solo en esta pestaña (sessionStorage), es de una cuenta y se borra al recuperarlo o al cerrar sesión.

const PREFIJO = 'yakukhipu-borrador-aviso:'

export interface BorradorAviso {
  /** Tarea para la que se escribió: si Sunass pide otra cosa, el borrador ya no sirve. */
  tarea: string
  documento: string
  fecha: string
  cargo: string
}

const claveDe = (usuarioId: string, tramiteId: string) => `${PREFIJO}${usuarioId}:${tramiteId}`

export function guardarBorradorAviso(usuarioId: string, tramiteId: string, borrador: BorradorAviso) {
  try {
    sessionStorage.setItem(claveDe(usuarioId, tramiteId), JSON.stringify(borrador))
  } catch {
    // Sin almacenamiento no hay borrador: la persona vuelve a escribir el aviso.
  }
}

/** Devuelve el borrador de esta cuenta y esta tarea, o null si no hay o ya no corresponde. */
export function leerBorradorAviso(usuarioId: string, tramiteId: string, tarea: string): BorradorAviso | null {
  try {
    const b = JSON.parse(sessionStorage.getItem(claveDe(usuarioId, tramiteId)) ?? 'null') as Partial<BorradorAviso> | null
    if (!b || b.tarea !== tarea) return null
    if (typeof b.documento !== 'string' || typeof b.fecha !== 'string' || typeof b.cargo !== 'string') return null
    return { tarea, documento: b.documento, fecha: b.fecha, cargo: b.cargo }
  } catch {
    return null
  }
}

export function olvidarBorradorAviso(usuarioId: string, tramiteId: string) {
  try {
    sessionStorage.removeItem(claveDe(usuarioId, tramiteId))
  } catch {
    // Nada que borrar.
  }
}

/** Al cerrar sesión no queda ningún borrador en la pestaña. */
export function olvidarBorradoresAviso() {
  try {
    for (const clave of Object.keys(sessionStorage)) if (clave.startsWith(PREFIJO)) sessionStorage.removeItem(clave)
  } catch {
    // Nada que borrar.
  }
}

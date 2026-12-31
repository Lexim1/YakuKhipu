// Textos de plazo para la vista EPS. Los días hábiles los calcula el backend.
// Si la fecha no está registrada (null), se muestra dónde revisarla, por ejemplo «Plazo indicado en tu oficio».

const SIN_FECHA = 'Plazo indicado en tu oficio'

function dias(n: number) {
  return `${n} ${n === 1 ? 'día hábil' : 'días hábiles'}`
}

/**
 * Hay fecha, pero el backend no calculó los días: se muestra sin afirmar que sea el vencimiento.
 * El backend también puede enviar «Por validar» en lugar de una fecha; eso no es una fecha.
 */
export function fechaSinCalcular(fecha: string | null, diasRestantes: number | null): string | null {
  return diasRestantes == null && fecha != null && /^\d/.test(fecha) ? `Fecha indicada: ${fecha} · por validar` : null
}

/** «Vence en 2 días hábiles», «Vence hoy», «Venció hace 1 día hábil» o «Fecha indicada: 30 dic · por validar». */
export function textoPlazo(diasRestantes: number | null, detalle: string | null = null, fecha: string | null = null): string {
  if (diasRestantes == null) return fechaSinCalcular(fecha, diasRestantes) ?? detalle ?? SIN_FECHA
  if (diasRestantes > 0) return `Vence en ${dias(diasRestantes)}`
  if (diasRestantes === 0) return 'Vence hoy'
  return `Venció hace ${dias(-diasRestantes)}`
}

/** «Vence el 14 ago · 2 días hábiles», «Vence hoy, 14 ago» o «Venció el 14 ago». */
export function textoFechaLimite(fecha: string | null, diasRestantes: number | null, detalle: string | null = null) {
  if (fecha == null || diasRestantes == null) return fechaSinCalcular(fecha, diasRestantes) ?? detalle ?? SIN_FECHA
  if (diasRestantes > 0) return `Vence el ${fecha} · ${dias(diasRestantes)}`
  if (diasRestantes === 0) return `Vence hoy, ${fecha}`
  return `Venció el ${fecha}`
}

/** Saludo con respuestas pendientes: el ánimo cambia solo si ya venció alguna. */
export function textoPendientes(total: number, vencidas: number): string {
  const inicio = `Tienes ${total} ${total === 1 ? 'respuesta pendiente' : 'respuestas pendientes'} con Sunass`
  if (vencidas === 0) return `${inicio}. ¡Tú puedes!`
  if (total === 1) return `${inicio} y su plazo ya venció. Revísala cuanto antes, aquí te acompañamos.`
  if (vencidas === total) return `${inicio} y sus plazos ya vencieron. Revísalas cuanto antes, aquí te acompañamos.`
  return `${inicio} y ${vencidas} ya ${vencidas === 1 ? 'venció' : 'vencieron'}. Empieza por ${vencidas === 1 ? 'esa' : 'esas'}, aquí te acompañamos.`
}

/** «1 punto» o «3 puntos». */
export function textoPuntos(n: number) {
  return `${n} ${n === 1 ? 'punto' : 'puntos'}`
}

/** «Te falta 1 punto» o «Te faltan 3 puntos». */
export function textoFaltan(n: number) {
  return `Te ${n === 1 ? 'falta' : 'faltan'} ${textoPuntos(n)}`
}

/** Casillas del plazo: hasta 5 días se ven todos; con más, «…» indica que hay días que no se dibujan. */
export function casillasPlazo(diasRestantes: number): string[] {
  if (diasRestantes <= 0) return []
  const intermedios = diasRestantes > 5 ? ['+1', '+2', '+3', '…'] : Array.from({ length: diasRestantes - 1 }, (_, k) => `+${k + 1}`)
  return [...intermedios, '🏁']
}

/** Lo que oye quien usa lector de pantalla en lugar de las casillas. */
export function resumenPlazo(diasRestantes: number) {
  if (diasRestantes === 0) return 'Vence hoy'
  return `${diasRestantes === 1 ? 'Queda' : 'Quedan'} ${dias(diasRestantes)}`
}

export function tonoPlazo(diasRestantes: number | null): 'peligro' | 'aviso' | 'ok' {
  if (diasRestantes == null) return 'aviso'
  if (diasRestantes < 0) return 'peligro'
  if (diasRestantes <= 3) return 'aviso'
  return 'ok'
}

/** Valor grande de la tarjeta «Tu plazo». */
export function valorPlazo(diasRestantes: number | null): string {
  if (diasRestantes == null) return 'Revisa tu oficio'
  if (diasRestantes < 0) return 'Plazo vencido'
  if (diasRestantes === 0) return 'Vence hoy'
  return dias(diasRestantes)
}

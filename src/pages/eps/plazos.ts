// Textos de plazo para la vista EPS. Los días hábiles los calcula el backend.
// Si la fecha no está registrada (null), se muestra dónde revisarla, por ejemplo «Plazo indicado en tu oficio».

const SIN_FECHA = 'Plazo indicado en tu oficio'

function dias(n: number) {
  return `${n} ${n === 1 ? 'día hábil' : 'días hábiles'}`
}

/** «Vence en 2 días hábiles», «Vence hoy» o «Venció hace 1 día hábil». */
export function textoPlazo(diasRestantes: number | null, detalle: string | null = null): string {
  if (diasRestantes == null) return detalle ?? SIN_FECHA
  if (diasRestantes > 0) return `Vence en ${dias(diasRestantes)}`
  if (diasRestantes === 0) return 'Vence hoy'
  return `Venció hace ${dias(-diasRestantes)}`
}

/** «Vence el 14 ago · 2 días hábiles», «Vence hoy, 14 ago» o «Venció el 14 ago». */
export function textoFechaLimite(fecha: string | null, diasRestantes: number | null, detalle: string | null = null) {
  if (fecha == null || diasRestantes == null) return detalle ?? SIN_FECHA
  if (diasRestantes > 0) return `Vence el ${fecha} · ${dias(diasRestantes)}`
  if (diasRestantes === 0) return `Vence hoy, ${fecha}`
  return `Venció el ${fecha}`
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

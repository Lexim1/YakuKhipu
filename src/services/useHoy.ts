import { useSyncExternalStore } from 'react'
import { hoyIso } from './fechas'

// Fecha de hoy en Perú que se actualiza sola: si un formulario queda abierto pasada la medianoche,
// la fecha sugerida pasa al día nuevo. Se revisa cada minuto y al volver a la pestaña.
function suscribir(avisar: () => void) {
  const intervalo = window.setInterval(avisar, 60_000)
  document.addEventListener('visibilitychange', avisar)
  window.addEventListener('focus', avisar)
  return () => {
    window.clearInterval(intervalo)
    document.removeEventListener('visibilitychange', avisar)
    window.removeEventListener('focus', avisar)
  }
}

export function useHoy(): string {
  return useSyncExternalStore(suscribir, () => hoyIso())
}

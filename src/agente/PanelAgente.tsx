import { lazy, Suspense } from 'react'
import { useAgente } from './useAgente'

const Conversacion = lazy(() => import('./PanelAgenteHabilitado').then((m) => ({ default: m.PanelAgenteHabilitado })))

/** El código de conversación se carga únicamente tras habilitar el chat SUNASS. */
export function PanelAgente() {
  const { habilitado } = useAgente()
  if (!habilitado) return null
  return <Suspense fallback={null}><Conversacion /></Suspense>
}

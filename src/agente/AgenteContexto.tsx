import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { Contexto } from './contexto'
import type { ContextoAgente } from './tipos'
import { useSesion } from '../sesion/useSesion'
import { chatDisponible } from './disponibilidad'

export function AgenteProveedor({ children }: { children: ReactNode }) {
  const { sesion } = useSesion()
  const habilitado = chatDisponible(sesion)
  const [abierto, setAbierto] = useState(false)
  const [contexto, setContexto] = useState<ContextoAgente | null>(null)
  const [preguntaInicial, setPreguntaInicial] = useState<string | null>(null)

  const abrir = useCallback((pregunta?: string) => {
    if (!habilitado) return
    setPreguntaInicial(pregunta ?? null)
    setAbierto(true)
  }, [habilitado])
  const cerrar = useCallback(() => setAbierto(false), [])

  const valor = useMemo(
    () => ({ habilitado, abierto, contexto, preguntaInicial, abrir, cerrar, registrar: setContexto }),
    [habilitado, abierto, contexto, preguntaInicial, abrir, cerrar],
  )
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}

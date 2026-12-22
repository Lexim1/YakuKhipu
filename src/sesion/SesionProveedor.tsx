import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { escucharSesionPerdida } from '../services/api'
import { olvidarBorradoresAviso } from '../services/borradorAviso'
import { cerrarSesion, obtenerSesion } from '../services/sesion'
import type { Sesion } from '../types/sesion'
import { ContextoSesion, type ValorSesion } from './contexto'

/** Consulta la sesión al abrir el portal y la comparte con todas las pantallas. */
export function SesionProveedor({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<ValorSesion['estado']>('cargando')
  const [sesion, setSesion] = useState<Sesion | null>(null)

  useEffect(() => {
    const control = new AbortController()
    obtenerSesion(control.signal)
      .then((actual) => {
        setSesion(actual)
        setEstado('listo')
      })
      .catch(() => {
        // Si el servidor no responde, se muestra el ingreso; ahí aparecerá el error al intentar entrar.
        if (control.signal.aborted) return
        setSesion(null)
        setEstado('listo')
      })
    return () => control.abort()
  }, [])

  // Un 401 en cualquier pantalla significa que la sesión venció.
  useEffect(() => escucharSesionPerdida(() => setSesion(null)), [])

  const salir = useCallback(async () => {
    let cierreInstitucional: string | null = null
    try {
      cierreInstitucional = await cerrarSesion()
    } finally {
      olvidarBorradoresAviso()
      setSesion(null)
    }
    // Con Keycloak, también se cierra la sesión del proveedor; vuelve al portal al terminar.
    if (cierreInstitucional) window.location.assign(cierreInstitucional)
  }, [])

  const valor = useMemo(() => ({ estado, sesion, salir }), [estado, sesion, salir])
  return <ContextoSesion.Provider value={valor}>{children}</ContextoSesion.Provider>
}

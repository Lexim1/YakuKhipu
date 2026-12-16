import { useEffect, useState } from 'react'
import { listarDocumentosRecibidos } from '../../../services/tramites'
import type { ResultadoConsulta } from '../../../services/useConsulta'
import type { DocumentoRecibido, ListaPaginada } from '../../../types/tramite'

type Bandeja = ListaPaginada<DocumentoRecibido>
type Consulta = ResultadoConsulta<Bandeja>
const enCurso = (datos: Bandeja) => datos.items.some((d) => ['pendiente', 'procesando'].includes(d.procesamiento_pdf?.estado ?? ''))

/** Actualiza solo mientras hay PDF pendientes, conservando la bandeja y los formularios abiertos. */
export function useSeguimientoPdf(base: Consulta): [Consulta, string | null] {
  const [seguimiento, setSeguimiento] = useState<{ base: Consulta; datos: Bandeja; aviso: string | null } | null>(null)
  useEffect(() => {
    if (base.estado !== 'listo' || !enCurso(base.datos)) return
    const control = new AbortController()
    let temporizador: ReturnType<typeof setTimeout>
    let datos = base.datos
    async function actualizar() {
      if (!document.hidden) {
        try {
          const siguientes = await listarDocumentosRecibidos(AbortSignal.any([control.signal, AbortSignal.timeout(20_000)]))
          if (control.signal.aborted) return
          datos = siguientes
          setSeguimiento({ base, datos, aviso: null })
        } catch {
          if (control.signal.aborted) return
          setSeguimiento({ base, datos, aviso: 'No se pudo actualizar el estado del PDF. Se conserva el último estado recibido y se volverá a intentar.' })
        }
      }
      if (!control.signal.aborted && enCurso(datos)) temporizador = setTimeout(() => void actualizar(), 5_000)
    }
    temporizador = setTimeout(() => void actualizar(), 5_000)
    return () => { control.abort(); clearTimeout(temporizador) }
  }, [base])
  if (seguimiento?.base === base) return [{ estado: 'listo', datos: seguimiento.datos }, seguimiento.aviso]
  return [base, null]
}

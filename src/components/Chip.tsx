import type { ReactNode } from 'react'
import { IconoDocumento } from './Iconos'

export type Tono = 'ok' | 'aviso' | 'peligro' | 'info' | 'agente' | 'neutro' | 'marca'

/** Chip de estado: el color siempre va acompañado de texto. */
export function Chip({ tono, children }: { tono: Tono; children: ReactNode }) {
  return <span className={`chip chip--${tono}`}>{children}</span>
}

/**
 * Las referencias técnicas no se muestran como fuente: «hito:6a69…» es un registro del portal y
 * «sistema-doc:d1ac…» es un documento ya incorporado.
 */
function textoFuente(fuente: string) {
  const limpio = fuente.trim()
  if (/^hito:[0-9a-f]{8,}$/i.test(limpio)) return 'Registro del portal'
  if (/^sistema-doc:[0-9a-f]{8,}$/i.test(limpio)) return 'Documento incorporado'
  return fuente
}

/** Fuente de un dato: documento y página, numeral o sistema. */
export function Fuente({ children }: { children: ReactNode }) {
  return (
    <span className="fuente">
      <IconoDocumento tamano={12} />
      {typeof children === 'string' ? textoFuente(children) : children}
    </span>
  )
}

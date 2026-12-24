import type { DocumentoRecibido } from '../../../types/tramite'

type EstadoPaso = 'pendiente' | 'actual' | 'hecho' | 'error'
const TEXTO_ESTADO: Record<EstadoPaso, string> = {
  pendiente: 'Pendiente', actual: 'En proceso', hecho: 'Completado', error: 'Requiere revisión',
}

/** Avance de la recepción y extracción del PDF; no representa el procedimiento tarifario. */
export function CintaDocumento({ doc }: { doc: DocumentoRecibido }) {
  const estado = doc.procesamiento_pdf?.estado
  const listo = !doc.procesamiento_pdf || estado === 'listo'
  const lectura: EstadoPaso = listo ? 'hecho' : estado === 'fallido' ? 'error' : estado === 'procesando' ? 'actual' : 'pendiente'
  const pasos: { texto: string; emoji: string; estado: EstadoPaso }[] = [
    { texto: 'Recibido', emoji: '📥', estado: 'hecho' },
    { texto: 'Leído por Yaku', emoji: '🔎', estado: lectura },
    { texto: 'Listo para incorporar', emoji: '🔗', estado: listo ? 'hecho' : 'pendiente' },
  ]
  return (
    <ol className="cinta-doc" aria-label="Estado del documento" aria-live="polite">
      {pasos.map((p) => (
        <li key={p.emoji} className={`cinta-doc--${p.estado}`} data-estado={p.estado}
          aria-label={`${p.texto}: ${TEXTO_ESTADO[p.estado]}`}
          aria-current={p.estado === 'actual' ? 'step' : undefined}>
          <span aria-hidden="true">{p.emoji}</span>
          {p.texto}
        </li>
      ))}
    </ol>
  )
}

import { Barra } from '../../../components/Barra'
import { Chip, Fuente } from '../../../components/Chip'
import type { Expediente } from '../../../types/tramite'
import { SiguienteAccion } from './SiguienteAccion'

// Nombres internos de eventos que el backend puede enviar sin formato (por ejemplo «derivacion»).
const EVENTOS: Record<string, string> = {
  solicitud: 'Solicitud',
  derivacion: 'Derivación',
  asignacion: 'Asignación',
  verificacion: 'Verificación',
  evaluacion: 'Evaluación',
  subsanacion: 'Subsanación',
  requerimiento: 'Requerimiento',
  respuesta: 'Respuesta',
  informe: 'Informe',
  difusion: 'Difusión',
  audiencia: 'Audiencia',
  comentarios: 'Comentarios',
  aprobacion: 'Aprobación',
  resolucion: 'Resolución',
  notificacion: 'Notificación',
  archivo: 'Archivo',
}

/** Título legible: traduce los nombres internos y quita guiones bajos; los títulos ya redactados se respetan. */
function tituloHito(titulo: string) {
  if (!/^[a-z0-9_]+$/.test(titulo)) return titulo
  const conocido = EVENTOS[titulo]
  if (conocido) return conocido
  const texto = titulo.replace(/^\d+_/, '').replaceAll('_', ' ')
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

/**
 * Las referencias técnicas no se muestran como fuente: «hito:6a69…» es un registro del portal y
 * «sistema-doc:d1ac…» es un documento ya incorporado (se lee en «Documentos incorporados»).
 */
function textoFuente(fuente: string) {
  if (/^hito:[0-9a-f]{8,}$/i.test(fuente)) return 'Registro del portal'
  if (/^sistema-doc:[0-9a-f]{8,}$/i.test(fuente)) return 'Documento incorporado'
  return fuente
}

/** Una fecha ISO («2026-09-07») se muestra corta («7 sep 2026») para que no se parta en dos líneas. */
function fechaHito(texto: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto)
  if (!m) return texto
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
    .toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric' })
    .replaceAll('.', '')
}

/** Pestaña «Línea de tiempo»: hitos con su documento, siguiente acción y resumen. */
export function LineaTiempo({ expediente, alValidar, alRegistrar }: { expediente: Expediente; alValidar: () => void; alRegistrar?: () => void }) {
  return (
    <div className="dos-columnas">
      <section className="tarjeta" aria-label="Línea de tiempo">
        <ol className="linea">
          {expediente.linea_tiempo?.map((h) => (
            <li key={h.id} className="hito">
              <span className="hito__fecha">{fechaHito(h.fecha_texto)}</span>
              <span className="hito__riel" aria-hidden="true">
                <span className="hito__punto" />
              </span>
              <div className="hito__contenido">
                <h3 className="hito__titulo">{tituloHito(h.titulo)}</h3>
                <p className="texto-suave">{h.detalle}</p>
                <div className="fila-chips">
                  <Chip tono={h.chip.tono}>{h.chip.texto}</Chip>
                  {h.fuente && <Fuente>{textoFuente(h.fuente)}</Fuente>}
                  {h.validar && (
                    <button
                      type="button"
                      className="boton boton--secundario"
                      style={{ minHeight: 30, padding: '4px 12px' }}
                      onClick={alValidar}
                    >
                      Validar
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ol>
      </section>
      <div className="columna">
        <SiguienteAccion accion={expediente.siguiente} alValidar={alValidar} alRegistrar={alRegistrar} />
        {Array.isArray(expediente.resumen) && (
          <section className="tarjeta" aria-labelledby="titulo-resumen">
            <h2 id="titulo-resumen" style={{ marginBottom: 8 }}>
              Resumen
            </h2>
            <dl className="lista-datos">
              {expediente.resumen.map((r) => (
                <div key={r.etiqueta}>
                  <dt>{r.etiqueta}</dt>
                  <dd>{r.valor}</dd>
                </div>
              ))}
            </dl>
            <p className="texto-pequeno" style={{ margin: '12px 0 6px', fontWeight: 600 }}>
              {expediente.plazo.dias_usados == null || expediente.plazo.dias_totales == null
                ? 'Plazo pendiente de validación: falta una regla o calendario acreditado.'
                : `Plazo usado: ${expediente.plazo.dias_usados} de ${expediente.plazo.dias_totales} días hábiles`}
            </p>
            <Barra
              usado={expediente.plazo.dias_usados}
              total={expediente.plazo.dias_totales}
              tono="marca"
              etiqueta="Plazo usado"
            />
          </section>
        )}
      </div>
    </div>
  )
}

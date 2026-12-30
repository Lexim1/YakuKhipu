import { useState } from 'react'
import { Chip, Fuente, type Tono } from '../../components/Chip'
import { TituloIcono } from '../../components/Graficos'
import { IconoChispa, IconoDocumento } from '../../components/Iconos'
import { Contenido } from '../../components/Mensajes'
import { obtenerAgenteEps } from '../../services/eps'
import { useConsulta } from '../../services/useConsulta'
import type { CitaAgenteEps, TarjetaAgenteEps } from '../../types/eps'

const ETIQUETA_ESTADO: Record<TarjetaAgenteEps['estado'], { tono: Tono; texto: string }> = {
  lista: { tono: 'agente', texto: 'Análisis con citas' },
  en_cola: { tono: 'info', texto: 'En cola' },
  procesando: { tono: 'info', texto: 'Analizando' },
  sin_evidencia: { tono: 'neutro', texto: 'Sin documentos compartidos' },
}

function textoCita(f: CitaAgenteEps) {
  return f.pagina_pdf ? `${f.titulo} · pág. ${f.pagina_pdf}` : f.titulo
}

/**
 * Agente IA embebido para la vista EPS (cero chat conversacional).
 * Muestra tarjetas integradas de análisis documental y sugerencias con citas verificables.
 */
export function AgenteEpsEmbebido({
  tramiteId,
  alAbrirDocumento,
}: {
  tramiteId: string
  alAbrirDocumento?: (documentoId: string) => void
}) {
  const [version, setVersion] = useState(0)
  const [resultado, reintentar] = useConsulta(
    (signal) => obtenerAgenteEps(tramiteId, signal),
    [tramiteId, version],
  )

  // Si un entorno de prueba mínimo responde sin el contrato de tarjetas, no rompe la pantalla.
  if (resultado.estado === 'listo' && !Array.isArray(resultado.datos?.tarjetas)) {
    return null
  }

  return (
    <section className="tarjeta eps-agente" aria-labelledby="titulo-agente-eps">
      <div className="eps-agente__cabecera">
        <TituloIcono id="titulo-agente-eps" emoji="✨" color="cielo">
          Agente YakuKhipu
        </TituloIcono>
        <button
          type="button"
          className="boton boton--secundario"
          onClick={() => setVersion((n) => n + 1)}
        >
          Actualizar
        </button>
      </div>

      <Contenido resultado={resultado} reintentar={reintentar} textoCarga="Preparando sugerencias con citas…">
        {(datos) =>
          datos.tarjetas.length === 0 ? (
            <p className="texto-pequeno texto-suave">
              Cuando Sunass comparta un documento o requerimiento, verás aquí su análisis y sugerencias con citas.
            </p>
          ) : (
            <>
              <ul className="eps-agente__lista">
                {datos.tarjetas.map((tarjeta) => {
                  const badge =
                    tarjeta.origen === 'orientacion_expediente' && tarjeta.estado === 'lista'
                      ? { tono: 'info' as Tono, texto: 'Orientación' }
                      : ETIQUETA_ESTADO[tarjeta.estado]
                  return (
                    <li key={tarjeta.id} className="eps-agente__item">
                      <div className="eps-agente__item-cabecera">
                        <strong className="eps-agente__titulo">{tarjeta.titulo}</strong>
                        <Chip tono={badge.tono}>{badge.texto}</Chip>
                      </div>

                      <div className="propuesta">
                        <IconoChispa tamano={18} />
                        <p className="propuesta__texto">{tarjeta.resumen}</p>
                      </div>

                      {tarjeta.accion_sugerida && (
                        <p className="texto-pequeno eps-agente__accion">{tarjeta.accion_sugerida}</p>
                      )}

                      {tarjeta.fuentes.length > 0 && (
                        <div className="fila-chips">
                          {tarjeta.fuentes.map((f) =>
                            alAbrirDocumento ? (
                              <button
                                key={`${tarjeta.id}-${f.documento_id}-${f.pagina_pdf ?? 's'}`}
                                type="button"
                                className="fuente fuente--boton"
                                onClick={() => alAbrirDocumento(f.documento_id)}
                              >
                                <IconoDocumento tamano={12} />
                                {textoCita(f)}
                                <span className="solo-lectores"> (abrir documento)</span>
                              </button>
                            ) : (
                              <Fuente key={`${tarjeta.id}-${f.documento_id}-${f.pagina_pdf ?? 's'}`}>
                                {textoCita(f)}
                              </Fuente>
                            ),
                          )}
                        </div>
                      )}

                      {tarjeta.advertencias.map((a) => (
                        <p key={a} className="nota">
                          ⚠ {a}
                        </p>
                      ))}
                    </li>
                  )
                })}
              </ul>
              <p className="nota">{datos.nota}</p>
            </>
          )
        }
      </Contenido>
    </section>
  )
}

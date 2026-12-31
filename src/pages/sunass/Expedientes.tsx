import { Link, useSearchParams } from 'react-router'
import { useAgente, useContextoAgente } from '../../agente/useAgente'
import { AvisoSimulado } from '../../components/AvisoSimulado'
import { Barra } from '../../components/Barra'
import { Chip } from '../../components/Chip'
import { IconoFlecha } from '../../components/Iconos'
import { Gotita, type PoseGotita } from '../../components/Gotita'
import { CifrasSaludo, Dona, Saludo } from '../../components/Graficos'
import { Contenido, SinResultados } from '../../components/Mensajes'
import { listarExpedientes } from '../../services/tramites'
import { buscarExpedientes } from '../../services/busqueda'
import { usarEjemplos } from '../../services/api'
import { useConsulta } from '../../services/useConsulta'
import { ROLES_SUNASS, rolSunass } from '../../sesion/roles'
import { useSesion } from '../../sesion/useSesion'
import { NOMBRE_PROCEDIMIENTO, type Procedimiento, type Situacion, type TramiteResumen } from '../../types/tramite'
import { SEMAFORO, textoDias } from './semaforo'

const ORDEN: Record<Situacion, number> = { vencido: 0, por_vencer: 1, en_plazo: 2, pendiente_de_validacion: 3, concluido: 4 }

/** Gotita de cada fila según su semáforo (decorativa: el chip dice la situación). */
const GOTA_SITUACION: Record<Situacion, PoseGotita> = {
  vencido: 'avatar-rojo',
  por_vencer: 'avatar-naranja',
  en_plazo: 'avatar-azul',
  pendiente_de_validacion: 'avatar',
  concluido: 'avatar',
}

const EMOJI_PROCEDIMIENTO: Record<string, string> = { RP: '🧾', CPI: '🏗️', UFI: '💧', FI: '💧' }

/** Más urgentes primero: vencidos, por vencer y en plazo. Dentro de cada grupo se respeta el orden de la API. */
function ordenarPorUrgencia(items: TramiteResumen[]) {
  return [...items].sort((a, b) => ORDEN[a.plazo.situacion] - ORDEN[b.plazo.situacion])
}

export function Expedientes() {
  const { sesion } = useSesion()
  const rol = rolSunass(sesion)
  const [parametros, setParametros] = useSearchParams()
  const procedimiento = parametros.get('procedimiento') ?? ''
  const situacion = parametros.get('situacion') ?? ''
  const q = parametros.get('q') ?? ''
  const { abrir, habilitado: chatHabilitado } = useAgente()
  const [resultado, reintentar] = useConsulta(async (signal) => {
    const [lista, coincidencias] = await Promise.all([listarExpedientes(signal), q.trim() ? buscarExpedientes(q,signal,20) : Promise.resolve(null)])
    return { ...lista, coincidencias }
  }, [q])

  useContextoAgente({
    espacio: 'Espacio SUNASS · Expedientes',
    cartera: true,
    // Las preguntas con casos concretos son del modo de ejemplos; con datos reales no se afirman cifras ni EPS fijas.
    preguntas: usarEjemplos
      ? [
        {
          pregunta: '¿Qué expedientes atiendo primero?',
          respuesta:
            'Dos están vencidos: RP-2025-0001 (EPS Selva Alta, 64 de 60 días hábiles en aprobación) y CPI-2026-0004 (EPS Manantial, 37 de 30, en Gerencia General). Luego vienen RP-2026-0002 y UFI-2026-0001, que pasaron el 75 % de su plazo.',
          fuentes: ['Bitácora del expediente'],
          palabras: ['primero', 'urgente', 'vencid'],
        },
        ]
      : [
        {
          pregunta: '¿Qué expedientes atiendo primero?',
          respuesta:
            'Los vencidos y luego los que pasaron el 75 % de su plazo. Toca «Vencidos» o «Por vencer» en el semáforo para verlos juntos.',
          fuentes: ['Plazos de cada expediente'],
          palabras: ['primero', 'urgente', 'vencid'],
        },
        ],
  })

  function cambiar(nombre: string, valor: string) {
    const nuevos = new URLSearchParams(parametros)
    if (valor && nuevos.get(nombre) !== valor) nuevos.set(nombre, valor)
    else nuevos.delete(nombre)
    setParametros(nuevos, { replace: true })
  }

  return (
    <div className="pagina">
      <div>
        <p className="antetitulo">{ROLES_SUNASS[rol].cargo}</p>
        <h1>Expedientes</h1>
        {resultado.estado === 'listo' && (
          <p className="subtitulo">
            {resultado.datos.items.filter((t) => t.plazo.situacion !== 'concluido').length} en trámite · ordenados por
            urgencia
          </p>
        )}
      </div>

      <Contenido resultado={resultado} reintentar={reintentar} textoCarga="Cargando expedientes…">
        {({ items, coincidencias }) => {
          const contar = (s: Situacion) => items.filter((t) => t.plazo.situacion === s).length
          const ids = coincidencias ? new Set(coincidencias.items.map((t) => t.tramite_id)) : null
          const visibles = ordenarPorUrgencia(
            items.filter(
              (t) =>
                (!procedimiento || t.procedimiento === procedimiento) &&
                (!situacion || t.plazo.situacion === situacion) &&
                (!ids || ids.has(t.id)),
            ),
          )
          const vencidos = contar('vencido')
          const porVencer = contar('por_vencer')
          const enPlazo = contar('en_plazo')
          // «N en trámite» excluye los concluidos; el semáforo los muestra aparte para que ambas cifras cuadren.
          const concluidos = contar('concluido')
          const otros = items.length - vencidos - porVencer - enPlazo - concluidos
          return (
            <>
              <div className="bento-arriba">
                <Saludo
                  pose={vencidos > 0 ? 'atenta' : porVencer > 0 ? 'pensando' : 'al-dia'}
                  titulo={vencidos > 0 ? `🚨 ${vencidos} ${vencidos === 1 ? 'expediente pasó' : 'expedientes pasaron'} su plazo` : '📂 Tus expedientes, de un vistazo'}
                  texto="Los más urgentes van primero. Toca un color para ver solo esos."
                >
                  <CifrasSaludo
                    cifras={[
                      { emoji: '🔴', valor: vencidos, texto: 'vencidos', tono: 'peligro' },
                      { emoji: '🟠', valor: porVencer, texto: 'por vencer', tono: 'aviso' },
                      { emoji: '🟢', valor: enPlazo, texto: 'en plazo', tono: 'ok' },
                    ]}
                  />
                </Saludo>
                <section className="tarjeta tarjeta-dona" aria-labelledby="titulo-dona-exp">
                  <h2 id="titulo-dona-exp" className="titulo-icono">
                    <span className="burbuja burbuja--menta burbuja--sm" aria-hidden="true">🚦</span>
                    <span>Semáforo de plazos</span>
                  </h2>
                  <Dona
                    etiqueta={`Expedientes: ${vencidos} vencidos, ${porVencer} por vencer, ${enPlazo} en plazo, ${otros} sin plazo validado, ${concluidos} concluidos`}
                    segmentos={[
                      { texto: 'Vencidos', valor: vencidos, tono: 'peligro' },
                      { texto: 'Por vencer', valor: porVencer, tono: 'aviso' },
                      { texto: 'En plazo', valor: enPlazo, tono: 'ok' },
                      { texto: 'Sin plazo validado', valor: otros, tono: 'neutro' },
                      { texto: 'Concluidos', valor: concluidos, tono: 'neutro' },
                    ]}
                  />
                </section>
              </div>

              <div className="pastillas" role="group" aria-label="Filtrar expedientes">
                <button
                  type="button"
                  className="pastilla"
                  aria-pressed={!procedimiento}
                  onClick={() => cambiar('procedimiento', '')}
                >
                  Todos
                </button>
                {(Object.keys(NOMBRE_PROCEDIMIENTO) as Procedimiento[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    className="pastilla"
                    aria-pressed={procedimiento === p}
                    onClick={() => cambiar('procedimiento', p)}
                  >
                    <span aria-hidden="true">{EMOJI_PROCEDIMIENTO[p] ?? '📁'} </span>
                    {NOMBRE_PROCEDIMIENTO[p]}
                  </button>
                ))}
                <span className="pastillas__separador" aria-hidden="true" />
                {(['vencido', 'por_vencer', 'en_plazo'] as Situacion[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={`chip chip--${SEMAFORO[s].tono}`}
                    aria-pressed={situacion === s}
                    onClick={() => cambiar('situacion', s)}
                  >
                    {s === 'vencido' ? 'Vencidos' : SEMAFORO[s].texto} {contar(s)}
                  </button>
                ))}
              </div>

              {q && (
                <p className="texto-suave" aria-live="polite">
                  Resultados para «{q}».{' '}
                  {chatHabilitado && <><button type="button" className="enlace-boton" onClick={() => abrir(q)}>Ver fuentes con el agente</button>{' '}</>}
                  {coincidencias?.parcial && <span>Se muestran coincidencias limitadas; precisa el número o asunto. </span>}
                  <button type="button" className="enlace-boton" onClick={() => cambiar('q', '')}>
                    Quitar búsqueda
                  </button>
                </p>
              )}

              {items.some((t) => t.simulado) && <AvisoSimulado />}

              {items.length === 0 ? (
                rol === 'analista_srt' ? (
                  <SinResultados titulo="Aún no tienes expedientes asignados">
                    <p>Coordinación DRE o Jefatura DRE puede asignarte un expediente. Luego podrás abrirlo y consultar sus documentos con el agente.</p>
                  </SinResultados>
                ) : (
                  <SinResultados titulo="No hay expedientes disponibles" />
                )
              ) : visibles.length === 0 ? (
                <SinResultados titulo="No hay expedientes con estos filtros">
                  <button
                    type="button"
                    className="boton boton--secundario"
                    onClick={() => setParametros({}, { replace: true })}
                  >
                    Quitar filtros
                  </button>
                </SinResultados>
              ) : (
                <div className="tabla-expedientes">
                  <table>
                    <caption className="solo-lectores">Expedientes ordenados por urgencia</caption>
                    <thead>
                      <tr>
                        <th scope="col">Expediente</th>
                        <th scope="col">EPS</th>
                        <th scope="col">Etapa · responsable</th>
                        <th scope="col">Plazo (días hábiles)</th>
                        <th scope="col">Semáforo</th>
                        <th scope="col">
                          <span className="solo-lectores">Acción</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibles.map((t) => {
                        const s = SEMAFORO[t.plazo.situacion]
                        const completo = usarEjemplos && t.id === 'CPI-2026-0007'
                        return (
                          <tr key={t.id} className={`fila-viva fila-viva--${t.plazo.situacion}`}>
                            <td>
                              <span className="celda-gotita">
                                <Gotita pose={GOTA_SITUACION[t.plazo.situacion]} alto={40} />
                                <span>
                                  <strong>{t.referencia ?? t.id}</strong>
                                  <span className="celda__detalle">{NOMBRE_PROCEDIMIENTO[t.procedimiento]}</span>
                                </span>
                              </span>
                            </td>
                            <td>
                              <strong>{t.eps}</strong>
                              <span className="celda__detalle">{t.tamano_eps}</span>
                            </td>
                            <td>
                              <strong>{t.etapa}</strong>
                              <span className="celda__detalle">{t.responsable}</span>
                            </td>
                            <td>
                              <span className={`celda__plazo celda__plazo--${t.plazo.situacion}`}>
                                {textoDias(t.plazo)}
                              </span>
                              <Barra
                                usado={t.plazo.dias_usados}
                                total={t.plazo.dias_totales}
                                tono={s.barra}
                                etiqueta={`Plazo de ${t.id}`}
                              />
                            </td>
                            <td>
                              <Chip tono={s.tono}>{s.texto}</Chip>
                            </td>
                            <td>
                              <Link
                                className="boton boton--secundario"
                                to={`/sunass/expedientes/${encodeURIComponent(t.id)}`}
                              >
                                {completo ? 'Abrir' : 'Ver'}
                                <span className="solo-lectores"> {t.id}</span>
                                {completo && <IconoFlecha tamano={16} />}
                              </Link>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="nota">
                Alerta interna desde el 75 %. En revisión periódica se mide la etapa activa. Cada ajuste de plazo
                requiere sustento en el expediente.
              </p>
            </>
          )
        }}
      </Contenido>
    </div>
  )
}

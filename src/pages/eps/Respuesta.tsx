import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useContextoAgente } from '../../agente/useAgente'
import { AvisoSimulado } from '../../components/AvisoSimulado'
import { Chip, Fuente } from '../../components/Chip'
import { Dialogo } from '../../components/Dialogo'
import { Anillo, Burbuja, OlaAnimada } from '../../components/Graficos'
import { Gotita } from '../../components/Gotita'
import { IconoAtras, IconoCheck, IconoDocumento } from '../../components/Iconos'
import { Contenido, MensajeError, SinResultados } from '../../components/Mensajes'
import { ErrorApi } from '../../services/api'
import { guardarBorradorAviso, leerBorradorAviso, olvidarBorradorAviso, type BorradorAviso } from '../../services/borradorAviso'
import { informarRespuesta, obtenerTramiteEps } from '../../services/eps'
import { useConsulta } from '../../services/useConsulta'
import { useSesion } from '../../sesion/useSesion'
import type { RespuestaInformada, SiguienteAccionEps, TramiteEps } from '../../types/eps'
import { NOMBRE_PROCEDIMIENTO } from '../../types/tramite'
import { casillasPlazo, fechaSinCalcular, resumenPlazo, textoFaltan, textoFechaLimite, tonoPlazo, valorPlazo } from './plazos'
import { hoyIso } from '../../services/fechas'
import { ChipRespuesta, NavegacionEps } from './comun'

function nuevaClave() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

/** Lista de puntos que pide Sunass. Marcarlos ayuda a ordenarse; no se envía a Sunass. */
/** Camino de la respuesta: dónde está la EPS y cuánto le falta. */
function CaminoRespuesta({ avance }: { avance: number }) {
  const pasos = [
    { emoji: '📨', titulo: 'Sunass emitió el oficio', estado: 'hecho' },
    { emoji: '✍️', titulo: 'Preparas tu respuesta', estado: avance >= 1 ? 'hecho' : 'actual' },
    { emoji: '📮', titulo: 'Presentas por Mesa de Partes', estado: avance >= 1 ? 'actual' : 'pendiente' },
    { emoji: '🔍', titulo: 'Sunass evalúa', estado: 'pendiente' },
  ]
  const actual = pasos.findIndex((p) => p.estado === 'actual')
  const relleno = ((actual + (actual === 1 ? avance : 0)) / (pasos.length - 1)) * 100
  return (
    <section className="tarjeta camino" aria-label={`Tu camino: paso ${actual + 1} de ${pasos.length}, ${pasos[actual].titulo}`}>
      <div className="camino__pista" aria-hidden="true">
        <span className="camino__relleno" style={{ width: `${relleno}%` }} />
      </div>
      <ol className="camino__pasos">
        {pasos.map((p) => (
          <li key={p.titulo} className={`camino__paso camino__paso--${p.estado}`}>
            <span className="camino__icono" aria-hidden="true">
              {p.estado === 'hecho' ? '✓' : p.emoji}
            </span>
            <span className="camino__titulo">{p.titulo}</span>
            {p.estado === 'actual' && <span className="camino__aqui">Estás aquí</span>}
          </li>
        ))}
      </ol>
    </section>
  )
}

const EMOJI_PUNTO = ['🧭', '🎯', '📏', '📊', '🗂️', '🏘️', '🔬', '💲', '📌', '📎']

function ListaRequisitos({
  accion,
  listos,
  alternar,
}: {
  accion: SiguienteAccionEps
  listos: Set<string>
  alternar: (id: string) => void
}) {
  const total = accion.requisitos.length
  const completo = listos.size === total
  return (
    <section className="tarjeta eps-requisitos checklist" aria-labelledby="titulo-requisitos">
      <div className="checklist__cabecera">
        <Anillo
          porcentaje={(listos.size / Math.max(1, total)) * 100}
          tono={completo ? 'ok' : 'aviso'}
          tamano={74}
          grosor={9}
          etiqueta={`${listos.size} de ${total} puntos preparados`}
        >
          <strong>
            {listos.size}/{total}
          </strong>
        </Anillo>
        <div>
          <h2 id="titulo-requisitos" aria-live="polite">
            {completo ? '🎉 ¡Todo listo para presentar!' : `${listos.size} de ${total} preparados`}
          </h2>
          <p className="texto-pequeno texto-suave">
            {completo
              ? 'Presenta tu respuesta por Mesa de Partes y luego avísanos aquí.'
              : `${textoFaltan(total - listos.size)}. ¡Marca cada uno cuando lo tengas!`}
          </p>
        </div>
      </div>
      {completo && (
        <div className="checklist__fiesta" aria-hidden="true">
          <Gotita pose="logrado" alto={120} />
          {Array.from({ length: 14 }, (_, k) => (
            <i key={k} style={{ ['--k' as string]: k }} />
          ))}
        </div>
      )}
      <ul className="eps-requisitos__lista checklist__lista">
        {accion.requisitos.map((r, n) => {
          const listo = listos.has(r.id)
          return (
            <li key={r.id}>
              <label className={`eps-requisito checklist__punto${listo ? ' eps-requisito--listo checklist__punto--listo' : ''}`}>
                <input type="checkbox" checked={listo} onChange={() => alternar(r.id)} className="solo-lectores-input" />
                <span className="checklist__check" aria-hidden="true">
                  {listo ? '✓' : ''}
                </span>
                <span className="checklist__emoji" aria-hidden="true">
                  {EMOJI_PUNTO[n % EMOJI_PUNTO.length]}
                </span>
                <span className="eps-requisito__texto">{r.texto}</span>
                {listo ? (
                  <span className="checklist__estado checklist__estado--listo">¡Listo!</span>
                ) : (
                  <span className="eps-requisito__estado checklist__estado">Pendiente</span>
                )}
              </label>
            </li>
          )
        })}
      </ul>
      <p className="nota">
        Marca los puntos que ya tienes listos para ordenarte. Sunass revisará lo que presentes por Mesa de Partes.
      </p>
    </section>
  )
}

interface FormularioProps {
  tramite: TramiteEps
  accion: SiguienteAccionEps
  faltan: number
  /** Cuenta que escribe, para que el borrador no lo vea otra. */
  usuarioId: string
  /** Lo que se escribió antes de que venciera la sesión. */
  borrador: BorradorAviso | null
  alInformar: (actualizado: TramiteEps) => void
  alCancelar: () => void
}

type CampoAviso = 'documento' | 'fecha' | 'confirmado'

/** Formulario para informar que la respuesta ya se presentó por el canal oficial. */
function FormularioInformar({ tramite, accion, faltan, usuarioId, borrador, alInformar, alCancelar }: FormularioProps) {
  const ids = useId()
  const clave = useRef(nuevaClave())
  const [documento, setDocumento] = useState(borrador?.documento ?? '')
  const [fecha, setFecha] = useState(borrador?.fecha ?? hoyIso())
  const [cargo, setCargo] = useState(borrador?.cargo ?? '')
  const [confirmado, setConfirmado] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<{ mensaje: string; campo?: CampoAviso } | null>(null)
  const idError = `${ids}-error`

  /** Muestra qué corregir y lleva a la persona al campo. */
  function pedirCorreccion(campo: CampoAviso, mensaje: string) {
    setError({ campo, mensaje })
    document.getElementById(`${ids}-${campo}`)?.focus()
  }

  /** Marca el campo con error y lo une a su mensaje para el lector de pantalla. */
  const marca = (campo: CampoAviso) =>
    error?.campo === campo ? { 'aria-invalid': true, 'aria-describedby': idError } : {}

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (enviando) return
    if (!documento.trim()) return pedirCorreccion('documento', 'Escribe el número del documento con que respondiste.')
    if (!fecha || fecha > hoyIso()) return pedirCorreccion('fecha', fecha ? 'La fecha de presentación no puede ser posterior a hoy.' : 'Indica la fecha de presentación.')
    if (!confirmado) return pedirCorreccion('confirmado', `Confirma que ya presentaste la ${accion.etiqueta.toLowerCase()} por ${accion.canal}.`)
    setError(null)
    setEnviando(true)
    try {
      const actualizado = await informarRespuesta(
        tramite.id,
        {
          referencia_presentada: documento.trim(),
          fecha_presentacion: fecha,
          cargo: cargo.trim() || null,
          canal: accion.canal,
          version: tramite.version,
        },
        clave.current,
      )
      alInformar(actualizado)
    } catch (err) {
      // Con la sesión vencida el portal lleva al ingreso: se guarda lo escrito para recuperarlo al volver.
      if (err instanceof ErrorApi && err.estado === 401) {
        guardarBorradorAviso(usuarioId, tramite.id, { tarea: accion.titulo, documento, fecha, cargo })
      }
      setError({ mensaje: err instanceof Error ? err.message : 'No pudimos registrar tu respuesta. Inténtalo otra vez.' })
      setEnviando(false)
    }
  }

  return (
    <form
      className="dialogo__cuerpo"
      onSubmit={enviar}
      // Al corregir un campo, el mensaje de error anterior deja de aplicar.
      onChange={() => error && setError(null)}
      noValidate
    >
      <p className="texto-suave">
        Indica el oficio que presentaste por {accion.canal}. Este aviso queda pendiente de verificación:
        Sunass deberá incorporar el documento y contrastarlo antes de validarlo.
      </p>
      {borrador && (
        <p className="eps-alerta-suave" role="status">
          Tu sesión venció y el aviso no se envió. Recuperamos lo que escribiste: revísalo, confirma y envíalo otra vez.
        </p>
      )}
      {faltan > 0 && (
        <p className="eps-alerta-suave" role="note">
          Aún tienes {faltan} {faltan === 1 ? 'punto' : 'puntos'} sin marcar en tu lista. Si ya los incluiste, puedes
          continuar.
        </p>
      )}
      <label className="campo" htmlFor={`${ids}-documento`}>
        Documento con que respondiste
        <input
          id={`${ids}-documento`}
          type="text"
          value={documento}
          onChange={(e) => setDocumento(e.target.value)}
          placeholder="Ej. Oficio 123"
          required
          maxLength={120}
          autoComplete="off"
          {...marca('documento')}
        />
      </label>
      <label className="campo" htmlFor={`${ids}-fecha`}>
        Fecha de presentación
        <input
          id={`${ids}-fecha`}
          type="date"
          value={fecha}
          max={hoyIso()}
          onChange={(e) => setFecha(e.target.value)}
          required
          {...marca('fecha')}
        />
      </label>
      <label className="campo" htmlFor={`${ids}-cargo`}>
        N.° de cargo de Mesa de Partes (opcional)
        <input
          id={`${ids}-cargo`}
          type="text"
          value={cargo}
          onChange={(e) => setCargo(e.target.value)}
          autoComplete="off"
        />
      </label>
      <label className="casilla">
        <input
          id={`${ids}-confirmado`}
          type="checkbox"
          checked={confirmado}
          onChange={(e) => setConfirmado(e.target.checked)}
          {...marca('confirmado')}
        />
        Ya presenté la {accion.etiqueta.toLowerCase()} por {accion.canal}.
      </label>
      {error && (
        <div id={idError}>
          <MensajeError mensaje={error.mensaje} />
        </div>
      )}
      <div className="dialogo__acciones">
        <button type="button" className="boton boton--secundario" onClick={alCancelar} disabled={enviando}>
          Cancelar
        </button>
        <button type="submit" className="boton boton--primario" disabled={enviando}>
          {enviando ? 'Registrando…' : 'Informar presentación'}
        </button>
      </div>
    </form>
  )
}

/** Confirmación: la respuesta queda informada y pendiente de verificación. */
function RespuestaRegistrada({ id, respuesta }: { id: string; respuesta: RespuestaInformada }) {
  const navegar = useNavigate()
  return (
    <div className="dialogo__cuerpo eps-registrada" role="status">
      <span className="eps-registrada__icono" aria-hidden="true">
        <IconoCheck tamano={28} />
      </span>
      <h2>Respuesta informada</h2>
      <p className="texto-suave">
        {respuesta.documento} · {respuesta.fecha_texto}. Informaste que lo presentaste por {respuesta.canal}. Sunass
        debe verificar su incorporación.
      </p>
      <button
        type="button"
        className="boton boton--primario boton--bloque"
        onClick={() => navegar(`/eps/tramites/${encodeURIComponent(id)}`)}
      >
        Ver seguimiento
      </button>
      <button type="button" className="boton boton--secundario boton--bloque" onClick={() => navegar('/eps/tramites')}>
        Volver a mis trámites
      </button>
    </div>
  )
}

function PrepararRespuesta({ tramite, accion }: { tramite: TramiteEps; accion: SiguienteAccionEps }) {
  const navegar = useNavigate()
  const usuarioId = useSesion().sesion?.usuario_id ?? ''
  const [borrador, setBorrador] = useState(() => leerBorradorAviso(usuarioId, tramite.id, accion.titulo))
  const [listos, setListos] = useState(() => new Set(accion.requisitos.filter((r) => r.preparado).map((r) => r.id)))
  const [dialogo, setDialogo] = useState<'resumen' | 'informar' | null>(borrador ? 'informar' : null)
  const [informada, setInformada] = useState<RespuestaInformada | null>(null)

  // Lo recuperado ya está en pantalla: no hace falta dejarlo guardado.
  useEffect(() => olvidarBorradorAviso(usuarioId, tramite.id), [usuarioId, tramite.id])

  function alternar(id: string) {
    setListos((actual) => {
      const nuevo = new Set(actual)
      if (nuevo.has(id)) nuevo.delete(id)
      else nuevo.add(id)
      return nuevo
    })
  }

  const fuentes = tramite.documentos.map((d) => d.titulo).join(' · ')
  const rutaSeguimiento = `/eps/tramites/${encodeURIComponent(tramite.id)}`

  return (
    <>
      <div>
        <p className="antetitulo">
          {tramite.id} · {NOMBRE_PROCEDIMIENTO[tramite.procedimiento]}
        </p>
        <h1>{accion.titulo}</h1>
        {tramite.simulado && <Chip tono="agente">Simulado</Chip>}
      </div>

      <section className="saludo banner-respuesta" aria-label="Tu avance">
        <OlaAnimada />
        <div className="saludo__texto">
          <p className="saludo__titulo">
            {accion.requisitos.length > 0 && listos.size === accion.requisitos.length
              ? '¡Lo lograste! Ya puedes presentar 🎉'
              : tonoPlazo(accion.dias_restantes) === 'peligro'
                ? 'Vamos paso a paso, tú puedes 💪'
                : '¡Tú puedes! Vamos paso a paso 💪'}
          </p>
          <p>{tramite.resumen}</p>
        </div>
        <Gotita
          pose={
            accion.requisitos.length > 0 && listos.size === accion.requisitos.length
              ? 'logrado'
              : tonoPlazo(accion.dias_restantes) === 'peligro'
                ? 'plazo-rojo'
                : 'plazo-naranja'
          }
          alto={130}
          className="saludo__gotita"
        />
      </section>

      <CaminoRespuesta
        avance={accion.requisitos.length > 0 ? listos.size / accion.requisitos.length : 0}
      />
      <div>
        <p className="eps-solo-movil">
          <Chip tono={tonoPlazo(accion.dias_restantes)}>
            {textoFechaLimite(accion.fecha_texto, accion.dias_restantes, accion.fecha_detalle)}
          </Chip>
        </p>
      </div>

      <div className="eps-dos-columnas">
        {accion.requisitos.length > 0 ? (
          <ListaRequisitos accion={accion} listos={listos} alternar={alternar} />
        ) : (
          <section className="tarjeta eps-tarea" aria-labelledby="titulo-que-hacer">
            <p className="antetitulo">{accion.etiqueta}</p>
            <h2 id="titulo-que-hacer">Qué hacer</h2>
            <p>{accion.instrucciones ?? 'Revisa el oficio que recibiste y presenta lo que pide Sunass.'}</p>
          </section>
        )}

        <div className="columna">
          <section className="tarjeta eps-plazo plazo-vivo" aria-labelledby="titulo-plazo">
            <h2 id="titulo-plazo" className="titulo-icono">
              <Burbuja emoji="⏰" color="durazno" tamano="sm" />
              <span>Tu plazo</span>
            </h2>
            <div className="plazo-vivo__fila">
              <p className={`eps-plazo__valor eps-plazo__valor--${tonoPlazo(accion.dias_restantes)}`}>
                {valorPlazo(accion.dias_restantes)}
              </p>
              {accion.dias_restantes != null && accion.dias_restantes >= 0 && (
                <ol className="plazo-vivo__dias" aria-label={resumenPlazo(accion.dias_restantes)}>
                  <li className="hoy">Hoy</li>
                  {casillasPlazo(accion.dias_restantes).map((casilla) => (
                    <li key={casilla} className={casilla === '🏁' ? 'vence' : ''}>
                      {casilla}
                    </li>
                  ))}
                </ol>
              )}
            </div>
            <p className="texto-pequeno texto-suave">
              {[
                accion.fecha_detalle,
                accion.fecha_texto && accion.dias_restantes != null
                  ? `${accion.dias_restantes >= 0 ? 'vence' : 'venció'} el ${accion.fecha_texto}`
                  : fechaSinCalcular(accion.fecha_texto, accion.dias_restantes),
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
            <Fuente>{fuentes || 'Fuente por validar'}</Fuente>
          </section>

          <section className="eps-presentar" aria-labelledby="titulo-presentar">
            <h2 id="titulo-presentar" className="titulo-icono">
              <Burbuja emoji="📮" color="menta" tamano="sm" />
              <span>Cómo presentar</span>
            </h2>
            <ol className="pasos-presentar">
              <li>
                <span aria-hidden="true">📄</span>{' '}
                {accion.requisitos.length > 1
                  ? `Junta los ${accion.requisitos.length} puntos en tu documento`
                  : 'Junta lo que pide el oficio en tu documento'}
              </li>
              <li>
                <span aria-hidden="true">🖥️</span> Preséntalo por {accion.canal}
              </li>
              <li>
                <span aria-hidden="true">✅</span> Conserva el cargo y avísanos aquí
              </li>
            </ol>
            <button type="button" className="boton boton--primario boton--bloque" onClick={() => setDialogo('informar')}>
              Ya presenté mi {accion.etiqueta.toLowerCase()}
              <IconoCheck tamano={16} />
            </button>
            {tramite.documentos.length > 0 && (
              <button
                type="button"
                className="boton boton--secundario boton--bloque"
                onClick={() => setDialogo('resumen')}
              >
                Resumen del oficio
                <IconoDocumento tamano={16} />
              </button>
            )}
          </section>
        </div>
      </div>

      {tramite.simulado && <AvisoSimulado texto="Los plazos y documentos de este trámite son simulados." />}

      <Dialogo abierto={dialogo === 'resumen'} titulo="Resumen del oficio" alCerrar={() => setDialogo(null)}>
        <div className="dialogo__cuerpo">
          {tramite.documentos.map((d) => (
            <div key={d.id} className="eps-resumen-doc">
              <Fuente>
                {d.titulo}
                {d.pagina != null && ` · p. ${d.pagina}`}
              </Fuente>
              {d.resumen && <p>{d.resumen}</p>}
            </div>
          ))}
          <div>
            <h3>Lo que pide Sunass</h3>
            {accion.requisitos.length > 0 ? (
              <ol className="eps-resumen-lista">
                {accion.requisitos.map((r) => (
                  <li key={r.id}>{r.texto}</li>
                ))}
              </ol>
            ) : (
              <p>{accion.instrucciones}</p>
            )}
          </div>
          <p className="nota">Este resumen no reemplaza el oficio. Ante cualquier duda, revisa el documento original.</p>
        </div>
      </Dialogo>

      <Dialogo
        abierto={dialogo === 'informar'}
        titulo={informada ? 'Respuesta informada' : `Informar que ya presentaste tu ${accion.etiqueta.toLowerCase()}`}
        sinCabecera={informada != null}
        alCerrar={() => {
          setDialogo(null)
          setBorrador(null)
          // Con la respuesta registrada, esta pantalla ya no tiene tarea: se continúa en el seguimiento.
          if (informada) navegar(rutaSeguimiento)
        }}
      >
        {informada ? (
          <RespuestaRegistrada id={tramite.id} respuesta={informada} />
        ) : (
          <FormularioInformar
            tramite={tramite}
            accion={accion}
            faltan={accion.requisitos.length - listos.size}
            usuarioId={usuarioId}
            borrador={borrador}
            alInformar={(t) => setInformada(t.respuesta_informada)}
            alCancelar={() => {
              setDialogo(null)
              setBorrador(null)
            }}
          />
        )}
      </Dialogo>
    </>
  )
}

export function Respuesta() {
  const { id = '' } = useParams()
  const [resultado, reintentar] = useConsulta((signal) => obtenerTramiteEps(id, signal), [id])
  const tramite = resultado.estado === 'listo' ? resultado.datos : null
  const accion = tramite?.siguiente_accion

  useContextoAgente(
    tramite && accion
      ? {
        espacio: `Espacio EPS · ${tramite.id}`,
        caso: { tipo: 'tramite', id: tramite.id },
        preguntas: [
          {
            pregunta: '¿Qué me falta presentar?',
            respuesta:
              accion.requisitos.length > 0
                ? `Sunass pide ${accion.requisitos.length} puntos: ${accion.requisitos.map((r) => r.texto).join('; ')}. Se presentan por ${accion.canal}.`
                : `${accion.instrucciones ?? 'Revisa el oficio que recibiste.'} Se presenta por ${accion.canal}.`,
            fuentes: tramite.documentos.map((d) => d.titulo),
            palabras: ['falta', 'presentar', 'puntos', 'pide'],
          },
          {
            pregunta: '¿Hasta cuándo tengo plazo?',
            respuesta: `${textoFechaLimite(accion.fecha_texto, accion.dias_restantes, accion.fecha_detalle)}.`,
            fuentes: tramite.documentos.map((d) => d.titulo),
            palabras: ['plazo', 'cuando', 'vence', 'fecha'],
          },
        ],
        }
      : null,
  )

  return (
    <div className="pagina eps">
      <div>
        <Link to={`/eps/tramites/${encodeURIComponent(id)}`} className="volver">
          <IconoAtras tamano={16} />
          Seguimiento del trámite
        </Link>
      </div>

      <Contenido resultado={resultado} reintentar={reintentar} textoCarga="Cargando tu trámite…">
        {(t) =>
          t.siguiente_accion ? (
            <PrepararRespuesta tramite={t} accion={t.siguiente_accion} />
          ) : (
            <SinResultados titulo="No tienes una respuesta pendiente en este trámite">
              {t.respuesta_informada ? (
                <p className="texto-suave">
                  Informaste el {t.respuesta_informada.documento} el {t.respuesta_informada.fecha_texto}.{' '}
                  <ChipRespuesta verificada={t.respuesta_informada.verificada} />
                </p>
              ) : (
                <p className="texto-suave">{t.resumen}</p>
              )}
              <Link className="boton boton--secundario" to={`/eps/tramites/${encodeURIComponent(t.id)}`}>
                Ver seguimiento
              </Link>
            </SinResultados>
          )
        }
      </Contenido>

      <NavegacionEps tramiteId={id} pendientes={accion ? 1 : 0} />
    </div>
  )
}

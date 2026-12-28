import { useState } from 'react'
import { Chip } from '../../components/Chip'
import { Contenido, SinResultados } from '../../components/Mensajes'
import {
  actualizarUsuarioTi,
  consultarColaPdfTi,
  consultarEstadoTi,
  consultarSesionesTi,
  consultarUsuariosTi,
  limpiarCacheTi,
  reencolarPdfTi,
  revocarSesionTi,
  type SesionActivaTi,
  type TrabajoPdfTi,
  type UsuarioTi,
} from '../../services/adminTi'
import { useConsulta } from '../../services/useConsulta'

const ROLES_SUNASS_EDITABLES = [
  { id: 'analista_srt', etiqueta: 'Analista SRT' },
  { id: 'coordinacion_dre', etiqueta: 'Coordinación DRE' },
  { id: 'jefatura_dre', etiqueta: 'Jefatura DRE' },
  { id: 'administracion_ti', etiqueta: 'Administrador TI' },
]

const ETIQUETA_ROL: Record<string, string> = {
  analista_srt: 'Analista SRT',
  coordinacion_dre: 'Coordinación DRE',
  jefatura_dre: 'Jefatura DRE',
  administracion_ti: 'Administrador TI',
  eps: 'Responsable de EPS',
}

function formatoBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function formatoFechaHora(iso: string | null): string {
  if (!iso) return '—'
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return iso
  return fecha.toLocaleString('es-PE', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Lima',
  })
}

export function AdministracionTi() {
  const [pestana, setPestana] = useState<'resumen' | 'cola' | 'usuarios' | 'sesiones'>('resumen')
  const [version, setVersion] = useState(0)
  const [motivo, setMotivo] = useState('')
  const [aviso, setAviso] = useState<string | null>(null)
  const [errorAccion, setErrorAccion] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  const [estadoRes, reintentarEstado] = useConsulta((s) => consultarEstadoTi(s), [version])
  const [colaRes, reintentarCola] = useConsulta((s) => consultarColaPdfTi(s), [version, pestana === 'cola'])
  const [usuariosRes, reintentarUsuarios] = useConsulta((s) => consultarUsuariosTi(s), [version, pestana === 'usuarios'])
  const [sesionesRes, reintentarSesiones] = useConsulta((s) => consultarSesionesTi(s), [version, pestana === 'sesiones'])

  const recargarTodo = () => setVersion((v) => v + 1)

  async function ejecutarAccion(fn: () => Promise<string>) {
    setErrorAccion(null)
    setAviso(null)
    setOcupado(true)
    try {
      const texto = await fn()
      setAviso(texto)
      setMotivo('')
      recargarTodo()
    } catch (error) {
      setErrorAccion(error instanceof Error ? error.message : 'No se pudo completar la operación técnica.')
    } finally {
      setOcupado(false)
    }
  }

  function exigirMotivo(): string | null {
    const limpio = motivo.trim()
    if (limpio.length < 3) {
      setErrorAccion('Indica un motivo de auditoría (mínimo 3 caracteres) antes de ejecutar esta acción.')
      return null
    }
    return limpio
  }

  function manejarReencolar(trabajo: TrabajoPdfTi) {
    const texto = exigirMotivo()
    if (!texto) return
    void ejecutarAccion(async () => {
      await reencolarPdfTi(trabajo.recepcion_id, texto)
      return `Trabajo ${trabajo.recepcion_id} reencolado a estado pendiente.`
    })
  }

  function manejarLimpiarCache() {
    void ejecutarAccion(async () => {
      const r = await limpiarCacheTi()
      return `Caché técnico limpiado (${r.eliminadas} registros eliminados).`
    })
  }

  function manejarToggleActivo(u: UsuarioTi) {
    const texto = exigirMotivo()
    if (!texto) return
    void ejecutarAccion(async () => {
      const nuevo = !u.activo
      await actualizarUsuarioTi(u.id, { activo: nuevo, motivo: texto })
      return `Cuenta «${u.nombre_visible}» ${nuevo ? 'activada' : 'desactivada'} con auditoría.`
    })
  }

  function manejarCambioRol(u: UsuarioTi, nuevoRol: string) {
    if (nuevoRol === u.rol_id) return
    const texto = exigirMotivo()
    if (!texto) return
    void ejecutarAccion(async () => {
      await actualizarUsuarioTi(u.id, { rol_id: nuevoRol, motivo: texto })
      return `Rol de «${u.nombre_visible}» actualizado a ${ETIQUETA_ROL[nuevoRol] ?? nuevoRol}. Sus sesiones activas fueron revocadas.`
    })
  }

  function manejarRevocarSesion(s: SesionActivaTi) {
    const texto = exigirMotivo()
    if (!texto) return
    void ejecutarAccion(async () => {
      await revocarSesionTi(s.id, texto)
      return `Sesión de «${s.nombre_visible}» revocada inmediatamente.`
    })
  }

  return (
    <div className="pagina">
      <div className="expediente__cabecera">
        <div>
          <h1>Administración TI</h1>
          <p className="nota">
            Operación técnica del portal: salud del servicio, cola PDF/OCR, sesiones activas y estado de cuentas. Este
            perfil no tiene acceso a expedientes, documentos PDF ni aprobación de propuestas de IA.
          </p>
        </div>
        <button type="button" className="boton boton--secundario" onClick={recargarTodo} disabled={ocupado}>
          Actualizar estado
        </button>
      </div>

      {aviso && (
        <div className="mensaje mensaje--exito" role="status">
          <p>{aviso}</p>
        </div>
      )}
      {errorAccion && (
        <div className="mensaje mensaje--error" role="alert">
          <p>{errorAccion}</p>
        </div>
      )}

      <div className="pastillas" role="group" aria-label="Secciones de Administración TI">
        <button
          type="button"
          aria-pressed={pestana === 'resumen'}
          className="pastilla"
          onClick={() => setPestana('resumen')}
        >
          Salud del sistema
        </button>
        <button
          type="button"
          aria-pressed={pestana === 'cola'}
          className="pastilla"
          onClick={() => setPestana('cola')}
        >
          Cola PDF / OCR
        </button>
        <button
          type="button"
          aria-pressed={pestana === 'usuarios'}
          className="pastilla"
          onClick={() => setPestana('usuarios')}
        >
          Cuentas del portal
        </button>
        <button
          type="button"
          aria-pressed={pestana === 'sesiones'}
          className="pastilla"
          onClick={() => setPestana('sesiones')}
        >
          Sesiones activas
        </button>
      </div>

      {pestana !== 'resumen' && (
        <section className="tarjeta admin-ti__motivo">
          <label htmlFor="motivo-ti">
            <strong>Motivo de auditoría para acciones técnicas</strong>
          </label>
          <input
            id="motivo-ti"
            type="text"
            className="admin-ti__campo"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="Ej. Incidencia #142: reencolar PDF tras corte del worker o desactivar cuenta por baja"
            maxLength={300}
          />
          <p className="nota">
            Toda acción de cuenta, revocación o reencolado queda registrada en la bitácora de auditoría del sistema.
          </p>
        </section>
      )}

      {pestana === 'resumen' && (
        <Contenido resultado={estadoRes} reintentar={reintentarEstado} textoCarga="Consultando salud técnica…">
          {(d) => (
            <>
              <div className="admin-ti__rejilla">
                <section className="tarjeta">
                  <h2>Servicios base</h2>
                  <p>
                    Entorno: <strong>{d.entorno.toUpperCase()}</strong> · Corte: {d.corte}
                  </p>
                  <p>
                    Base de datos:{' '}
                    <Chip tono="ok">{d.base_de_datos === 'ok' ? 'Operativa' : d.base_de_datos}</Chip>
                  </p>
                  <p>
                    OIDC (Keycloak):{' '}
                    <Chip tono={d.oidc_configurado ? 'ok' : 'aviso'}>
                      {d.oidc_configurado ? 'Configurado' : 'Sin configurar'}
                    </Chip>
                  </p>
                  <p>
                    Bucket PDF:{' '}
                    <Chip tono={d.bucket_pdf_configurado ? 'ok' : 'aviso'}>
                      {d.bucket_pdf_configurado ? 'Configurado' : 'Sin configurar'}
                    </Chip>
                  </p>
                  <p>
                    Asistente IA:{' '}
                    <Chip tono={d.chat_habilitado ? 'ok' : 'neutro'}>
                      {d.chat_habilitado ? 'Habilitado' : 'Deshabilitado'}
                    </Chip>
                  </p>
                </section>

                <section className="tarjeta">
                  <h2>Cola PDF / OCR</h2>
                  <p>
                    Total trabajos: <strong>{d.cola_pdf.total}</strong>
                  </p>
                  <p>
                    Listos: <strong>{d.cola_pdf.listo}</strong> · Pendientes: <strong>{d.cola_pdf.pendiente}</strong> ·
                    En proceso: <strong>{d.cola_pdf.procesando}</strong>
                  </p>
                  <p>
                    Fallidos:{' '}
                    <Chip tono={d.cola_pdf.fallido > 0 ? 'peligro' : 'ok'}>
                      {d.cola_pdf.fallido} fallidos
                    </Chip>
                  </p>
                </section>

                <section className="tarjeta">
                  <h2>Cuentas y sesiones</h2>
                  <p>
                    Cuentas totales: <strong>{d.usuarios.total}</strong> (activas: {d.usuarios.activos}, inactivas:{' '}
                    {d.usuarios.inactivos})
                  </p>
                  <p>
                    Sesiones activas ahora: <strong>{d.sesiones_activas}</strong>
                  </p>
                  <ul>
                    {Object.entries(d.usuarios.por_rol).map(([rol, cantidad]) => (
                      <li key={rol}>
                        {ETIQUETA_ROL[rol] ?? rol}: <strong>{cantidad}</strong>
                      </li>
                    ))}
                  </ul>
                </section>

                <section className="tarjeta">
                  <h2>Calendario, calidad y caché</h2>
                  <p>
                    Días hábiles validados: <strong>{d.calendario.dias_validados}</strong>
                    {d.calendario.desde && d.calendario.hasta ? ` (${d.calendario.desde} al ${d.calendario.hasta})` : ''}
                  </p>
                  <p>
                    Registros en error de calidad D3: <strong>{d.errores_calidad_total}</strong>
                  </p>
                  <p>
                    Entradas en caché de respuestas: <strong>{d.cache_respuestas_total}</strong>
                  </p>
                  <button
                    type="button"
                    className="boton boton--secundario"
                    onClick={manejarLimpiarCache}
                    disabled={ocupado || d.cache_respuestas_total === 0}
                  >
                    Limpiar caché técnico
                  </button>
                </section>
              </div>
              <p className="nota">{d.nota}</p>
            </>
          )}
        </Contenido>
      )}

      {pestana === 'cola' && (
        <Contenido resultado={colaRes} reintentar={reintentarCola} textoCarga="Consultando cola de PDFs…">
          {(d) =>
            d.items.length ? (
              <div className="tabla-expedientes">
                <table>
                  <thead>
                    <tr>
                      <th>ID de recepción</th>
                      <th>Estado</th>
                      <th>Intentos</th>
                      <th>Tamaño</th>
                      <th>Creado</th>
                      <th>Error técnico</th>
                      <th>Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.items.map((trabajo) => (
                      <tr key={trabajo.recepcion_id}>
                        <td>
                          <strong>{trabajo.recepcion_id}</strong>
                        </td>
                        <td>
                          <Chip
                            tono={
                              trabajo.estado === 'listo'
                                ? 'ok'
                                : trabajo.estado === 'fallido'
                                  ? 'peligro'
                                  : 'aviso'
                            }
                          >
                            {trabajo.estado}
                          </Chip>
                        </td>
                        <td>{trabajo.intentos}</td>
                        <td>{formatoBytes(trabajo.bytes)}</td>
                        <td>{formatoFechaHora(trabajo.creado)}</td>
                        <td>{trabajo.error ?? '—'}</td>
                        <td>
                          {trabajo.estado === 'fallido' ? (
                            <button
                              type="button"
                              className="boton boton--secundario"
                              onClick={() => manejarReencolar(trabajo)}
                              disabled={ocupado}
                            >
                              Reencolar
                            </button>
                          ) : (
                            <span className="nota">Sin acción</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <SinResultados titulo="No hay trabajos en la cola PDF/OCR" />
            )
          }
        </Contenido>
      )}

      {pestana === 'usuarios' && (
        <Contenido resultado={usuariosRes} reintentar={reintentarUsuarios} textoCarga="Consultando cuentas del portal…">
          {(d) =>
            d.items.length ? (
              <div className="tabla-expedientes">
                <table>
                  <thead>
                    <tr>
                      <th>Cuenta</th>
                      <th>Perfil / EPS</th>
                      <th>Rol operativo</th>
                      <th>OIDC</th>
                      <th>Sesiones</th>
                      <th>Estado</th>
                      <th>Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.items.map((u) => (
                      <tr key={u.id}>
                        <td>
                          <strong>{u.nombre_visible}</strong>
                          <span className="celda__detalle">{u.id}</span>
                        </td>
                        <td>{u.perfil === 'eps' ? u.eps ?? u.eps_id ?? 'EPS' : 'SUNASS'}</td>
                        <td>
                          {u.perfil === 'sunass' && !u.es_propia ? (
                            <select
                              aria-label={`Rol de ${u.nombre_visible}`}
                              value={u.rol_id}
                              onChange={(e) => manejarCambioRol(u, e.target.value)}
                              disabled={ocupado}
                            >
                              {ROLES_SUNASS_EDITABLES.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {r.etiqueta}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span>{ETIQUETA_ROL[u.rol_id] ?? u.rol_id}</span>
                          )}
                        </td>
                        <td>
                          <Chip tono={u.tiene_oidc ? 'ok' : 'neutro'}>
                            {u.tiene_oidc ? 'Vinculada' : 'Sin vínculo'}
                          </Chip>
                        </td>
                        <td>{u.sesiones_activas}</td>
                        <td>
                          <Chip tono={u.activo ? 'ok' : 'peligro'}>
                            {u.activo ? 'Activa' : 'Inactiva'}
                          </Chip>
                        </td>
                        <td>
                          {u.es_propia ? (
                            <span className="nota">Tu cuenta actual</span>
                          ) : (
                            <button
                              type="button"
                              className="boton boton--secundario"
                              onClick={() => manejarToggleActivo(u)}
                              disabled={ocupado}
                            >
                              {u.activo ? 'Desactivar' : 'Activar'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <SinResultados titulo="No hay cuentas registradas" />
            )
          }
        </Contenido>
      )}

      {pestana === 'sesiones' && (
        <Contenido resultado={sesionesRes} reintentar={reintentarSesiones} textoCarga="Consultando sesiones activas…">
          {(d) =>
            d.items.length ? (
              <div className="tabla-expedientes">
                <table>
                  <thead>
                    <tr>
                      <th>Cuenta</th>
                      <th>Rol</th>
                      <th>Origen</th>
                      <th>Creada</th>
                      <th>Vence</th>
                      <th>Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.items.map((s) => (
                      <tr key={s.id}>
                        <td>
                          <strong>{s.nombre_visible}</strong>
                          <span className="celda__detalle">{s.usuario_id}</span>
                        </td>
                        <td>{s.rol_id ? (ETIQUETA_ROL[s.rol_id] ?? s.rol_id) : '—'}</td>
                        <td>
                          <Chip tono={s.oidc ? 'ok' : 'neutro'}>
                            {s.oidc ? 'Keycloak OIDC' : 'Sesión local'}
                          </Chip>
                        </td>
                        <td>{formatoFechaHora(s.creada)}</td>
                        <td>{formatoFechaHora(s.vence)}</td>
                        <td>
                          <button
                            type="button"
                            className="boton boton--secundario"
                            onClick={() => manejarRevocarSesion(s)}
                            disabled={ocupado}
                          >
                            Revocar sesión
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <SinResultados titulo="No hay sesiones activas en este momento" />
            )
          }
        </Contenido>
      )}
    </div>
  )
}

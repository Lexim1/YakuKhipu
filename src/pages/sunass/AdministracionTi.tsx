import { useState, type FormEvent } from 'react'
import { Chip } from '../../components/Chip'
import { Contenido, SinResultados } from '../../components/Mensajes'
import {
  actualizarUsuarioTi,
  altaUsuarioEpsTi,
  consultarAuditoriaTi,
  consultarColaPdfTi,
  consultarEpsTi,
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

const ROLES_OPERATIVOS_EDITABLES = [
  { id: 'analista_srt', etiqueta: 'Analista SRT' },
  { id: 'coordinacion_dre', etiqueta: 'Coordinación DRE' },
]

const ROLES_PRIVILEGIADOS = new Set(['jefatura_dre', 'administracion_ti'])

const ETIQUETA_ROL: Record<string, string> = {
  analista_srt: 'Analista SRT',
  coordinacion_dre: 'Coordinación DRE',
  jefatura_dre: 'Jefatura DRE',
  administracion_ti: 'Administración TI (OTI)',
  eps: 'Responsable de EPS',
}

const TAMANO_PAGINA = 20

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

function Paginador({
  page,
  total,
  pageSize,
  onChange,
}: {
  page: number
  total: number
  pageSize: number
  onChange: (nueva: number) => void
}) {
  const totalPaginas = Math.max(1, Math.ceil(total / pageSize))
  if (total <= pageSize) return null
  return (
    <div className="admin-ti__paginacion">
      <button
        type="button"
        className="boton boton--secundario"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        Anterior
      </button>
      <span className="nota">
        Página {page} de {totalPaginas} ({total} registros)
      </span>
      <button
        type="button"
        className="boton boton--secundario"
        disabled={page >= totalPaginas}
        onClick={() => onChange(page + 1)}
      >
        Siguiente
      </button>
    </div>
  )
}

export function AdministracionTi() {
  const [pestana, setPestana] = useState<'resumen' | 'cola' | 'usuarios' | 'sesiones' | 'auditoria'>('resumen')
  const [version, setVersion] = useState(0)
  const [paginaCola, setPaginaCola] = useState(1)
  const [paginaUsuarios, setPaginaUsuarios] = useState(1)
  const [paginaSesiones, setPaginaSesiones] = useState(1)
  const [paginaAuditoria, setPaginaAuditoria] = useState(1)

  const [motivo, setMotivo] = useState('')
  const [confirmarCache, setConfirmarCache] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const [errorAccion, setErrorAccion] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  // Formulario de alta de cuenta EPS (sin adjuntos ni aprobación en portal, según alta_eps_keycloak_qa.md)
  const [epsUsername, setEpsUsername] = useState('')
  const [epsCorreo, setEpsCorreo] = useState('')
  const [epsNombres, setEpsNombres] = useState('')
  const [epsApellidos, setEpsApellidos] = useState('')
  const [epsId, setEpsId] = useState('')

  const [estadoRes, reintentarEstado] = useConsulta((s) => consultarEstadoTi(s), [version])
  const [colaRes, reintentarCola] = useConsulta(
    (s) => consultarColaPdfTi(paginaCola, TAMANO_PAGINA, s),
    [version, paginaCola, pestana === 'cola'],
  )
  const [usuariosRes, reintentarUsuarios] = useConsulta(
    (s) => consultarUsuariosTi(paginaUsuarios, TAMANO_PAGINA, s),
    [version, paginaUsuarios, pestana === 'usuarios'],
  )
  const [epsRes] = useConsulta((s) => consultarEpsTi(s), [version, pestana === 'usuarios'])
  const [sesionesRes, reintentarSesiones] = useConsulta(
    (s) => consultarSesionesTi(paginaSesiones, TAMANO_PAGINA, s),
    [version, paginaSesiones, pestana === 'sesiones'],
  )
  const [auditoriaRes, reintentarAuditoria] = useConsulta(
    (s) => consultarAuditoriaTi(paginaAuditoria, TAMANO_PAGINA, s),
    [version, paginaAuditoria, pestana === 'auditoria'],
  )

  const recargarTodo = () => setVersion((v) => v + 1)

  async function ejecutarAccion(fn: () => Promise<string>) {
    setErrorAccion(null)
    setAviso(null)
    setOcupado(true)
    try {
      const texto = await fn()
      setAviso(texto)
      setMotivo('')
      setConfirmarCache(false)
    } catch (error) {
      setErrorAccion(error instanceof Error ? error.message : 'No se pudo completar la operación técnica.')
    } finally {
      setOcupado(false)
      recargarTodo()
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
      const r = await reencolarPdfTi(trabajo.recepcion_id, texto)
      return `Trabajo ${r.recepcion_id} reencolado (ciclo ${r.reencolados}/${trabajo.max_reencolados}, intentos reiniciados a ${r.intentos}, acumulados ${r.intentos_totales}).`
    })
  }

  function manejarLimpiarCache() {
    const texto = exigirMotivo()
    if (!texto) return
    if (!confirmarCache) {
      setErrorAccion('Marca la casilla de confirmación antes de limpiar el caché técnico.')
      return
    }
    void ejecutarAccion(async () => {
      const r = await limpiarCacheTi(texto, true)
      return `Caché técnico limpiado con auditoría (${r.eliminadas} registros eliminados).`
    })
  }

  function manejarAltaEps(evento: FormEvent) {
    evento.preventDefault()
    if (!epsId) {
      setErrorAccion('Selecciona la EPS a la que pertenece la cuenta.')
      return
    }
    void ejecutarAccion(async () => {
      const r = await altaUsuarioEpsTi({
        nombre_usuario: epsUsername.trim(),
        correo: epsCorreo.trim(),
        nombres: epsNombres.trim(),
        apellidos: epsApellidos.trim(),
        eps_id: epsId,
      })
      setEpsUsername('')
      setEpsCorreo('')
      setEpsNombres('')
      setEpsApellidos('')
      return `Cuenta EPS «${r.id}» (${r.eps}) preparada en estado pendiente de habilitación. Identidad OIDC vinculada.`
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

  const empresas = epsRes.estado === 'listo' ? epsRes.datos.items : []

  return (
    <div className="pagina">
      <div className="expediente__cabecera">
        <div>
          <h1>Administración TI (OTI)</h1>
          <p className="nota">
            Operación técnica del portal: salud del servicio, cola PDF/OCR, altas y estado de cuentas, sesiones activas
            y bitácora técnica. Este perfil no accede a expedientes, documentos PDF ni propuestas de IA.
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

      <div className="pastillas" role="group" aria-label="Secciones de Administración TI (OTI)">
        <button type="button" aria-pressed={pestana === 'resumen'} className="pastilla" onClick={() => setPestana('resumen')}>
          Salud del sistema
        </button>
        <button type="button" aria-pressed={pestana === 'cola'} className="pastilla" onClick={() => setPestana('cola')}>
          Cola PDF / OCR
        </button>
        <button type="button" aria-pressed={pestana === 'usuarios'} className="pastilla" onClick={() => setPestana('usuarios')}>
          Cuentas y alta EPS
        </button>
        <button type="button" aria-pressed={pestana === 'sesiones'} className="pastilla" onClick={() => setPestana('sesiones')}>
          Sesiones activas
        </button>
        <button type="button" aria-pressed={pestana === 'auditoria'} className="pastilla" onClick={() => setPestana('auditoria')}>
          Auditoría TI
        </button>
      </div>

      {pestana !== 'auditoria' && (
        <section className="tarjeta admin-ti__motivo">
          <label htmlFor="motivo-ti">
            <strong>Motivo de auditoría para acciones técnicas y cambios de cuenta</strong>
          </label>
          <input
            id="motivo-ti"
            type="text"
            className="admin-ti__campo"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="Ej. Incidencia #142: reencolar PDF tras recuperación del worker o baja temporal de cuenta"
            maxLength={300}
          />
          <p className="nota">
            Toda operación de mantenimiento, cambio de cuenta o revocación queda registrada en la bitácora append-only de
            OTI.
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
                    <Chip tono="ok">{d.base_de_datos === 'ok' ? 'Disponible' : d.base_de_datos}</Chip>
                  </p>
                  <p>
                    OIDC (Keycloak):{' '}
                    <Chip tono={d.oidc_configurado ? 'ok' : 'aviso'}>
                      {d.oidc_configurado ? 'Configurado' : 'Sin configurar'}
                    </Chip>
                  </p>
                  <p>
                    Altas automáticas Keycloak:{' '}
                    <Chip tono={d.altas_keycloak_configurado ? 'ok' : 'neutro'}>
                      {d.altas_keycloak_configurado ? 'Configurado' : 'Pendiente de cliente técnico'}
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
                    <Chip tono={d.cola_pdf.fallido > 0 ? 'peligro' : 'ok'}>{d.cola_pdf.fallido} fallidos</Chip>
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
                  <label className="admin-ti__check">
                    <input
                      type="checkbox"
                      checked={confirmarCache}
                      onChange={(e) => setConfirmarCache(e.target.checked)}
                    />
                    <span>Confirmo limpiar el caché técnico con el motivo indicado arriba</span>
                  </label>
                  <button
                    type="button"
                    className="boton boton--secundario"
                    onClick={manejarLimpiarCache}
                    disabled={ocupado || d.cache_respuestas_total === 0 || !confirmarCache}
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
              <>
                <div className="tabla-expedientes">
                  <table>
                    <thead>
                      <tr>
                        <th>ID de recepción</th>
                        <th>Estado</th>
                        <th>Ciclo / Acum.</th>
                        <th>Reencolados</th>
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
                          <td>
                            {trabajo.intentos} / {trabajo.intentos_totales}
                          </td>
                          <td>
                            {trabajo.reencolados} / {trabajo.max_reencolados}
                          </td>
                          <td>{formatoBytes(trabajo.bytes)}</td>
                          <td>{formatoFechaHora(trabajo.creado)}</td>
                          <td>{trabajo.error ?? '—'}</td>
                          <td>
                            {trabajo.estado === 'fallido' && trabajo.reencolados < trabajo.max_reencolados ? (
                              <button
                                type="button"
                                className="boton boton--secundario"
                                onClick={() => manejarReencolar(trabajo)}
                                disabled={ocupado}
                              >
                                Reencolar ciclo
                              </button>
                            ) : (
                              <span className="nota">
                                {trabajo.reencolados >= trabajo.max_reencolados ? 'Límite alcanzado' : 'Sin acción'}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Paginador page={d.page} total={d.total} pageSize={d.page_size} onChange={setPaginaCola} />
              </>
            ) : (
              <SinResultados titulo="No hay trabajos en la cola PDF/OCR" />
            )
          }
        </Contenido>
      )}

      {pestana === 'usuarios' && (
        <>
          <section className="tarjeta">
            <h2>Registrar cuenta EPS (con vínculo Keycloak QA)</h2>
            <p className="nota">
              Jefatura SUNASS archiva la autorización fuera del portal. OTI registra la cuenta pendiente (perfil y rol
              EPS fijados en el servidor) y prepara la identidad deshabilitada en Keycloak QA. Si Keycloak falla, repetir
              el envío reutiliza el mismo alta sin duplicar cuentas.
            </p>
            <form className="admin-ti__form" onSubmit={manejarAltaEps}>
              <div>
                <label htmlFor="eps-username">Nombre de usuario (3–64, minúsculas)</label>
                <input
                  id="eps-username"
                  type="text"
                  className="admin-ti__campo"
                  value={epsUsername}
                  onChange={(e) => setEpsUsername(e.target.value)}
                  pattern="^[a-z0-9][a-z0-9._\-]{2,63}$"
                  placeholder="ej. eps.emapa.01"
                  required
                />
              </div>
              <div>
                <label htmlFor="eps-correo">Correo institucional</label>
                <input
                  id="eps-correo"
                  type="email"
                  className="admin-ti__campo"
                  value={epsCorreo}
                  onChange={(e) => setEpsCorreo(e.target.value)}
                  placeholder="responsable@eps.gob.pe"
                  required
                />
              </div>
              <div>
                <label htmlFor="eps-nombres">Nombres</label>
                <input
                  id="eps-nombres"
                  type="text"
                  className="admin-ti__campo"
                  value={epsNombres}
                  onChange={(e) => setEpsNombres(e.target.value)}
                  required
                />
              </div>
              <div>
                <label htmlFor="eps-apellidos">Apellidos</label>
                <input
                  id="eps-apellidos"
                  type="text"
                  className="admin-ti__campo"
                  value={epsApellidos}
                  onChange={(e) => setEpsApellidos(e.target.value)}
                  required
                />
              </div>
              <div>
                <label htmlFor="eps-select">Empresa prestadora (EPS)</label>
                <select
                  id="eps-select"
                  className="admin-ti__campo"
                  value={epsId}
                  onChange={(e) => setEpsId(e.target.value)}
                  required
                >
                  <option value="">Selecciona una EPS…</option>
                  {empresas.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.nombre}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <button type="submit" className="boton boton--primario" disabled={ocupado}>
                  Registrar y preparar identidad
                </button>
              </div>
            </form>
          </section>

          <Contenido resultado={usuariosRes} reintentar={reintentarUsuarios} textoCarga="Consultando cuentas del portal…">
            {(d) =>
              d.items.length ? (
                <>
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
                        {d.items.map((u) => {
                          const esPrivilegiado = ROLES_PRIVILEGIADOS.has(u.rol_id)
                          return (
                            <tr key={u.id}>
                              <td>
                                <strong>{u.nombre_visible}</strong>
                                <span className="celda__detalle">
                                  {u.id}
                                  {u.correo ? ` · ${u.correo}` : ''}
                                </span>
                              </td>
                              <td>{u.perfil === 'eps' ? u.eps ?? u.eps_id ?? 'EPS' : 'SUNASS'}</td>
                              <td>
                                {u.perfil === 'sunass' && !u.es_propia && !esPrivilegiado ? (
                                  <select
                                    aria-label={`Rol de ${u.nombre_visible}`}
                                    value={u.rol_id}
                                    onChange={(e) => manejarCambioRol(u, e.target.value)}
                                    disabled={ocupado}
                                  >
                                    {ROLES_OPERATIVOS_EDITABLES.map((r) => (
                                      <option key={r.id} value={r.id}>
                                        {r.etiqueta}
                                      </option>
                                    ))}
                                  </select>
                                ) : (
                                  <span>
                                    {ETIQUETA_ROL[u.rol_id] ?? u.rol_id}
                                    {esPrivilegiado && !u.es_propia && (
                                      <span className="celda__detalle">Rol protegido</span>
                                    )}
                                  </span>
                                )}
                              </td>
                              <td>
                                <Chip tono={u.tiene_oidc ? 'ok' : 'aviso'}>
                                  {u.tiene_oidc ? 'Vinculada' : 'Pendiente vínculo'}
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
                                    disabled={ocupado || (!u.activo && !u.tiene_oidc)}
                                    title={
                                      !u.activo && !u.tiene_oidc
                                        ? 'Completa primero el vínculo OIDC antes de activar la cuenta'
                                        : undefined
                                    }
                                  >
                                    {u.activo ? 'Desactivar' : 'Activar'}
                                  </button>
                                )}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                  <Paginador page={d.page} total={d.total} pageSize={d.page_size} onChange={setPaginaUsuarios} />
                </>
              ) : (
                <SinResultados titulo="No hay cuentas registradas" />
              )
            }
          </Contenido>
        </>
      )}

      {pestana === 'sesiones' && (
        <Contenido resultado={sesionesRes} reintentar={reintentarSesiones} textoCarga="Consultando sesiones activas…">
          {(d) =>
            d.items.length ? (
              <>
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
                <Paginador page={d.page} total={d.total} pageSize={d.page_size} onChange={setPaginaSesiones} />
              </>
            ) : (
              <SinResultados titulo="No hay sesiones activas en este momento" />
            )
          }
        </Contenido>
      )}

      {pestana === 'auditoria' && (
        <Contenido resultado={auditoriaRes} reintentar={reintentarAuditoria} textoCarga="Consultando bitácora técnica…">
          {(d) =>
            d.items.length ? (
              <>
                <div className="tabla-expedientes">
                  <table>
                    <thead>
                      <tr>
                        <th>Fecha</th>
                        <th>Actor</th>
                        <th>Acción</th>
                        <th>Objetivo / EPS</th>
                        <th>Motivo</th>
                        <th>Resultado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {d.items.map((a) => (
                        <tr key={a.id}>
                          <td>{formatoFechaHora(a.registrado)}</td>
                          <td>
                            <strong>{a.actor_nombre}</strong>
                            <span className="celda__detalle">{a.actor_id}</span>
                          </td>
                          <td>{a.accion}</td>
                          <td>
                            <strong>{a.objetivo_id ?? a.objetivo_tipo}</strong>
                            {a.eps_id && <span className="celda__detalle">EPS: {a.eps_id}</span>}
                          </td>
                          <td>{a.motivo}</td>
                          <td>
                            <Chip
                              tono={
                                a.resultado === 'ok'
                                  ? 'ok'
                                  : a.resultado === 'pendiente'
                                    ? 'aviso'
                                    : 'peligro'
                              }
                            >
                              {a.resultado}
                            </Chip>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Paginador page={d.page} total={d.total} pageSize={d.page_size} onChange={setPaginaAuditoria} />
              </>
            ) : (
              <SinResultados titulo="Aún no hay operaciones técnicas registradas en la bitácora" />
            )
          }
        </Contenido>
      )}
    </div>
  )
}

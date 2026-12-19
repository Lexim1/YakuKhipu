import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Gotita, type PoseGotita } from '../components/Gotita'
import { Accesibilidad } from '../components/PanelAccesibilidad'
import { URL_INGRESO_INSTITUCIONAL } from '../services/sesion'
import { Marca } from './Marca'
import { Ingreso } from './Ingreso'
import '../styles/inicio-publico.css'

const PASOS: { titulo: string; texto: string; pose: PoseGotita; color: string }[] = [
  { titulo: 'La EPS pide', texto: 'Solicita usar recursos para una obra.', pose: 'pensando', color: 'naranja' },
  { titulo: 'Sunass evalúa', texto: 'Revisa documentos y si la obra es viable.', pose: 'verificando', color: 'azul' },
  { titulo: 'El Consejo decide', texto: 'Se publica la resolución oficial.', pose: 'atenta', color: 'amarillo' },
  { titulo: 'La obra avanza', texto: 'La EPS reporta el avance para su comunidad.', pose: 'logrado', color: 'verde' },
]

/** Portada pública. Los retornos existentes del login conservan su pantalla de ingreso. */
export function InicioPublico() {
  const [parametros] = useSearchParams()
  return parametros.has('volver') || parametros.has('acceso') ? <Ingreso /> : <PortadaCiudadana />
}

function PortadaCiudadana() {
  const navegar = useNavigate()
  const [busqueda, setBusqueda] = useState('')
  function buscar(e: FormEvent) {
    e.preventDefault()
    navegar(`/ciudadania/decisiones${busqueda.trim() ? `?q=${encodeURIComponent(busqueda.trim())}` : ''}`)
  }
  return <div className="inicio-publico">
    <a className="saltar-contenido" href="#contenido">Saltar al contenido</a>
    <header className="inicio-publico__cabecera">
      <Marca vista="Consulta ciudadana" />
      <nav aria-label="Navegación principal">
        <Link className="inicio-publico__nav-activo" to="/ciudadania/decisiones">Decisiones</Link>
        <a href="#como-funciona">Cómo funciona</a>
        <a className="inicio-publico__login" href={URL_INGRESO_INSTITUCIONAL}>👤 Iniciar sesión</a>
        <Accesibilidad />
      </nav>
    </header>
    <main id="contenido" tabIndex={-1}>
      <section className="inicio-hero inicio-publico__ancho" aria-labelledby="inicio-titulo">
        <div className="inicio-hero__texto">
          <span className="inicio-etiqueta">💧 Sin cuentas ni trámites</span>
          <h1 id="inicio-titulo">¿En qué se invierte el <span>agua de tu ciudad?</span></h1>
          <p>Busca tu empresa de agua y mira qué se aprobó, cuánto avanza y cómo te llega.</p>
          <form className="inicio-buscador" role="search" onSubmit={buscar}>
            <label className="solo-lectores" htmlFor="inicio-busqueda">Buscar por ciudad o empresa de agua</label>
            <span aria-hidden="true">⌕</span>
            <input id="inicio-busqueda" type="search" placeholder="Ciudad o empresa de agua" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
            <button type="submit">Buscar</button>
          </form>
        </div>
        <div className="inicio-hero__yaku">
          <p className="inicio-bocadillo">¡Hola! Soy Yaku 💧<br /><small>Te ayudo a seguir el agua</small></p>
          <Gotita pose="hola" alto={330} />
        </div>
        <svg className="inicio-hero__olas" viewBox="0 0 1000 80" preserveAspectRatio="none" aria-hidden="true"><path d="M0 35 Q120 0 280 40 T600 30 T1000 45 V80 H0Z" fill="#93d9e9" /><path d="M0 55 Q160 25 350 60 T700 40 T1000 60 V80 H0Z" fill="#6dc4df" /></svg>
      </section>

      <section id="como-funciona" className="inicio-seccion inicio-publico__ancho" aria-labelledby="inicio-como">
        <h2 id="inicio-como">¿Cómo funciona YakuKhipu?</h2><p className="inicio-subtitulo">Como un khipu: cada nudo guarda un paso del trámite</p>
        <div className="inicio-khipu"><div className="inicio-cuerda" aria-hidden="true" /><ol>{PASOS.map((paso, i) => <li key={paso.titulo} className={`inicio-paso inicio-paso--${paso.color}`}><div className="inicio-hilo" aria-hidden="true">●<br />●<br />●</div><Gotita pose={paso.pose} alto={90} /><span className="inicio-numero">{i + 1}</span><h3>{paso.titulo}</h3><p>{paso.texto}</p></li>)}</ol><p className="inicio-nota">💡 En un khipu inca, cada cuerda y cada nudo guardaban un dato. Aquí, cada nudo es un paso del trámite.</p></div>
      </section>

      <section className="inicio-seccion inicio-publico__ancho" aria-labelledby="inicio-procesos"><h2 id="inicio-procesos">Los 3 trámites que seguimos</h2><div className="inicio-procesos">{[{ icono: '🏗️', titulo: 'Cambio del programa de inversiones', texto: 'Cuando la EPS cambia una obra planificada por otra.', pose: 'pensando' }, { icono: '💰', titulo: 'Uso excepcional del fondo', texto: 'Cuando la EPS usa su fondo de reserva para algo urgente.', pose: 'avatar-naranja' }, { icono: '🧾', titulo: 'Revisión periódica de tarifas', texto: 'Cuánto pagas por el agua y por qué.', pose: 'verificando' }].map((p) => <article key={p.titulo}><span className="inicio-icono">{p.icono}</span><h3>{p.titulo}</h3><p>{p.texto}</p><Gotita pose={p.pose as PoseGotita} alto={100} /></article>)}</div></section>

      <section className="inicio-yaku inicio-publico__ancho" aria-labelledby="inicio-dudas"><Gotita pose="hola" alto={160} /><div><h2 id="inicio-dudas">¿Tienes dudas? Pregúntale a Yaku</h2><p>Consulta una decisión y pregunta con sus fuentes: la resolución, la página y el párrafo.</p><div className="inicio-preguntas">{['¿Qué se decidió en mi localidad?', '¿Cuánto avanzó la obra?', '¿Qué es un fondo de reserva?'].map((q) => <Link key={q} to="/ciudadania/decisiones">{q}</Link>)}</div><Link className="inicio-cta" to="/ciudadania/decisiones">💬 Consultar decisiones y preguntar a Yaku</Link></div></section>
    </main>
    <footer className="inicio-pie"><strong>YakuKhipu · Consulta ciudadana</strong><p>Esta plataforma usa datos públicos de agua y saneamiento.</p><Link to="/ciudadania/decisiones">Consulta ciudadana</Link><span> · </span><a href={URL_INGRESO_INSTITUCIONAL}>Acceso institucional</a></footer>
  </div>
}

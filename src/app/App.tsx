import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AgenteProveedor } from '../agente/AgenteContexto'
import { RequiereSesion } from '../sesion/RequiereSesion'
import { SesionProveedor } from '../sesion/SesionProveedor'
import { Ingreso } from './Ingreso'
import { InicioPublico } from './InicioPublico'
import { LayoutInterno } from './LayoutInterno'
import { LayoutSunass, SoloPerfil } from './LayoutSunass'
import { LayoutPublico } from './LayoutPublico'
import { MENU_EPS } from './menus'
import { NoEncontrada } from './NoEncontrada'
import { Expedientes } from '../pages/sunass/Expedientes'
import { Expediente } from '../pages/sunass/Expediente'
import { Recepcion } from '../pages/sunass/Recepcion'
import { Alertas } from '../pages/sunass/Alertas'
import { TeToca } from '../pages/sunass/TeToca'
import { Dashboard } from '../pages/sunass/Dashboard'
import { FichaEps } from '../pages/sunass/FichaEps'
import { ActosDatos, EncargosDatos, ConfiguracionDatos } from '../pages/sunass/SeguimientoDatos'
import { Reportes } from '../pages/sunass/Reportes'
import { AdministracionTi } from '../pages/sunass/AdministracionTi'
import { useSesion } from '../sesion/useSesion'
import { MisTramites } from '../pages/eps/MisTramites'
import { DetalleTramite } from '../pages/eps/DetalleTramite'
import { Respuesta } from '../pages/eps/Respuesta'
import { Decisiones } from '../pages/ciudadania/Decisiones'
import { Decision } from '../pages/ciudadania/Decision'

function InicioSunass() {
  const { sesion } = useSesion()
  const destino = sesion?.rol_id === 'administracion_ti' ? 'administracion-ti' : 'expedientes'
  return <Navigate to={destino} replace />
}

export function App() {
  return (
    <BrowserRouter>
      {import.meta.env.VITE_APP_ENV === 'qa' && (
        <aside className="aviso-qa" aria-label="Entorno de pruebas">
          <strong>YakuKhipu QA</strong> — Entorno de pruebas. Usa documentos y cuentas de prueba.
        </aside>
      )}
      <SesionProveedor>
        <AgenteProveedor>
          <Routes>
            <Route index element={<InicioPublico />} />
            <Route path="ingreso" element={<Ingreso />} />

            <Route
              path="sunass"
              element={
                <RequiereSesion perfil="sunass">
                  <LayoutSunass />
                </RequiereSesion>
              }
            >
              <Route index element={<InicioSunass />} />
              <Route path="expedientes" element={<SoloPerfil ruta="expedientes"><Expedientes /></SoloPerfil>} />
              <Route path="expedientes/:id" element={<SoloPerfil ruta="expedientes"><Expediente /></SoloPerfil>} />
              <Route path="alertas" element={<SoloPerfil ruta="alertas"><Alertas /></SoloPerfil>} />
              <Route path="te-toca" element={<SoloPerfil ruta="te-toca"><TeToca /></SoloPerfil>} />
              <Route path="dashboard" element={<SoloPerfil ruta="dashboard"><Dashboard /></SoloPerfil>} />
              <Route path="ficha-eps" element={<SoloPerfil ruta="ficha-eps"><FichaEps /></SoloPerfil>} />
              <Route path="actos" element={<SoloPerfil ruta="actos"><ActosDatos /></SoloPerfil>} />
              <Route path="actos/:id" element={<SoloPerfil ruta="actos"><ActosDatos detalle /></SoloPerfil>} />
              <Route path="encargos" element={<SoloPerfil ruta="encargos"><EncargosDatos /></SoloPerfil>} />
              <Route path="reportes" element={<SoloPerfil ruta="reportes"><Reportes /></SoloPerfil>} />
              <Route path="configuracion" element={<SoloPerfil ruta="configuracion"><ConfiguracionDatos /></SoloPerfil>} />
              <Route path="administracion-ti" element={<SoloPerfil ruta="administracion-ti"><AdministracionTi /></SoloPerfil>} />
              <Route path="recepcion" element={<SoloPerfil ruta="recepcion"><Recepcion /></SoloPerfil>} />
            </Route>

            <Route
              path="eps"
              element={
                <RequiereSesion perfil="eps">
                  <LayoutInterno vista="EPS" menu={MENU_EPS} conAgente={false} />
                </RequiereSesion>
              }
            >
              <Route index element={<Navigate to="tramites" replace />} />
              <Route path="tramites" element={<MisTramites />} />
              <Route path="tramites/:id" element={<DetalleTramite />} />
              <Route path="tramites/:id/respuesta" element={<Respuesta />} />
            </Route>

            <Route path="ciudadania" element={<LayoutPublico />}>
              <Route index element={<Navigate to="decisiones" replace />} />
              <Route path="decisiones" element={<Decisiones />} />
              <Route path="decisiones/:id" element={<Decision />} />
            </Route>

            <Route path="*" element={<NoEncontrada />} />
          </Routes>
        </AgenteProveedor>
      </SesionProveedor>
    </BrowserRouter>
  )
}

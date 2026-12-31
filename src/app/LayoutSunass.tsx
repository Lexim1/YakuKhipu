import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ROLES_SUNASS, rolSunass } from '../sesion/roles'
import { useSesion } from '../sesion/useSesion'
import { LayoutInterno } from './LayoutInterno'
import { menuSunass, nombreVista, primeraVistaPermitida, rutaPermitida } from './menus'

/**
 * Vista SUNASS: el menú sale de los permisos que entrega el backend (o del rol en el modo de ejemplos)
 * y el ámbito, del perfil (Analista SRT, Coordinación DRE o Jefatura DRE).
 */
export function LayoutSunass() {
  const { sesion } = useSesion()
  const perfil = ROLES_SUNASS[rolSunass(sesion)]
  const puede = (permiso: string) => !sesion?.permisos || sesion.permisos.includes(permiso)
  return (
    <LayoutInterno
      vista={`SUNASS · ${perfil.cargo}`}
      menu={menuSunass(sesion)}
      rutaBusqueda={puede('expediente.consultar') ? '/sunass/expedientes' : undefined}
      rutaAlertas={puede('alerta.consultar') ? '/sunass/alertas' : undefined}
      ambito={{ cargo: perfil.cargo, detalle: perfil.ambito }}
      conAgente={puede('agente.consultar')}
    />
  )
}

/**
 * Pantalla que solo corresponde a ciertos perfiles. Fuera de ellos se explica por qué no se muestra;
 * el backend igual rechaza las consultas sin permiso.
 */
export function SoloPerfil({ ruta, children }: { ruta: string; children: ReactNode }) {
  const { sesion } = useSesion()
  if (rutaPermitida(sesion, ruta)) return <>{children}</>
  const rol = rolSunass(sesion)
  const perfil = ROLES_SUNASS[rol]
  const vista = nombreVista(ruta) ?? 'esta vista'
  const salida = primeraVistaPermitida(sesion)
  return (
    <div className="pagina">
      <h1>Esta vista no corresponde a tu perfil</h1>
      <div className="mensaje">
        {rol === 'sin_rol' ? (
          <p>
            No pudimos reconocer el perfil SUNASS de tu cuenta, por eso no se muestra «{vista}». Pide a Jefatura DRE que
            revise tu acceso.
          </p>
        ) : (
          <p>
            {perfil.cargo} trabaja con {perfil.ambito.charAt(0).toLowerCase() + perfil.ambito.slice(1)}. Tu cuenta no tiene permiso para ver «{vista}»; si
            lo necesitas, pídelo a Jefatura DRE.
          </p>
        )}
      </div>
      <p>
        {salida ? (
          <Link className="boton boton--primario" to={salida.ruta}>
            Ir a {salida.texto}
          </Link>
        ) : (
          <Link className="boton boton--secundario" to="/">
            Volver al inicio
          </Link>
        )}
      </p>
    </div>
  )
}

import { test, expect, type Page } from '@playwright/test'

// YK-D04: menús y bloqueos por perfil SUNASS. Un rol desconocido recibe el perfil mínimo y la pantalla de
// bloqueo nombra la vista (no la ruta técnica) y ofrece una salida.

const PERMISOS_ANALISTA = ['alerta.consultar', 'bandeja.consultar', 'expediente.consultar', 'ficha360.consultar', 'encargo.consultar']
const PERMISOS_JEFATURA = [
  ...PERMISOS_ANALISTA,
  'dashboard.consultar',
  'recepcion.gestionar',
  'acto_externo.registrar',
  'reporte.consultar',
  'configuracion.consultar',
]

function sesion(rol_id: string, permisos?: string[]) {
  return { usuario_id: 'qa-' + rol_id, nombre: 'Cuenta QA', perfil: 'sunass', rol_id, eps_id: null, eps: null, simulado: false, ...(permisos ? { permisos } : {}) }
}

async function entrar(page: Page, datos: object, ruta: string) {
  await page.route('**/api/**', (route) => {
    const camino = new URL(route.request().url()).pathname
    if (camino === '/api/sesion') return route.fulfill({ json: datos })
    return route.fulfill({ json: { items: [], total: 0 } })
  })
  await page.goto(ruta)
}

const menu = (page: Page) => page.getByRole('navigation').first()

test('Rol desconocido sin permisos: no recibe el menú de Jefatura y el bloqueo lo explica', async ({ page }) => {
  await entrar(page, sesion('rol_nuevo'), '/sunass/dashboard')
  await expect(page.getByRole('heading', { name: 'Esta vista no corresponde a tu perfil' })).toBeVisible()
  await expect(page.getByText(/No pudimos reconocer el perfil SUNASS de tu cuenta/)).toBeVisible()
  await expect(page.getByText('Jefatura DRE trabaja')).toHaveCount(0)
  await expect(menu(page).getByRole('link', { name: 'Configuración' })).toHaveCount(0)
  await expect(menu(page).getByRole('link', { name: 'Dashboard' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Volver al inicio' })).toBeVisible()
})

test('Analista: el bloqueo nombra la vista, no muestra la ruta técnica y ofrece una salida', async ({ page }, info) => {
  await entrar(page, sesion('analista_srt', PERMISOS_ANALISTA), '/sunass/dashboard')
  await expect(page.getByText(/no tiene permiso para ver «Dashboard»/)).toBeVisible()
  await expect(page.locator('code', { hasText: '/sunass/dashboard' })).toHaveCount(0)
  const salida = page.getByRole('link', { name: /^Ir a / })
  await expect(salida).toBeVisible()
  if (process.env.EVIDENCIA_DIR) await page.screenshot({ path: `${process.env.EVIDENCIA_DIR}/YK-D04_bloqueo_analista_${info.project.name}.png` })
  await salida.click()
  await expect(page).not.toHaveURL(/\/sunass\/dashboard$/)
})

test('Jefatura: ve Configuración y entra al Dashboard', async ({ page }) => {
  await entrar(page, sesion('jefatura_dre', PERMISOS_JEFATURA), '/sunass/dashboard')
  await expect(page.getByRole('heading', { name: 'Esta vista no corresponde a tu perfil' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Configuración' }).first()).toBeAttached()
})

test('Expedientes: el semáforo separa los concluidos y cuadra con «en trámite»', async ({ page }, info) => {
  const item = (id: string, situacion: string) => ({
    id, procedimiento: 'CPI', eps: 'EPS QA', tamano_eps: 'Pequeña', etapa: 'Solicitud', responsable: 'Analista QA',
    plazo: { situacion, dias_usados: 1, dias_totales: 30, etapa: 'Solicitud' }, simulado: false,
  })
  await page.route('**/api/**', (route) => {
    const camino = new URL(route.request().url()).pathname
    if (camino === '/api/sesion') return route.fulfill({ json: sesion('analista_srt', PERMISOS_ANALISTA) })
    if (camino === '/api/tramites') return route.fulfill({ json: { items: [item('QA-1', 'vencido'), item('QA-2', 'pendiente_de_validacion'), item('QA-3', 'concluido')], total: 3 } })
    return route.fulfill({ json: { items: [], total: 0 } })
  })
  await page.goto('/sunass/expedientes')
  await expect(page.getByText(/2 en trámite/)).toBeVisible()
  const dona = page.locator('.tarjeta-dona')
  await expect(dona.getByText('Concluidos')).toBeVisible()
  await expect(dona.getByText('Sin plazo validado')).toBeVisible()
  if (process.env.EVIDENCIA_DIR) await page.screenshot({ path: `${process.env.EVIDENCIA_DIR}/YK-D04_contadores_${info.project.name}.png` })
})

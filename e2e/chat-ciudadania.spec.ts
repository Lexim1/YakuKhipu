import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { FICHAS_PUBLICAS } from '../src/mocks/publico'

const decision = FICHAS_PUBLICAS[0]

/** Sirve dist y una API controlada. Devuelve las peticiones que iniciarían una conversación. */
async function preparar(page: Page, sesion: unknown) {
  const conversaciones: string[] = []
  page.on('request', (r) => {
    if (/PanelAgenteHabilitado-|\/chat(?:\?|$)/.test(r.url())) conversaciones.push(r.url())
  })
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (url.pathname.startsWith('/api/')) {
      if (url.pathname === '/api/sesion' && !sesion) return route.fulfill({ status: 401, contentType: 'application/json', body: '{"detail":"Sin sesión"}' })
      const body = url.pathname === '/api/sesion' ? sesion
        : url.pathname.endsWith(`/${decision.id}`) ? decision
        : { items: [], total: 0, page: 1, page_size: 10 }
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) })
    }
    const archivo = url.pathname.startsWith('/assets/') || url.pathname === '/logo.png' ? url.pathname.slice(1) : 'index.html'
    const tipos: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' }
    return route.fulfill({ contentType: tipos[path.extname(archivo)] ?? 'application/octet-stream', body: await readFile(path.join(process.cwd(), 'dist', archivo)) })
  })
  return conversaciones
}

test('portada: ofrece consultar decisiones públicas, sin invitar a conversar', async ({ page }, info) => {
  const conversaciones = await preparar(page, null)
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByText(/preg[uú]nta(le|r)/i)).toHaveCount(0)
  await expect(page.locator('.inicio-yaku .gotita')).toHaveCount(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.locator('.inicio-yaku').scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('portada.png') })
  await page.getByRole('link', { name: 'Consultar decisiones públicas' }).click()
  await expect(page).toHaveURL(/\/ciudadania\/decisiones$/)
  await expect(page.locator('main h1')).toBeVisible()
  expect(conversaciones).toEqual([])
})

const sunassConChat = { usuario_id: 'qa', nombre: 'QA', perfil: 'sunass', rol_id: 'jefatura_dre', eps_id: null, eps: null,
  simulado: true, asistente_habilitado: true, permisos: ['expediente.consultar', 'agente.consultar'] }

for (const [quien, sesion] of [['sin sesión', null], ['con sesión SUNASS y chat habilitado', sunassConChat]] as const) {
  for (const ruta of ['/ciudadania/decisiones', `/ciudadania/decisiones/${decision.id}`]) {
    test(`consulta ciudadana sin chat: ${ruta} ${quien}`, async ({ page }) => {
      const errores: string[] = []
      page.on('pageerror', (e) => errores.push(e.message))
      const conversaciones = await preparar(page, sesion)
      await page.goto(ruta)
      await expect(page.locator('main h1')).toBeVisible()
      if (sesion) await expect(page.getByRole('link', { name: 'Ir a mi vista' })).toBeVisible()
      await page.waitForLoadState('networkidle')
      await expect(page.locator('.boton-agente')).toHaveCount(0)
      expect(conversaciones).toEqual([])
      expect(errores).toEqual([])
    })
  }
}

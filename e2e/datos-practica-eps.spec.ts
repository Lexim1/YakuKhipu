import { test, expect, type Page } from '@playwright/test'
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'

// Material ficticio de práctica. Se sirve dist con respuestas controladas, simuladas y operativas.
const sesion = { usuario_id: 'qa', nombre: 'Cuenta QA', perfil: 'eps', rol_id: 'eps', eps_id: 'eps-ficticia',
  eps: 'EPS Ficticia S.A.', simulado: false, permisos: ['expediente.consultar'] }
const ficha = (id: string, simulado: boolean) => ({ id, eps: 'EPS Ficticia S.A.', procedimiento: 'CPI', titulo: `Trámite ${id}`,
  simulado, version: 1, estado: 'requiere_respuesta', estado_texto: 'Requiere respuesta', resumen: 'Sunass necesita información.',
  aviso: null, documentos: [], seguimiento: [], respuesta_informada: null,
  siguiente_accion: { tipo: 'informar_presentacion', etiqueta: 'Respuesta', titulo: 'Responde el Oficio Z', texto: 'Preparar respuesta',
    instrucciones: 'Presenta el sustento.', canal: 'Mesa de Partes', fecha_limite: null, fecha_texto: null, fecha_detalle: null,
    dias_restantes: null, fuente_documento_id: null, requisitos: [] } })
const SIMULADA = ficha('PRUEBA-SIM', true)
const OPERATIVA = ficha('PRUEBA-OPE', false)

async function preparar(page: Page, fichas: ReturnType<typeof ficha>[] | null) {
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (url.pathname === '/api/sesion') return json(sesion)
    if (url.pathname.startsWith('/api/')) {
      if (!fichas) return json({ detail: 'Falla de prueba' }, 500)
      if (url.pathname === '/api/eps/tramites') {
        return json({ total: fichas.length, items: fichas.map((f) => ({ id: f.id, eps: f.eps, procedimiento: f.procedimiento,
          titulo: f.titulo, estado: f.estado, estado_texto: f.estado_texto, detalle: 'prueba', simulado: f.simulado,
          pendiente: null, respuesta: null })) })
      }
      const f = fichas.find((x) => url.pathname.endsWith(x.id))
      return f ? json(f) : json({ detail: 'No existe' }, 404)
    }
    const archivo = url.pathname.startsWith('/assets/') || url.pathname === '/logo.png' ? url.pathname.slice(1) : 'index.html'
    const tipos: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' }
    return route.fulfill({ contentType: tipos[path.extname(archivo)] ?? 'application/octet-stream', body: await readFile(path.join(process.cwd(), 'dist', archivo)) })
  })
}

const sinDesborde = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)

test('lista con trámites simulados y operativos: solo se marca el simulado', async ({ page }, info) => {
  await preparar(page, [SIMULADA, OPERATIVA])
  await page.goto('/eps/tramites')
  const filas = page.locator('.eps-fila')
  await expect(filas.filter({ hasText: SIMULADA.id })).toContainText('Simulado')
  await expect(filas.filter({ hasText: OPERATIVA.id })).toBeVisible()
  await expect(filas.filter({ hasText: OPERATIVA.id })).not.toContainText('Simulado')
  await expect(page.locator('.aviso-simulado')).toContainText('Los trámites marcados como «Simulado» son ejemplos de práctica.')
  await expect(page.getByText(/Tacna/)).toHaveCount(0)
  expect(await sinDesborde(page)).toBe(true)
  await page.screenshot({ path: info.outputPath('lista.png'), fullPage: true })
})

for (const f of [SIMULADA, OPERATIVA]) {
  test(`detalle y respuesta: ${f.simulado ? 'simulado se identifica arriba y al final' : 'operativo no lleva rótulos de ejemplo'}`, async ({ page }, info) => {
    await preparar(page, [f])
    for (const [nombre, ruta] of [['detalle', ''], ['respuesta', '/respuesta']]) {
      await page.goto(`/eps/tramites/${f.id}${ruta}`)
      await expect(page.locator('main h1')).toBeVisible()
      await expect(page.locator('main').getByText('Simulado', { exact: true })).toHaveCount(f.simulado ? 1 : 0)
      await expect(page.locator('.aviso-simulado')).toHaveCount(f.simulado ? 1 : 0)
      if (f.simulado) await expect(page.locator('main').getByText('Simulado', { exact: true })).toBeInViewport()
      expect(await sinDesborde(page)).toBe(true)
      await page.screenshot({ path: info.outputPath(`${nombre}.png`), fullPage: true })
    }
    await page.getByRole('button', { name: /Ya presenté/ }).click()
    await expect(page.getByLabel('Documento con que respondiste')).toHaveAttribute('placeholder', 'Ej. Oficio 123')
  })
}

test('si la API falla, no aparece ningún trámite de ejemplo', async ({ page }) => {
  await preparar(page, null)
  await page.goto('/eps/tramites')
  await expect(page.locator('main').getByRole('alert')).toBeVisible()
  await expect(page.locator('.eps-fila')).toHaveCount(0)
})

test('la compilación publicada no incluye los ejemplos de la vista EPS', async () => {
  const carpeta = path.join(process.cwd(), 'dist', 'assets')
  const js = (await Promise.all((await readdir(carpeta)).filter((a) => a.endsWith('.js')).map((a) => readFile(path.join(carpeta, a), 'utf8')))).join('\n')
  expect(js.includes('/api/eps/tramites')).toBe(true)
  // Expedientes que solo existen en src/mocks/eps.ts.
  for (const id of ['CPI-2026-0011', 'RP-2026-0004', 'RP-2025-0009']) expect(js.includes(id), id).toBe(false)
})

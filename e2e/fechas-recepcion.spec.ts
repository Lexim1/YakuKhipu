import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

test.use({ timezoneId: 'UTC' })

test('recepción sugiere hoy en Perú, conserva fechas editadas y advierte EPS sin usuarios', async ({ page }) => {
  // UTC ya cambió de día; en Perú aún es 16. El navegador usa otra zona horaria.
  await page.clock.setFixedTime(new Date('2026-12-17T02:30:00Z'))
  const envios: { ruta: string; cuerpo: string }[] = []
  const documento = { id: 'doc-qa', titulo: 'Solicitud UFI de prueba', eps_id: 'eps-sin-cuenta',
    fecha_documento: '2026-12-15', referencia: 'QA-001',
    procesamiento_pdf: { estado: 'listo', paginas: 1 }, propuesta: null }
  await page.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (url.pathname.startsWith('/api/') || url.pathname === '/health') {
      let body: unknown = { items: [], total: 0 }
      if (route.request().method() === 'POST') envios.push({ ruta: url.pathname, cuerpo: route.request().postData() ?? '' })
      if (url.pathname === '/api/sesion') body = { usuario_id: 'qa', nombre: 'Jefatura DRE', perfil: 'sunass', rol_id: 'jefatura_dre',
        eps_id: null, eps: null, simulado: true, permisos: ['expediente.consultar', 'recepcion.gestionar'] }
      else if (url.pathname === '/health') body = { carga_pdf: 'habilitada', asistente: 'deshabilitado' }
      else if (url.pathname === '/api/recepcion/catalogos') body = { empresas: [
        { id: 'eps-sin-cuenta', nombre: 'EPS sin cuenta', usuarios_activos: 0 },
        { id: 'eps-con-cuenta', nombre: 'EPS con cuenta', usuarios_activos: 1 },
      ], analistas: [] }
      else if (url.pathname === '/api/recepcion') body = { items: [documento], total: 1 }
      else if (url.pathname === '/api/recepcion/pdf') body = { id: documento.id }
      else if (url.pathname === '/api/recepcion/expedientes') body = { tramite_id: 'UFI-QA-001' }
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) })
    }
    // Todo el tráfico se resuelve localmente, incluidas las escrituras simuladas.
    const archivo = url.pathname.startsWith('/assets/') || url.pathname === '/logo.png' ? url.pathname.slice(1) : 'index.html'
    const tipos: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' }
    await route.fulfill({ contentType: tipos[path.extname(archivo)] ?? 'application/octet-stream', body: await readFile(path.join(process.cwd(), 'dist', archivo)) })
  })
  await page.goto('/sunass/recepcion')
  await page.getByRole('button', { name: 'Cargar PDF recibido', exact: true }).click()
  const fechaDocumento = page.locator('input[name="fecha_documento"]')
  await expect(fechaDocumento).toHaveValue('2026-12-16')
  await fechaDocumento.fill('2026-12-15')
  await page.getByLabel('Título', { exact: true }).fill('Solicitud UFI QA')
  await page.getByLabel('Referencia o hoja de trámite').fill('QA-001')
  await page.locator('select[name="eps_id"]').selectOption('eps-sin-cuenta')
  await expect(page.getByText(/Esta EPS no tiene usuarios activos registrados/)).toBeVisible()
  await expect(fechaDocumento).toHaveValue('2026-12-15')
  await page.locator('select[name="eps_id"]').selectOption('eps-con-cuenta')
  await expect(page.getByText(/Esta EPS no tiene usuarios activos registrados/)).toHaveCount(0)
  await page.locator('input[type="file"]').setInputFiles({ name: 'prueba.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%%EOF') })
  await page.getByRole('button', { name: 'Cargar PDF', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Cargar PDF recibido', exact: true })).toBeVisible()
  expect(envios.find(e => e.ruta.endsWith('/pdf'))?.cuerpo).toContain('2026-12-15')
  await page.getByRole('button', { name: 'Incorporar documento', exact: true }).first().click()
  const dialogo = page.getByRole('dialog', { name: 'Incorporar documento', exact: true })
  await dialogo.getByRole('combobox', { name: 'Destino', exact: true }).selectOption('nuevo')
  const fechaIngreso = dialogo.locator('input[type="date"]')
  await expect(fechaIngreso).toHaveValue('2026-12-16')
  await fechaIngreso.fill('2026-12-14')
  await expect(dialogo.getByRole('combobox', { name: 'Tipo de procedimiento', exact: true })).toHaveValue('')
  await expect(dialogo.getByText(/no es una etapa adicional/)).toBeVisible()
  await dialogo.getByRole('combobox', { name: 'Tipo de procedimiento', exact: true }).selectOption('UFI')
  await expect(fechaIngreso).toHaveValue('2026-12-14')
  await dialogo.getByRole('button', { name: 'Registrar solicitud', exact: true }).click()
  await expect(dialogo).toHaveCount(0)
  expect(JSON.parse(envios.find(e => e.ruta.endsWith('/expedientes'))!.cuerpo)).toMatchObject({ fecha_ingreso: '2026-12-14', procedimiento: 'UFI', documento_id: 'doc-qa' })
})

test('YK-D03: con el formulario abierto pasada la medianoche, la fecha sugerida pasa al día nuevo', async ({ page }) => {
  // 23:58 en Lima del 16 de diciembre.
  await page.clock.install({ time: new Date('2026-12-17T04:58:00Z') })
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (!url.pathname.startsWith('/api/') && url.pathname !== '/health') return route.continue()
    let body: unknown = { items: [], total: 0 }
    if (url.pathname === '/api/sesion') body = { usuario_id: 'qa', nombre: 'Coordinación DRE', perfil: 'sunass', rol_id: 'coordinacion_dre', eps_id: null, eps: null, simulado: true, permisos: ['expediente.consultar', 'recepcion.gestionar'] }
    else if (url.pathname === '/health') body = { carga_pdf: 'habilitada', asistente: 'deshabilitado' }
    else if (url.pathname === '/api/recepcion/catalogos') body = { empresas: [{ id: 'eps-qa', nombre: 'EPS QA', usuarios_activos: 1 }], analistas: [] }
    return route.fulfill({ json: body })
  })
  await page.goto('/sunass/recepcion')
  await page.getByRole('button', { name: /Cargar PDF recibido/ }).click()
  const fecha = page.locator('input[name="fecha_documento"]')
  await expect(fecha).toHaveValue('2026-12-16')
  // Pasan 3 minutos: ya es 17 de diciembre en Lima.
  await page.clock.runFor(3 * 60_000)
  await expect(fecha).toHaveValue('2026-12-17')
  // Si la persona eligió otra fecha, se respeta aunque cambie el día.
  await fecha.fill('2026-12-10')
  await page.clock.runFor(24 * 60 * 60_000)
  await expect(fecha).toHaveValue('2026-12-10')
})

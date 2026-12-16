import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

for (const final of ['listo', 'fallido'] as const) {
  test(`PDF pendiente → procesando → ${final}: colores y actualización sin perder el formulario`, async ({ page }, info) => {
    await page.clock.install({ time: new Date('2026-12-16T15:00:00Z') })
    let estado: string = 'pendiente'
    let consultas = 0
    let sinConexion = false
    const recibido = (id: string, titulo: string, estado: string) => ({ id, titulo, eps_id: 'eps-qa',
      fecha_documento: '2026-12-15', referencia: id,
      procesamiento_pdf: { estado, paginas: estado === 'listo' ? 1 : null, error: estado === 'fallido' ? 'PDF de prueba ilegible' : null } })
    await page.route('**/*', async route => {
      const url = new URL(route.request().url())
      if (url.pathname.startsWith('/api/') || url.pathname === '/health') {
        let body: unknown = { items: [], total: 0 }
        if (url.pathname === '/api/sesion') body = { usuario_id: 'qa', nombre: 'Jefatura DRE', perfil: 'sunass', rol_id: 'jefatura_dre',
          eps_id: null, eps: null, simulado: true, permisos: ['expediente.consultar', 'recepcion.gestionar'] }
        else if (url.pathname === '/health') body = { carga_pdf: 'habilitada', asistente: 'deshabilitado' }
        else if (url.pathname === '/api/recepcion/catalogos') body = { empresas: [{ id: 'eps-qa', nombre: 'EPS QA', usuarios_activos: 1 }], analistas: [] }
        else if (url.pathname === '/api/recepcion') {
          consultas++
          if (sinConexion) return route.abort('failed')
          body = { items: [recibido('en-curso', 'PDF en seguimiento', estado), recibido('listo', 'Otro PDF listo', 'listo')], total: 2 }
        }
        return route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) })
      }
      const archivo = url.pathname.startsWith('/assets/') || url.pathname === '/logo.png' ? url.pathname.slice(1) : 'index.html'
      const tipos: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' }
      await route.fulfill({ contentType: tipos[path.extname(archivo)] ?? 'application/octet-stream', body: await readFile(path.join(process.cwd(), 'dist', archivo)) })
    })
    await page.goto('/sunass/recepcion')
    const documento = page.getByRole('article', { name: 'PDF en seguimiento', exact: true })
    const pasos = documento.getByRole('list', { name: 'Estado del documento' }).getByRole('listitem')
    await expect(pasos.nth(0)).toHaveText('📥Recibido')
    await expect(pasos.nth(1)).toHaveText('🔎Leído por Yaku')
    await expect(pasos.nth(2)).toHaveText('🔗Listo para vincular')
    await expect(pasos.nth(0)).toHaveAttribute('data-estado', 'hecho')
    await expect(pasos.nth(1)).toHaveAttribute('data-estado', 'pendiente')
    await expect(pasos.nth(2)).toHaveAttribute('data-estado', 'pendiente')
    await expect(pasos.nth(0)).toHaveCSS('background-color', 'rgb(214, 245, 232)')
    await expect(documento.getByRole('button', { name: 'Vincular o registrar expediente' })).toHaveCount(0)

    // El formulario de otro documento debe conservarse durante la actualización de la bandeja.
    await page.getByRole('article', { name: 'Otro PDF listo' }).getByRole('button', { name: 'Vincular o registrar expediente' }).click()
    const dialogo = page.getByRole('dialog', { name: 'Incorporar documento', exact: true })
    await dialogo.getByRole('combobox', { name: 'Destino', exact: true }).selectOption('nuevo')
    await dialogo.locator('input[type="date"]').fill('2026-12-14')

    estado = 'procesando'
    await page.clock.runFor(5_000)
    await expect(pasos.nth(1)).toHaveAttribute('data-estado', 'actual')
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await expect(pasos.nth(1)).toHaveCSS('animation-name', 'pulso-suave')
    await expect(pasos.nth(1)).toHaveCSS('background-color', 'rgb(200, 241, 105)')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(pasos.nth(1)).toHaveCSS('animation-name', 'none')
    await expect(dialogo.locator('input[type="date"]')).toHaveValue('2026-12-14')

    sinConexion = true
    await page.clock.runFor(5_000)
    await expect(page.getByText(/No se pudo actualizar el estado del PDF/)).toHaveCount(1)
    await expect(pasos.nth(1)).toHaveAttribute('data-estado', 'actual')
    await expect(dialogo.locator('input[type="date"]')).toHaveValue('2026-12-14')

    sinConexion = false
    estado = final
    await page.clock.runFor(5_000)
    await expect(pasos.nth(1)).toHaveAttribute('data-estado', final === 'listo' ? 'hecho' : 'error')
    await expect(pasos.nth(2)).toHaveAttribute('data-estado', final === 'listo' ? 'hecho' : 'pendiente')
    await expect(pasos.nth(1)).toHaveText('🔎Leído por Yaku')
    await expect(pasos.nth(1)).toHaveCSS('background-color', final === 'listo' ? 'rgb(214, 245, 232)' : 'rgb(254, 226, 226)')
    await expect(page.getByText(/No se pudo actualizar el estado del PDF/)).toHaveCount(0)
    await expect(dialogo.locator('input[type="date"]')).toHaveValue('2026-12-14')
    await dialogo.getByRole('button', { name: 'Cancelar', exact: true }).click()
    if (final === 'listo') await expect(documento.getByRole('button', { name: 'Vincular o registrar expediente' })).toBeVisible()
    else await expect(documento.getByText('PDF de prueba ilegible', { exact: true })).toBeVisible()
    const total = consultas
    await page.clock.runFor(15_000)
    expect(consultas).toBe(total) // No se sigue consultando después de finalizar o fallar.
    await page.screenshot({ path: `test-results/avance-pdf-${final}-${info.project.name}.png`, animations: 'disabled', fullPage: true })
  })
}

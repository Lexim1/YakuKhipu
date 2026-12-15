import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { expedienteDeEjemplo } from '../src/mocks/tramites'

for (const perfil of ['sunass', 'eps', 'publico'] as const) {
  test(`chat retirado: ${perfil} conserva su vista sin cargar la conversación`, async ({ page }) => {
    const errores: string[] = []
    const conversaciones: string[] = []
    page.on('pageerror', e => errores.push(e.message))
    page.on('request', r => {
      if (/PanelAgenteHabilitado-|\/chat(?:\?|$)/.test(r.url())) conversaciones.push(r.url())
    })
    await page.route('**/*', async route => {
      const url = new URL(route.request().url())
      if (url.pathname.startsWith('/api/')) {
        let body: unknown = { items: [], total: 0 }
        if (url.pathname === '/api/sesion') {
          if (perfil === 'publico') return route.fulfill({ status: 401, contentType: 'application/json', body: '{"detail":"Sin sesión"}' })
          body = { usuario_id: 'qa', nombre: 'QA', perfil, rol_id: perfil === 'sunass' ? 'jefatura_dre' : 'eps',
            eps_id: perfil === 'eps' ? 'eps-qa' : null, eps: 'EPS QA', simulado: true,
            // Incluso una capacidad errónea para EPS no debe mostrar el chat.
            asistente_habilitado: perfil === 'eps', permisos: ['expediente.consultar', 'agente.consultar'] }
        } else if (url.pathname === '/api/tramites/CPI-2026-0007') body = { ...expedienteDeEjemplo('CPI-2026-0007')!, version: 1, documentos: [] }
        return route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) })
      }
      const archivo = url.pathname.startsWith('/assets/') || url.pathname === '/logo.png' ? url.pathname.slice(1) : 'index.html'
      const tipos: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' }
      return route.fulfill({ contentType: tipos[path.extname(archivo)] ?? 'application/octet-stream', body: await readFile(path.join(process.cwd(), 'dist', archivo)) })
    })
    const destino = perfil === 'sunass' ? '/sunass/expedientes/CPI-2026-0007' : perfil === 'eps' ? '/eps/tramites' : '/ciudadania/decisiones'
    await page.goto(destino)
    await expect(page.locator('main h1')).toBeVisible()
    await expect(page.locator('.boton-agente')).toHaveCount(0)
    await expect(page.getByRole('button', { name: /Preguntar a Yaku|Preguntar al agente/ })).toHaveCount(0)
    expect(conversaciones).toEqual([])
    expect(errores).toEqual([])
  })
}

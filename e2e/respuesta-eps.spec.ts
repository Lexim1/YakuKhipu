import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

// Material ficticio de práctica. Se sirve dist con una API controlada que cambia de estado al informar.
const ID = 'CPI-PRUEBA-1'
const sesion = { usuario_id: 'qa', nombre: 'Cuenta QA', perfil: 'eps', rol_id: 'eps', eps_id: 'eps-ficticia',
  eps: 'EPS Ficticia S.A.', simulado: true, permisos: ['expediente.consultar'] }
const comun = { id: ID, eps: 'EPS Ficticia S.A.', procedimiento: 'CPI', titulo: 'Trámite ficticio', simulado: true }
const accion = { tipo: 'informar_presentacion', etiqueta: 'Respuesta', titulo: 'Responde el Oficio Z', texto: 'Preparar respuesta',
  instrucciones: null, canal: 'Mesa de Partes', fecha_limite: null, fecha_texto: 'Por validar', fecha_detalle: 'Plazo por validar',
  dias_restantes: null, fuente_documento_id: null, requisitos: [{ id: 'r1', texto: 'Sustento', preparado: false }] }
const pendiente = { ...comun, version: 1, estado: 'requiere_respuesta', estado_texto: 'Necesitamos tu respuesta',
  resumen: 'Sunass necesita información adicional.', siguiente_accion: accion, aviso: null, documentos: [],
  seguimiento: [], respuesta_informada: null }
const alDia = { ...pendiente, estado: 'en_evaluacion', estado_texto: 'En evaluación', resumen: 'En evaluación.', siguiente_accion: null }
const respuesta = { documento: 'Oficio de prueba 9', fecha_texto: '20 dic', canal: 'Mesa de Partes', cargo: null }

async function preparar(page: Page, inicial: object, estadoPost = 200) {
  let ficha: any = inicial
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (url.pathname === '/api/sesion') return json(sesion)
    if (url.pathname === '/api/eps/tramites') {
      const r = ficha.respuesta_informada
      return json({ total: 1, items: [{ ...comun, estado: ficha.estado, estado_texto: ficha.estado_texto, detalle: 'prueba',
        pendiente: ficha.siguiente_accion && { titulo: accion.titulo, fecha_texto: accion.fecha_texto,
          fecha_detalle: accion.fecha_detalle, dias_restantes: null, listos: 0, total: 1 },
        respuesta: r && !r.verificada ? { documento: r.documento, fecha_texto: r.fecha_texto } : null }] })
    }
    if (url.pathname.startsWith('/api/')) {
      if (route.request().method() === 'POST') {
        if (estadoPost !== 200) return json({ detail: 'El trámite cambió. Actualiza antes de informar la respuesta.' }, estadoPost)
        ficha = { ...alDia, version: 2, respuesta_informada: { ...respuesta, verificada: false } }
      }
      return json(ficha)
    }
    const archivo = url.pathname.startsWith('/assets/') || url.pathname === '/logo.png' ? url.pathname.slice(1) : 'index.html'
    const tipos: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' }
    return route.fulfill({ contentType: tipos[path.extname(archivo)] ?? 'application/octet-stream', body: await readFile(path.join(process.cwd(), 'dist', archivo)) })
  })
}

async function informar(page: Page) {
  await page.getByRole('button', { name: /Ya presenté/ }).click()
  const dialogo = page.getByRole('dialog')
  await dialogo.getByLabel('Documento con que respondiste').fill(respuesta.documento)
  await dialogo.getByRole('checkbox').check()
  await dialogo.getByRole('button', { name: 'Informar presentación' }).click()
  return dialogo
}

const sinDesborde = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)

test('informar la respuesta: menú, detalle y lista coinciden, y queda por verificar', async ({ page }, info) => {
  await preparar(page, pendiente)
  await page.goto(`/eps/tramites/${ID}/respuesta`)
  const menu = page.locator('aside')
  await expect(menu).toContainText('Antes de responder')
  await expect(page.getByText('Sunass emitió el oficio')).toBeVisible()
  await page.screenshot({ path: info.outputPath('1-preparar.png'), fullPage: true })

  const dialogo = await informar(page)
  await expect(dialogo.getByText(/Sunass\s+debe verificar su incorporación/)).toBeVisible()
  await expect(menu).not.toContainText('Antes de responder')
  await expect(menu).not.toContainText('pendientes')

  await dialogo.getByRole('button', { name: 'Ver seguimiento' }).click()
  await expect(page.locator('main').getByText('Pendiente de verificación por Sunass')).toBeVisible()
  await page.screenshot({ path: info.outputPath('2-detalle.png'), fullPage: true })

  await page.locator('main').getByRole('link', { name: 'Mis trámites' }).click()
  const franja = page.getByRole('region', { name: 'Respuesta informada' })
  await expect(franja).toContainText('presentado el 20 dic')
  await expect(franja.getByText('Pendiente de verificación por Sunass')).toBeVisible()
  expect(await sinDesborde(page)).toBe(true)
  await page.screenshot({ path: info.outputPath('3-lista.png'), fullPage: true })
})

test('si el servidor rechaza el aviso, la tarea sigue pendiente', async ({ page }) => {
  await preparar(page, pendiente, 409)
  await page.goto(`/eps/tramites/${ID}/respuesta`)
  const dialogo = await informar(page)
  await expect(dialogo.getByRole('alert')).toContainText('El trámite cambió')
  await expect(page.locator('aside')).toContainText('Antes de responder')
})

for (const [verificada, visible, oculto] of [
  [true, 'Sunass la incorporó al expediente', 'Pendiente de verificación por Sunass'],
  [false, 'Pendiente de verificación por Sunass', 'Sunass la incorporó al expediente'],
] as const) {
  test(`detalle y respuesta coinciden con verificada=${verificada}`, async ({ page }, info) => {
    await preparar(page, { ...alDia, respuesta_informada: { ...respuesta, verificada } })
    for (const ruta of ['', '/respuesta']) {
      await page.goto(`/eps/tramites/${ID}${ruta}`)
      await expect(page.locator('main').getByText(visible)).toBeVisible()
      await expect(page.locator('main').getByText(oculto)).toHaveCount(0)
    }
    await page.screenshot({ path: info.outputPath('respuesta.png'), fullPage: true })
  })
}

test('sin tareas: no promete avisos por otro medio', async ({ page }) => {
  await preparar(page, alDia)
  await page.goto(`/eps/tramites/${ID}`)
  await expect(page.getByText('Lo que Sunass necesite de tu EPS aparecerá aquí.')).toBeVisible()
  await expect(page.getByText(/Te avisaremos/)).toHaveCount(0)
})

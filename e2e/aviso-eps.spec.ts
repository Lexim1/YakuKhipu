import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

// Material ficticio de práctica. Se sirve dist con respuestas controladas; ninguna petición sale a un servidor.
const ID = 'PRUEBA-AVISO'
const RUTA = `/eps/tramites/${ID}/respuesta`
const base = { usuario_id: 'cuenta-a', nombre: 'Cuenta QA', perfil: 'eps', rol_id: 'eps', eps_id: 'eps-ficticia',
  eps: 'EPS Ficticia S.A.', simulado: true, permisos: ['expediente.consultar'] }
const ficha = { id: ID, eps: base.eps, procedimiento: 'CPI', titulo: 'Trámite de práctica', simulado: true, version: 1,
  estado: 'requiere_respuesta', estado_texto: 'Requiere respuesta', resumen: 'Sunass necesita información.',
  aviso: null, documentos: [], seguimiento: [], respuesta_informada: null as object | null,
  siguiente_accion: { tipo: 'informar_presentacion', etiqueta: 'Respuesta', titulo: 'Responde el Oficio Z', texto: 'Preparar respuesta',
    instrucciones: 'Presenta el sustento.', canal: 'Mesa de Partes', fecha_limite: null, fecha_texto: null, fecha_detalle: null,
    dias_restantes: null, fuente_documento_id: null, requisitos: [] } as object | null }

interface Servidor { envio: number; usuario: string; tarea: string; envios: { cuerpo: any; clave: string }[] }

async function preparar(page: Page, envio = 200): Promise<Servidor> {
  const servidor: Servidor = { envio, usuario: base.usuario_id, tarea: 'Responde el Oficio Z', envios: [] }
  await page.route('**/*', async (route) => {
    const peticion = route.request()
    const url = new URL(peticion.url())
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (url.pathname === '/api/sesion') return peticion.method() === 'DELETE' ? route.fulfill({ status: 204 }) : json({ ...base, usuario_id: servidor.usuario })
    if (url.pathname === '/api/eps/tramites') return json({ total: 0, items: [] })
    if (url.pathname.startsWith('/api/eps/')) {
      const actual = { ...ficha, siguiente_accion: { ...ficha.siguiente_accion, titulo: servidor.tarea } }
      if (peticion.method() !== 'POST') return json(actual)
      servidor.envios.push({ cuerpo: peticion.postDataJSON(), clave: peticion.headers()['idempotency-key'] })
      if (servidor.envio !== 200) return json({ detail: 'Detalle interno de prueba' }, servidor.envio)
      return json({ ...ficha, siguiente_accion: null, respuesta_informada: { documento: 'Oficio 77', fecha_texto: '20 dic', canal: 'Mesa de Partes', cargo: null, verificada: false } })
    }
    if (url.pathname.startsWith('/api/')) return json({}, 404)
    const archivo = url.pathname.startsWith('/assets/') || url.pathname === '/logo.png' ? url.pathname.slice(1) : 'index.html'
    const tipos: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' }
    return route.fulfill({ contentType: tipos[path.extname(archivo)] ?? 'application/octet-stream', body: await readFile(path.join(process.cwd(), 'dist', archivo)) })
  })
  return servidor
}

const campo = (page: Page) => ({
  documento: page.getByLabel('Documento con que respondiste'),
  fecha: page.getByLabel('Fecha de presentación'),
  cargo: page.getByLabel(/N.° de cargo/),
  confirmado: page.getByLabel(/Ya presenté la/),
  enviar: page.getByRole('button', { name: 'Informar presentación' }),
})
const RECUPERADO = /Recuperamos lo que escribiste/

async function llenarYEnviar(page: Page) {
  await page.goto(RUTA)
  await page.getByRole('button', { name: /Ya presenté/ }).click()
  const c = campo(page)
  await c.documento.fill('Oficio 77')
  await c.fecha.fill('2026-01-15')
  await c.cargo.fill('C-001')
  await c.confirmado.check()
  await c.enviar.click()
}

async function vencerSesionAlEnviar(page: Page) {
  const servidor = await preparar(page, 401)
  await llenarYEnviar(page)
  await page.waitForURL((url) => url.pathname === '/' && url.searchParams.get('volver') === RUTA)
  servidor.envio = 200
  return servidor
}

test('sesión vencida al enviar: al volver recupera lo escrito y pide confirmar de nuevo', async ({ page }) => {
  const servidor = await vencerSesionAlEnviar(page)
  await page.goto(RUTA)
  const c = campo(page)
  await expect(page.getByText(RECUPERADO)).toBeVisible()
  await expect(c.documento).toHaveValue('Oficio 77')
  await expect(c.fecha).toHaveValue('2026-01-15')
  await expect(c.cargo).toHaveValue('C-001')
  await expect(c.confirmado).not.toBeChecked()
  expect(servidor.envios).toHaveLength(1)

  await c.confirmado.check()
  await c.enviar.click()
  await expect(page.getByRole('heading', { name: 'Respuesta informada' })).toBeVisible()
  expect(servidor.envios).toHaveLength(2)
  expect(servidor.envios[1].cuerpo).toMatchObject({ referencia_presentada: 'Oficio 77', fecha_presentacion: '2026-01-15', cargo: 'C-001' })
  expect(await page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.includes('borrador')))).toEqual([])
})

test('otra cuenta en la misma pestaña no ve el borrador', async ({ page }) => {
  const servidor = await vencerSesionAlEnviar(page)
  servidor.usuario = 'cuenta-b'
  await page.goto(RUTA)
  await expect(page.getByRole('button', { name: /Ya presenté/ })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('button', { name: /Ya presenté/ }).click()
  await expect(campo(page).documento).toHaveValue('')
})

test('si Sunass pide otra cosa, el borrador anterior no se usa', async ({ page }) => {
  const servidor = await vencerSesionAlEnviar(page)
  servidor.tarea = 'Responde el Oficio Y'
  await page.goto(RUTA)
  await page.getByRole('button', { name: /Ya presenté/ }).click()
  await expect(campo(page).documento).toHaveValue('')
  await expect(page.getByText(RECUPERADO)).toHaveCount(0)
})

test('al cerrar sesión no queda ningún borrador guardado', async ({ page }) => {
  await vencerSesionAlEnviar(page)
  const guardados = () => page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.includes('borrador')).length)
  expect(await guardados()).toBe(1)
  await page.goto('/eps/tramites')
  await page.locator('summary').first().click()
  await page.getByRole('button', { name: 'Cerrar sesión' }).click()
  await page.waitForURL((url) => url.pathname === '/')
  await expect.poll(guardados).toBe(0)
})

test('cancelar descarta lo recuperado', async ({ page }) => {
  await vencerSesionAlEnviar(page)
  await page.goto(RUTA)
  await page.getByRole('button', { name: 'Cancelar' }).click()
  await page.getByRole('button', { name: /Ya presenté/ }).click()
  await expect(campo(page).documento).toHaveValue('')
  await expect(page.getByText(RECUPERADO)).toHaveCount(0)
})

test('sin permiso para enviar: lo explica y conserva lo escrito', async ({ page }) => {
  await preparar(page, 403)
  await llenarYEnviar(page)
  await expect(page.getByRole('dialog').getByRole('alert')).toHaveText('No tienes permiso para enviar este aviso.')
  await expect(campo(page).documento).toHaveValue('Oficio 77')
})

test('datos incompletos: marca cada campo, lleva el foco y no envía', async ({ page }) => {
  const servidor = await preparar(page)
  await page.goto(RUTA)
  await page.getByRole('button', { name: /Ya presenté/ }).click()
  const c = campo(page)
  for (const [control, mensaje, corregir] of [
    [c.documento, 'Escribe el número del documento con que respondiste.', () => c.documento.fill('Oficio 77')],
    [c.fecha, 'La fecha de presentación no puede ser posterior a hoy.', () => c.fecha.fill('2026-01-15')],
    [c.confirmado, 'Confirma que ya presentaste la respuesta por Mesa de Partes.', () => c.confirmado.check()],
  ] as const) {
    if (control === c.fecha) await c.fecha.fill('2099-01-01')
    await c.enviar.click()
    await expect(control).toBeFocused()
    await expect(control).toHaveAttribute('aria-invalid', 'true')
    await expect(control).toHaveAccessibleDescription(mensaje)
    await corregir()
    await expect(page.getByRole('dialog').getByRole('alert')).toHaveCount(0)
    await expect(control).not.toHaveAttribute('aria-invalid', 'true')
  }
  expect(servidor.envios).toHaveLength(0)
  await c.enviar.click()
  await expect(page.getByRole('heading', { name: 'Respuesta informada' })).toBeVisible()
})

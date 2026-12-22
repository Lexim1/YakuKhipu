import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

// Material ficticio de práctica. Se sirve dist con respuestas controladas; ninguna petición sale a un servidor.
const PROPIO = 'PRUEBA-PROPIO'
const AJENO = 'PRUEBA-AJENO'
const OFICIO = 'Responde el Oficio Z'
const SIN_PERMISO = 'No tienes permiso para ver esta información.'
const NO_ENCONTRADO = 'No encontramos lo que buscas o no tienes acceso.'

const sesion = { usuario_id: 'qa', nombre: 'Cuenta QA', perfil: 'eps', rol_id: 'eps', eps_id: 'eps-ficticia',
  eps: 'EPS Ficticia S.A.', simulado: false, permisos: ['expediente.consultar'] }
const ficha = { id: PROPIO, eps: 'EPS Ficticia S.A.', procedimiento: 'CPI', titulo: 'Trámite de práctica', simulado: true, version: 1,
  estado: 'requiere_respuesta', estado_texto: 'Requiere respuesta', resumen: 'Sunass necesita información.',
  aviso: null, documentos: [], seguimiento: [], respuesta_informada: null,
  siguiente_accion: { tipo: 'informar_presentacion', etiqueta: 'Respuesta', titulo: OFICIO, texto: 'Preparar respuesta',
    instrucciones: 'Presenta el sustento.', canal: 'Mesa de Partes', fecha_limite: null, fecha_texto: null, fecha_detalle: null,
    dias_restantes: null, fuente_documento_id: null, requisitos: [] } }
const resumen = { id: PROPIO, eps: ficha.eps, procedimiento: 'CPI', titulo: ficha.titulo, estado: ficha.estado,
  estado_texto: ficha.estado_texto, detalle: 'prueba', simulado: true, respuesta: null,
  pendiente: { titulo: OFICIO, fecha_texto: null, fecha_detalle: null, dias_restantes: null, listos: 0, total: 0 } }

const RUTAS = ['/eps/tramites', `/eps/tramites/${PROPIO}`, `/eps/tramites/${PROPIO}/respuesta`]

interface Fallas { sesion?: number; consulta?: number; envio?: number }

async function preparar(page: Page, fallas: Fallas = {}) {
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (url.pathname === '/api/sesion') return fallas.sesion ? json({ detail: 'Sin sesión' }, fallas.sesion) : json(sesion)
    if (url.pathname.startsWith('/api/')) {
      if (route.request().method() === 'POST') return json({ detail: 'Esta respuesta ya fue informada.' }, fallas.envio ?? 500)
      if (fallas.consulta) return json({ detail: 'Detalle interno de prueba' }, fallas.consulta)
      if (url.pathname === '/api/eps/tramites') return json({ total: 1, items: [resumen] })
      // El servidor responde 404 tanto si el trámite no existe como si es de otra EPS.
      return url.pathname === `/api/eps/tramites/${PROPIO}` ? json(ficha) : json({ detail: 'No existe' }, 404)
    }
    const archivo = url.pathname.startsWith('/assets/') || url.pathname === '/logo.png' ? url.pathname.slice(1) : 'index.html'
    const tipos: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' }
    return route.fulfill({ contentType: tipos[path.extname(archivo)] ?? 'application/octet-stream', body: await readFile(path.join(process.cwd(), 'dist', archivo)) })
  })
}

async function sinDatosDelTramite(page: Page) {
  await expect(page.getByText(OFICIO)).toHaveCount(0)
  await expect(page.getByText(ficha.titulo)).toHaveCount(0)
  await expect(page.locator('.eps-fila, .resumen-bandeja')).toHaveCount(0)
  await expect(page.getByText('Detalle interno de prueba')).toHaveCount(0)
}

async function enviarAviso(page: Page) {
  await page.goto(RUTAS[2])
  await page.getByRole('button', { name: /Ya presenté/ }).click()
  await page.getByLabel('Documento con que respondiste').fill('Oficio 123')
  await page.getByLabel(/Ya presenté la/).check()
  await page.getByRole('button', { name: 'Informar presentación' }).click()
}

const alIngreso = (ruta: string) => (url: URL) => url.pathname === '/' && url.searchParams.get('volver') === ruta

for (const ruta of RUTAS) {
  const nombre = ruta.replace(PROPIO, ':id')

  test(`sesión vencida en ${nombre}: vuelve al ingreso y recuerda la página`, async ({ page }) => {
    await preparar(page, { consulta: 401 })
    await page.goto(ruta)
    await page.waitForURL(alIngreso(ruta))
    await expect(page.getByText('Ingresar al Portal')).toBeVisible()
    await sinDatosDelTramite(page)
  })

  for (const [codigo, mensaje] of [[403, SIN_PERMISO], [404, NO_ENCONTRADO]] as const) {
    test(`error ${codigo} en ${nombre}: explica el motivo sin datos ni reintento`, async ({ page }) => {
      await preparar(page, { consulta: codigo })
      await page.goto(ruta)
      await expect(page.locator('main').getByRole('alert')).toContainText(mensaje)
      await expect(page.getByRole('button', { name: 'Reintentar' })).toHaveCount(0)
      await sinDatosDelTramite(page)
    })
  }

  test(`error 500 en ${nombre}: permite reintentar y se recupera`, async ({ page }) => {
    const fallas: Fallas = { consulta: 500 }
    await preparar(page, fallas)
    await page.goto(ruta)
    await expect(page.locator('main').getByRole('alert')).toBeVisible()
    await sinDatosDelTramite(page)
    fallas.consulta = undefined
    await page.getByRole('button', { name: 'Reintentar' }).click()
    await expect(page.getByText(OFICIO).first()).toBeVisible()
  })
}

test('sin sesión no se puede entrar a una pantalla EPS', async ({ page }) => {
  await preparar(page, { sesion: 401 })
  await page.goto(RUTAS[1])
  await page.waitForURL(alIngreso(RUTAS[1]))
  await sinDatosDelTramite(page)
})

test('trámite de otra EPS: no se muestra y no revela si existe', async ({ page }) => {
  await preparar(page)
  for (const final of ['', '/respuesta']) {
    await page.goto(`/eps/tramites/${AJENO}${final}`)
    await expect(page.locator('main').getByRole('alert')).toHaveText(NO_ENCONTRADO)
    await expect(page.getByRole('button', { name: /Ya presenté/ })).toHaveCount(0)
  }
})

test('sin fecha registrada: remite al oficio y no inventa un plazo', async ({ page }) => {
  await preparar(page)
  for (const ruta of RUTAS) {
    await page.goto(ruta)
    await expect(page.locator('main').getByText(/Plazo indicado en tu oficio|Revisa tu oficio/).filter({ visible: true }).first()).toBeVisible()
    await expect(page.locator('main').getByText(/Vence|Venció|días? hábil/)).toHaveCount(0)
  }
})

for (const [codigo, mensaje] of [[403, /No tienes permiso/], [409, 'Esta respuesta ya fue informada.']] as const) {
  test(`aviso rechazado con ${codigo}: muestra el motivo y conserva lo escrito`, async ({ page }) => {
    await preparar(page, { envio: codigo })
    await enviarAviso(page)
    await expect(page.getByRole('dialog').getByRole('alert')).toContainText(mensaje)
    await expect(page.getByLabel('Documento con que respondiste')).toHaveValue('Oficio 123')
    await expect(page.getByRole('heading', { name: 'Respuesta informada' })).toHaveCount(0)
  })
}

test('sesión vencida al enviar el aviso: vuelve al ingreso y no confirma la respuesta', async ({ page }) => {
  await preparar(page, { envio: 401 })
  await enviarAviso(page)
  await page.waitForURL(alIngreso(RUTAS[2]))
  await expect(page.getByRole('heading', { name: 'Respuesta informada' })).toHaveCount(0)
})

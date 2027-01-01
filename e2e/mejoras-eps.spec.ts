import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

// Material ficticio de práctica. Se sirve dist con respuestas controladas; ninguna petición sale a un servidor.
const ID = 'PRUEBA-TEXTOS'
const sesion = { usuario_id: 'qa', nombre: 'Cuenta QA', perfil: 'eps', rol_id: 'eps', eps_id: 'eps-ficticia',
  eps: 'EPS Ficticia S.A.', simulado: true, permisos: ['expediente.consultar'] }

function crear(dias: number | null, puntos = 3, fecha: string | null = null) {
  const requisitos = Array.from({ length: puntos }, (_, i) => ({ id: `r${i + 1}`, texto: `Sustento ${i + 1}`, preparado: false }))
  return { id: ID, eps: sesion.eps, procedimiento: 'CPI', titulo: 'Trámite de práctica', simulado: true, version: 1,
    estado: 'requiere_respuesta', estado_texto: 'Necesitamos tu respuesta', resumen: 'Sunass necesita información.',
    aviso: null, documentos: [], seguimiento: [], respuesta_informada: null as object | null,
    siguiente_accion: { tipo: 'informar_presentacion', etiqueta: 'Respuesta', titulo: 'Responde el Oficio Z', texto: 'Preparar respuesta',
      instrucciones: 'Presenta el sustento.', canal: 'Mesa de Partes', fecha_limite: null, fecha_texto: dias == null ? fecha : '30 dic',
      fecha_detalle: null, dias_restantes: dias, fuente_documento_id: null, requisitos } as any }
}

async function preparar(page: Page, fichas: ReturnType<typeof crear>[]) {
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (url.pathname === '/api/sesion') return json(sesion)
    if (url.pathname === '/api/eps/tramites') {
      return json({ total: fichas.length, items: fichas.map(({ siguiente_accion: a, ...f }) => ({ ...f, detalle: 'prueba', respuesta: f.respuesta_informada,
        pendiente: a && { titulo: a.titulo, fecha_texto: a.fecha_texto, fecha_detalle: null, dias_restantes: a.dias_restantes, listos: 0, total: a.requisitos.length } })) })
    }
    if (url.pathname.startsWith('/api/')) return fichas[0] ? json(fichas[0]) : json({}, 404)
    const archivo = url.pathname.startsWith('/assets/') || url.pathname === '/logo.png' ? url.pathname.slice(1) : 'index.html'
    const tipos: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' }
    return route.fulfill({ contentType: tipos[path.extname(archivo)] ?? 'application/octet-stream', body: await readFile(path.join(process.cwd(), 'dist', archivo)) })
  })
}

test('lista vacía: saluda con la gotita, sin afirmar que la EPS esté al día', async ({ page }) => {
  await preparar(page, [])
  await page.goto('/eps/tramites')
  await expect(page.getByRole('heading', { name: 'Todavía no tienes trámites ante Sunass' })).toBeVisible()
  await expect(page.getByText('¡Hola! 👋')).toBeVisible()
  // En pantallas angostas el saludo ya se mostraba sin la gotita.
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(page.locator('.saludo .gotita')).toBeVisible()
  await expect(page.getByText(/al día/i)).toHaveCount(0)
})

test('plazo vencido: anima sin decir que va bien', async ({ page }) => {
  await preparar(page, [crear(-2, 1)])
  await page.goto('/eps/tramites')
  await expect(page.getByText('Venció hace 2 días hábiles · 1 punto · llevas 0')).toBeVisible()
  await expect(page.getByText('💪 Te falta 1 punto.', { exact: true })).toBeVisible()
  await expect(page.getByText('¡Vas bien!')).toHaveCount(0)
  await page.goto(`/eps/tramites/${ID}/respuesta`)
  await expect(page.locator('.eps-plazo')).toContainText('Plazo vencido')
  await expect(page.getByText('Tu plazo ya venció. Vamos paso a paso, aquí te acompañamos.')).toBeVisible()
  await expect(page.getByText(/tú puedes/i)).toHaveCount(0)
})

for (const [dias, valor, resumen, casillas] of [
  [0, 'Vence hoy', 'Vence hoy', ['Hoy']],
  [1, '1 día hábil', 'Queda 1 día hábil', ['Hoy', '🏁']],
  [5, '5 días hábiles', 'Quedan 5 días hábiles', ['Hoy', '+1', '+2', '+3', '+4', '🏁']],
  [10, '10 días hábiles', 'Quedan 10 días hábiles', ['Hoy', '+1', '+2', '+3', '…', '🏁']],
] as const) {
  test(`plazo de ${dias}: texto, lectura y casillas coinciden`, async ({ page }) => {
    await preparar(page, [crear(dias)])
    await page.goto(`/eps/tramites/${ID}/respuesta`)
    await expect(page.locator('.eps-plazo__valor')).toHaveText(valor)
    await expect(page.getByRole('list', { name: resumen, exact: true }).getByRole('listitem')).toHaveText([...casillas])
  })
}

test('la gotita no tapa el texto de la tarjeta en celular', async ({ page }) => {
  const conTarea = crear(5)
  const informada = { ...crear(5), siguiente_accion: null,
    respuesta_informada: { documento: 'Oficio de práctica 9', fecha_texto: '20 dic', canal: 'Mesa de Partes', cargo: null, verificada: false } }
  const fichas = [conTarea]
  await preparar(page, fichas)
  for (const ficha of [conTarea, informada, { ...informada, respuesta_informada: null }]) {
    fichas[0] = ficha as typeof conTarea
    await page.goto(`/eps/tramites/${ID}`)
    for (const width of [320, 360, 390, 430]) {
      await page.setViewportSize({ width, height: 800 })
      await expect(page.locator('.eps-tarea__gotita')).toBeVisible()
      const tapadas = await page.locator('.eps-tarea').evaluate((tarjeta) => {
        const g = tarjeta.querySelector('.eps-tarea__gotita')!.getBoundingClientRect()
        const textos = document.createTreeWalker(tarjeta, NodeFilter.SHOW_TEXT)
        let letras = ''
        while (textos.nextNode()) {
          const nodo = textos.currentNode as Text
          for (let i = 0; i < nodo.data.length; i++) {
            const rango = document.createRange()
            rango.setStart(nodo, i)
            rango.setEnd(nodo, i + 1)
            const r = rango.getBoundingClientRect()
            // 2 px de margen: la gotita se mueve un poco con su animación.
            if (r.width && r.right > g.left + 2 && r.left < g.right - 2 && r.bottom > g.top + 6 && r.top < g.bottom - 6) letras += nodo.data[i]
          }
        }
        return letras.trim()
      })
      expect(tapadas, `ancho ${width}`).toBe('')
    }
  }
})

test('fecha sin días calculados: se muestra por validar, sin afirmar que vence ese día', async ({ page }) => {
  await preparar(page, [crear(null, 3, '30 dic')])
  for (const ruta of ['/eps/tramites', `/eps/tramites/${ID}`, `/eps/tramites/${ID}/respuesta`]) {
    await page.goto(ruta)
    await expect(page.locator('main').getByText(/Fecha indicada: 30 dic · por validar/).filter({ visible: true }).first()).toBeVisible()
    await expect(page.locator('main').getByText(/Vence|Venció|días? hábil/)).toHaveCount(0)
  }
})

test('«Por validar» en lugar de fecha: remite al oficio y no lo muestra como fecha', async ({ page }) => {
  await preparar(page, [crear(null, 3, 'Por validar')])
  for (const ruta of ['/eps/tramites', `/eps/tramites/${ID}`, `/eps/tramites/${ID}/respuesta`]) {
    await page.goto(ruta)
    await expect(page.locator('main').getByText(/Plazo indicado en tu oficio|Revisa tu oficio/).filter({ visible: true }).first()).toBeVisible()
    await expect(page.getByText(/Fecha indicada/)).toHaveCount(0)
  }
})

test('sin documentos: lo dice, y la fuente del plazo queda por validar', async ({ page }) => {
  const ficha = crear(5)
  await preparar(page, [ficha])
  await page.goto(`/eps/tramites/${ID}`)
  await expect(page.getByText('Todavía no hay documentos en este trámite.')).toBeVisible()
  await page.goto(`/eps/tramites/${ID}/respuesta`)
  await expect(page.locator('.eps-plazo')).toContainText('Fuente por validar')

  ficha.documentos = [{ id: 'd1', titulo: 'Oficio de práctica 9', pagina: null }] as never[]
  await page.goto(`/eps/tramites/${ID}`)
  await expect(page.locator('.eps-documentos')).toContainText('Oficio de práctica 9')
  await expect(page.getByText('Todavía no hay documentos en este trámite.')).toHaveCount(0)
  await page.goto(`/eps/tramites/${ID}/respuesta`)
  await expect(page.locator('.eps-plazo')).toContainText('Oficio de práctica 9')
  await expect(page.getByText('Fuente por validar')).toHaveCount(0)
})

test('el saludo cambia el ánimo solo si ya venció alguna respuesta', async ({ page }) => {
  for (const [plazos, texto] of [
    [[5], 'Tienes 1 respuesta pendiente con Sunass. ¡Tú puedes!'],
    [[0], 'Tienes 1 respuesta pendiente con Sunass. ¡Tú puedes!'],
    [[null], 'Tienes 1 respuesta pendiente con Sunass. ¡Tú puedes!'],
    [[-12], 'Tienes 1 respuesta pendiente con Sunass y su plazo ya venció. Revísala cuanto antes, aquí te acompañamos.'],
    [[-12, 5], 'Tienes 2 respuestas pendientes con Sunass y 1 ya venció. Empieza por esa, aquí te acompañamos.'],
    [[-12, -1], 'Tienes 2 respuestas pendientes con Sunass y sus plazos ya vencieron. Revísalas cuanto antes, aquí te acompañamos.'],
  ] as [(number | null)[], string][]) {
    await page.unrouteAll({ behavior: 'ignoreErrors' })
    await preparar(page, plazos.map((dias, i) => ({ ...crear(dias), id: `${ID}-${i}` })))
    await page.goto('/eps/tramites')
    await expect(page.locator('.saludo')).toContainText(texto)
  }
})

test('el aviso dice a qué trámite corresponde y no se sale en celular', async ({ page }) => {
  const ficha = { ...crear(-12), id: 'UFI-MP-0123456789abcdef', procedimiento: 'UFI' }
  await preparar(page, [ficha])
  for (const width of [320, 375, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/eps/tramites')
    await expect(page.locator('.eps-franja').getByText('Uso del fondo · UFI-MP-0123456789abcdef')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `ancho ${width}`).toBe(true)
  }
})

test('resueltos separa las decisiones de los trámites solo concluidos', async ({ page }) => {
  const cerrar = (estado: string, i: number) => ({ ...crear(null), id: `${ID}-${i}`, estado, siguiente_accion: null })
  await preparar(page, ['autorizado', 'no_autorizado', 'concluido'].map(cerrar))
  await page.goto('/eps/tramites')
  const resueltos = page.locator('.resumen-bandeja > li').nth(2)
  await expect(resueltos).toContainText('3')
  await expect(resueltos).toContainText('2 con decisión de Sunass · 1 solo concluido')
  await expect(page.getByRole('img', { name: 'Paso 4 de 4: Trámite concluido' })).toHaveCount(1)
  await expect(page.getByRole('img', { name: 'Paso 4 de 4: Decisión tomada' })).toHaveCount(2)

  await page.unrouteAll({ behavior: 'ignoreErrors' })
  await preparar(page, ['autorizado', 'no_autorizado'].map(cerrar))
  await page.goto('/eps/tramites')
  await expect(resueltos).toContainText('Con decisión de Sunass')
})

test('el primer paso del seguimiento no queda pegado al ícono', async ({ page }) => {
  const ficha = crear(5)
  ficha.seguimiento = [{ titulo: 'Presentaste tu solicitud', fecha_texto: '2 nov', estado: 'actual' }] as never[]
  await preparar(page, [ficha])
  await page.goto(`/eps/tramites/${ID}`)
  const icono = (await page.locator('.eps-tarjeta__titulo .burbuja').boundingBox())!
  const marca = (await page.locator('.seguimiento__marca').first().boundingBox())!
  expect(marca.y - (icono.y + icono.height)).toBeGreaterThanOrEqual(12)
})

test('los íconos no tapan los nombres de los contadores', async ({ page }) => {
  await preparar(page, [crear(5)])
  for (const escala of [1, 1.3, 1.6]) {
    await page.goto('/eps/tramites')
    await expect(page.locator('.resumen-bandeja .burbuja')).toHaveCount(3)
    await page.evaluate((e) => document.documentElement.style.setProperty('--escala-texto', String(e)), escala)
    for (const width of [320, 360, 390, 430, 768, 1024, 1280]) {
      await page.setViewportSize({ width, height: 800 })
      const fallas = await page.locator('.resumen-bandeja > li').evaluateAll((tarjetas) => tarjetas.flatMap((tarjeta) => {
        const icono = tarjeta.querySelector('.burbuja')!.getBoundingClientRect()
        const nombre = tarjeta.querySelector('.texto-pequeno')!
        const rango = document.createRange()
        rango.selectNodeContents(nombre)
        const tapado = [...rango.getClientRects()].some((r) =>
          r.right > icono.left && r.left < icono.right && r.bottom > icono.top && r.top < icono.bottom)
        return tapado || tarjeta.scrollWidth > tarjeta.clientWidth ? [nombre.textContent] : []
      }))
      expect(fallas, `ancho ${width}, letra ${escala}`).toEqual([])
    }
  }
})

test('EPS muestra tarjetas del Agente IA embebido con citas y cero chat conversacional', async ({ page }) => {
  const ficha = crear(5)
  ficha.documentos = [{ id: 'doc-oficio-1', titulo: 'Oficio de práctica 9', pagina: 1 }] as never[]
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (url.pathname === '/api/sesion') return json({ ...sesion, permisos: ['expediente.consultar', 'agente.consultar'], asistente_habilitado: true })
    if (url.pathname === `/api/eps/tramites/${ID}/agente`) {
      return json({
        tramite_id: ID,
        ia_activa: true,
        nota: 'Sugerencias generadas con citas de tus documentos autorizados.',
        tarjetas: [
          {
            id: 'ia-doc-oficio-1',
            origen: 'ia_documento',
            estado: 'lista',
            titulo: 'Análisis del documento: Oficio de práctica 9',
            resumen: 'El oficio solicita sustento técnico de medidores [Oficio de práctica 9, p. 1].',
            accion_sugerida: 'Contrasta este resumen con el documento oficial antes de responder.',
            documento_id: 'doc-oficio-1',
            fuentes: [
              {
                documento_id: 'doc-oficio-1',
                titulo: 'Oficio de práctica 9',
                pagina_pdf: 1,
                extracto: 'Sustento técnico de medidores',
                enlace: '/api/documentos/doc-oficio-1/contenido?pagina=1',
              },
            ],
            advertencias: ['Verifica la fecha de notificación en tu cargo.'],
          },
        ],
      })
    }
    if (url.pathname === `/api/eps/tramites/${ID}`) return json(ficha)
    if (url.pathname === '/api/eps/tramites') return json({ total: 1, items: [] })
    if (url.pathname.startsWith('/api/')) return json({}, 404)
    const archivo = url.pathname.startsWith('/assets/') || url.pathname === '/logo.png' ? url.pathname.slice(1) : 'index.html'
    const tipos: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' }
    return route.fulfill({ contentType: tipos[path.extname(archivo)] ?? 'application/octet-stream', body: await readFile(path.join(process.cwd(), 'dist', archivo)) })
  })

  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto(`/eps/tramites/${ID}`)
  await expect(page.getByRole('heading', { name: 'Agente YakuKhipu' })).toBeVisible()
  await expect(page.locator('.eps-agente')).toContainText('El oficio solicita sustento técnico de medidores')
  await expect(page.locator('.eps-agente').getByRole('button', { name: /Oficio de práctica 9 · pág\. 1/ })).toBeVisible()
  // Cero chat conversacional para EPS (ni botón flotante ni input de chat).
  await expect(page.locator('.boton-agente')).toHaveCount(0)
  await expect(page.locator('#pregunta-agente')).toHaveCount(0)
})

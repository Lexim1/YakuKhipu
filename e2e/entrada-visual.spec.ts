import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

test('landing: diseño adaptable y enlaces existentes', async ({ page }, info) => {
  // Permite revisar dist sin servidor local; no consulta ni modifica servicios en nube.
  if (process.env.QA_LOCAL_DIST === 'true') {
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url())
      if (url.pathname.startsWith('/api/')) return route.fulfill({ status: 401, contentType: 'application/json', body: '{"detail":"Sin sesión"}' })
      const archivo = url.pathname.startsWith('/assets/') || url.pathname === '/logo.png' ? url.pathname.slice(1) : 'index.html'
      const tipos: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff' }
      await route.fulfill({ contentType: tipos[path.extname(archivo)] ?? 'application/octet-stream', body: await readFile(path.join(process.cwd(), 'dist', archivo)) })
    })
  }
  await page.route('**/api/**', (route) => route.fulfill({ status: 401, contentType: 'application/json', body: '{"detail":"Sin sesión"}' }))
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('¿En qué se invierte el agua de tu ciudad?')
  await expect(page.getByRole('link', { name: /Iniciar sesión/ })).toHaveAttribute('href', '/api/auth/login')
  await expect(page.locator('.inicio-procesos article')).toHaveCount(3)
  await expect(page.locator('.inicio-khipu li')).toHaveCount(4)
  await expect(page.getByText(/Datos ilustrativos|medidores aprobados|Referencia visual/)).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.screenshot({ path: info.outputPath('landing.png'), fullPage: true })
  await page.getByRole('searchbox').fill('Tacna')
  await page.getByRole('button', { name: 'Buscar', exact: true }).click()
  await expect(page).toHaveURL(/\/ciudadania\/decisiones\?q=Tacna$/)
  await expect(page.getByRole('link', { name: /Iniciar sesión/ })).toHaveAttribute('href', '/api/auth/login')
  // YK-D11: el primer retorno fallido reintenta una vez; con la marca de reintento ya guardada se muestra el mensaje.
  await page.evaluate(() => sessionStorage.setItem('yakukhipu-reintento-ingreso', String(Date.now())))
  await page.goto('/?acceso=fallido')
  await expect(page.getByText(/No se completó el ingreso/)).toBeVisible()
  await page.goto('/?volver=%2Fsunass%2Fexpedientes')
  await expect(page.getByRole('link', { name: 'Ingresar al Portal' })).toHaveAttribute('href', '/api/auth/login')
})

test('tema: vista previa con formulario nativo, sin cambiar Keycloak', async ({ page, request }, info) => {
  // Sin destino explícito usa una plantilla local con la estructura del formulario de Keycloak.
  // QA_KEYCLOAK_LOGIN_URL permite comprobarlo contra el login de un entorno de pruebas; nunca contra producción.
  const destino = process.env.QA_KEYCLOAK_LOGIN_URL
  let html: string
  if (destino) {
    if (/production|railway\.app/i.test(destino)) throw new Error('QA_KEYCLOAK_LOGIN_URL debe ser un entorno de pruebas, no producción')
    const respuesta = await request.get(destino)
    expect(respuesta.status()).toBe(200)
    const origen = new URL(respuesta.url()).origin
    html = (await respuesta.text()).replaceAll('href="/resources/', `href="${origen}/resources/`).replaceAll('src="/resources/', `src="${origen}/resources/`)
  } else {
    html = await readFile(path.join(process.cwd(), 'e2e', 'fixtures', 'keycloak-login.html'), 'utf8')
  }
  expect(html).toContain('kc-form-login')
  const css = await readFile(path.join(process.cwd(), 'keycloak', 'themes', 'yakukhipu', 'login', 'resources', 'css', 'yakukhipu.css'), 'utf8')
  html = html.replace('</head>', `<style>${css}</style></head>`)
  await page.route('**/*', (route) => (route.request().url().startsWith('data:') ? route.continue() : route.abort('blockedbyclient')))
  await page.setContent(html, { waitUntil: 'load' })
  // Se verifica visibilidad y colores de marca sin enviar el formulario.
  await expect(page.locator('#username')).toBeVisible()
  await expect(page.locator('#password')).toBeVisible()
  await expect(page.locator('#kc-login')).toBeVisible()
  expect(await page.locator('#kc-login').evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(16, 52, 44)')
  expect(await page.locator('#kc-header-wrapper').evaluate((e) => getComputedStyle(e).color)).toBe('rgb(16, 52, 44)')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.screenshot({ path: info.outputPath('keycloak-preview.png'), fullPage: true })
})

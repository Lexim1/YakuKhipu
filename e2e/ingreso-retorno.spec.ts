import { test, expect, type Page } from '@playwright/test'

// YK-D11: al volver de Keycloak con «acceso=fallido» el portal reintenta una sola vez,
// entra si ya hay sesión y muestra el mensaje solo si el segundo intento también falla.

const SESION_SUNASS = {
  usuario_id: 'qa-sunass', nombre: 'Jefatura DRE', perfil: 'sunass', rol_id: 'jefatura_dre',
  eps_id: null, eps: null, simulado: false,
}

/** Simula el backend: `sesion` decide la respuesta de /api/sesion y cada /api/auth/login vuelve con el resultado indicado. */
async function simular(page: Page, opciones: { sesion: () => object | null; alVolver: () => string }) {
  const ingresos: string[] = []
  await page.route('**/api/**', async (route) => {
    const ruta = new URL(route.request().url()).pathname
    if (ruta === '/api/auth/login') {
      ingresos.push(ruta)
      return route.fulfill({ status: 303, headers: { location: opciones.alVolver() } })
    }
    if (ruta === '/api/sesion') {
      const actual = opciones.sesion()
      return actual
        ? route.fulfill({ json: actual })
        : route.fulfill({ status: 401, json: { detail: 'Sin sesión' } })
    }
    return route.fulfill({ json: { items: [] } })
  })
  return ingresos
}

test('Si el primer retorno falla, reintenta una vez y entra sin mostrar error', async ({ page }) => {
  let abierta = false
  const ingresos = await simular(page, {
    sesion: () => (abierta ? SESION_SUNASS : null),
    alVolver: () => {
      abierta = true
      return '/sunass/expedientes'
    },
  })
  await page.goto('/?acceso=fallido')
  await expect(page).toHaveURL(/\/sunass\//)
  expect(ingresos).toHaveLength(1)
  await expect(page.getByText('No se completó el ingreso')).toHaveCount(0)
})

test('Si el reintento también falla, muestra el mensaje y no entra en bucle', async ({ page }) => {
  const ingresos = await simular(page, { sesion: () => null, alVolver: () => '/?acceso=fallido' })
  await page.goto('/?acceso=fallido')
  await expect(page.getByText(/No se completó el ingreso/)).toBeVisible()
  await page.waitForTimeout(800)
  expect(ingresos).toHaveLength(1)
})

test('Con sesión válida, volver al ingreso lleva directo al portal', async ({ page }) => {
  const ingresos = await simular(page, { sesion: () => SESION_SUNASS, alVolver: () => '/' })
  await page.goto('/?acceso=fallido')
  await expect(page).toHaveURL(/\/sunass\//)
  expect(ingresos).toHaveLength(0)
})

test('Sin retorno fallido no se redirige solo a Keycloak', async ({ page }) => {
  const ingresos = await simular(page, { sesion: () => null, alVolver: () => '/' })
  await page.goto('/ingreso')
  await expect(page.getByRole('link', { name: /Ingresar al Portal/ }).first()).toBeVisible()
  await page.waitForTimeout(800)
  expect(ingresos).toHaveLength(0)
  await expect(page.getByText(/No se completó el ingreso/)).toHaveCount(0)
})

for (const [caso, falla] of [
  ['lanza un error', `Storage.prototype.setItem = function () { throw new Error('bloqueado') }`],
  ['no guarda nada', `Storage.prototype.setItem = function () {}`],
] as const) {
  test(`Si el navegador ${caso} al guardar la marca, no reintenta y deja ingresar a mano`, async ({ page }) => {
    await page.addInitScript(falla)
    const ingresos = await simular(page, { sesion: () => null, alVolver: () => '/?acceso=fallido' })
    await page.goto('/?acceso=fallido')
    await expect(page.getByText(/No se completó el ingreso/)).toBeVisible()
    await expect(page.getByRole('link', { name: /Ingresar al Portal/ }).first()).toBeVisible()
    await page.waitForTimeout(1500)
    expect(ingresos.length).toBeLessThanOrEqual(1)
    expect(ingresos).toHaveLength(0)
  })
}

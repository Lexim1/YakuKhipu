import { test, expect, type Page } from '@playwright/test'
import { RUTAS } from '../src/data/rutas'
import { TRAMITES, expedienteDeEjemplo } from '../src/mocks/tramites'

// YK-D02: la guía de rutas se distingue del estado real del expediente.

test.describe('Datos de la guía de rutas', () => {
  test('Ninguna tarjeta presenta firmas o visados como ya registrados', () => {
    for (const [id, r] of Object.entries(RUTAS)) {
      expect(r.texto, id).not.toMatch(/(firma|visado)[^.\n]*:\s*registrad/i)
      expect(r.texto, id).not.toMatch(/Acción pendiente/i)
      expect(r.antetitulo, id).not.toMatch(/caso simulado/i)
    }
  })

  test('Los plazos de las etapas se rotulan como referencia', () => {
    for (const r of Object.values(RUTAS)) {
      for (const o of r.opciones) {
        if (/\d+\s*DH/.test(o.texto)) expect(o.texto).toMatch(/de referencia/)
      }
    }
  })

  test('Los avisos a la EPS se presentan como ejemplos', () => {
    const avisos = Object.values(RUTAS).filter((r) => /aviso a la EPS/i.test(r.antetitulo))
    expect(avisos.length).toBeGreaterThan(0)
    for (const r of avisos) expect(r.antetitulo).toMatch(/^Ejemplo de aviso a la EPS/)
  })
})


const SESION = { usuario_id: 'qa-coord', nombre: 'Coordinación QA', perfil: 'sunass', rol_id: 'coordinacion_dre', eps_id: null, eps: null, simulado: true }

async function abrirRutas(page: Page, procedimiento: string) {
  const resumen = TRAMITES.find((t) => t.procedimiento === procedimiento)!
  const expediente = expedienteDeEjemplo(resumen.id)!
  await page.route('**/api/**', (route) => {
    const ruta = new URL(route.request().url()).pathname
    if (ruta === '/api/sesion') return route.fulfill({ json: SESION })
    if (ruta === `/api/tramites/${encodeURIComponent(resumen.id)}`) return route.fulfill({ json: expediente })
    return route.fulfill({ json: { items: [] } })
  })
  await page.goto(`/sunass/expedientes/${encodeURIComponent(resumen.id)}`)
  await page.getByRole('button', { name: 'Consultar rutas del procedimiento' }).click()
  return page.getByRole('dialog')
}

for (const [procedimiento, nombre] of [
  ['CPI', 'cpi'],
  ['UFI', 'ufi'],
  ['RP', 'rp'],
] as const) {
  test(`El diálogo de rutas ${nombre.toUpperCase()} se rotula como guía, no como estado del expediente`, async ({ page }, info) => {
    const dialogo = await abrirRutas(page, procedimiento)
    await expect(dialogo.getByRole('note')).toContainText('Guía del procedimiento')
    await expect(dialogo.getByRole('note')).toContainText('no muestra ni cambia el estado de este expediente')
    if (process.env.EVIDENCIA_DIR) await page.screenshot({ path: `${process.env.EVIDENCIA_DIR}/YK-D02_${nombre}_inicio_${info.project.name}.png` })
  })
}

test('UFI: el informe único explica que el registro no reemplaza la firma', async ({ page }, info) => {
  const dialogo = await abrirRutas(page, 'UFI')
  await dialogo.getByRole('button', { name: 'Consultar visado y firmas' }).click()
  await expect(dialogo).toContainText('el registro en el portal no reemplaza la firma')
  await expect(dialogo).not.toContainText(/Firma (DRE|OAJ): registrada/)
  if (process.env.EVIDENCIA_DIR) await page.screenshot({ path: `${process.env.EVIDENCIA_DIR}/YK-D02_ufi_firmas_${info.project.name}.png` })
  await dialogo.getByRole('button', { name: 'Ver qué pasa si falta una firma' }).click()
  await expect(dialogo).toContainText('queda a la espera de esa firma')
  if (process.env.EVIDENCIA_DIR) await page.screenshot({ path: `${process.env.EVIDENCIA_DIR}/YK-D02_ufi_falta_firma_${info.project.name}.png` })
})

test('UFI: el aviso a la EPS se presenta como ejemplo', async ({ page }, info) => {
  const dialogo = await abrirRutas(page, 'UFI')
  await dialogo.getByRole('button', { name: 'Revisar requisitos' }).click()
  await dialogo.getByRole('button', { name: 'Falta un requisito' }).click()
  await dialogo.getByRole('button', { name: 'Ver aviso de la EPS' }).click()
  await expect(dialogo).toContainText('Ejemplo de aviso a la EPS')
  if (process.env.EVIDENCIA_DIR) await page.screenshot({ path: `${process.env.EVIDENCIA_DIR}/YK-D02_ufi_aviso_eps_${info.project.name}.png` })
})

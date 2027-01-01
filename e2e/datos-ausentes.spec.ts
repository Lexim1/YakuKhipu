import { test, expect, type Page } from '@playwright/test'
import { TRAMITES, expedienteDeEjemplo } from '../src/mocks/tramites'

// YK-D06: el Dashboard y la línea de tiempo se sostienen con ceros y datos técnicos sin formato.

const SESION = { usuario_id: 'jefatura-qa', nombre: 'Jefatura DRE', perfil: 'sunass', rol_id: 'jefatura_dre', eps_id: null, eps: null, simulado: false }

function resumenConCeros() {
  return {
    corte: '2026-11-20', fuente: 'Registros de práctica QA', simulado: true,
    eps_disponibles: [{ id: 'eps-uno', nombre: 'EPS Uno' }], archivos_fuente: [],
    total: { programado: null, ejecutado: null, avance_pct: null },
    ejecucion_trimestral: [], variacion_trimestral_pct: null, fondos: [], menor_avance: [],
    cobertura: { proyectos_programados: 0, proyectos_con_ejecucion: 0, eps: 1 },
    advertencias: [], resueltos: 0, monto_solicitado_en_evaluacion: null, movimientos: [],
    demora_por_etapa: [{ etapa: 'Admisión', dias: 0 }, { etapa: 'Evaluación', dias: 0 }],
    resueltos_por_mes: [{ mes: 'oct', total: 0 }, { mes: 'nov', total: 0 }],
  }
}

async function simular(page: Page, extra: (ruta: string) => unknown) {
  const errores: string[] = []
  page.on('pageerror', (e) => errores.push(e.message))
  await page.route('**/api/**', (route) => {
    const ruta = new URL(route.request().url()).pathname
    if (ruta === '/api/sesion') return route.fulfill({ json: SESION })
    const cuerpo = extra(ruta)
    return route.fulfill({ json: cuerpo ?? { items: [], total: 0 } })
  })
  return errores
}

test('Dashboard con demoras y resueltos en 0: no queda en blanco y lo explica', async ({ page }, info) => {
  const errores = await simular(page, (ruta) => (ruta === '/api/finanzas/resumen' ? resumenConCeros() : null))
  await page.goto('/sunass/dashboard')
  await expect(page.getByRole('heading', { name: '¿Dónde se demora el trámite?' })).toBeVisible()
  await expect(page.getByText('todavía no hay demora que comparar')).toBeVisible()
  await expect(page.getByText('Ningún trámite se concluyó en los meses mostrados.')).toBeVisible()
  await expect(page.locator('.columnas-mes__pila')).toHaveCount(0)
  expect(errores).toEqual([])
  if (process.env.EVIDENCIA_DIR) await page.screenshot({ path: `${process.env.EVIDENCIA_DIR}/YK-D06_dashboard_ceros_${info.project.name}.png`, fullPage: true })
})

test('Línea de tiempo: sin códigos «hito:…» ni «sistema-doc:…», con nombres y fechas legibles', async ({ page }, info) => {
  const resumen = TRAMITES.find((t) => t.procedimiento === 'CPI')!
  const base = expedienteDeEjemplo(resumen.id)!
  const expediente = {
    ...base,
    linea_tiempo: [
      { id: 'h1', fecha_texto: '2026-09-07', titulo: 'solicitud', detalle: 'Solicitud de la EP por Mesa de Partes', chip: { texto: 'Registrado', tono: 'ok' }, fuente: 'hito:6a690ec8cc8907b16ac4556a8a058120', validar: false },
      { id: 'h2', fecha_texto: '2026-09-08', titulo: 'derivacion', detalle: 'DRE deriva el expediente a SRT', chip: { texto: 'Registrado', tono: 'ok' }, fuente: 'Oficio 012-2026 · p. 1', validar: false },
      { id: 'h4', fecha_texto: '2026-09-10', titulo: 'evaluacion_requisitos', detalle: 'Equipo SRT', chip: { texto: 'Registrado', tono: 'ok' }, fuente: null, validar: false },
      { id: 'h5', fecha_texto: '2026-09-11', titulo: 'subsanacion_ep', detalle: 'La EP subsana', chip: { texto: 'Registrado', tono: 'ok' }, fuente: null, validar: false },
      { id: 'h6', fecha_texto: '2026-09-12', titulo: 'memo_gg_difusion', detalle: 'Memo a GG', chip: { texto: 'Registrado', tono: 'ok' }, fuente: null, validar: false },
      { id: 'h7', fecha_texto: '2026-09-13', titulo: 'revision', detalle: 'Revisión del documento', chip: { texto: 'Registrado', tono: 'ok' }, fuente: null, validar: false },
      { id: 'h3', fecha_texto: '2026-09-09', titulo: 'Se incorpora la respuesta de la EPS', detalle: 'Cargo y respuesta', chip: { texto: 'Registrado', tono: 'ok' }, fuente: 'sistema-doc:d1acbe496e7bc50a13df2703437b7883', validar: false },
    ],
  }
  const errores = await simular(page, (ruta) => (ruta === `/api/tramites/${encodeURIComponent(resumen.id)}` ? expediente : null))
  await page.goto(`/sunass/expedientes/${encodeURIComponent(resumen.id)}`)
  const linea = page.getByRole('region', { name: 'Línea de tiempo' })
  await expect(linea.getByRole('heading', { name: 'Derivación' })).toBeVisible()
  // Nombres internos del backend (DS02): tilde en -ción / -sión y siglas en mayúscula.
  for (const titulo of ['Evaluación requisitos', 'Subsanación EP', 'Memo GG difusión', 'Revisión']) {
    await expect(linea.getByRole('heading', { name: titulo, exact: true })).toBeVisible()
  }
  await expect(linea.getByText(/hito:6a690e/)).toHaveCount(0)
  await expect(linea.getByText(/sistema-doc:/)).toHaveCount(0)
  await expect(linea.getByText('Documento incorporado')).toBeVisible()
  await expect(linea.getByText('Registro del portal')).toBeVisible()
  await expect(linea.getByText('Oficio 012-2026 · p. 1')).toBeVisible()
  await expect(linea.getByText('2026-09-07')).toHaveCount(0)
  expect(errores).toEqual([])
  if (process.env.EVIDENCIA_DIR) await linea.screenshot({ path: `${process.env.EVIDENCIA_DIR}/YK-D06_linea_tiempo_${info.project.name}.png` })
})

test('Alertas: tampoco muestra códigos «hito:…» ni «sistema-doc:…» y usa «por incorporar»', async ({ page }) => {
  const errores = await simular(page, (ruta) =>
    ruta === '/api/alertas'
      ? {
          total: 2,
          items: [
            {
              id: 'a1',
              tipo: 'documento_por_asociar',
              titulo: 'Oficio 1628 sin expediente confirmado',
              detalle: 'Pendiente de incorporación desde Recepción.',
              regla: 'Recepción institucional',
              fuente: 'sistema-doc:d1acbe496e7bc50a13df2703437b7883',
              accion: 'Ir a recepción',
              destino: { tipo: 'recepcion', id: 'recepcion' },
            },
            {
              id: 'a2',
              tipo: 'vencido',
              titulo: 'CPI-2026-0004 superó el plazo',
              detalle: 'Plazo vencido según bitácora.',
              regla: 'Art. 93 RGT',
              fuente: 'hito:6a690ec8cc8907b16ac4556a8a058120',
              accion: 'Ver expediente',
              destino: { tipo: 'expediente', id: 'CPI-2026-0004' },
            },
          ],
        }
      : null,
  )
  await page.goto('/sunass/alertas')
  await expect(page.getByText('Documento por incorporar')).toBeVisible()
  await expect(page.getByText('Documento por asociar')).toHaveCount(0)
  await expect(page.getByText('Documento incorporado')).toBeVisible()
  await expect(page.getByText('Registro del portal')).toBeVisible()
  await expect(page.getByText(/sistema-doc:/)).toHaveCount(0)
  await expect(page.getByText(/hito:6a690e/)).toHaveCount(0)
  expect(errores).toEqual([])
})

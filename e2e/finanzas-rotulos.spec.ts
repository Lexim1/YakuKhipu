import { test, expect, type Page } from '@playwright/test'

// YK-D01: los rótulos de origen del panel financiero salen del contrato (`simulado`).
function resumen(simulado: boolean) {
  return {
    corte: '2026-11-20', fuente: simulado ? 'Registros de práctica QA' : 'DS03 y DS04 · Sunass', simulado,
    eps_disponibles: [{ id: 'eps-uno', nombre: 'EPS Uno' }], archivos_fuente: ['ds04_ejecucion.csv'],
    total: { programado: 1000000, ejecutado: 410000, avance_pct: 41 },
    ejecucion_trimestral: [{ x: '2026-T2', y: 300000, proyectos_reportantes: 4, eps_reportantes: 1 }, { x: '2026-T3', y: 410000, proyectos_reportantes: 4, eps_reportantes: 1 }],
    variacion_trimestral_pct: null, fondos: [], menor_avance: [], cobertura: { proyectos_programados: 4, proyectos_con_ejecucion: 4, eps: 1 },
    advertencias: [], resueltos: 0, monto_solicitado_en_evaluacion: null, resueltos_por_mes: [], demora_por_etapa: [], movimientos: [],
  }
}

async function abrirDashboard(page: Page, simulado: boolean) {
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url())
    let body: unknown = { items: [] }
    if (url.pathname === '/api/sesion') body = { usuario_id: 'jefatura-qa', nombre: 'Jefatura DRE', perfil: 'sunass', rol_id: 'jefatura_dre', eps_id: null, eps: null, simulado: false }
    else if (url.pathname === '/api/finanzas/resumen') body = resumen(simulado)
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) })
  })
  await page.goto('/sunass/dashboard')
  await expect(page.getByRole('heading', { name: '¿Cómo van las inversiones de las EPS?' })).toBeVisible()
}

test('Con datos documentales no se afirma que sean de muestra', async ({ page }) => {
  await abrirDashboard(page, false)
  await expect(page.getByText('Datos con fuente · corte 2026-11-20')).toBeVisible()
  await expect(page.getByText('Fuente: DS03 y DS04 · Sunass', { exact: false })).toBeVisible()
  await expect(page.getByText(/datos de muestra|D3 importado|Datos de práctica/i)).toHaveCount(0)
})

test('Con datos simulados se identifica la práctica', async ({ page }) => {
  await abrirDashboard(page, true)
  await expect(page.getByText('Datos de práctica · corte 2026-11-20')).toBeVisible()
  await expect(page.getByText(/Registros de práctica: no acreditan información oficial/)).toBeVisible()
})

// YK-D10: mide el peso y el tiempo de carga de los recursos del portal con una red limitada simulada.
// Mide recursos del portal (sin tiempo de API: la API responde simulada al instante).
import { chromium } from 'playwright'
// Uso: npm run build && npx vite preview --port 4173, y en otra terminal:
//   node scripts/medir-carga.mjs http://localhost:4173 despues
const base = process.argv[2] ?? 'http://localhost:4173', etiqueta = process.argv[3] ?? 'medicion'
const PERFIL = { offline: false, latency: 150, downloadThroughput: 1_600_000 / 8, uploadThroughput: 750_000 / 8 }
const SESION = { usuario_id: 'jefatura-qa', nombre: 'Jefatura DRE', perfil: 'sunass', rol_id: 'jefatura_dre', eps_id: null, eps: null, simulado: false }
const RUTAS = ['/', '/sunass/dashboard', '/sunass/te-toca']
const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {})
const out = {}
for (const ruta of RUTAS) {
  const corridas = []
  for (let i = 0; i < 3; i++) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } })
    const p = await ctx.newPage()
    await p.route('**/api/**', (r) => { const u = new URL(r.request().url()).pathname; return r.fulfill({ json: u === '/api/sesion' ? SESION : { items: [], total: 0 } }) })
    const cdp = await ctx.newCDPSession(p)
    await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
    await cdp.send('Network.emulateNetworkConditions', PERFIL)
    const bytes = {}
    cdp.on('Network.loadingFinished', (e) => { bytes[e.requestId] = { ...(bytes[e.requestId] ?? {}), n: e.encodedDataLength } })
    cdp.on('Network.responseReceived', (e) => { bytes[e.requestId] = { ...(bytes[e.requestId] ?? {}), t: e.type, u: e.response.url } })
    await p.addInitScript(() => { window.__lcp = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = e.startTime }).observe({ type: 'largest-contentful-paint', buffered: true }) })
    await p.goto(base + ruta, { waitUntil: 'load', timeout: 120000 })
    await p.waitForLoadState('networkidle', { timeout: 120000 })
    const m = await p.evaluate(() => { const r = performance.getEntriesByType('resource').filter((e) => !e.name.includes('/api/')); const img = r.filter((e) => e.initiatorType === 'img'); return { load: Math.round(performance.getEntriesByType('navigation')[0].loadEventEnd), lcp: Math.round(window.__lcp), todo_visible: Math.round(Math.max(0, ...r.map((e) => e.responseEnd))), imagenes_listas: Math.round(Math.max(0, ...img.map((e) => e.responseEnd))) } })
    const porTipo = {}
    for (const v of Object.values(bytes)) if (v.n && v.u && !v.u.includes('/api/')) porTipo[v.t] = (porTipo[v.t] ?? 0) + v.n
    corridas.push({ ...m, porTipo }); await ctx.close()
  }
  corridas.sort((a, b) => a.todo_visible - b.todo_visible); out[ruta] = corridas[1]
}
await b.close()
console.log(JSON.stringify({ etiqueta, perfil: 'Red limitada simulada: 1,6 Mb/s bajada, 0,75 Mb/s subida, 150 ms de latencia', out }, null, 1))

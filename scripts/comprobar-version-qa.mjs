import { pathToFileURL } from 'node:url'

export function comprobar(datos, sha) {
  if (!/^[a-f0-9]{40}$/.test(sha ?? '') || datos.entorno !== 'qa' || datos.frontend_commit !== sha) {
    throw new Error('QA todavía no ejecuta el frontend candidato.')
  }
}

async function main() {
  const sha = process.argv[2]
  const espera = Number(process.argv[3] ?? 0) * 1000
  const limite = Date.now() + espera
  const base = 'https://yakukhipu-qa.onrender.com'
  while (true) {
    try {
      const version = await fetch(`${base}/qa/version`, { signal: AbortSignal.timeout(30_000) })
      if (!version.ok) throw new Error('QA no disponible.')
      comprobar(await version.json(), sha)
      const ready = await fetch(`${base}/ready`, { signal: AbortSignal.timeout(30_000) })
      if (!ready.ok || (await ready.json()).estado !== 'ok') throw new Error('QA no disponible.')
      console.log(`Frontend verificado en QA: ${sha}`)
      return
    } catch {
      if (Date.now() >= limite) throw new Error('No se acreditó la versión candidata en QA. Integra el PR del backend en qa, espera el despliegue y reejecuta este trabajo.')
      console.log('Esperando la integración y el despliegue del frontend en QA…')
      await new Promise((resolve) => setTimeout(resolve, 20_000))
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => { console.error(error.message); process.exitCode = 1 })
}

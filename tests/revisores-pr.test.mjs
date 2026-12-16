import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

// Ejecuta el mismo código de metadatos del workflow, con API simulada y sin red.
const yaml = readFileSync(new URL('../.github/workflows/revisores-lexim1.yml', import.meta.url), 'utf8').replaceAll('\r\n', '\n')
const bloque = yaml.split('          script: |\n')[1]
assert(bloque, 'Debe existir el script de selección de revisora')
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor
const ejecutar = new AsyncFunction('github', 'context', 'core', bloque.split('\n').map(l => l.slice(12)).join('\n'))
const actual = 'a'.repeat(40)

async function simular({ autor = 'Lexim1', reviewers = [], teams = [], reviews = [], cambios = {} } = {}) {
  const llamadas = []
  const pr = { state: 'open', draft: false, user: { login: autor }, base: { ref: 'qa' },
    head: { sha: actual, repo: { full_name: 'Lexim1/YakuKhipu' } },
    requested_reviewers: reviewers.map(login => ({ login })), requested_teams: teams.map(slug => ({ slug })), ...cambios }
  const github = { rest: { pulls: {
    get: async () => ({ data: pr }),
    listReviews: () => { throw Error('Debe paginar las revisiones') },
    removeRequestedReviewers: async args => { llamadas.push({ accion: 'quitar', args }) },
    requestReviewers: async args => { llamadas.push({ accion: 'pedir', args }) },
  } }, paginate: async () => reviews }
  await ejecutar(github, { repo: { owner: 'Lexim1', repo: 'YakuKhipu' }, issue: { number: 52 } }, { info() {} })
  return llamadas
}

test('deja únicamente CoffeLexus y quita las solicitudes automáticas de otros revisores', async () => {
  const llamadas = await simular({ reviewers: ['vAlp092', 'CoffeLexus'] })
  assert.deepEqual(llamadas, [{ accion: 'quitar', args: { owner: 'Lexim1', repo: 'YakuKhipu', pull_number: 52, reviewers: ['vAlp092'], team_reviewers: [] } }])
})

test('solicita CoffeLexus al abrir el PR y elimina solicitudes a otras personas o equipos', async () => {
  const llamadas = await simular({ reviewers: ['Lexim1', 'vAlp092'], teams: ['equipo'] })
  assert.deepEqual(llamadas.map(c => c.accion), ['quitar', 'pedir'])
  assert.deepEqual(llamadas[0].args.reviewers, ['Lexim1', 'vAlp092'])
  assert.deepEqual(llamadas[0].args.team_reviewers, ['equipo'])
  assert.deepEqual(llamadas[1].args.reviewers, ['CoffeLexus'])
})

test('no vuelve a pedir una revisión ya solicitada ni una aprobación vigente de CoffeLexus', async () => {
  assert.deepEqual(await simular({ reviewers: ['CoffeLexus'] }), [])
  assert.deepEqual(await simular({ reviews: [
    { id: 1, user: { login: 'CoffeLexus' }, state: 'APPROVED', commit_id: actual },
    { id: 2, user: { login: 'CoffeLexus' }, state: 'COMMENTED', commit_id: actual },
  ] }), [])
})

test('un cambio de código o una aprobación descartada requieren nuevamente revisión', async () => {
  for (const reviews of [
    [{ id: 1, user: { login: 'CoffeLexus' }, state: 'APPROVED', commit_id: 'b'.repeat(40) }],
    [{ id: 1, user: { login: 'CoffeLexus' }, state: 'APPROVED', commit_id: actual },
      { id: 2, user: { login: 'CoffeLexus' }, state: 'DISMISSED', commit_id: actual }],
  ]) assert.deepEqual((await simular({ reviews })).map(c => c.accion), ['pedir'])
})

test('no modifica PR de otras integrantes, forks, borradores, propuestas cerradas ni otros destinos', async () => {
  for (const opciones of [
    { autor: 'vAlp092' }, { autor: 'CoffeLexus' }, { cambios: { draft: true } },
    { cambios: { state: 'closed' } }, { cambios: { base: { ref: 'otra' } } },
    { cambios: { head: { sha: actual, repo: { full_name: 'otra/fork' } } } },
  ]) assert.deepEqual(await simular({ reviewers: ['vAlp092'], ...opciones }), [])
})

test('la cola reemplaza candidatos solo con nuevas versiones push de QA', () => {
  const workflow = readFileSync(new URL('../.github/workflows/sincronizar-portal.yml', import.meta.url), 'utf8')
  const expresion = workflow.match(/cancel-in-progress: \$\{\{ (.+) \}\}/)?.[1]
  assert(expresion)
  const cancelar = new Function('github', `return (${expresion})`)
  assert.equal(cancelar({ event_name: 'push', ref: 'refs/heads/qa' }), true)
  for (const github of [
    { event_name: 'push', ref: 'refs/heads/master' },
    { event_name: 'pull_request', ref: 'refs/pull/52/merge' },
    { event_name: 'workflow_dispatch', ref: 'refs/heads/qa' },
  ]) assert.equal(cancelar(github), false)
  assert.match(workflow, /group: sincronizar-portal-\$\{\{ github.ref \}\}/)
  assert.match(workflow, /aprobar-qa:[\s\S]*name: qa-aprobado/)
})

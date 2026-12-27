// YK-D09: la compilación publicada no debe llevar los datos de ejemplo (src/mocks).
// Uso: npm run build && npm run test:sin-ejemplos
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const carpeta = 'dist/assets'
// Textos que solo existen en los datos de ejemplo.
const MARCAS = ['EPS Selva Alta', 'EPS Manantial', 'EPS Tacna', '19 935', 'CPI-2026-0007', 'Oficio 1628 ·']

test('dist/assets no contiene datos de ejemplo', () => {
  assert.ok(existsSync(carpeta), 'Primero ejecuta npm run build')
  const archivos = readdirSync(carpeta).filter((a) => a.endsWith('.js'))
  assert.ok(archivos.length > 0)
  const hallazgos = []
  for (const archivo of archivos) {
    const texto = readFileSync(join(carpeta, archivo), 'utf8')
    for (const marca of MARCAS) if (texto.includes(marca)) hallazgos.push(`${archivo}: «${marca}»`)
  }
  assert.deepEqual(hallazgos, [], `Datos de ejemplo en la compilación:\n${hallazgos.join('\n')}`)
})

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { figured, LANGS, numberIn } from '../../src/metal/i18n/core'

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8')

test('the pages in many languages carry language, direction and letters on the whole page, its head and foot too', () => {
  for (const p of ['about', 'credits', 'guide']) assert.match(read(`app/${p}/page.tsx`), /<div className="pg st-tongue" lang=\{bcp47\(lang\)\} dir=\{dirOf\(lang\)\}>\s*<Head/, p)
})
test('dates and counts stand in the same figures', () => {
  for (const { id } of LANGS) { const d = new Date(2026, 11, 28).toLocaleDateString(figured(id), { day: 'numeric' }); assert.ok(d.includes(numberIn(id, 28)), `${id}: ${d}`) }
})

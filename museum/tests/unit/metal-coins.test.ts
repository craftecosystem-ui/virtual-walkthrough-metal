import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { BESIDE, besideAt } from '../../src/metal/world/beside'
import { faultsIn, type Size3 } from '../../src/metal/world/cases'
import { PIECES } from '../../src/metal/world/collection'

const read = (f: string) => JSON.parse(fs.readFileSync(new URL(`../../src/metal/${f}`, import.meta.url), 'utf8')), cases: Record<string, { case: Size3 }> = read('content/cases.json').market, dims = read('content/dims.json')
test('the coins, the keys and the seal of the Market lie in their cases without touching a pane, the lid or each other', () => {
  for (const [stand, c] of Object.entries(cases)) {
    const here = PIECES.filter((p) => p.slot === stand); assert.ok(here.length, `${stand} is empty`)
    const works = here.map((p) => { const d = dims[p.id]; return { id: p.id, title: p.title, size: [d.w, d.h, d.d] as Size3, own: p.own, points: d.points } })
    assert.deepEqual(faultsIn(c, works, besideAt(stand)).map((f) => f.text), [], stand)
  }
})
test('each enlargement is of a work that lies in the same case, and no sacred work is enlarged', () => {
  for (const e of BESIDE.enlarged) { const p = PIECES.find((q) => q.id === e.of); assert.equal(p?.slot, e.stand); assert.ok(!p?.sacred && !read('i18n/labels/facts.json')[e.of].sacred, e.of) }
})

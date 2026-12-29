import assert from 'node:assert/strict'
import { test } from 'node:test'
import { openWhenHere, REST } from '../../src/metal/engine/opening'
import { MOST, Patience } from '../../src/metal/engine/without'

/** A museum behind the home page, one step a second. `comes`: when the great Bell is here; `stops`: when nothing more of it comes. */
const page = (comes: number, o: { linked?: boolean; stops?: number; gone?: number } = {}) => {
  let t = 0, opened = -1, next: (() => void) | null = null; const told: number[] = [], limit = new Patience(MOST), stops = o.stops ?? comes, share = () => Math.min(1, Math.min(t, stops) / Math.max(1, Math.min(comes, 600000)))
  openWhenHere({ linked: !!o.linked, here: () => t >= comes, share, ended: (k) => limit.ended(true, 'bell', k, Math.min(t, stops), t), alive: () => t < (o.gone ?? Infinity), tell: (p) => told.push(p), open: () => { assert.equal(opened, -1, 'it opens once'); opened = t }, next: (f) => { next = f } })
  while (next && t < 400000) { const f: () => void = next; next = null; t += 1000; f() } return { opened, told }
}
test('the home page opens in the very step in which the great Bell is here, and its bar moves until then', () => {
  const q = page(9000); assert.equal(q.opened, 9000); assert.ok(q.told.length > 5 && q.told.every((p, i) => p >= REST && p < 1 && (i === 0 || p >= q.told[i - 1]))); assert.ok(q.told[q.told.length - 1] > q.told[0]); assert.equal(page(0).opened, 0, 'at once when it is here')
})
test('who comes by a link to a place waits for no film', () => { const q = page(60000, { linked: true }); assert.equal(q.opened, 0); assert.equal(q.told.length, 0) })
test('nobody waits for ever: half a minute after the last byte it opens, and after two minutes in any case', () => {
  assert.ok(page(1e9, { stops: 5000 }).opened <= 37000); const q = page(1e9, { stops: 1e9 }); assert.ok(q.opened > 100000 && q.opened <= MOST + 2000, `${q.opened}`)
})
test('a museum that was left opens nothing', () => { assert.equal(page(9000, { gone: 4000 }).opened, -1) })

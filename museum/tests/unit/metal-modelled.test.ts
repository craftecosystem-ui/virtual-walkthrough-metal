import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { provenList } from '../../scripts/deploy/gather.mjs'
import sizes from '../../src/metal/content/dims.json'
import { PIECES } from '../../src/metal/world/collection'
import { oursAt } from '../../src/metal/world/ours'
import { SLOT_BY_ID } from '../../src/metal/world/plan'
import { THINGS, isThing } from '../../src/metal/world/things'

test('what was modelled for the museum stands on places of its own and is no work', () => {
  assert.equal(THINGS.length, 8); assert.equal(new Set(THINGS.map((t) => t.slot)).size, 8)
  for (const t of THINGS) { assert.ok(SLOT_BY_ID[t.slot], t.slot); assert.ok(!PIECES.some((p) => p.slot === t.slot || p.id === t.id), `${t.id} is no work`); assert.ok(isThing(t.id)) }
})
test('each of them has measures, and files whose sums are known', () => {
  const dims = sizes as Record<string, { h: number; fine?: number[] }>, proven = provenList()
  for (const t of THINGS) { assert.equal(dims[t.id]?.h, t.height); assert.equal(dims[t.id].fine?.length, 3); const p = proven.find((q) => q.id === t.id); assert.equal(p?.stand, t.slot); assert.equal(Object.keys(p!.files).length, 3) }
})
test('before each of them the visitor reads that it was modelled for this museum', () => {
  for (const t of THINGS) { const s = SLOT_BY_ID[t.slot], says = [0, 45, 90, 135, 180, 225, 270, 315].map((a) => { const r = (a * Math.PI) / 180; return oursAt({ x: s.x - Math.sin(r) * 1.2, y: 15.4, z: s.z + Math.cos(r) * 1.2 }, r, () => true)?.says }); assert.ok(says.includes('ours.forms'), t.id) }
})
test('a click never opens one of them', () => { const s = fs.readFileSync(new URL('../../src/metal/engine/works.ts', import.meta.url), 'utf8'); assert.match(s, /get aims\(\)[^\n]*!isThing/) })

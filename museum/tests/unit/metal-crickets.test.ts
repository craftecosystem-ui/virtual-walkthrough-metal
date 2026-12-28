import assert from 'node:assert/strict'
import { test } from 'node:test'
import { en } from '../../src/metal/i18n/en'
import { HEARD, ofHour } from '../../src/metal/sound/captions'
import { CRICKETS, FAR, SHY, singing, swell } from '../../src/metal/sound/crickets'
import { hear } from '../../src/metal/sound/rooms'

test('crickets sing by night only, and not in the rain', () => {
  assert.equal(singing('gold'), 0); assert.equal(singing('day'), 0); assert.equal(singing('night'), 1); assert.equal(singing('night', 0.5), 0); assert.ok(singing('night', 0.1) < 1)
})
test('they are heard from the chain to the gate and on the Lip, and never closer to the path than one can walk up to', () => {
  const loud = (x: number, y: number, z: number) => CRICKETS.reduce((s, q) => { const d = Math.hypot(q.at[0] - x, q.at[1] - y, q.at[2] - z), h = d < FAR ? hear([x, y, z], z > 60 || y > 10 ? 'open' : 'hollow', q.at, q.room) : null; return s + (h ? (q.level * 10 ** (-h.low / 20)) / Math.max(1, h.dist) ** 0.8 : 0) }, 0)
  for (const z of [135, 120, 100, 85, 70]) { const v = loud(0, 1.6, z); assert.ok(v > 0.04 && v < 0.5, `${z}: ${v}`) }
  for (const q of CRICKETS) assert.ok(q.level > 0 && q.level < 1 && Math.abs(q.rate - 1) < 0.1); assert.equal(new Set(CRICKETS.map((q) => q.rate)).size, CRICKETS.length); assert.ok(SHY < 10)
})
test('no two keep the same time, and none is ever quite gone', () => {
  for (let k = 0; k < CRICKETS.length; k++) for (let t = 0; t < 400; t += 3) { const v = swell(k, t); assert.ok(v >= 0.099 && v <= 1.001) } assert.notEqual(swell(0, 100).toFixed(3), swell(1, 100).toFixed(3))
})
test('what is heard has its word', () => { assert.deepEqual(ofHour('chain', 'night'), ['crickets']); assert.deepEqual(ofHour('chain', 'gold'), []); assert.deepEqual(ofHour('copper', 'night'), []); for (const h of HEARD) assert.ok(`heard.${h}` in en, h) })

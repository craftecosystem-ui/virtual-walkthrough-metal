import assert from 'node:assert/strict'
import test from 'node:test'
import { en } from '../../src/metal/i18n/en'
import { hallAt, PLAN } from '../../src/metal/world/plan'

test('every hall and deck of the Hold tells what stands in it, and its bridges only the name', () => {
  for (const r of PLAN.rooms.filter((q) => q.id.startsWith('hold-'))) {
    const s = PLAN.stands.filter((q) => q.room === r.id), x = r.p.reduce((n, p) => n + p[0], 0) / r.p.length, z = r.p.reduce((n, p) => n + p[1], 0) / r.p.length, hall = r.id.slice(5)
    if (hall.startsWith('bridge')) assert.equal(hallAt('hold', x, z), null, r.id); else { assert.ok(`hall.${hall}` in en, r.id); for (const q of s) assert.equal(hallAt('hold', q.x, q.z), hall, q.id) }
  }
  assert.equal(hallAt('round', 0, -58), null)
})

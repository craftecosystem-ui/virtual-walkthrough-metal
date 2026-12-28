/** The places in the air: what can be judged without a browser. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { CLEAR, eye, held, ON_OFFER, PERCHES, perchFor } from '../../src/metal/aloft/perch'
import { stationsShown } from '../../src/metal/sutradhar/shown'
import { PLAN, SEES, ZONES } from '../../src/metal/world/plan'

test('air: whatever is asked, the eye stays outside the great rings, above the bridge, and off the straight-down view', () => {
  assert.ok(CLEAR > Math.max(...PLAN.orbits.map((o) => o.r)) + PLAN.sphere.wide / 2)
  for (const p of PERCHES) for (const yaw of [-700, 0, 90, 355]) for (const down of [-90, 0, 45, 120]) for (const far of [0, 130, 1000]) {
    const a = held(p, { yaw, down, far }), e = eye(p, a); assert.ok(a.down < 82 && a.yaw >= 0 && a.yaw < 360)
    assert.ok(Math.hypot(e[0], e[1] - PLAN.sphere.y, e[2]) > CLEAR - 3, `${p.id} ${down} ${far}: ${e}`); assert.ok(e[1] > 15, `${p.id}: ${e[1]}`)
  }
})
test('air: a place for every room, and the outside is what has to be here', () => {
  for (const z of ZONES) assert.ok(ON_OFFER.some((p) => p.id === perchFor(z.id))); assert.equal(perchFor('copper'), 'bells'); assert.equal(perchFor('drawers'), 'whole')
  for (const p of PERCHES) { assert.equal(p.zone, 'chain'); assert.ok(p.far[0] <= p.far[1] && p.far[1] <= p.far[2] && p.down[0] <= p.down[1] && p.down[1] <= p.down[2]) } for (const b of PLAN.bells) assert.ok((SEES.chain as string[]).includes(b.id), b.id)
})
test('panel: the view from above and the eight games are entries of their own', () => {
  assert.equal(stationsShown().filter((s) => s.kind === 'game').length, 8); const s = readFileSync('src/metal/ui/Panel.tsx', 'utf8'); assert.match(s, /id: 'aloft'[^\n]*key: 'U'/); assert.match(s, /id: 'games'[^\n]*GamesPart/)
})

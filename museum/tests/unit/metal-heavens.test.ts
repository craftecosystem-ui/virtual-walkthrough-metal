import assert from 'node:assert/strict'
import { test } from 'node:test'
import { kindIn, placeIn, standing, sunOn } from '../../src/metal/engine/heavens'
import { FLOORS } from '../../src/metal/world/plan'

const R = 180 / Math.PI, near = (a: number, b: number, by: number) => assert.ok(Math.abs(a - b) < by, `${a} is not ${b}`)
test('the sun stands where the almanac has it, at the four turns of the year 2026', () => {
  near(sunOn(new Date('2026-03-20T14:46:00Z')).dec, 0, 0.05); near(sunOn(new Date('2026-06-21T08:25:00Z')).dec, 23.44, 0.05); near(sunOn(new Date('2026-09-23T00:05:00Z')).dec, 0, 0.05); near(sunOn(new Date('2026-12-21T20:50:00Z')).dec, -23.44, 0.05)
})
test('noon lies in the south, six in the morning in the east, and the sun of the chart stands over the hour', () => {
  const day = new Date('2026-12-29T07:00:00Z'), { ra } = sunOn(day); near(standing(12, day).bearing * R, 180, 1e-9); near(standing(6, day).bearing * R, 90, 1e-9)
  for (const h of [0, 7.5, 17.25, 23]) { const s = standing(h, day); near(Math.cos(s.turn - ra / R), Math.cos(s.bearing), 1e-9); near(Math.sin(s.turn - ra / R), Math.sin(s.bearing), 1e-9) }
})
test('the opening of the beam lies on the outer wall at every hour, over the heads and under the vault', () => {
  for (let h = 0; h < 24; h += 0.25) { const p = placeIn(20.4, standing(h, new Date('2026-06-21T00:00:00Z')).bearing), r = Math.hypot(p.x, p.z), y = p.y - FLOORS.sky; assert.ok(r > 16.5 && r < 23.6, `${h}: ${r}`); assert.ok(y > 3 && y < 7.5, `${h}: ${y}`) }
})
test('only the hall of the Sky wears the chart', () => { assert.equal(kindIn('sky', 'vault'), 2); assert.equal(kindIn('sky', 'floor@f0'), 3); assert.equal(kindIn('sky', 'evening'), 0); assert.equal(kindIn('silver', 'vault'), 0) })

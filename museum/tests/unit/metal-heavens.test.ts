import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector3 } from 'three'
import { kindIn, leaning, placeIn, standing, stripIn, sunOn } from '../../src/metal/engine/heavens'
import { FLOORS } from '../../src/metal/world/plan'

const R = 180 / Math.PI, near = (a: number, b: number, by: number) => assert.ok(Math.abs(a - b) < by, `${a} is not ${b}`)
test('the sun stands where the almanac has it, at the four turns of the year 2026', () => {
  near(sunOn(new Date('2026-03-20T14:46:00Z')).dec, 0, 0.05); near(sunOn(new Date('2026-06-21T08:25:00Z')).dec, 23.44, 0.05); near(sunOn(new Date('2026-09-23T00:05:00Z')).dec, 0, 0.05); near(sunOn(new Date('2026-12-21T20:50:00Z')).dec, -23.44, 0.05)
})
test('noon lies in the south, six in the morning in the east, and the stars stand as they truly do', () => {
  const day = new Date('2026-12-29T07:00:00Z'), { ra } = sunOn(day); near(standing(12, day, 88).bearing * R, 180, 1e-9); near(standing(6, day, 88).bearing * R, 90, 1e-9)
  const at = (iso: string) => { const s = standing(12, new Date(iso), 82.5); return (((s.sun * R) % 360) + 360) % 360 }, s = standing(12, day, 88); near(Math.cos(s.turn - ra / R), Math.cos(s.sun), 1e-9)
  near(at('2026-04-15T06:30:00Z'), 180, 0.3); near(at('2026-11-03T06:30:00Z'), 184.1, 0.3) // on the meridian of the Indian clock, by the equation of time: nothing in the middle of April, 16.4 minutes early in November
})
test('the opening of the beam lies on the outer wall at every hour, over the heads and under the vault', () => {
  for (let h = 0; h < 24; h += 0.25) { const p = placeIn(20.4, standing(h, new Date('2026-06-21T00:00:00Z'), 88).bearing), r = Math.hypot(p.x, p.z), y = p.y - FLOORS.sky; assert.ok(r > 16.5 && r < 23.6, `${h}: ${r}`); assert.ok(y > 3 && y < 7.5, `${h}: ${y}`) }
})
test('only the hall of the Sky wears the chart', () => { assert.equal(kindIn('sky', 'vault'), 2); assert.equal(kindIn('sky', 'floor@f0'), 3); assert.equal(kindIn('sky', 'evening'), 0); assert.equal(kindIn('silver', 'vault'), 0) })
test('the hidden strips of the Sky draw no white line, and those of other rooms keep their light', () => { const c = stripIn('sky', 'evening')!; assert.ok(c.every((v) => v > 0 && v < 0.1) && c[0] > c[2]); for (const [room, skin] of [['sky', 'star'], ['last-steps', 'evening'], ['iron', 'evening']]) assert.equal(stripIn(room, skin), null) })
test('the wall cuts no hard edge into the beam: where a line of the beam leaves the wall it has no strength yet', () => {
  let most = -1
  for (let h = 0; h < 24; h += 1.75) {
    const b = standing(h, new Date(), 88).bearing, from = placeIn(20.4, b), to = new Vector3(Math.sin(b) * 17.1, FLOORS.sky, -Math.cos(b) * 17.1), w = to.clone().sub(from).normalize(), s = w.clone().cross(new Vector3(0, 1, 0)).normalize(), k = s.clone().cross(w), wall = leaning(b)
    for (let g = 0; g < 12; g++) {
      const o = s.clone().multiplyScalar(Math.cos(g * 0.5236)).addScaledVector(k, Math.sin(g * 0.5236))
      for (let t = 0; t < 0.6; t += 0.02) { const p = from.clone().lerp(to, t).addScaledVector(o, 0.3 + 0.22 * t), a = Math.atan2(p.x, -p.z); let behind = false; for (let f = 20; f < 24; f += 0.05) { const q = placeIn(f, a); if (q.y <= p.y) { behind = Math.hypot(p.x, p.z) > Math.hypot(q.x, q.z); break } } if (behind) most = Math.max(most, p.clone().sub(from).dot(wall)) }
    }
  }
  assert.ok(most < 0.16, `${most} m before the wall and still behind it`)
})

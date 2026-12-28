import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { look } from '../../src/metal/engine/sight'
import * as P from '../../src/metal/world/plan'

const EYE = 1.62, INDEX = (JSON.parse(readFileSync('public/rooms/index.json', 'utf8')) as { rooms: Record<string, { covers: string[]; bounds: { min: number[]; max: number[] } }> }).rooms
const STOREYS = Object.entries(INDEX).filter(([, r]) => r.covers.includes('shaft')).map(([id, r]) => ({ id, low: r.bounds.min[1], high: r.bounds.max[1] }))
type Floor = keyof typeof P.FLOORS
const seen = (floor: Floor, r: number, from = look) => { const a = Math.atan2(0.9, 14.6), s = from({ x: r * Math.sin(a), y: P.FLOORS[floor] + EYE, z: r * Math.cos(a) }); assert.ok(s, `${floor} ${r}`); return STOREYS.filter((q) => q.low < s.high && q.high > s.low).map((q) => q.id) }

test('through every gate the storey over the own one is there where the arch lets one see it', () => {
  P.THE_GONG.set('mouth')
  for (const [floor, r, id] of [['field', 16, 'shaft-voice'], ['sky', 16, 'shaft-lamp'], ['voice', 14.63, 'shaft-body'], ['house', 20.5, 'shaft-market']] as const) { assert.ok(seen(floor, r).includes(id), `${id} from ${floor} at ${r} m`); assert.ok(!seen(floor, r, P.SIGHT.look).includes(id), 'the table of the plan alone lacks it') }
})
test('in the Mouth the tower goes on over the ring of leaves', () => {
  P.THE_GONG.set('mouth'); for (const r of [13, 17, 19.6]) assert.ok(seen('mouth', r).includes('shaft-house'), `at ${r} m`); assert.ok(seen('mouth', 17).includes('shaft-market')); assert.ok(seen('mouth', 13).includes('shaft-lamp'))
})
test('nothing that was seen is lost, and far from the gates nothing is added', () => {
  P.THE_GONG.set('mouth'); let more = 0, all = 0
  for (const s of P.MUSEUM.spaces) { if (s.id === 'gong') continue; const b = s.out.box; for (let x = b.x0 + 0.3; x < b.x1; x += 2.5) for (let z = b.z0 + 0.3; z < b.z1; z += 2.5) if (s.out.holds(x, z, 0.25)) {
    const e = { x, y: s.floors(x, z)[0] + EYE, z }, a = P.SIGHT.look(e), b = look(e); all++; if (!a || !b) { assert.equal(a, b); continue }
    assert.ok(b.high >= a.high && b.low === a.low && [...a.rooms].every((id) => b.rooms.has(id)) && a.zones.every((id) => b.zones.includes(id)))
    const n = (q: typeof a) => (q.rooms.has('shaft') ? STOREYS.filter((k) => k.low < q.high && k.high > q.low).length : 0); if (n(b) > n(a)) { more++; assert.ok(Math.hypot(x, z) < 30, `${s.id} at ${Math.hypot(x, z).toFixed(1)} m`) }
  } }
  console.log(`${more} of ${all} places draw more`); assert.ok(more > 0)
})

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { outline } from '../../src/metal/world/outline'
import { ARRIVE, layoutOf, PLAN } from '../../src/metal/world/plan'

/** Every floor of the plan, open or not: the arrival points are written for the whole museum. */
const gong = { y: 0, at: 0, still: true, isOpen: () => true } as unknown as Parameters<typeof layoutOf>[1]
const rooms = layoutOf(() => true, gong).rooms.map((r) => ({ id: r.id, level: r.level, out: outline(r.shape) })), rad = Math.PI / 180
const ROUND = ['table', 'house', 'counter', 'scales', 'blade', 'shield', 'struck', 'blown', 'necklace', 'mirror', 'heavens', 'hours', 'images'] as const

test('who arrives in a round room looks along it: no wall within 2.5 m in the first view or at either side, no stand in the way, and works before one', () => {
  for (const zone of ROUND) {
    const [id, [x, z, yaw]] = ARRIVE[zone]!, room = rooms.find((r) => r.id === id)!, storey = rooms.filter((r) => r.level === room.level); assert.ok(room.out.holds(x, z), `${zone} is in ${id}`)
    const free = (a: number) => { const s = Math.sin(a * rad), c = -Math.cos(a * rad); let d = 0.1; while (d < 12 && storey.some((r) => r.out.holds(x + s * d, z + c * d))) d += 0.1; return d }
    for (let a = -90; a <= 90; a += 5) assert.ok(free(yaw + a) >= 2.4, `${zone}: a wall ${free(yaw + a).toFixed(1)} m away, ${a} degrees from the middle`)
    const own = PLAN.stands.filter((s) => storey.some((r) => r.id === s.room)); for (const s of own) assert.ok(Math.hypot(s.x - x, s.z - z) > s.r + 1, `${zone} arrives in ${s.id}`)
    const seen = own.filter((s) => { const d = Math.hypot(s.x - x, s.z - z), a = ((Math.atan2(s.x - x, z - s.z) / rad - yaw + 540) % 360) - 180; return Math.abs(a) < 38 && d < 13 }); assert.ok(seen.length >= 4, `${zone}: ${seen.length} works in the first view`)
  }
})
test('in the House the hearth is in the middle of the first view, a hanging shelf on each side of it', () => {
  for (const [zone, side] of [['house', -1], ['table', 1]] as const) { const [, [x, z, yaw]] = ARRIVE[zone]!, to = (px: number, pz: number) => ((Math.atan2(px - x, z - pz) / rad - yaw + 540) % 360) - 180; assert.ok(Math.abs(to(side * 15.4, 14.8)) < 8); const l = PLAN.stands.filter((s) => s.room === `house-${side < 0 ? 'west' : 'east'}`).map((s) => to(s.x, s.z)); assert.ok(l.some((a) => a > 12 && a < 38) && l.some((a) => a < -12 && a > -38)) }
})
test('every place of the list is on the floor of its own room, not at its edge: the Carillon and the Bazaar lie on a ring, whose middle is the open air beside the great bell', () => {
  for (const [zone, [id, [x, z]]] of Object.entries(ARRIVE)) { if (id === 'gong') continue; const room = rooms.find((r) => r.id === id)!; assert.ok(room?.out.holds(x, z, 0.4), `${zone} is in ${id}`) }
  for (const zone of ['carillon', 'bazaar'] as const) assert.ok(ARRIVE[zone], zone)
})

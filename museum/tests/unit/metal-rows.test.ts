import assert from 'node:assert/strict'
import { test as it } from 'node:test'
import { flamesOf, FLOOR, hidden, lampShape, lightIn, mirrored, roofAt, rowsOfHalf } from '../../src/metal/engine/rows'
import { DataUtils } from 'three'

const half = rowsOfHalf(), hall = mirrored(half, [1])
it('are 456 in a hall, none in a doorway and none in the roof', () => {
  assert.equal(hall.length, 456)
  for (const l of half) { const r = Math.hypot(l.x, l.z); assert.ok(l.y < roofAt(r) - 0.2); if (l.lath && r < 21) assert.ok(!(Math.abs(r - 17.05) < 2.1 && l.y < 3.62)) }
})
it('leave the opening of each niche free', () => { for (const l of half) if (!l.lath) assert.ok(!(Math.abs(l.x - 2.9) < 0.95 && l.y < 1.45)) })
it('burn on the inner side of the wall, every hall alike', () => {
  const f = flamesOf(mirrored(half)); assert.equal(f.length, 912 * 4)
  for (let i = 0; i < f.length; i += 4) { const x = Math.abs(f[i]), z = Math.abs(f[i + 2]); assert.ok(Math.atan2(x, z) < (11 * Math.PI) / 180); assert.ok(z < 21.05 || (x < 1.72 && z < 22.6)); assert.ok(f[i + 1] > FLOOR + 0.5); assert.ok(f[i + 3] < 0.14) }
})
it('light the wall and the room evenly, without holes', async () => {
  const { room, wall } = await lightIn(half), v = DataUtils.fromHalfFloat, at = (r: number, y: number) => v(wall[(Math.round((y / 7.8) * 127) * 160 + Math.round(((r - 11.3) / 11.4) * 159)) * 4])
  assert.ok(room.every((q) => Number.isFinite(v(q)))); assert.ok(at(13.4, 3) > 15 && at(13.4, 3) < 120, String(at(13.4, 3))); assert.ok(at(17, 1) < at(13.4, 2.4))
})
it('are one drawing of few triangles', () => { const g = lampShape(hall, 18); assert.ok(((g.index?.count ?? 0) / 3) * hall.length < 100000 && hall.length > 400) })
it('stay clear of the arch of the gate, and the wall beside it hides their light', () => {
  for (const l of half) if (Math.hypot(l.x, l.z) > 22 && !l.lath) { const g = 1.55 + 0.8 * (1 - (l.x / 1.45) ** 2); assert.ok(l.y > g, `${l.x} ${l.y}`); assert.ok(l.y + l.high < 2.8) }
  assert.equal(hidden(0, 57, 18, 0, 57, 22), false); assert.equal(hidden(2.3, 57, 20, 1.6, 57, 22), true); assert.equal(hidden(2.9, 57, 21.8, 2.9, 57, 18), false); assert.equal(hidden(2.9, 57, 21.8, 1.6, 57, 21.6), true)
})

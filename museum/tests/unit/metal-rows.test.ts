import assert from 'node:assert/strict'
import { test as it } from 'node:test'
import { flamesOf, FLOOR, lampShape, lightIn, mirrored, roofAt, rowsOfHalf } from '../../src/metal/engine/rows'
import { DataUtils } from 'three'

const half = rowsOfHalf(), hall = mirrored(half, [1])
it('are 422 in a hall, none in a doorway and none in the roof', () => {
  assert.equal(hall.length, 422)
  for (const l of half) { const r = Math.hypot(l.x, l.z); assert.ok(l.y < roofAt(r) - 0.2); if (l.lath) assert.ok(!(Math.abs(r - 17.05) < 2.1 && l.y < 3.62)) }
})
it('leave the opening of each niche free', () => { for (const l of half) if (!l.lath) assert.ok(!(Math.abs(l.x - 2.9) < 0.95 && l.y < 1.45)) })
it('burn on the inner side of the wall, every hall alike', () => {
  const f = flamesOf(mirrored(half)); assert.equal(f.length, 844 * 4)
  for (let i = 0; i < f.length; i += 4) { const x = Math.abs(f[i]), z = Math.abs(f[i + 2]); assert.ok(Math.atan2(x, z) < (11 * Math.PI) / 180); assert.ok(z < 21.05); assert.ok(f[i + 1] > FLOOR + 0.5); assert.ok(f[i + 3] < 0.13) }
})
it('light the wall and the room evenly, without holes', async () => {
  const { room, wall } = await lightIn(half), v = DataUtils.fromHalfFloat, at = (r: number, y: number) => v(wall[(Math.round((y / 7.8) * 159) * 208 + Math.round(((r - 11.3) / 11.4) * 207)) * 4])
  assert.ok(room.every((q) => Number.isFinite(v(q)))); assert.ok(at(13.4, 3) > 15 && at(13.4, 3) < 120, String(at(13.4, 3))); assert.ok(at(17, 1) < at(13.4, 2.4))
})
it('are one drawing of few triangles', () => { const g = lampShape(hall, 13); assert.ok(((g.index?.count ?? 0) / 3) * hall.length < 80000) })

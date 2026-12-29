import assert from 'node:assert/strict'
import { test as it } from 'node:test'
import { flamesOf, FLOOR, hidden, lampShape, lightIn, mirrored, nearOf, nearShape, rowsNear, roofAt, rowsOfHalf, SIZES, wallsOf } from '../../src/metal/engine/rows'
import { throughDoors } from '../../src/metal/engine/doubled'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { coarse, FILE, taken } from '../../src/metal/engine/rowsfile'
import { DataUtils, Frustum, type InstancedBufferGeometry, Matrix4, Mesh, PerspectiveCamera } from 'three'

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
it('hang in walls that are drawn one by one, and none is lost', () => assert.equal(wallsOf(hall).reduce((n, l) => n + l.length, 0), hall.length))
it('from within a hall the rooms beside it stand in the oil only where their door is in sight', () => {
  const at = (side: number) => { const m = new Mesh(); m.userData.side = side; return m }, east = at(1), west = at(-1), all = at(0), c = new PerspectiveCamera(60, 16 / 9, 0.1, 100)
  const look = (x: number, z: number, tx: number, tz: number) => { c.position.set(x, 57.62, z); c.lookAt(tx, 57.5, tz); c.updateMatrixWorld(true); throughDoors('lamp', [east, west, all], c); return [east.visible, west.visible, all.visible] }
  assert.deepEqual(look(2.75, 16.6, -10, 8), [false, true, true]); assert.deepEqual(look(0, 16.4, 0, 30), [false, false, false]); assert.deepEqual(look(0, 20.2, 0, 0), [true, true, true]); assert.deepEqual(look(15, 5, 30, 5), [true, true, true])
})
it('have their light in the file as the code reckons it: after a change run scripts/lamp/rows.ts', async () => {
  const z = readFileSync(`public/world/lamp/${FILE}`), file = await taken(gunzipSync(z), SIZES), own = await lightIn(half); assert.ok(z.length < 300_000)
  /* Another machine may round the last place otherwise. */
  for (const k of ['room', 'wall'] as const) { assert.equal(file[k].length, own[k].length); let far = 0; own[k].forEach((v, i) => { far = Math.max(far, k === 'wall' && i % 4 > 1 ? 0 : Math.abs(DataUtils.fromHalfFloat(coarse(v)) - DataUtils.fromHalfFloat(file[k][i])) / (Math.abs(DataUtils.fromHalfFloat(v)) + 0.01)) }); assert.ok(far < 0.01, `${k} ${far}`) }
})
it('are full and round near by, few enough in any view', () => {
  const g = nearShape(hall), each = (g.index?.count ?? 0) / 3, at = hall.map((l) => [l.x, FLOOR + l.y, l.z]), c = new PerspectiveCamera(60, 16 / 9, 0.1, 100); let most = 0
  for (let z = 11.8; z < 20.8; z += 0.5) for (let x = -3.4; x <= 3.4; x += 0.4) if (Math.hypot(x, z) * Math.sin(0.192 - Math.atan2(Math.abs(x), z)) > 0.55) for (let a = 0; a < 360; a += 30) for (const up of [-0.2, 0.2, 0.6]) { c.position.set(x, FLOOR + 1.62, z); c.lookAt(x + Math.sin((a * Math.PI) / 180), FLOOR + 1.62 + up, z + Math.cos((a * Math.PI) / 180)); c.updateMatrixWorld(true); const n = nearOf(at, c, new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse))).length; most = Math.max(most, n) }
  assert.ok(each > 400 && most > 10 && each * most < 24000, `${most} bowls of ${each}`)
  /* At the change it is the simpler one: every point of its outline lies on a line of that. */
  const k = g.getAttribute('coarse'); for (let i = 0; i < k.count; i++) if (k.getX(i) > 0) assert.ok(k.getX(i) < 0.0561 && k.getY(i) > -0.0601 && k.getY(i) < -0.0039)
  console.log(`${most} bowls of ${each} triangles at most`)
})
it('are chosen anew as the eye moves', () => {
  const m = rowsNear(wallsOf(hall), {}, {} as never), pick = m.userData.fullBowls as (c: PerspectiveCamera) => void, c = new PerspectiveCamera(60, 16 / 9, 0.1, 100), g = m.geometry as InstancedBufferGeometry
  c.position.set(-1, FLOOR + 1.62, 15); c.lookAt(-9, FLOOR + 1.8, 13.4); pick(c); const near = g.instanceCount; assert.ok(near > 5, String(near)); assert.ok(near === 0 || g.getAttribute('sides').getX(near - 1) > 9)
  c.position.set(0, FLOOR + 1.62, 5); pick(c); assert.equal(g.instanceCount, 0)
})

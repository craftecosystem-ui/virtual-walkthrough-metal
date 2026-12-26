import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { edge, inside, type Spot } from '../../scripts/rooms/blocked'
import { plotOf } from '../../scripts/rooms/planted'
import { freeWay } from '../../src/metal/engine/leaning'
import { Collider } from '../../src/metal/world/collide'
import { flood, type Disc } from '../../src/metal/world/layout'
import { nears, outOf } from '../../src/metal/world/plot'

const BED: Spot[] = [[0, 0], [4, 0], [4, 1.2], [1.2, 1.2], [1.2, 5], [0, 5]], bed = { what: 'grain', floor: 0, high: 0.9, poly: BED }, plot = plotOf(bed), round = plotOf({ ...bed, poly: [...BED].reverse() })
let seed = 7; const any = (a: number, b: number) => { seed = (seed * 16807) % 2147483647; return a + ((b - a) * seed) / 2147483647 }
test('the edge is where the outline is, in its hollow too, whichever way round it is told', () => {
  for (let i = 0; i < 4000; i++) { const x = any(-2, 6), z = any(-2, 7), d = edge(BED, x, z) * (inside(BED, x, z) ? -1 : 1); for (const o of [plot, round]) { const e = outOf(o, x, z); assert.ok(Math.abs(e.gap - d) < 1e-9); assert.ok(Math.abs(Math.hypot(e.nx, e.nz) - 1) < 1e-9); if (Math.abs(d) > 0.01 && Math.abs(d) < 0.3) assert.ok(outOf(o, x + e.nx * 0.005, z + e.nz * 0.005).gap > e.gap, `${x} ${z}`); assert.equal(nears(o, x, z, 0.3), d < 0.3) } }
  for (const o of [plot, round]) { const e = outOf(o, 2, 0); assert.ok(e.nz < -0.99, 'on the edge itself it points out') }
})
test('a visitor is held out of a bed and walks along it, but stands freely in its hollow', () => {
  const floor = new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), c = new Collider(new MeshBVH(floor)); c.posts = [plot]
  for (let i = 0; i < 400; i++) { const p = new THREE.Vector3(any(-0.2, 4.2), 0, any(-0.2, 5.2)); for (let k = 0; k < 12; k++) c.push(p, 0.4, 1.7, 0.27, []); assert.ok(outOf(plot, p.x, p.z).gap > 0.265, `${p.x} ${p.z}`) }
  assert.ok(c.free(2.6, 0, 3, 0.4, 1.7, 0.27)); assert.ok(!c.free(0.6, 0, 3, 0.4, 1.7, 0.27)); assert.ok(!c.free(2, 1.2, 0.6, 0.4, 1.7, 0.27), 'nobody stands on the grain')
})
test('the finder of ways goes round a bed, also a large one', () => {
  const wide = plotOf({ ...bed, poly: [[-9, -1], [9, -1], [9, 1], [-9, 1]] }), g = { groundY: () => 0, walkable: (x: number, z: number, _y: number, l?: readonly Disc[]) => Math.abs(x) < 12 && Math.abs(z) < 6 && !(l ?? []).some((o) => nears(o, x, z, 0.3)), stairs: [] }, l = flood(g, [{ x: 0, y: 0, z: 4 }], 0.5, [wide]).places
  assert.ok(l.some((p) => p.z < -3)); assert.ok(!l.some((p) => inside(wide.poly as Spot[], p.x, p.z)))
})
test('an eye may lean over low grain, and not into it', () => {
  const about = { rounds: [plot], works: [], cases: [] }; assert.ok(freeWay([2, 1.6, -1], [0, 0, 1], 2, about, 0.15) > 1.9); assert.ok(freeWay([2, 0.6, -1], [0, 0, 1], 2, about, 0.15) < 1)
})
test('four hundred beds cost a step less than half a thousandth of a second', () => {
  const floor = new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), c = new Collider(new MeshBVH(floor)); c.posts = Array.from({ length: 400 }, (_, i) => plotOf({ ...bed, poly: Array.from({ length: 14 }, (_, k) => [(i % 20) * 3 - 30 + Math.cos(k * 0.4488), Math.floor(i / 20) * 3 - 30 + Math.sin(k * 0.4488)] as Spot) }))
  const p = new THREE.Vector3(), t = performance.now(); for (let i = 0; i < 4000; i++) c.push(p.set(any(-30, 28), 0, any(-30, 28)), 0.4, 1.7, 0.27, []); assert.ok((performance.now() - t) / 4000 < 0.5)
})

import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { Glass } from '../../src/metal/engine/glass'
import type { Lighting } from '../../src/metal/engine/metal'
import { seat } from '../../src/metal/engine/seat'
import { layOut, panesOf, through, type Cased } from '../../src/metal/world/cases'
import { raise, SLOT_BY_ID } from '../../src/metal/world/plan'

const s: Cased = { id: 'a', x: 3, y: 16.4, z: -4, yaw: 157.5, case: [0.52, 0.064, 0.4] }, near = (a: number, b: number, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`)
/** The corners as the stand itself is turned: whatever stands on it turns by the same seat. */
const corners = (q: Cased) => { const o = new THREE.Object3D(); seat(o, q); o.updateMatrixWorld(true); const [w, h, d] = q.case!; return [-1, 1].flatMap((x) => [0, 1].flatMap((y) => [-1, 1].map((z) => new THREE.Vector3((x * w) / 2, y * h - 0.008, (z * d) / 2).applyMatrix4(o.matrixWorld)))) }
const points = (l: number[]) => Array.from({ length: l.length / 3 }, (_, i) => new THREE.Vector3(l[i * 3], l[i * 3 + 1], l[i * 3 + 2]))
const lies = (q: Cased, p = panesOf([q])) => { const c = corners(q); for (const v of points(p.position)) assert.ok(Math.min(...c.map((k) => k.distanceTo(v))) < 1e-6, `${v.toArray()} is no corner`); for (const k of c) assert.ok(points(p.position).some((v) => v.distanceTo(k) < 1e-6)) }

test('the panes stand on the stand, turned as it is, 8 mm below the felt', () => {
  for (const yaw of [0, 90, 157.5, 233]) lies({ ...s, yaw })
  const y = points(panesOf([s]).position).map((v) => v.y); near(Math.min(...y), s.y - 0.008); near(Math.max(...y), s.y - 0.008 + 0.064)
  assert.throws(() => lies(s, panesOf([{ ...s, yaw: s.yaw + 30 }])), 'a wrong turn is noticed')
})

test('four sides and a lid, every one facing outwards', () => {
  const p = panesOf([s, { ...s, id: 'b', x: 9 }]); assert.equal(p.index.length, 2 * 5 * 6); assert.deepEqual([...new Set(p.no)], [0, 1])
  const at = points(p.position), n = points(p.normal), mid = new THREE.Vector3(s.x, s.y - 0.008 + 0.032, s.z); for (let i = 0; i < 20; i++) { near(n[i].length(), 1); assert.ok(n[i].dot(at[i].clone().sub(mid)) > 0) }
  for (let i = 0; i < 30; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => at[p.index[i + k]]); assert.ok(b.clone().sub(a).cross(c.clone().sub(a)).dot(n[p.index[i]]) > 0, 'the front of a triangle is its outside') }
})

test('one mesh for all cases, and in a turned place it still lies where the stand is', () => {
  const turn = new THREE.Matrix4().makeRotationY(1.1), g = new Glass([s, { ...s, id: 'b', x: 9 }], turn, {}, {} as Lighting), root = new THREE.Group(); root.matrixAutoUpdate = false; root.matrix.copy(turn); root.add(g.mesh); root.updateMatrixWorld(true)
  const a = g.mesh.geometry.getAttribute('position'), v = new THREE.Vector3().fromBufferAttribute(a as THREE.BufferAttribute, 0).applyMatrix4(g.mesh.matrixWorld); assert.ok(corners(s).some((c) => c.distanceTo(v) < 1e-5))
  const m = g.mesh.material, open = m.uniforms.uOpen.value as THREE.Vector2; assert.ok(m.transparent && !m.depthWrite); for (let i = 0; i < 90; i++) g.step('b', 1 / 60); assert.equal(open.x, 1); assert.ok(open.y > 0.99); for (let i = 0; i < 90; i++) g.step(null, 1 / 60); assert.ok(open.y < 0.01)
})

test('a ray meets the case where its glass is', () => {
  const o = [s.x, s.y + 1, s.z] as const; near(through(s, o, [0, -1, 0]), 1 + 0.008 - 0.064); assert.equal(through(s, o, [0, 1, 0]), Infinity); assert.equal(through(s, [s.x + 1, s.y + 1, s.z], [0, -1, 0]), Infinity); assert.equal(through(s, [s.x, s.y + 0.02, s.z], [1, 0, 0]), 0); assert.equal(through({ ...s, case: undefined }, o, [0, -1, 0]), Infinity)
})

test('several works of one case lie side by side inside it, the first on the left', () => {
  const q = { ...s, yaw: 180 }, r = layOut(q, [0.03, 0.05, 0.02].map((w) => ({ size: [w, 0.02, w] }))); assert.ok(r[0].x < r[1].x && r[1].x < r[2].x); for (const [i, w] of [0.03, 0.05, 0.02].entries()) { assert.ok(Math.abs(r[i].x - q.x) + w / 2 < 0.26 - 0.011); near(r[i].z, q.z) }
  assert.ok(r[1].x - 0.025 > r[0].x + 0.015)
})

test('a room hands its case to the stand, and nonsense is not taken', () => {
  const id = 'brass-3', q = SLOT_BY_ID[id], was = { ...q }; raise(id, 1, undefined, undefined, undefined, { case: [0.5, 0.06, 0.5] }); assert.deepEqual(q.case, [0.5, 0.06, 0.5])
  for (const bad of [[0.5, 0.06], [0.5, -1, 0.5], [NaN, 1, 1]]) { raise(id, 1, undefined, undefined, undefined, { case: bad }); assert.equal(q.case, undefined) }
  Object.assign(q, was)
})

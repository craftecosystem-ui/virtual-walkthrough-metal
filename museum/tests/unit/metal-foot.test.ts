import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import * as THREE from 'three'
import { type Foot, footOf, footUnder, levelAt, lidsOf, SIZE } from '../../src/metal/engine/foot'

const plate = (wide: number, y: number, n = 120) => Array.from({ length: n * n }, (_, i) => [((i % n) / (n - 1) - 0.5) * wide, y, (((i / n) | 0) / (n - 1) - 0.5) * wide]).flat()
const at = (f: NonNullable<ReturnType<typeof footOf>>, x: number, z: number) => f.data[Math.floor(((z - f.min[1]) / (f.max[1] - f.min[1])) * SIZE) * SIZE + Math.floor(((x - f.min[0]) / (f.max[0] - f.min[0])) * SIZE)]

test('a work that touches its stand has a dark seam at its edge, and none at the rim of the picture', () => {
  const f = footOf(plate(0.08, 1.34), 1.34)!; assert.ok(at(f, 0.0385, 0) > 90, `${at(f, 0.0385, 0)}`); assert.ok(at(f, 0.05, 0) < 25, `${at(f, 0.05, 0)}`)
  for (let i = 0; i < SIZE; i++) assert.equal(f.data[i] + f.data[i * SIZE] + f.data[(SIZE - 1) * SIZE + i] + f.data[i * SIZE + SIZE - 1], 0)
})
test('the higher it hangs the weaker it is, and far above there is none', () => {
  const near = at(footOf(plate(0.03, 0.001), 0)!, 0, 0), up = at(footOf(plate(0.03, 0.012), 0)!, 0, 0); assert.ok(near > up, `${near} ${up}`); assert.equal(footOf(plate(0.03, 0.05), 0), null)
})
test('it is laid on the triangles of the stand at that height only', () => {
  const tri = (y: number, x = 0) => [x, y, 0, x + 0.1, y, 0, x, y, 0.1]; assert.equal(levelAt([...tri(1), ...tri(1.2), ...tri(1, 5)], 1, [0, 0], [0.05, 0.05]).length, 9)
})
test('no seam is seen through the thin bottom of an open dish, and the one round its edge stays', () => {
  const y = 1.2, h = 0.0006, r = 0.15, up = [-r, y + h, -r, -r, y + h, r, r, y + h, r, -r, y + h, -r, r, y + h, r, r, y + h, -r], down = up.map((v, i) => (i % 3 === 1 ? y : v)).reduce<number[]>((l, _, i, a) => (i % 9 ? l : [...l, ...a.slice(i, i + 3), ...a.slice(i + 6, i + 9), ...a.slice(i + 3, i + 6)]), [])
  const lids = lidsOf([...up, ...down], null, y); assert.equal(lids.length, 18, 'only what looks up'); assert.equal(lidsOf(up.map((v, i) => (i % 3 === 1 ? y + 0.02 : v)), null, y).length, 0, 'a thick bottom hides it by itself')
  assert.deepEqual(lidsOf([-r, y + h, -r, -r, y + h, r, r, y + h, r, r, y + h, -r], [0, 1, 2, 0, 2, 3], y), up, 'with an index too')
  const points: number[] = []; for (let x = -r; x <= r + 1e-9; x += 0.004) for (let z = -r; z <= r + 1e-9; z += 0.004) points.push(x, y, z)
  const was = footOf(points, y)!, now = footOf(points, y, lids)!; assert.deepEqual(now.min, was.min); for (const x of [0, 0.05, -0.09]) assert.equal(at(now, x, x), 0)
  assert.ok(at(was, 0.1485, 0) > 40, `${at(was, 0.1485, 0)}`); for (const x of [0.1485, 0.152, 0.158]) assert.equal(at(now, x, 0), at(was, x, 0))
})

/** A dish of plain sums: `n` x `n` cells, `wide` metres, its middle `deep` lower than its rim. As three's own geometry, with an index. */
const dish = (wide: number, deep: number, n: number) => { const at: number[] = [], ix: number[] = []; for (let k = 0; k <= n; k++) for (let i = 0; i <= n; i++) { const x = i / n - 0.5, z = k / n - 0.5; at.push(x * wide, (x * x + z * z) * 2 * deep, z * wide); if (i < n && k < n) { const a = k * (n + 1) + i; ix.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2) } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(at), 3)); g.setIndex(ix); return g }
const sum = (f: Foot) => createHash('sha256').update(f.data).digest('hex').slice(0, 12)
test('in small steps the seam is the one that was reckoned in one piece, to the last point', () => {
  for (const [wide, deep, n, is] of [[0.08, 0.03, 150, '05b4618f6945'], [0.5, 0.001, 150, 'a9f2eb7bb536']] as const) {
    const m = new THREE.Mesh(dish(wide, deep, n)), root = new THREE.Group(); root.add(m); root.position.set(3, 1.25, -2); root.updateMatrixWorld(true); const s = footUnder(root, 1.25)
    root.position.y = 9; root.updateMatrixWorld(true) // lifted meanwhile
    let steps = 1, r = s.next(); while (!r.done) { steps++; r = s.next() } assert.equal(sum(r.value!), is); assert.ok(steps > 8, `${steps}`)
  }
})

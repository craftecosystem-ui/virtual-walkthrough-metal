import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { Body, REST } from '../../src/metal/world/body'
import { Collider } from '../../src/metal/world/collide'

const tree = (l: number[][]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(l.flat()), 3)); return new MeshBVH(g) }
const quad = (a: number[], b: number[], c: number[], d: number[]) => [a, b, c, a, c, d]
/** A deck with a low rail along z = 0, open air behind it, and unseen above the rail what only the feet feel. */
const deck = () => new Collider(tree([...quad([-30, 0, 0], [-30, 0, 30], [30, 0, 30], [30, 0, 0]), ...quad([-30, 0, 0], [30, 0, 0], [30, 1.1, 0], [-30, 1.1, 0])]), tree(quad([-30, 1.1, 0], [30, 1.1, 0], [30, 4, 0], [-30, 4, 0])))

test('nobody is pressed over a rail by the stand of a work beside it, walking, running or jumping', () => {
  let near = 0; const lost: string[] = []
  // a low stand is jumped over, and whoever comes down on it is set beside it: on the side of the room
  for (const high of [0.6, 0.94, 2.5]) for (const at of [0.35, 0.65]) for (const r of [0.55, 1.2]) for (const from of [0.4, 0.9]) for (const to of [-0.8, -0.1]) for (const off of [0, 0.25, 0.5, 0.75]) for (const hop of [0, 0.9]) {
    const c = deck(), b = new Body(c); c.posts = [{ x: 0, z: at, r, y0: -0.2, y1: high }]; b.place(-r - 0.6 - off, 0, from); const l = Math.hypot(1, to)
    for (let t = 0; t < 1.4; t += 1 / 60) { b.step(1 / 60, { ...REST, x: 1 / l, z: to / l, run: true, jump: hop > 0 && t % hop < 0.1 }); if (Math.hypot(b.p.x, b.p.z - at) < r + 0.4) near++; if (b.p.z < 0 || b.lost) { lost.push(`stand ${at} ${r} ${high}, from ${from} ${off} towards ${to}, jumping ${hop}: ${b.p.toArray().map((v) => v.toFixed(2))}`); break } }
  }
  assert.ok(near > 1000, 'the stands are felt'); assert.deepEqual(lost, [])
})
test('and beside a stand one still walks along as before', () => {
  const c = deck(), b = new Body(c); c.posts = [{ x: 0, z: 0.5, r: 0.6, y0: -0.2, y1: 2.5 }]; b.place(-3, 0, 2); for (let t = 0; t < 5; t += 1 / 60) b.step(1 / 60, { ...REST, x: 0.97, z: -0.24 }); assert.ok(b.p.x > 1, `${b.p.x}`); assert.ok(b.p.z > 0.2)
})

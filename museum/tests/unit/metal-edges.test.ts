import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { Body, NET, REST } from '../../src/metal/world/body'
import { Collider } from '../../src/metal/world/collide'
import { FIRST, openOf, WHOLE } from '../../src/metal/world/plan'
import { LOOKED, PLAN, rim, type Fall } from './metal-rim'
import { robot, say } from './metal-robot'

const looked = openOf({ ...PLAN, finished: [...LOOKED] })
type P3 = [number, number, number]
const wide = (x0: number, z0: number, x1: number, z1: number, y: number): P3[] => [[x0, y, z0], [x0, y, z1], [x1, y, z1], [x0, y, z0], [x1, y, z1], [x1, y, z0]], tall = (x: number, z0: number, z1: number, y0: number, y1: number): P3[] => [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y0, z0], [x, y1, z1], [x, y1, z0]]
const of = (...l: P3[][]) => new Collider(new MeshBVH(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(l.flat(2)), 3))))
const east = (b: Body, s: number, jump: (t: number) => boolean) => { let low = b.p.y, high = b.p.y; for (let t = 0; t < s; t += 1 / 60) { b.step(1 / 60, { ...REST, x: 1, run: true, jump: jump(t) }); low = Math.min(low, b.p.y); high = Math.max(high, b.p.y) } return { low, high } }

test('nobody climbs a rail or a counter: whoever jumps against it comes down where they stood', () => {
  const b = new Body(of(wide(-4, -4, 2, 4, 0), tall(2, -4, 4, 0, 1.9), wide(2, -4, 2.7, 4, 1.9), wide(2.7, -4, 9, 4, -0.5))); b.place(0, 0, 0)
  const { high } = east(b, 4, (t) => Math.floor(t * 5) % 2 === 0); assert.ok(high < 1.2, `${high}`); assert.ok(b.p.x < 2, say(b.p)); assert.equal(b.lost, 0)
})
test('where there is no floor within four metres one stands at once where one stood well, and never on what is no floor of the plan', () => {
  for (const jump of [false, true]) {
    const b = new Body(of(wide(-6, -4, 4, 4, 0), wide(-6, -4, 40, 4, -20))); b.stands = (x) => x < 1; b.place(-4, 0, 0); for (let t = 0; t < 1; t += 1 / 60) b.step(1 / 60, REST)
    let low = 0; for (let t = 0; t < 5 && !b.lost; t += 1 / 60) low = Math.min(low, east(b, 1 / 60, () => jump).low); assert.equal(b.lost, 1); assert.ok(low > -0.5, `seen falling to ${low}`); assert.ok(b.p.x < 1 && Math.abs(b.p.y) < 0.01, say(b.p))
  }
})
test('a step down, a jump over a narrow gap and a drop that ends on a floor are no falls', () => {
  const b = new Body(of(wide(-6, -4, 2, 4, 0), wide(2.4, -4, 6, 4, 0), wide(6, -4, 9, 4, -0.4), wide(9, -4, 60, 4, 0.4 - NET))); b.place(-2, 0, 0); east(b, 3, (t) => t > 0.4); assert.equal(b.lost, 0); assert.ok(b.p.x > 9 && b.p.y > -NET, say(b.p))
})
test('whoever runs down a stair and jumps lands on it further down', () => {
  const r = robot(looked); let least = 99
  for (const [x, y, z, d] of [[-24.5, 9.1, 49, 106], [-33.5, 15.18, 42, 139], [25.5, 9.36, 50, 235]] as const) { const a = (d * Math.PI) / 180; r.b.place(x, y, z); r.b.lost = 0; for (let t = 0; t < 3; t += 1 / 60) r.tick({ x: Math.sin(a), z: -Math.cos(a), run: true, jump: Math.floor(t * 7) % 2 === 1 }, 1 / 60); assert.equal(r.b.lost, 0, say(r.b.lostAt)); least = Math.min(least, y - r.b.p.y) }
  assert.ok(least > 3, `${least}`)
})

const told = (l: readonly Fall[]) => l.map((f) => `${f.how} ${f.degrees.toFixed(0)}° from ${f.from}: nothing under ${say(f.at)}`)
test('at the foot of the ways in the wall and of the stairs to the lip nobody jumps out', () => {
  assert.ok(rim(looked, { rails: false, about: { x: -3.4, y: 0, z: 24 }, every: 4 }).falls.length > 2, 'without the unseen rails they would')
  for (const [part, x, y, z] of [[looked, -3.4, 0, 24], [looked, 3.4, 0, -24], [WHOLE, 9.5, 0.5, 56], [WHOLE, -9.5, 0.5, 56], [WHOLE, -29, 11, 46.5]] as const) assert.deepEqual(told(rim(part, { about: { x, y, z }, every: 4 }).falls), [])
})
// All edges take hours in a row. Here every 300th; all of them are swept by `scripts/walk/rim.ts <plan> <every> <first>`.
for (const [name, part] of [['what is open', FIRST], ['all storeys but the lip', looked], ['the whole plan', WHOLE]] as const) test(`${name}: nobody who runs or jumps against an edge gets out`, () => { const q = rim(part, { every: 300, first: 7 }); console.log(`${name}: ${q.tries} tries at one of 300 of ${q.edges} edges`); assert.ok(q.tries > 20); assert.deepEqual(told(q.falls), []) })

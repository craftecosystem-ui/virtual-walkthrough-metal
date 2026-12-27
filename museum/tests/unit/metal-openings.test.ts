import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { triangles } from '../../src/metal/engine/beyond'
import { closet, type Corner, type End, ends, inAir, leaves, openingIn, sized } from '../../src/metal/engine/shut'
import { outline } from '../../src/metal/world/outline'
import { gongOf, layoutOf, openOf, PLAN } from '../../src/metal/world/plan'

type V3 = [number, number, number]
const way = (more: Partial<End> = {}): End => ({ from: 'here', to: 'there', at: [3, 7], out: [0.6, 0.8], wide: 2, ...more }), FLOOR = 5
/** A flat rectangle `k` behind the end of the way, told in metres to the side and above the floor. */
const slab = (x0: number, x1: number, y0: number, y1: number, k: number, e = way()): V3[][] => { const p = (x: number, y: number): V3 => [e.at[0] - e.out[1] * x + e.out[0] * k, FLOOR + y, e.at[1] + e.out[0] * x + e.out[1] * k]; return [[p(x0, y0), p(x1, y0), p(x1, y1)], [p(x0, y0), p(x1, y1), p(x0, y1)]] }
const each = (l: V3[][]) => (take: (a: Corner, b: Corner, c: Corner) => void) => { for (const [a, b, c] of l) take(a, b, c) }
const frame = (left: number, right: number, high: number, k = 0) => [...slab(-6, -left, 0, 9, k), ...slab(right, 6, 0, 9, k), ...slab(-6, 6, high, 9, k)]
const size = (s: { position: number[] }, e: End, floor = FLOOR) => { let half = 0, high = 0; for (let i = 0; i < s.position.length; i += 3) { half = Math.max(half, Math.abs((s.position[i + 2] - e.at[1]) * e.out[0] - (s.position[i] - e.at[0]) * e.out[1])); high = Math.max(high, s.position[i + 1] - floor) } return { half, high } }

test('the opening is read from the shapes of the room, to its farther side', () => {
  const o = openingIn(each(frame(1.6, 1.8, 3.4)), way(), FLOOR); assert.ok(typeof o === 'object'); assert.ok(Math.abs(o.half - 1.8) < 0.05 && Math.abs(o.high - 3.4) < 0.05, JSON.stringify(o))
  const lamp = openingIn(each([...frame(1.6, 1.8, 3.4), ...slab(-0.2, 0.2, 2.6, 2.9, 0)]), way(), FLOOR); assert.ok(typeof lamp === 'object'); assert.deepEqual([lamp.half, lamp.high], [o.half, o.high], 'a lamp that hangs in it takes nothing from it')
})
test('the closed door covers its opening whatever the plan says, and the closet covers the door', () => {
  for (const [half, high] of [[1.2, 2.4], [1.8, 3.5], [2.6, 4.4]]) {
    const q = sized(way({ wide: 1.9 }), FLOOR, each(frame(half, half, high))); assert.ok(q); const door = size(leaves(q, FLOOR), q), back = size(closet(q, FLOOR), q)
    assert.ok(door.half > half + 0.3 && door.high > high + 0.2, `${half} ${JSON.stringify(door)}`); assert.ok(back.half > door.half && back.high > door.high); assert.ok(door.half < Math.max(half, 0.95) + 0.6 && door.high < Math.max(high, 3.3) + 0.5)
  }
})
test('beside a narrow frame nothing of the closet stands out', () => {
  const narrow = sized(way({ wide: 1.9 }), FLOOR, each([...slab(-1.46, -1.2, 0, 3.6, 0), ...slab(1.2, 1.46, 0, 3.6, 0), ...slab(-1.46, 1.46, 3.4, 3.6, 0)])); assert.ok(narrow); const back = size(closet(narrow, FLOOR), narrow), door = size(leaves(narrow, FLOOR), narrow); assert.ok(back.half <= 1.46 && back.half > 1.2 + 0.03, JSON.stringify(back)); assert.ok(back.high > 3.6); assert.ok(door.half < back.half && door.half > 1.2)
})
test('no edge of the closet stands out of a wall that curves away', () => {
  const bent = (x: number) => x * x / 22, l: V3[][] = []; for (let x = -4; x < 4; x += 0.1) { const m = x + 0.05; l.push(...slab(x, x + 0.1001, Math.abs(m) < 1.8 ? 3.5 : 0, 7, bent(m))) }
  const q = sized(way({ wide: 1.9 }), FLOOR, each(l)); assert.ok(q); const b = closet(q, FLOOR); let seen = 0
  for (let i = 0; i < 48; i += 3) { const x: number = b.position[i] - q.at[0], z: number = b.position[i + 2] - q.at[1], k: number = x * q.out[0] + z * q.out[1], a: number = z * q.out[0] - x * q.out[1]; assert.ok(k > bent(a), `${a} ${k}`); if (k < 0.4) seen++ } assert.ok(seen > 0)
})
test('without a frame the plan tells the width, and before a wall of the room stands no door', () => {
  const rail = slab(-6, 6, 0, 1, 0), free = sized(way(), FLOOR, each(rail)); assert.deepEqual(free, way()); assert.equal(openingIn(each([]), way(), FLOOR), 'open')
  assert.equal(sized(way(), FLOOR, each(slab(-6, 6, 0, 9, 0))), null); assert.equal(sized(way(), FLOOR, each(slab(-1.2, 1.2, 0, 2.8, 1.7))), null, 'the wall stands a little behind the end'); assert.deepEqual(sized(way(), FLOOR, each(slab(-6, 6, 0, 9, 3))), way())
})

interface Info { covers: string[]; glb: string }
const { rooms } = JSON.parse(readFileSync('public/rooms/index.json', 'utf8')) as { rooms: Record<string, Info> }, part = openOf({ ...PLAN, finished: Object.keys(rooms) }), LAYOUT = layoutOf(part, gongOf(part)), built = new Set(Object.values(rooms).flatMap((r) => r.covers)), form = new Map(LAYOUT.rooms.map((r) => [r.id, { out: outline(r.shape), y: r.y ?? 0 }]))
const closed = Object.entries(rooms).flatMap(([id, r]) => (id === 'outside' ? [] : ends(LAYOUT.doors, new Set(r.covers), (q) => built.has(q), (q, x, z) => !!form.get(q)?.out.holds(x, z)).filter((q) => !inAir(q.to)).map((q) => ({ id, r, q }))))
const read = async (file: string) => {
  const { NodeIO } = await import('@gltf-transform/core'), { ALL_EXTENSIONS } = await import('@gltf-transform/extensions'), { MeshoptDecoder } = await import('meshoptimizer'); await MeshoptDecoder.ready
  const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(file), l: THREE.Mesh[] = []
  for (const n of doc.getRoot().listNodes()) for (const p of n.getMesh()?.listPrimitives() ?? []) { const g = new THREE.BufferGeometry(), a = p.getAttribute('POSITION')!, e: number[] = [], v = new Float32Array(a.getCount() * 3); for (let i = 0; i < a.getCount(); i++) v.set(a.getElement(i, e), i * 3); g.setAttribute('position', new THREE.BufferAttribute(v, 3)); const ix = p.getIndices(); if (ix) g.setIndex([...ix.getArray()!]); const m = new THREE.Mesh(g); m.matrixWorld.fromArray(n.getWorldMatrix()); l.push(m) }
  return l
}
test('every opening to a room that is not built is covered by its closed door', { skip: !closed.every(({ r }) => existsSync(`public${r.glb}`)) && 'the packed rooms are not here' }, async (t) => {
  const shapes = new Map<string, THREE.Mesh[]>()
  for (const { id, r, q } of closed) {
    if (!shapes.has(id)) shapes.set(id, await read(`public${r.glb}`)); const f = form.get(q.from)!, floor = typeof f.y === 'function' ? f.y(...q.at) : f.y, all = triangles(shapes.get(id)!), o = openingIn(all, q, floor), s = sized(q, floor, all), name = `${q.from} to ${q.to}`
    if (typeof o === 'string') { t.diagnostic(`${name}: plan ${q.wide}, ${s ? 'no frame, door by the plan' : 'closed by the wall of the room, no door'}`); assert.ok(!s || o === 'open'); continue }
    const door = s && size(leaves(s, floor), s, floor); assert.ok(door); const w = door.half * 2, h = door.high
    t.diagnostic(`${name}: plan ${q.wide}, opening ${(o.half * 2).toFixed(2)} x ${o.high.toFixed(2)}, door ${w.toFixed(2)} x ${h.toFixed(2)}, closet from ${s.front?.toFixed(2)}, before ${(q.wide + 1).toFixed(2)} x 3.60`); assert.ok(w > o.half * 2 + 0.05 && h > o.high + 0.02, name)
  }
})

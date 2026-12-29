import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import type { Engine } from '../../src/metal/engine/engine'
import { aimAt } from '../../src/metal/engine/walkto'
import { beforeWork } from '../../src/metal/world/before'
import { layOut, pointed } from '../../src/metal/world/cases'
import { beside, faceOf, NEAR, nearOf, SMALL, viewOf } from '../../src/metal/world/near'
import { SLOT_BY_ID, type Slot } from '../../src/metal/world/plan'
import { pointedAt } from '../../src/metal/xr/aim'

const home: Slot = { ...SLOT_BY_ID['brass-3'], case: [0.52, 0.064, 0.52] }, wide = [0.028, 0.05, 0.022]
const works = layOut(home, wide.map((w) => ({ size: [w, 0.02, w] }))).map((slot, i) => ({ piece: { id: `w${i}` }, slot, radius: wide[i] / 2, tall: 0.02 }))
const front = (m = 1.2) => new THREE.Vector3(home.x + Math.sin((home.yaw * Math.PI) / 180) * m, home.y + 0.66, home.z - Math.cos((home.yaw * Math.PI) / 180) * m)
type Over = (typeof works)[number] | null
/** The pointer over a point, with a floor or wall `wall` metres away and `over` as the work the old search finds. */
function aim(at: THREE.Vector3, { all = works, wall = 9, over = null }: { all?: typeof works; wall?: number; over?: Over } = {}) {
  const camera = new THREE.PerspectiveCamera(60, 1.6, 0.12, 100); camera.position.copy(front()); camera.lookAt(at); camera.updateMatrixWorld(true)
  const e = { camera, visitor: { pos: new THREE.Vector3(home.x, home.y - 1, home.z), body: { c: { cast: () => wall } } }, placed: new Map(), floorOf: () => [], stall: { aim: () => null }, strike: () => null, pick: () => over, pickCase: (o: [number, number, number], d: [number, number, number]) => pointed(all, o, d, () => home) }
  return aimAt(e as unknown as Engine, new THREE.Vector2(0, 0))
}
const mid = (q: (typeof works)[number]) => new THREE.Vector3(q.slot.x, q.slot.y + q.tall / 2, q.slot.z)

test('a click goes through the glass to the work it is meant for, each by itself', () => {
  for (const q of works) assert.deepEqual(aim(mid(q)), { k: 'work', id: q.piece.id, far: false })
  for (const q of works) assert.deepEqual(aim(mid(q), { over: works[0] }), { k: 'work', id: q.piece.id, far: false }, 'whatever the wide old search says')
})

test('a click on the glass beside the works still leads to the nearest of them', () => {
  const a = aim(mid(works[2]).lerp(mid(works[1]), -0.5)); assert.ok(a?.k === 'work' && a.id === 'w2')
})

test('an empty case, a wall before it and a nearer work are as they were', () => {
  const at = mid(works[1]); assert.notEqual(aim(at, { all: [] })?.k, 'work'); assert.notEqual(aim(at, { wall: 0.5 })?.k, 'work')
  const p = front(0.7), near = { piece: { id: 'near' }, slot: { ...home, id: 'other', x: p.x, z: p.z }, radius: 0.1, tall: 0.6 }, a = aim(at, { over: near }); assert.ok(a?.k === 'work' && a.id === 'near')
})

test('small works fill the picture and nothing of them is cut off; large ones are seen as before', () => {
  for (const [tall, radius] of [[0.03, 0.015], [0.002, 0.012], [0.063, 0.04], [0.02, 0.06]]) for (const [fov, aspect] of [[60, 1.78], [74, 0.5]]) {
    const v = viewOf(tall, radius, fov, aspect), high = 2 * v.dist * Math.tan((fov * Math.PI) / 360), part = Math.max(tall / high, (radius * 2) / high, (radius * 2) / (high * aspect)); assert.ok(v.small && part > 0.33 && part < 1, `${tall} m fills ${part}`)
    for (const d of [v.dist, v.least]) { const n = nearOf(tall, radius, d); assert.ok(n < d - Math.hypot(radius, tall / 2), `cut at ${n}`) }
  }
  const v = viewOf(1.2, 0.4, 60, 1.78); assert.deepEqual(v, { small: false, dist: 1.2 * 1.32 + 0.3, least: 1.2 * 0.4 + 0.1, most: 1.2 * 3.2 + 1, pitch: 0.06, high: 1.1, lift: 0 }); assert.equal(nearOf(1.2, 0.4, 0.5), NEAR); assert.equal(nearOf(0.03, 0.015, 1), NEAR)
  const a = viewOf(SMALL - 1e-6, 0.05, 60, 1.78).dist, b = viewOf(SMALL, 0.05, 60, 1.78).dist; assert.ok(Math.abs(a - b) < 1e-3, 'no jump between small and large')
})

test('a click beside the work is told from one on it', () => {
  const q = { ...works[1], mid: mid(works[1]) }, o = front().toArray(), to = (p: THREE.Vector3) => p.clone().sub(front()).normalize().toArray(); assert.equal(beside(q, { o, d: to(mid(q)) }), false); assert.equal(beside(q, { o, d: to(mid(q).add(new THREE.Vector3(0, 0.1, 0))) }), true)
})

test('one is led nearer to a small work than to a large one', () => {
  const far = (tall: number) => { const p = beforeWork([], home, tall)!; return Math.hypot(p[0] - home.x, p[1] - home.z) }; assert.ok(far(0.03) < 1.6); assert.ok(far(0.6) > 1.6)
})

test('in the headset the hand means the work it points at, also among neighbours', () => {
  const from = front(), list = works.map((q) => ({ id: q.piece.id, slot: home.id, height: q.tall, radius: q.radius, x: q.slot.x, z: q.slot.z })), at = (q: (typeof works)[number], l = list) => pointedAt(from.toArray(), mid(q).sub(from).normalize().toArray(), l)
  for (const q of works) { assert.equal(at(q), q.piece.id); assert.equal(at(q, [...list].reverse()), q.piece.id) }
})
test('a coin that lies tipped towards the visitor is looked at straight in the face', () => {
  const lean = (a: number) => { const c = Math.cos((a * Math.PI) / 180), n = Math.sin((a * Math.PI) / 180); return [[1, 0, 0], [0, c, -n], [0, n, c]] }, coin = [0.0152, 0.0152, 0.002], deg = (r?: number) => Math.round((r! * 180) / Math.PI) + 0
  assert.equal(deg(faceOf(coin, lean(-68))), 68); assert.equal(deg(faceOf(coin, lean(112))), 68, 'the other face up'); assert.equal(deg(faceOf(coin, lean(0))), 0)
  assert.equal(faceOf(coin), undefined, 'without a pose'); assert.equal(faceOf([0.02, 0.02, 0.015], lean(-68)), undefined, 'not thin')
  assert.equal(deg(viewOf(0.0075, 0.0076, 60, 1.78, faceOf(coin, lean(-68))).pitch), 68); assert.equal(viewOf(0.0152, 0.0076, 60, 1.78, 0).pitch, 0.3, 'one that stands is seen from a little above, as before'); assert.equal(viewOf(0.0152, 0.0076, 60, 1.78).pitch, 0.3); assert.equal(viewOf(1.2, 0.4, 60, 1.78, 1.2).pitch, 0.06, 'a large work as before')
})

import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { seat, type Seat } from '../../src/metal/engine/seat'
import { PIECES } from '../../src/metal/world/collection'
import { SLOT_BY_ID, raise } from '../../src/metal/world/plan'

type Put = (root: THREE.Object3D, slot: Seat, below: number) => void
const slot: Seat = { x: 3, y: 1.2, z: -4, yaw: 157.5 }, near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`)
const at = (s: Seat, p: [number, number, number], turn = 0, spin = 0) => { const o = new THREE.Object3D(); seat(o, s, turn, spin); o.updateMatrixWorld(true); return new THREE.Vector3(...p).applyMatrix4(o.matrixWorld).sub(new THREE.Vector3(s.x, s.y, s.z)) }
const ahead = (s: Seat) => new THREE.Vector3(Math.sin((s.yaw * Math.PI) / 180), 0, -Math.cos((s.yaw * Math.PI) / 180))

test('a pin goes as deep into the stand as its file says, and not twice as deep', () => {
  const sunk = PIECES.filter((p) => p.below), check = (put: Put) => { for (const p of sunk) { const o = new THREE.Object3D(), s = SLOT_BY_ID[p.slot]; put(o, s, p.below!); o.updateMatrixWorld(true); near(new THREE.Vector3(0, -p.below!, 0).applyMatrix4(o.matrixWorld).y, s.y - p.below!) } }
  assert.ok(sunk.length > 0); check((o, s) => { seat(o, s) })
  assert.throws(() => check((o, s, below) => { seat(o, s); o.position.y -= below }))
})

test('a tilted work leans to the side that is named and keeps its place', () => {
  const lean = (to: 'front' | 'back' | 'left' | 'right', yaw = slot.yaw) => at({ ...slot, yaw, tilt: { by: 35, to } }, [0, 1, 0]), s35 = Math.sin((35 * Math.PI) / 180), side = ahead(slot).cross(new THREE.Vector3(0, 1, 0))
  const check = (top: THREE.Vector3, to: THREE.Vector3) => { near(top.y, Math.cos((35 * Math.PI) / 180)); near(top.dot(to), s35) }
  check(lean('front'), ahead(slot)); check(lean('back'), ahead(slot).negate()); near(Math.abs(lean('right').dot(side)), s35); near(lean('right').dot(side), -lean('left').dot(side))
  for (const yaw of [0, 90, 200]) check(lean('front', yaw), ahead({ ...slot, yaw }))
  assert.throws(() => check(lean('back'), ahead(slot))); assert.throws(() => check(at(slot, [0, 1, 0]), ahead(slot)))
  near(at({ ...slot, tilt: { by: 35, to: 'front' } }, [0, 0, 0]).length(), 0)
})

test('the right hand of a work is the right hand of who looks at it', () => {
  const s = { ...slot, yaw: 180 }, x = at(s, [1, 0, 0]); near(x.x, 1); assert.ok(at({ ...s, tilt: { by: 35, to: 'right' } }, [0, 1, 0]).x > 0.5); assert.ok(at({ ...s, tilt: { by: 35, to: 'left' } }, [0, 1, 0]).x < -0.5)
})

test('a room hands its tilt to the stand, and nonsense is not taken', () => {
  const s = SLOT_BY_ID['thread-5'], was = { ...s }
  raise('thread-5', 1.3, undefined, 22.5, { by: 35, to: 'front' }); assert.deepEqual(s.tilt, { by: 35, to: 'front' })
  for (const bad of [{ by: 135, to: 'front' }, { by: NaN, to: 'front' }, { by: 20, to: 'up' }] as never[]) { raise('thread-5', 1.3, undefined, 22.5, bad); assert.equal(s.tilt, undefined) }
  Object.assign(s, was)
})

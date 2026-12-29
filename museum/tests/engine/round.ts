import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { Engine } from '../../src/metal/engine/engine'
import { ahead, great, roundStep } from '../../src/metal/engine/round'
import { Works, type Placed } from '../../src/metal/engine/works'
import { PIECES } from '../../src/metal/world/collection'
import * as P from '../../src/metal/world/plan'
import built from './opened.stands.json'

for (const [id, s] of Object.entries(built as unknown as Record<string, { top: number; at?: [number, number]; turn?: number; tilt?: P.Tilt; shift?: number[] }>)) P.raise(id, s.top, s.at, s.turn, s.tilt, s)
const V = THREE.Vector3, e = { scene: new THREE.Scene(), u: { uExpo: { value: 1 } }, lights: { expo: () => ({ value: 1 }) }, house: { ofSlot: () => ({}), lampsOn: () => null } }, works = new Works(e as unknown as Engine)
works.set(PIECES); const open = [...works.placed.values()].filter((q) => q.dims), large = open.filter(great), FURNACE = open.find((q) => q.piece.id.startsWith('d6a39f45'))!
type Cast = (from: THREE.Vector3, to: THREE.Vector3, far: number) => number
/** The engine's own opening and its own frames. */
function opened(q: Placed, cast?: Cast, small = false) {
  const camera = new THREE.PerspectiveCamera(60, 1920 / 1080, 0.12, 100), house = { small, awaits: (): string[] => [], beside: new Set<string>() as ReadonlySet<string> }, m = Object.create(Engine.prototype) as Engine
  for (const [k, value] of Object.entries({ camera, scale: 1, works, unwind: new Map(), stood: () => q, visitor: { pos: new V(), yaw: 0, pitch: 0, body: cast ? { c: { cast, posts: [] } } : null, from: () => {} }, last: null, inspect: null, fov: 60, house })) Object.defineProperty(m, k, { value, writable: true, configurable: true })
  const o = m as unknown as { inspectFrame(dt: number): void; inspect: { yaw: number; dist: number; spin: number } }; m.openPiece(q.piece.id); for (let i = 0; i < 40; i++) o.inspectFrame(1); camera.updateMatrixWorld(true)
  return { m, o, camera, house, run: (n: number, each = () => {}) => { for (let i = 0; i < n; i++) { o.inspectFrame(1 / 30); each() } camera.updateMatrixWorld(true) } }
}
/** Whether a point lies within the box of a work, as it stands. */
const within = (q: Placed, p: THREE.Vector3) => { const { w, h, d } = q.dims!; return new THREE.Box3(new V(-w / 2, 0, -d / 2), new V(w / 2, h, d / 2)).containsPoint(p.clone().applyMatrix4(q.root.matrixWorld.clone().invert())) }
const corners = (q: Placed) => { const { w, h, d } = q.dims!; q.root.updateMatrixWorld(true); return [-1, 1].flatMap((x) => [0, 1].flatMap((y) => [-1, 1].map((z) => new V((x * w) / 2, y * h, (z * d) / 2).applyMatrix4(q.root.matrixWorld)))) }

test('a great work stays on its floor when it is turned, and the eye goes all the way round it, never into it', (t) => {
  assert.ok(FURNACE && great(FURNACE) && large.length < open.length / 4, `${large.length} of ${open.length}`); t.diagnostic(`${large.length} great works`)
  for (const q of large) for (const way of [-1, 1]) {
    const s = opened(q), stood = q.root.matrixWorld.toArray(), from = s.o.inspect.yaw, free = !within(q, s.camera.position)
    for (let i = 0; i < 20; i++) { s.m.orbit(way * 0.35, 0); s.run(20, () => assert.ok(!free || !within(q, s.camera.position), `${q.piece.id}: the eye is in it`)) } s.run(60)
    assert.deepEqual(q.root.matrixWorld.toArray(), stood, `${q.piece.id} left its place`); assert.equal(s.o.inspect.spin, 0); assert.ok(Math.abs(s.o.inspect.yaw - from + way * 7) < 1e-3, `${q.piece.id}: ${s.o.inspect.yaw - from}`); s.m.closePiece()
  }
})
test('it goes the same way in the picture as a work turned about itself', () => {
  const q = FURNACE, s = opened(q), old = s.camera.clone(), seen = (c: THREE.Camera) => corners(q).map((p) => p.applyMatrix4(c.matrixWorldInverse).x); old.updateMatrixWorld(true); const was = seen(old)
  works.turn(q, 0.2); const spun = seen(old).map((x, i) => x - was[i]); works.turn(q, 0); s.m.orbit(-0.2, 0); s.run(90); const gone = seen(s.camera).map((x, i) => x - was[i]); assert.ok(spun.reduce((n, x, i) => n + x * gone[i], 0) > 0.9 * spun.reduce((n, x) => n + x * x, 0))
})
test('a small work still turns about itself before an eye that stays', () => {
  const q = open.find((k) => !great(k) && k.tall > 0.2)!, s = opened(q), at = s.camera.position.clone(); s.m.orbit(-0.35, 0); s.run(90); assert.ok(Math.abs(s.o.inspect.spin - 0.35) < 1e-3); assert.ok(s.camera.position.distanceTo(at) < 1e-6); s.m.closePiece(); works.turn(q, 0)
})
test('on a weak machine a great work turns about itself, round and back, also while rooms are missing on both sides', () => {
  const q = FURNACE, s = opened(q, undefined, true), at = s.camera.position.clone(), yaw = s.o.inspect.yaw; Object.defineProperty(s.m, 'lackAt', { value: () => ['hold-hand'], configurable: true })
  for (const way of [-1, 1]) { const from = s.o.inspect.spin; for (let i = 0; i < 20; i++) { s.m.orbit(way * 0.35, 0); s.run(20) } s.run(60); assert.ok(Math.abs(s.o.inspect.spin - from + way * 7) < 1e-3, `${s.o.inspect.spin - from}`) }
  assert.equal(s.o.inspect.yaw, yaw); assert.ok(s.camera.position.distanceTo(at) < 1e-6); assert.equal(s.house.beside.size, 0); s.m.closePiece(); works.turn(q, 0)
})
test('from its stop before a wall the eye goes back the way it came', () => {
  const q = FURNACE, yaw = opened(q).o.inspect.yaw, side = new V(Math.sin(yaw + Math.PI / 2), 0, -Math.cos(yaw + Math.PI / 2)), s = opened(q, (_, d) => (d.dot(side) > 0.7 ? 2 : Infinity))
  for (let i = 0; i < 30; i++) { s.m.orbit(-0.35, 0); s.run(10) } const stop = s.o.inspect.yaw; assert.ok(stop - yaw > 0.1 && stop - yaw < Math.PI, `${stop - yaw}`)
  for (let i = 0; i < 4; i++) { s.m.orbit(0.2, 0); s.run(30) } assert.ok(stop - s.o.inspect.yaw > 0.7, `${stop - s.o.inspect.yaw}`); s.m.closePiece()
})
test('the eye stops before a wall that would press it into the work', () => {
  const q = FURNACE, yaw = opened(q).o.inspect.yaw
  for (const way of [-1, 1]) { const side = new V(Math.sin(yaw - way * (Math.PI / 2)), 0, -Math.cos(yaw - way * (Math.PI / 2))), s = opened(q, (_, d) => (d.dot(side) > 0.7 ? 2 : Infinity)); assert.ok(!within(q, s.camera.position)); for (let i = 0; i < 30; i++) { s.m.orbit(way * 0.35, 0); s.run(10, () => assert.ok(!within(q, s.camera.position), 'pressed into it')) } }
})
test('the eye does not go where a room is missing: it is asked for, and the way is free once it is here', () => {
  let late = true; const q = FURNACE, s = opened(q), from = s.o.inspect.yaw
  Object.defineProperty(s.m, 'lackAt', { value: (p: { yaw: number }) => (late && Math.abs(p.yaw - from) > 0.5 ? ['hold-hand'] : []), configurable: true });
  for (let i = 0; i < 6; i++) { s.m.orbit(-0.35, 0); s.run(20) } assert.ok(s.o.inspect.yaw - from < 0.5 && s.o.inspect.yaw - from > 0.1, `${s.o.inspect.yaw - from}`); assert.deepEqual([...s.house.beside], ['hold-hand'])
  late = false; for (let i = 0; i < 6; i++) { s.m.orbit(-0.35, 0); s.run(20) } assert.ok(s.o.inspect.yaw - from > 1); assert.equal(s.house.beside.size, 0)
})
test('however hard it is pushed, the eye goes round quietly, and comes to rest', () => {
  let left = 0; for (let i = 0; i < 50; i++) left = ahead(left, 1); assert.ok(left <= 1.2); let most = 0, n = 0; while (left && n++ < 1000) { const by = roundStep(left, 1 / 60); most = Math.max(most, by * 60); left -= by } assert.ok(most <= 1.4 + 1e-9, `${most}`); assert.equal(left, 0)
})

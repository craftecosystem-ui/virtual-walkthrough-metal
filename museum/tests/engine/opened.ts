import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import dims from '../../src/metal/content/dims.json'
import { Engine } from '../../src/metal/engine/engine'
import { middleOf } from '../../src/metal/engine/seat'
import { Works, type Placed } from '../../src/metal/engine/works'
import { PIECES } from '../../src/metal/world/collection'
import { faceOf, nearOf, viewOf } from '../../src/metal/world/near'
import * as P from '../../src/metal/world/plan'
import { plainId } from '../../src/metal/world/twins'
import built from './opened.stands.json'

/** The stands of the rooms as they are packed: how high, where, and how each holds its work. */
for (const [id, s] of Object.entries(built as unknown as Record<string, { top: number; at?: [number, number]; turn?: number; tilt?: P.Tilt; shift?: number[] }>)) P.raise(id, s.top, s.at, s.turn, s.tilt, s)
const V = THREE.Vector3, e = { scene: new THREE.Scene(), u: { uExpo: { value: 1 } }, lights: { expo: () => ({ value: 1 }) }, house: { ofSlot: () => ({}), lampsOn: () => null } }, works = new Works(e as unknown as Engine)
works.set(PIECES); const all = [...works.bodies].filter((q) => q.dims), open = [...works.placed.values()].filter((q) => q.dims), moved = (q: Placed) => !!(q.slot.pose || q.slot.shift || q.slot.tilt), table = dims as unknown as Record<string, { h: number; points?: number[][] }>
/** What of a work is drawn, straight from the matrix it is drawn with: the corners of its box, or its true points where they are known. */
function drawn(q: Placed): THREE.Vector3[] {
  q.root.updateMatrixWorld(true); const { w, h, d } = q.dims!, own = q.real && table[plainId(q.piece.id).replace(/\*$/, '')].points
  return (own ?? [-1, 1].flatMap((x) => [0, 1].flatMap((y) => [-1, 1].map((z) => [(x * w) / 2, y * h, (z * d) / 2])))).map(([x, y, z]) => new V(x, y, z).applyMatrix4(q.root.matrixWorld))
}
const boxOf = (l: THREE.Vector3[]) => new THREE.Box3().setFromPoints(l)
const SHAPES = { laptop: [60, 1920 / 1080], phone: [74, 390 / 844] } as const
/** The engine's own opening and its own frames, until the eye stands still. No wall is near it. */
function opened(q: Placed, [fov, aspect]: readonly [number, number], turned = 0) {
  const camera = new THREE.PerspectiveCamera(fov, aspect, 0.12, 100), m = Object.create(Engine.prototype) as Engine, o = m as unknown as { inspectFrame(dt: number): void; lens(): void; inspect: { view: ReturnType<typeof viewOf>; to: number } }
  const set = (k: string, value: unknown) => Object.defineProperty(m, k, { value, writable: true, configurable: true })
  for (const [k, v] of Object.entries({ camera, scale: 1, works, unwind: new Map(), stood: () => q, visitor: { pos: new V(), yaw: 0, pitch: 0, body: null }, last: null, inspect: null, fov })) set(k, v)
  m.openPiece(q.piece.id); o.inspect.to = turned; for (let i = 0; i < 40; i++) o.inspectFrame(1); o.lens(); camera.updateMatrixWorld(true); return { camera, view: o.inspect.view }
}
const part = (l: THREE.Vector3[], c: THREE.PerspectiveCamera) => { const b = boxOf(l.map((p) => p.clone().project(c))); return { x: Math.max(Math.abs(b.min.x), Math.abs(b.max.x)), y: Math.max(Math.abs(b.min.y), Math.abs(b.max.y)), fills: Math.max(b.max.x - b.min.x, b.max.y - b.min.y) / 2, near: b.min.z } }

/** The box of what is drawn, laid along the stand and not along the building. */
const along = (q: Placed) => { const a = Math.PI - ((q.slot.yaw + (q.piece.turn ?? 0)) * Math.PI) / 180; return boxOf(drawn(q).map((p) => p.sub(q.mid).applyAxisAngle(new V(0, 1, 0), -a))) }
test('the middle of a work is the middle of what is drawn of it, on every stand of the museum', () => {
  assert.ok(all.length >= 671 && all.filter(moved).length > 150, `${all.length} works, ${all.filter(moved).length} held in some way`)
  for (const q of all) { const b = along(q), off = b.getCenter(new V()).length(); assert.ok(off < 1e-4, `${q.piece.id} on ${q.slot.id}: ${off} m beside it`); assert.ok(Math.abs(b.min.y + q.mid.y - q.low) < 1e-4, `${q.piece.id} on ${q.slot.id}: lowest ${b.min.y + q.mid.y}, told ${q.low}`) }
})
test('every work is whole in the picture when it is opened, large enough, with the eye neither in it nor in its tray, on a laptop and on a phone', (t) => {
  const small: string[] = [], bad: string[] = []
  for (const [name, shape] of Object.entries(SHAPES)) for (const q of open) {
    const { camera } = opened(q, shape), l = drawn(q), k = part(l, camera), b = boxOf(l), who = `${name} ${q.piece.id} on ${q.slot.id} (${moved(q) ? 'held' : 'stands'}, ${q.piece.height} m)`
    if (k.near < -1) bad.push(`${who}: cut by the lens`); if (k.x > 1 || k.y > 1) bad.push(`${who}: reaches ${k.x.toFixed(2)} by ${k.y.toFixed(2)}, near ${k.near.toFixed(2)}`)
    if (k.fills < 0.2) small.push(`${who}: fills ${k.fills.toFixed(2)}`); if (b.containsPoint(camera.position)) bad.push(`${who}: the eye is in it`); if (camera.position.y < Math.max(q.slot.y, b.min.y) - 1e-6 && q.tall < 0.25 && q.radius < 0.125) bad.push(`${who}: the eye is under its tray`)
  }
  t.diagnostic(`${open.length * 2} pictures`); assert.deepEqual([bad, small], [[], []])
})
test('a work that only stands is looked at from the very same place as before, and from farther back only where it reached over an edge', (t) => {
  const farther = { laptop: 0, phone: 0 }; let n = 0
  for (const [name, shape] of Object.entries(SHAPES)) for (const q of open.filter((k) => !moved(k))) {
    const [fov, aspect] = shape, { camera, view } = opened(q, shape), was = viewOf(q.tall, q.radius, fov, aspect, faceOf([q.dims!.w, q.dims!.h, q.dims!.d], undefined)), yaw = ((q.slot.yaw + (q.piece.turn ?? 0) + (q.piece.front ?? 0)) * Math.PI) / 180, mid = new V(q.slot.x, q.slot.y + q.tall * 0.5, q.slot.z)
    const from = (dist: number) => { const at = new V(Math.sin(yaw) * Math.cos(was.pitch), Math.sin(was.pitch), -Math.cos(yaw) * Math.cos(was.pitch)).multiplyScalar(dist).add(mid); at.y = Math.max(was.small ? q.slot.y + was.lift : P.groundY(q.slot.x, q.slot.z, q.slot.y) + 0.15, at.y); return at }
    const old = new THREE.PerspectiveCamera(fov, aspect, 0.001, 100); old.position.copy(from(was.dist)); old.lookAt(mid); old.updateMatrixWorld(true); const k = part(drawn(q), old), over = k.x > 1 || k.y > 1
    assert.deepEqual(q.mid.toArray(), mid.toArray(), q.piece.id); if (over) { farther[name as keyof typeof farther]++; assert.ok(view.dist > was.dist, `${name} ${q.piece.id} reached over an edge and stays`); assert.ok(camera.position.distanceTo(from(view.dist)) < 1e-9); assert.ok(view.most >= view.dist) } else { assert.deepEqual(view, was, `${name} ${q.piece.id} on ${q.slot.id}: ${k.x} by ${k.y}`); assert.ok(camera.position.distanceTo(from(was.dist)) < 1e-9, q.piece.id); assert.equal(camera.near, nearOf(q.tall, q.radius, from(was.dist).distanceTo(mid))) } n++
  }
  t.diagnostic(`${n} pictures; from farther back: ${farther.laptop} on a laptop, ${farther.phone} on a phone`); assert.ok(n > 800 && farther.laptop < 6 && farther.phone > 90, JSON.stringify(farther))
})
test('a work turned in the hand turns about its own middle, and stays in the picture all the way round', () => {
  for (const q of all.filter(moved)) { const m = q.mid.clone(); for (const spin of [0.7, 1.9, Math.PI, 4.4]) { works.turn(q, spin); const far = boxOf(drawn(q)); if (!q.real) assert.ok(far.getCenter(new V()).distanceTo(m) < 1e-4, `${q.piece.id} on ${q.slot.id} swings away`); assert.deepEqual(q.mid.toArray(), m.toArray()) } works.turn(q, 0); assert.ok(along(q).getCenter(new V()).length() < 1e-4) }
})
test('taken at its stand alone the middle would be wrong, so this test can fail', () => {
  const off = all.filter((q) => new V(q.slot.x, q.slot.y + q.tall / 2, q.slot.z).distanceTo(q.mid) > 0.01); assert.ok(off.length > 80, `${off.length}`)
  const s = { x: 1, y: 1, z: 1, yaw: 180, shift: [0.2, 0.1, 0.05] }, { mid } = middleOf(s, [0.02, 0.02, 0.02], 0.02); assert.ok(mid.distanceTo(new V(1.2, 1.11, 1.05)) < 1e-9, `${mid.toArray()}`)
})

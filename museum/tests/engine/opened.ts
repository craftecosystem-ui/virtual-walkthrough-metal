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
/** A house in which every room is here. */
const HERE = { small: true, awaits: (): string[] => [], beside: new Set<string>() }
const SHAPES = { laptop: [60, 1920 / 1080], phone: [74, 390 / 844] } as const
/** The engine's own opening and its own frames, until the eye stands still. No wall is near it. */
function opened(q: Placed, [fov, aspect]: readonly [number, number], turned = 0) {
  const camera = new THREE.PerspectiveCamera(fov, aspect, 0.12, 100), m = Object.create(Engine.prototype) as Engine, o = m as unknown as { inspectFrame(dt: number): void; lens(): void; inspect: { view: ReturnType<typeof viewOf>; to: number } }
  const set = (k: string, value: unknown) => Object.defineProperty(m, k, { value, writable: true, configurable: true })
  for (const [k, v] of Object.entries({ camera, scale: 1, works, unwind: new Map(), stood: () => q, visitor: { pos: new V(), yaw: 0, pitch: 0, body: null }, last: null, inspect: null, fov, house: HERE })) set(k, v)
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
test('on a phone the label lies over the lower part of the picture: the whole of every work stands above it, and the eye goes there as soon as the label comes', (t) => {
  const FREE = 0.36, [fov, aspect] = SHAPES.phone, bad: string[] = []; let farther = 0, same = 0
  const label = (c: THREE.PerspectiveCamera, free: number) => c.setViewOffset(390, 844, 0, (844 * (1 - free)) / 2, 390, 844)
  for (const q of open) {
    const { camera } = opened(q, SHAPES.phone), was = camera.position.clone(), m = Object.create(Engine.prototype) as Engine, o = m as unknown as { inspectFrame(dt: number): void; inspect: { dist: number } }, c = new THREE.PerspectiveCamera(fov, aspect, 0.12, 100), who = `${q.piece.id} on ${q.slot.id}`
    for (const [k, value] of Object.entries({ camera: c, scale: 1, works, unwind: new Map(), stood: () => q, visitor: { pos: new V(), yaw: 0, pitch: 0, body: null }, last: null, inspect: null, fov, house: HERE })) Object.defineProperty(m, k, { value, writable: true, configurable: true })
    m.openPiece(q.piece.id); o.inspectFrame(1); label(c, FREE); for (let i = 0; i < 40; i++) o.inspectFrame(1); c.updateMatrixWorld(true); const b = boxOf(drawn(q).map((p) => p.project(c)))
    if (b.max.y > 1.001 || b.min.y < 1 - 2 * FREE - 0.001 || Math.max(-b.min.x, b.max.x) > 1.001) bad.push(`${who}: from ${b.max.y.toFixed(2)} to ${b.min.y.toFixed(2)}`); if (c.position.distanceTo(was) > 1e-3) farther++; else same++
    /* whoever has come nearer or turned it is left alone */ m.zoom(0.8); const own = o.inspect.dist; label(c, 0.9); o.inspectFrame(1); assert.equal(o.inspect.dist, own, who)
    /* in the dark the eye does not stop half way */ m.zoom(1.2); o.inspectFrame(0); const there = c.position.clone(); o.inspectFrame(1); assert.ok(c.position.distanceTo(there) < 1e-6, who)
  }
  t.diagnostic(`${same} from where they were seen before, ${farther} from farther back`); assert.deepEqual(bad, []); assert.ok(same > 200 && farther > 200, `${same} ${farther}`)
})
test('the eye never goes on its own to where a room is lacking: it stays, for good if need be, what the better place needs is asked for behind all else, and it goes there once when that is here', (t) => {
  let now = 1000, late = true; t.mock.method(performance, 'now', () => now); const q = open.find((k) => k.slot.id === 'hold-water-6')!, [fov, aspect] = SHAPES.laptop, from = q.mid.clone().add(new V(0.9, 0.2, -2.1)), body = { c: { cast: () => Infinity, posts: [] } }
  const make = (fade = 1) => {
    const camera = new THREE.PerspectiveCamera(fov, aspect, 0.12, 100), post = { fade }, house = { small: true, awaits: () => (late ? ['hold-hand'] : []), beside: new Set<string>() as ReadonlySet<string> }, m = Object.create(Engine.prototype) as Engine; for (const [k, value] of Object.entries({ camera, post, house, scale: 1, works, unwind: new Map(), stood: () => q, visitor: { pos: new V(), yaw: 0, pitch: 0, body, from: () => {} }, last: null, inspect: null, fov, sight: {} })) Object.defineProperty(m, k, { value, writable: true, configurable: true })
    camera.position.copy(from); m.openPiece(q.piece.id); return { m, post, house, at: () => camera.position.distanceTo(from), asks: () => [...house.beside], step: (n = 40, dt = 1) => { for (let i = 0; i < n; i++) { now += 500; (m as unknown as { inspectFrame(dt: number): void }).inspectFrame(dt) } } }
  }
  const a = make(); a.step(200); assert.ok(a.at() < 0.05, `it stays, after 100 s as well: ${a.at()}`); assert.deepEqual(a.asks(), ['hold-hand']); a.step(3, 0); assert.ok(a.at() < 0.05); late = false; a.step(); assert.ok(a.at() > 1, 'it goes when all is here'); assert.deepEqual(a.asks(), []); const there = a.at(); late = true; a.step(); assert.equal(a.at(), there, 'once')
  const b = make(); b.m.zoom(0.9); b.step(); assert.ok(b.at() < 0.5, 'a hand that brings it nearer does not send it into the dark either'); b.m.closePiece(); assert.deepEqual(b.asks(), [], 'closed: nothing more is asked for')
  const c = make(0); c.step(1); assert.ok(c.at() > 1, 'under the cover of a jump it is there at once'); assert.equal(c.m.sight, null, 'and what was seen from the old place does not lift the cover'); late = false; c.post.fade = 1; const place = c.at(); c.step(); assert.ok(Math.abs(c.at() - place) < 1e-6, 'and it does not move when the cover lifts')
})

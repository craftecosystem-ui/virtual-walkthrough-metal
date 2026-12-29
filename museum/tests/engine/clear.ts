import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { best, crosses, inTheWay, meets, SIDES, spread } from '../../src/metal/engine/clear'
import { Engine } from '../../src/metal/engine/engine'
import { cornersOf } from '../../src/metal/engine/seat'
import { Works, type Placed } from '../../src/metal/engine/works'
import { beforeWork } from '../../src/metal/world/before'
import { wholeFrom } from '../../src/metal/world/near'
import { PIECES } from '../../src/metal/world/collection'
import * as P from '../../src/metal/world/plan'
import built from './opened.stands.json'

for (const [id, s] of Object.entries(built as unknown as Record<string, { top: number; at?: [number, number]; turn?: number; tilt?: P.Tilt; shift?: number[] }>)) P.raise(id, s.top, s.at, s.turn, s.tilt, s)
const V = THREE.Vector3, camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.12, 100), house = { ofSlot: () => ({}), lampsOn: () => null, over: false, most: 1000, room: 1000 }
const e = { tier: 'low', camera, canvas: { height: 1080 }, held: null, sight: null as { rooms: Set<string> } | null, scene: new THREE.Scene(), u: { uExpo: { value: 1 } }, lights: { expo: () => ({ value: 1 }) }, house }, works = new Works(e as unknown as Engine)
works.set(PIECES); const all = [...works.bodies], own = [...works.placed.values()], aside = (works as unknown as { aside: Set<Placed> }).aside, by = (id: string) => works.placed.get(id)!
const corners = (q: Placed) => { const k = q.piece.height / q.height; return cornersOf(q.slot, [q.dims!.w * k, q.dims!.h * k, q.dims!.d * k], q.piece.turn) }
const solid = (o: Placed) => { const { w, h, d } = o.dims!; o.root.updateMatrixWorld(true); return { inv: o.root.matrixWorld.clone().invert(), box: new THREE.Box3(new V(-w / 2, 0, -d / 2), new V(w / 2, h, d / 2)) } }
interface Post { x: number; z: number; r: number; y0: number; y1: number }
/** The engine's own opening until the eye stands still, among posts and before a wall that stands across, so many metres before the middle of the work. */
function opened(q: Placed, [fov, aspect]: readonly [number, number], posts: Post[] = [], wall = Infinity) {
  const c = new THREE.PerspectiveCamera(fov, aspect, 0.12, 100), m = Object.create(Engine.prototype) as Engine, o = m as unknown as { inspectFrame(dt: number): void; inspect: { yaw: number; dist: number } }, a = (q.slot.yaw + (q.piece.turn ?? 0) + (q.piece.front ?? 0)) * (Math.PI / 180), n = new V(Math.sin(a), 0, -Math.cos(a)), body = { c: { posts, cast: (o: THREE.Vector3, d: THREE.Vector3, far: number) => { const t = (wall - o.clone().sub(q.mid).dot(n)) / d.dot(n); return t > 0 && t < far ? t : Infinity } } }
  for (const [k, value] of Object.entries({ camera: c, scale: 1, works, unwind: new Map(), stood: () => q, visitor: { pos: new V(), yaw: 0, pitch: 0, body, from: () => {} }, last: null, inspect: null, house: { small: true, there: () => true }, fov })) Object.defineProperty(m, k, { value, writable: true, configurable: true })
  /* by a link: none of the works about is here yet */ for (const k of all) k.root.visible = false; m.openPiece(q.piece.id); for (let i = 0; i < 40; i++) o.inspectFrame(1); for (const k of all) k.root.visible = true; c.updateMatrixWorld(true); return { m, c, i: o.inspect }
}
const PHONE = [74, 390 / 844] as const, LAPTOP = [60, 16 / 9] as const

test('nothing of the collection stands before an opened work, on a phone or a laptop, and all is back when it is closed', (t) => {
  let away = 0, most = 0; const left: string[] = []
  for (const shape of [PHONE, LAPTOP]) for (const q of own.filter((k) => k.dims)) {
    const { m, c } = opened(q, shape); away += +(aside.size > 0); most = Math.max(most, aside.size); assert.ok(!aside.has(q), `${q.piece.id} took itself away`)
    const l = all.filter((o) => o !== q && o.dims && !aside.has(o)).map((o) => ({ of: o, solid: solid(o) }))
    for (const o of inTheWay(c.position, spread(q.mid, corners(q)), l)) left.push(`${q.piece.id} behind ${o.root.name}`)
    m.closePiece(); assert.equal(aside.size, 0)
  }
  t.diagnostic(`${away} of ${own.length * 2} pictures had something before the work, at most ${most} things`); assert.deepEqual(left, []); assert.ok(away > 5 && away < 200, `${away}`)
})
test('the works that were hidden on a phone are free: the neighbour goes, and so does the enlarged copy beside its own small one', () => {
  const gone = (id: string) => { const { m } = opened(by(id), PHONE), l = [...aside].map((o) => o.root.name); m.closePiece(); return l }
  for (const [id, before] of [['c9b55247', '23b0ede9'], ['06ac57e5', '23b0ede9'], ['b0261fa3', 'fae0aaa3'], ['84c1d028', '84c1d028*']]) assert.ok(gone(id).includes(before), `${id}: ${before} still stands before it, away are ${gone(id)}`)
})
test('what was taken away is not drawn, and stays away while the eye goes round', () => {
  const q = by('c9b55247'), { m, i } = opened(q, PHONE), l = [...aside]; assert.ok(l.length > 0); i.dist *= 0.7; for (let k = 0; k < 20; k++) (m as unknown as { inspectFrame(dt: number): void }).inspectFrame(1); for (const o of l) assert.ok(aside.has(o)); m.closePiece()
})
test('with nothing in the way the eye stands exactly as it did, and a wall or a post sends it to a better side', (t) => {
  const q = by('23b0ede9'), free = opened(q, PHONE).i, yaw = (q.slot.yaw + (q.piece.turn ?? 0) + (q.piece.front ?? 0)) * (Math.PI / 180); assert.equal(free.yaw, yaw)
  for (const k of own.filter((o) => o.dims).slice(0, 150)) { const a = opened(k, PHONE).i, b = opened(k, PHONE, [{ x: k.mid.x + 500, z: k.mid.z, r: 1, y0: -50, y1: 90 }]).i; assert.deepEqual([a.yaw, a.dist], [b.yaw, b.dist]); assert.equal(a.yaw, ((k.slot.yaw + (k.piece.turn ?? 0) + (k.piece.front ?? 0)) * Math.PI) / 180) }
  const held = opened(q, PHONE, [], 9.95).i; t.diagnostic(`23b0ede9 before a wall: ${((held.yaw - yaw) * 180 / Math.PI).toFixed(0)} degrees to the side, ${held.dist.toFixed(1)} m asked for`); assert.ok(Math.abs(held.yaw - yaw) >= 0.6, 'a long work before a near wall is seen from its end')
  const p = by('d6a39f45'), i = opened(p, PHONE).i, a = i.yaw, post = { x: p.mid.x + Math.sin(a) * i.dist * 0.5, z: p.mid.z - Math.cos(a) * i.dist * 0.5, r: 2.4, y0: -50, y1: 90 }, o = opened(p, PHONE, [post]).i; assert.ok(o.yaw !== a || o.dist < i.dist * 0.6, 'the post still stands before it')
})
test('the sides are tried from the middle outwards, and a side has to be clearly better', () => {
  const l = SIDES.map((k) => ({ yaw: k, dist: 1 })); assert.equal(best(l, () => 0.5).yaw, 0); assert.equal(best(l, (p) => (p.yaw === 0 ? 0.08 : 0)).yaw, 0); assert.equal(best([{ yaw: 0, dist: 1 }, { yaw: 0.3, dist: 1 }, { yaw: 0.7, dist: 1 }], (p) => (p.yaw < 0.5 ? 0.9 : 0)).yaw, 0.7)
  const q = { x: 0, z: 0, r: 0.5, y0: 0, y1: 1 }, a = new V(-2, 0.5, 0), b = new V(2, 0.5, 0); assert.ok(crosses(q, a, b)); assert.ok(!crosses(q, a.clone().setY(1.2), b.clone().setY(1.2))); assert.ok(!crosses(q, a.clone().setZ(0.6), b.clone().setZ(0.6))); assert.ok(!crosses(q, a, new V(-1, 0.5, 0))); assert.ok(crosses(q, a.clone().setY(3), b.clone().setY(-2)))
})
test('a press on the middle of a work opens that work, from where one stands before it, unless another really stands before it', (t) => {
  const wrong: string[] = []; let n = 0, before = 0
  for (const back of [0, 0.5, 1]) for (const q of own.filter((k) => k.dims)) {
    const p = beforeWork([], q.slot, q.tall, q.piece.front); if (!p) continue; const dx = p[0] - q.mid.x, dz = p[1] - q.mid.z, l = Math.hypot(dx, dz) || 1
    camera.position.set(p[0] + (dx / l) * back, P.groundY(p[0], p[1], q.slot.y) + 1.62, p[1] + (dz / l) * back); camera.lookAt(q.mid); camera.updateMatrixWorld(); n++
    const got = works.pick(new THREE.Vector2(), [q.slot.zone]); if (got === q) continue
    const to = q.mid.clone().sub(camera.position), a = got?.dims ? meets(solid(got), camera.position, to) : Infinity, b = meets(solid(q), camera.position, to); if (a < b && a < to.length()) before++; else wrong.push(`${q.piece.id} on ${q.slot.id} opens ${got?.piece.id}`)
  }
  t.diagnostic(`${n} presses, ${before} meet a work that stands before it`); assert.deepEqual(wrong, []); assert.ok(before < 30)
})
test('the coins of the tray in the Market, pressed from beside it', () => {
  camera.position.set(13.86, 17.02, -16.16); for (const id of ['1f5a0ce9', '45ba53ef', 'b571a7de', '960e5355', 'f0b54bc9']) { const q = by(id); camera.lookAt(q.mid); camera.updateMatrixWorld(); assert.equal(works.pick(new THREE.Vector2(), [q.slot.zone])?.piece.id, id) }
  const q = by('1f5a0ce9'), at = q.mid.clone(); at.y += 0.012; camera.lookAt(at); camera.updateMatrixWorld(); assert.equal(works.pick(new THREE.Vector2(), [q.slot.zone])?.piece.id, '1f5a0ce9', 'a finger a little beside it finds it still')
})
test('over the limit a work in a room out of sight does with its far file, and does not come and go', () => {
  const q = own.find((k) => k.slot.room === 'hold-steam' && k.dims)!, stand = own.find((k) => k.slot.zone === 'iron')!, due = () => (works as unknown as { due(): (q: Placed) => string }).due()(q), o = new THREE.Object3D()
  camera.position.copy(q.mid).add(new V(3, 0, 0)); assert.ok(stand); q.far = o; q.near = o; e.sight = { rooms: new Set(['iron']) }; assert.equal(due(), 'near'); house.over = true; house.room = -50; assert.equal(due(), 'far')
  q.near = null; house.over = false; house.room = 120; assert.equal(due(), 'far', 'not asked for again at once'); house.room = 300; assert.equal(due(), 'near'); house.room = -50; e.sight = { rooms: new Set(['iron', 'hold-steam']) }; assert.equal(due(), 'near', 'in sight nothing is held back')
  q.far = null; q.near = o; house.over = true; e.sight = { rooms: new Set(['iron']) }; assert.equal(due(), 'near', 'without a far file the near one stays'); q.near = null; e.sight = null; house.over = false; house.room = 1000
})
test('on a phone over its limit works of another hall do with their far files though they are in sight, unless they are near', () => {
  const q = own.find((k) => k.slot.room === 'hold-steam' && k.dims)!, h = house as unknown as { small: boolean }, o = new THREE.Object3D(), due = () => (works as unknown as { due(): (q: Placed, d?: number) => string }).due()(q, 3)
  q.far = o; q.near = o; e.sight = { rooms: new Set(['iron', 'hold-steam']) }; house.over = true; house.room = -50
  camera.position.copy(q.mid).add(new V(20, 0, 0)); h.small = false; assert.equal(due(), 'near', 'a laptop keeps all that is in sight'); h.small = true; assert.equal(due(), 'far')
  camera.position.copy(q.mid).add(new V(5, 0, 0)); assert.equal(due(), 'near', 'close by nothing is held back'); camera.position.copy(q.mid).add(new V(20, 0, 0)); house.over = false; house.room = 1000; q.near = null; assert.equal(due(), 'near', 'with room to spare it comes back')
  h.small = false; q.far = null; e.sight = null
})
/** Everything that stands fast as the museum itself knows it: the stands of the works, and the rounds each room keeps of what is built in it, its long machines among them. */
const { rooms } = JSON.parse(readFileSync('public/rooms/index.json', 'utf8')) as { rooms: Record<string, { blocked?: Post[] }> }
const built_ = [...works.obstacles().map((o) => ({ ...o, y0: o.y0 ?? 0, y1: o.y1 ?? 0 })), ...P.bedsOf(P.PART), ...Object.values(rooms).flatMap((r) => r.blocked ?? [])] as Post[]
test('a long machine is not hidden by its own rounds, nor by those of a neighbour that is taken aside', (t) => {
  assert.ok(built_.length > 2000); const whole = (id: string) => { const q = by(id), { m, c, i } = opened(q, PHONE, built_), w = wholeFrom(corners(q), i.yaw, (i as unknown as { pitch: number }).pitch, ...PHONE, 1), far = c.position.distanceTo(q.mid); m.closePiece(); t.diagnostic(`${id}: ${far.toFixed(1)} m, whole from ${w.toFixed(1)} m`); return far >= w - 0.02 }
  for (const id of ['0e0651a3', 'd6a39f45', 'b0261fa3', 'c9b55247', '4f615fbf', '06ac57e5']) assert.ok(whole(id), `${id} is cut`)
  // the train of mills is 15.5 m long and its hall lets the eye stand 10 m before it: from its end it is seen whole, on a wide screen from the front
  const q = by('23b0ede9'), front = opened(q, PHONE, [{ x: q.mid.x + 500, z: q.mid.z, r: 1, y0: -50, y1: 90 }]).i.yaw, own = built_.filter((p) => Math.hypot(p.x - q.mid.x, p.z - q.mid.z) < 6); assert.ok(own.length > 3, 'its own rounds are among them')
  assert.ok(Math.abs(opened(q, PHONE, built_, 9.95).i.yaw - front) > 1, 'on a phone from its end'); assert.equal(opened(q, LAPTOP, built_, 9.95).i.yaw, front)
})

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { leaveBare } from '../../src/metal/world/bare'
import { beforeWork } from '../../src/metal/world/before'
import { PIECES } from '../../src/metal/world/collection'
import { clearedBy } from '../../src/metal/engine/open'
import * as P from '../../src/metal/world/plan'
import { isThing } from '../../src/metal/world/things'
import { plainId } from '../../src/metal/world/twins'
import { meets, type Solid } from '../../src/metal/engine/clear'
import { theRough } from '../../src/metal/engine/plain'
import { colliderOf } from '../../src/metal/world/rough'
import { set } from '../../src/metal/engine/state'
import type { Placed } from '../../src/metal/engine/works'

;(globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame ??= () => 0
const { Engine } = await import('../../src/metal/engine/engine'), { Works } = await import('../../src/metal/engine/works'), { Visitor } = await import('../../src/metal/engine/visitor'), { aimAt } = await import('../../src/metal/engine/walkto')
interface Info { covers: string[]; stands?: Record<string, { top: number; at?: [number, number]; turn?: number; tilt?: P.Tilt; shift?: number[]; work?: string }>; blocked?: { x: number; z: number; r: number; y0: number; y1: number }[] }
const { rooms } = JSON.parse(readFileSync('public/rooms/index.json', 'utf8')) as { rooms: Record<string, Info> }
for (const r of Object.values(rooms)) { for (const [id, s] of Object.entries(r.stands ?? {})) P.raise(id, s.top, s.at, s.turn, s.tilt, s); leaveBare(r.stands, r.covers) }
const V = THREE.Vector3, camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.12, 200), body = { c: colliderOf(theRough()), wet: 'dry', p: new V() }, pos = new V(), opened: unknown[][] = []
const e = Object.create(Engine.prototype) as InstanceType<typeof Engine>
for (const [k, value] of Object.entries({ camera, scene: new THREE.Scene(), u: { uExpo: { value: 1 } }, lights: { expo: () => ({ value: 1 }) }, house: { clearTo: () => true, ofSlot: () => ({}), lampsOn: () => null, furniture: Object.values(rooms).flatMap((r) => r.blocked ?? []) }, inspect: null, sight: null, stall: { aim: () => null }, visitor: { pos, body }, openPiece: (...a: unknown[]) => opened.push(a) })) Object.defineProperty(e, k, { value, writable: true, configurable: true })
const works = new Works(e); Object.defineProperty(e, 'works', { value: works }); works.set(PIECES)
const aims = [...works.aims], large = aims.filter((q) => q.root.name.endsWith('*')), obstacles = e.obstacles(), solid = (q: Placed) => (works as unknown as { solid(q: Placed): Solid }).solid(q)
/** The eye before a work, looking at its middle, as one arrives there; the state still says another hall. */
function before(q: Placed) { const at = beforeWork(obstacles, q.slot, q.tall, q.piece.front); if (!at) return false; pos.set(at[0], at[4], at[1]); body.p.copy(pos); camera.position.set(at[0], at[4] + P.EYE, at[1]); camera.lookAt(q.mid); camera.updateMatrixWorld(true); set({ zone: q.slot.zone === 'round' ? 'fire' : 'round' }); return true }
const MID = new THREE.Vector2(), seen = (q: Placed) => { const d = q.mid.clone().sub(camera.position).normalize(), own = meets(solid(q), camera.position, d); return own < Infinity && !aims.some((o) => o !== q && o.slot.zone === q.slot.zone && meets(solid(o), camera.position, d) < own) }

test('every enlargement answers the pointer from its own place, also in the first moment after arriving there', () => {
  assert.equal(large.length, 87); const wrong: string[] = []; let asked = 0
  for (const q of large) { assert.ok(!isThing(q.piece.id) && q.piece.title, `${q.root.name} is a work and has a title`); if (!before(q)) { wrong.push(`${q.root.name}: no place before it`); continue } if (!seen(q)) continue; asked++; const a = aimAt(e, MID); if (a?.k !== 'work' || a.id !== plainId(q.piece.id) || a.of !== q) wrong.push(`${q.piece.title} on ${q.slot.id}: ${a ? (a.k === 'work' ? `${a.id} ${a.of?.root.name}` : a.k) : 'nothing'}`) }
  console.log(`${asked} of ${large.length} asked: the others have a work before their middle`); assert.ok(asked > 80, `${asked}`); assert.deepEqual(wrong, [])
})
test('and every other work as before, by its own name and as itself', () => {
  const wrong: string[] = []; let asked = 0
  for (const q of aims) { if (large.includes(q) || !before(q) || !seen(q)) continue; const t = body.c.cast(camera.position, q.mid.clone().sub(camera.position).normalize(), 90); if (t < camera.position.distanceTo(q.mid) - q.radius - 0.3) continue; asked++; const a = aimAt(e, MID); if (a?.k !== 'work' || a.id !== plainId(q.piece.id) || a.of) wrong.push(`${q.piece.title} on ${q.slot.id}: ${a ? (a.k === 'work' ? `${a.id} ${a.of?.root.name}` : a.k) : 'nothing'}`) }
  console.log(`${asked} asked`); assert.ok(asked > 500, `${asked}`); assert.deepEqual(wrong, [])
})
test('a click on an enlargement before which one stands opens that one and not the small work beside it; the state is told the name of the work', () => {
  const v = Object.create(Visitor.prototype) as { click(n: THREE.Vector2): void }, trips: { to: { x: number; z: number } }[] = []; Object.assign(v, { e, pos, body, trip: null, set: (t: (typeof trips)[number]) => trips.push(t) }); let n = 0
  for (const q of large) { if (!before(q) || !seen(q)) continue; opened.length = trips.length = 0; v.click(MID); if (opened.length) { n++; assert.equal(opened[0][0], plainId(q.piece.id)); assert.equal(opened[0][1], q, q.root.name) } else { assert.equal(trips.length, 1, `${q.root.name}: the click does nothing`); assert.ok(Math.hypot(trips[0].to.x - q.slot.x, trips[0].to.z - q.slot.z) < q.radius + 9) } }
  assert.ok(n > 60, `${n} open at once`)
})
test('while an enlargement is in the hand, whoever asks for the work by name gets that one', () => {
  const q = large[0], id = plainId(q.piece.id); assert.notEqual(works.stood(id), q); (e as unknown as { inspect: unknown }).inspect = { piece: q }; assert.equal(works.stood(id), q); (e as unknown as { inspect: unknown }).inspect = null
})
test('the stands are asked only where the ray comes near them, and answer as if all were asked', () => {
  const floorOf = e.floorOf.bind(e), stands = [...works.placed.values()], turn = new THREE.Euler(0, 0, 0, 'YXZ'), put = (f: (q: Placed) => ReturnType<typeof floorOf>) => Object.defineProperty(e, 'floorOf', { value: f, configurable: true }); let asked = 0, hits = 0, n = 0
  for (const q of stands.filter((_, i) => i % 7 === 0).slice(0, 60)) { if (!before(q)) continue; for (const [pitch, yaw] of [[-50, 0], [-25, 40], [-10, 80]]) {
    camera.lookAt(q.mid); turn.setFromQuaternion(camera.quaternion); turn.x = (pitch * Math.PI) / 180; turn.y += (yaw * Math.PI) / 180; camera.quaternion.setFromEuler(turn); camera.updateMatrixWorld(true); n++
    put((s) => { asked++; return floorOf(s) }); const near = aimAt(e, MID)
    // a stand said to be endless is never too far away
    for (const s of stands) s.foot = [0, 0, 1e6, 0]; put((s) => { const f = s.foot; s.foot = null; const l = floorOf(s); s.foot = f; return l }); const all = aimAt(e, MID); for (const s of stands) s.foot = null
    assert.equal(near?.k, all?.k); if (near?.k === 'work' && all?.k === 'work') { hits++; assert.equal(near.id, all.id) }
  } }
  put(floorOf); assert.ok(hits > 20, `${hits} works among ${n}`); assert.ok(asked / n < stands.length / 6, `${asked / n} stands asked for one ray`)
})
test('where two works lie on one ray their drawn forms are asked: one looks through a ring at what stands behind it', () => {
  const w = Object.create(Works.prototype) as InstanceType<typeof Works>, made = (id: string, z: number, g: THREE.BufferGeometry | null) => { const root = new THREE.Group(); root.position.set(0, 0, z); const far = g && new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); if (far) root.add(far); root.updateMatrixWorld(true); return { piece: { id }, root, far, slot: { zone: 'round' }, dims: { w: 2, h: 2, d: 0.2 }, mid: new V(0, 1, z), radius: 1, tall: 2 } as unknown as Placed }
  const ring = made('ring', 4, new THREE.TorusGeometry(0.9, 0.08, 8, 48).translate(0, 1, 0)), behind = made('behind', 2, new THREE.BoxGeometry(1.8, 1.8, 0.1).translate(0, 1, 0)); let all = [behind, ring]; Object.defineProperty(w, 'aims', { get: () => all })
  const at = (x: number, y: number) => w.struck(new THREE.Ray(new V(x, y, 9), new V(0, 0, -1)), ['round'])?.q.piece.id; assert.equal(at(0, 1), 'behind'); assert.equal(at(0.9, 1), 'ring'); assert.equal(at(0.97, 1.9), 'ring', 'where neither is struck the first box counts')
  all = [behind, made('ring', 4, null)]; assert.equal(at(0, 1), 'ring', 'one whose form is not here counts with its box'); assert.equal(w.struck(new THREE.Ray(new V(0, 1, 9), new V(0, 0, -1)), ['gong']), null)
})
test('through a mouth that is drawn open one points at what lies behind it, and through a drawn wall not', () => {
  const side = (x: number, w: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 4, 0.2).translate(x, 2, 0)); m.position.z = 5; m.updateMatrixWorld(true); return m }, wall = [side(-2, 2), side(2, 2)], seen = (x: number, far: number) => clearedBy(wall, new THREE.Ray(new V(x, 1.5, 9), new V(0, 0, -1)), far)
  assert.equal(seen(0, 20), true); assert.equal(seen(2, 20), false); assert.equal(seen(2, 3), true, 'what stands before the wall is seen'); const g = wall[0].geometry; assert.deepEqual([...g.index!.array], [...new THREE.BoxGeometry(1, 1, 1).index!.array], 'its own index stays')
  const e = Object.create(Engine.prototype) as InstanceType<typeof Engine>, put = (k: string, value: unknown) => Object.defineProperty(e, k, { value }), here = { t: 12 }, before = { t: 3 }; let open = true, asked = 0; put('seenHere', []); put('works', { struck: (_r: unknown, _s: unknown, max: number) => (max > here.t ? here : before) }); put('house', { clearTo: () => { asked++; return open } }); const r = new THREE.Ray()
  assert.equal(e.strike(r, 4), here); open = false; assert.equal(e.strike(r, 4), before, 'behind a wall that is drawn it is not seen, and one before it is'); here.t = 4.2; asked = 0; assert.equal(e.strike(r, 4), here); assert.equal(asked, 0, 'the rooms are not asked where no wall is in the way')
})

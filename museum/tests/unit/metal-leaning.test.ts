import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { MeshBVH } from 'three-mesh-bvh'
import { closer, freeWay, LEAN, LEAST, room, type About } from '../../src/metal/engine/leaning'
import { pick, shapeOf } from '../../src/metal/engine/nearby'
import { sizeOf } from '../../src/metal/engine/keys/pose'
import { layOut, through, type Cased, type Spot3 } from '../../src/metal/world/cases'
import { PIECES } from '../../src/metal/world/collection'
import { EYE, LAYOUT, SLOT_BY_ID, raise, type Slot } from '../../src/metal/world/plan'
import { rounds, standOf } from '../../src/metal/world/stand'
import type { Post } from '../../src/metal/world/collide'
import { robot } from './metal-robot'

type Stand = { top: number; at?: [number, number]; turn?: number; tilt?: never; pose?: number[][]; shift?: number[]; case?: number[] }
type Info = { stands?: Record<string, Stand>; blocked?: Post[]; glb: string }
const dims = JSON.parse(fs.readFileSync('src/metal/content/dims.json', 'utf8')) as Record<string, { w: number; h: number; d: number; points?: number[][] }>
const index = JSON.parse(fs.readFileSync('public/rooms/index.json', 'utf8')) as { rooms: Record<string, Info> }
const between = (a: Spot3, b: Spot3) => { const v = b.map((x, i) => x - a[i]), l = Math.hypot(...v); return { l, d: v.map((x) => x / l) as unknown as Spot3 } }
/** Whether a stretch of the way runs into an upright round, asked by a short walk along it and not by the distances the way itself is found with. */
const meets = (a: Spot3, b: Spot3, q: Post) => { for (let i = 0; i <= 40; i++) { const p = a.map((v, k) => v + ((b[k] - v) * i) / 40); if (Math.hypot(p[0] - q.x, p[2] - q.z) < q.r && p[1] > q.y0 && p[1] < q.y1) return true } return false }

/** The room as it is drawn, every triangle of it, where its file is here. */
async function drawn(glb: string): Promise<{ all: MeshBVH; meshes: THREE.Mesh[] } | null> {
  const file = `public${glb}`; if (!fs.existsSync(file)) return null; const b = fs.readFileSync(file), at: number[] = [], v = new THREE.Vector3()
  const meshes: THREE.Mesh[] = [], { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, ''); scene.updateMatrixWorld(true)
  scene.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; meshes.push(m); const p = m.geometry.attributes.position, i = m.geometry.index; for (let k = 0, n = i ? i.count : p.count; k < n; k++) { v.fromBufferAttribute(p, i ? i.getX(k) : k).applyMatrix4(m.matrixWorld); at.push(v.x, v.y, v.z) } })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); return { all: new MeshBVH(g), meshes }
}

test('a turn of the wheel gives the same step in the picture, first by the eye and then by the lens, and back in the same order', () => {
  const away = 0.8, free = 0.4, size = (l: { into: number; lens: number }) => (l.lens * away) / (away - l.into); let l = { into: 0, lens: 1 }; const seen: number[] = []
  for (let i = 0; i < 9; i++) { const next = closer(l, 0.88, away, free); assert.ok(Math.abs(size(next) / size(l) - 1 / 0.88) < 1e-9); if (l.into < free - 1e-9) assert.ok(next.lens === 1 || Math.abs(next.into - free) < 1e-9); l = next; seen.push(size(l)) }
  assert.ok(l.lens > 1 && Math.abs(l.into - free) < 1e-9); for (let i = 7; i >= 0; i--) { l = closer(l, 1 / 0.88, away, free); assert.ok(Math.abs(size(l) - seen[i]) < 1e-9) } l = closer(l, 1.5, away, free); assert.deepEqual(l, { into: 0, lens: 1 })
  assert.deepEqual(closer({ into: 0, lens: 1 }, 0.5), { into: 0, lens: 2 }, 'without a work the lens alone'); assert.equal(closer({ into: 0, lens: 2 }, 0.5).lens, 2.5)
})

test('the eye stops before a wall, a pane and a work', () => {
  const none: About = { rounds: [], works: [], cases: [] }, o: Spot3 = [0, 1.6, 0], d: Spot3 = [0, 0, -1], clear = 0.2, at = (a: Partial<About>, most = 0.8) => freeWay(o, d, most, { ...none, ...a }, clear), like = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.01, `${a} is not ${b}`)
  like(at({}), 0.8); like(at({ wall: (p, most) => Math.min(most, p[2] + 0.7) }), 0.5); like(at({ works: [{ x: 0, z: -1, r: 0.1, y0: 1.5, y1: 1.7 }] }), 1 - 0.1 - LEAST)
  like(at({ cases: [{ id: 'a', x: 0, y: 1.4, z: -1, yaw: 0, case: [0.5, 0.5, 0.5] }] }), 1 - 0.25 - clear); like(at({ rounds: [{ x: 0, z: -0.3, r: 0.2, y0: 0, y1: 1.1 }] }), 0.8); assert.equal(at({ works: [{ x: 0, z: -0.2, r: 0.1, y0: 1.5, y1: 1.7 }] }), 0)
})

for (const name of ['gold', 'copper']) test(`${name}: at every stand and from every side the eye leans in and never through anything`, async (t) => {
  const info = index.rooms[name], mesh = info?.glb ? await drawn(info.glb) : null; if (!info?.stands || !Object.keys(info.stands).length) return t.skip('the room is not here')
  const was = Object.keys(info.stands).map((id) => ({ ...SLOT_BY_ID[id] })); t.after(() => { for (const s of was) { const q = SLOT_BY_ID[s.id] as unknown as Record<string, unknown>; for (const k of Object.keys(q)) delete q[k]; Object.assign(q, s) } })
  for (const [id, s] of Object.entries(info.stands)) raise(id, s.top, s.at, s.turn, s.tilt, s)
  const all: { slot: Slot; home: Slot; radius: number; tall: number }[] = []
  for (const id of Object.keys(info.stands)) { const home = SLOT_BY_ID[id], l = PIECES.filter((p) => p.slot === id && dims[p.id]); layOut(home, l.map((p) => { const { w, h, d } = dims[p.id], k = p.height / h; return { size: [w * k, h * k, d * k], turn: p.turn, own: p.own, points: dims[p.id].points?.map((q) => q.map((v) => v * k)) } })).forEach((slot, i) => { const { w, h, d } = dims[l[i].id], [x, y, z] = sizeOf(w, h, d, { pose: slot.pose }), k = l[i].height / h; all.push({ slot, home, radius: (Math.max(x, z) * k) / 2, tall: y * k }) }) }
  for (const q of [...all]) { const b = q.home.large; if (!b) continue; const { w, h, d } = dims[PIECES.find((p) => p.slot === q.home.id)!.id], [x, y, z] = sizeOf(w, h, d, { pose: b.pose }), k = (PIECES.find((p) => p.slot === q.home.id)!.height / h) * b.scale; all.push({ slot: { ...q.home, id: `${q.home.id}*`, x: b.at[0], y: b.at[1], z: b.at[2] }, home: q.home, radius: (Math.max(x, z) * k) / 2, tall: y * k }) }
  assert.ok(all.length >= 5, `${all.length} works`)
  const r = robot((id) => !!LAYOUT.rooms.find((q) => q.id === id)), feet = all.flatMap((q) => rounds(q.home, standOf(q.home, q.radius, null)).map((o) => ({ ...o, y0: q.home.y - 1.6, y1: q.home.y + q.tall }))), wood = (info.blocked ?? []).map(({ x, z, r: a, y0, y1 }) => ({ x, z, r: a, y0, y1 })); r.c.posts = [...feet, ...wood]
  let close: MeshBVH | null = null
  const about: About = { rounds: [...feet.map((o, i) => ({ ...o, r: o.r / 1.15, y1: all[Math.min(i, all.length - 1)].home.y })), ...wood], works: all.map((q) => ({ x: q.slot.x, z: q.slot.z, r: q.radius, y0: q.slot.y, y1: q.slot.y + q.tall })), cases: [...new Set(all.map((q) => q.home))].filter((s) => s.case), wall: (p, most) => Math.min(r.c.away(new THREE.Vector3(...p), most), close?.closestPointToPoint(new THREE.Vector3(...p), undefined, 0, most)?.distance ?? most) }
  const clear = room(60, 16 / 9), gain: number[] = [], left: number[] = [], touch: string[] = [], ray = new THREE.Vector3(); let sides = 0
  for (const q of all) for (let a = 0; a < 360; a += 15) {
    const u = Math.sin((a * Math.PI) / 180), v = -Math.cos((a * Math.PI) / 180), foot = q.home.y - (info.stands[q.home.id]?.top ?? 1); r.b.place(q.home.x + u * 0.9, foot, q.home.z + v * 0.9); for (let i = 0; i < 30; i++) r.tick({ x: -u * 0.5, z: -v * 0.5 }); for (let i = 0; i < 10; i++) r.tick()
    const p = r.b.p, o: Spot3 = [p.x, p.y + EYE, p.z], m: Spot3 = [q.slot.x, q.slot.y + q.tall / 2, q.slot.z], { l, d } = between(o, m); if (Math.abs(p.y - foot) > 0.3 || l > 2.3 || r.c.cast(new THREE.Vector3(...o), ray.set(...d), l) < l) continue
    if (mesh) close = shapeOf(pick(mesh.meshes, new THREE.Vector3(...o), 1.1))
    const s = freeWay(o, d, Math.min(LEAN, l), about, clear), e = o.map((x, i) => x + d[i] * s) as unknown as Spot3; sides++; gain.push(s); left.push(l - s); if (s === 0) continue
    if (mesh) { const hit = mesh.all.raycastFirst(new THREE.Ray(new THREE.Vector3(...o), ray.set(...d)), THREE.DoubleSide, 0, s), by = mesh.all.closestPointToPoint(new THREE.Vector3(...e))!.distance, was = mesh.all.closestPointToPoint(new THREE.Vector3(...o))!.distance; if (hit || by < Math.min(clear, was) - 0.002) touch.push(`${q.slot.id} from ${a}: ${hit ? `through at ${hit.distance.toFixed(2)}` : `${by.toFixed(3)} m beside`}, eye ${s.toFixed(2)} in, ${e.map((x) => x.toFixed(2))}`) }
    assert.equal(r.c.cast(new THREE.Vector3(...o), ray.set(...d), s), Infinity, `${q.slot.id} ${a}: a wall`)
    for (const c of about.cases as Cased[]) assert.ok(through(c, o, d) > s, `${q.slot.id} ${a}: the glass of ${c.id}`)
    for (const w of [...about.rounds, ...about.works]) assert.ok(!meets(o, e, w), `${q.slot.id} ${a}: a stand or a work`)
    for (const w of about.works) assert.ok(Math.hypot(Math.max(0, Math.hypot(e[0] - w.x, e[2] - w.z) - w.r), Math.max(0, w.y0 - e[1], e[1] - w.y1)) >= LEAST - 1e-6, `${q.slot.id} ${a}: too near`)
  }
  gain.sort((a, b) => a - b); console.log(`${name}: ${all.length} works, ${sides} sides, the eye goes ${gain[0].toFixed(2)} to ${gain[gain.length - 1].toFixed(2)} m nearer, ${gain[gain.length >> 1].toFixed(2)} m in the middle; ${Math.min(...left).toFixed(2)} m from the middle of a work at the least${mesh ? '' : '; the drawn room is not here'}`); assert.deepEqual(touch, []); left.sort((a, b) => a - b); assert.ok(sides > all.length * 6); /* Copper with its newest stands: ten centimetres, 0.04 to 0.47 */ assert.ok(gain[gain.length >> 1] > 0.09 || left[left.length >> 1] < 0.5, 'the eye comes nearer, or stands close already, as before the slim holders of Copper')
})

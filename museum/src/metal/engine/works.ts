import { appear, APPEARS } from './appear'
import { finishOf, KEY_LIGHT, RIM_LIGHT } from '../sutradhar/light'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import sizes from '../content/dims.json'
import * as P from '../world/plan'
import type { Piece } from '../world/collection'
import { behindCore } from '../world/behind'
import { BESIDE } from '../world/beside'
import { THINGS, asPiece, isThing } from '../world/things'
import { BELOW, blocksOf, larger, layOut, propOf, roomOver, underOf } from '../world/cases'
import { RESTS } from '../world/rests'
import { rounds, standOf } from '../world/stand'
import { placesOf, plainId, twinId } from '../world/twins'
import { goneFor, lastByte, parsed, partOf, READ, within } from './again'
import { RANK } from './line'
import type { Engine } from './engine'
import type { Uniforms } from './glsl'
import { gleamOf } from './gleam'
import { catches, rivalOf } from './thrown'
import { sizeOf } from './keys/pose'
import { spotOn } from './spot'
import { roomOnly } from '../world/roomOnly'
import { LAYER, SHARE } from './polish'
import { OUTER_SIDE, isClear, isGlass, ownOf, shineOf, workGlass, alongV, workMaterial } from './metal'
import { facing } from './facing'
import { type Foot, footMesh, footUnder } from './foot'
import { dress } from './rest'
import { middleOf, spun } from './seat'
import { get, type Tier } from './state'
import { fewer, lay, takes, weightOf } from './fewer'
import { bytesOf } from './keys/warm'
import { sizeAt, spreadOf } from './sizes'
import { came, fell } from './without'
import heavy from '../content/heavy.json'
import { inTheWay, meets, spread, type Solid } from './clear'
import { firstOf, meshesOf, nearlyOf } from './open'
import { renew, Said } from './moment'
import { finest, lossOf, over, stepOf, together, USUAL, type Lod } from './step'

const V = THREE.Vector3
export type { Lod } from './step'
/** Above this height, in metres, a work is lit by what reaches it at five heights, from its foot to its top. */
const TALL = 0.6
interface Fold { maps: { t: THREE.Texture; spread: number }[]; /** Metres behind one point of the screen from which on the shape looks as with its whole pictures. */ fit: number; loose: number }
/** What a ray strikes, how far off, and whether the drawn form is met and not only its box. */
export interface Struck { q: Placed; t: number; form: boolean }
export interface Placed { /** Where its middle is as it is drawn, and the lowest it reaches: see `middleOf`. */ mid: THREE.Vector3; low: number; /** Its true points in metres, where the way it lies was reckoned from them. */ real?: readonly (readonly number[])[]; /** The pictures of its far shape. */ fold?: Fold; /** Would be seen, but the core of the great bell stands before it, or it is behind walls. */ hid?: boolean; /** Behind walls, as the table says. */ veiled?: boolean; /** Not even the mirror of the floor shows it. */ buried?: boolean; /** Left out of the mirror that is being drawn, because its room is not in it. */ out?: boolean; piece: Piece; slot: P.Slot; root: THREE.Group; far: THREE.Object3D | null; near: THREE.Object3D | null; full: THREE.Object3D | null; rest: THREE.Object3D | null; uniforms: Uniforms; state: 0 | 1 | 2 | 3; radius: number; foot: [number, number, number, number] | null; height: number; tall: number; fade: number; used: number; lost: number; /** Since when a file of it is on its way. */ since?: number; /** When it was last one of those that should have their finest file. */ wished?: number; /** What its finest file takes on the card, bytes, once it is known that there was no room for it. */ big?: number; /** Files of it that the store does not have: nobody asks for them again. */ gone?: Set<Lod>; foot_?: { mesh: THREE.Mesh | null; tries: number; next: number }; finish: THREE.Vector4 | null; lamps?: { uKey: [number, number, number]; uRim: [number, number, number] }; fine: [number, number, number]; dims: { w: number; h: number; d: number } | null; }
/** Halls whose walls are deep in colour: their works get more of their own lamps, and warmer. */
const WARMER: Partial<Record<P.ZoneId, readonly [number, number, number]>> = { heavens: [2.3, 2.0, 1.6], hours: [2.3, 2.0, 1.6] }
/** Whether a work is in this picture, or would be but for the walls before it. */
const stands = (q: Placed | undefined) => !!q && (q.root.visible || !!q.veiled)
const LEVELS: Lod[] = ['far', 'near', 'full'], FOOT = 5, LOST = 15000, /* ms: no room and no cover is held for one work longer than this once its file has been asked for and nothing more comes from anywhere. Unpacking has been seen to hang, and then a room stood dark until the emergency limit */ HOLDS = 15000, /* bytes: so much may be held in all for the finest file of a work in the hand, below High */ IN_HAND = 3170 * 1048576, /* ms: so long a finest file outlasts the wish for it, then the near one is enough again */ LASTS = 4000, /* metres: a work whose file did not come is asked for again only after all that were never asked for. Otherwise, on a slow machine, the nearest few take every turn, and the room waits for the others for ever */ AGAIN = 1e4, /* so many far forms are on their way together */ TOGETHER = 4, /* metres: what one stands right before gets its finer file at once */ BEFORE = 4, SIGHT = 95, TALLEST = 0.7
export const REACH: Record<Tier, { full: number; keepFull: number; keepNear: number }> = { low: { full: 1.6, keepFull: 1, keepNear: 9 }, medium: { full: 2.6, keepFull: 2, keepNear: 16 }, high: { full: 4.5, keepFull: 4, keepNear: 28 } }
/** Works whose files say nothing of metal: how dull they are, and that they are metal. */
const METAL: Record<string, [rough: number, metal: number]> = { '29da1ea9': [0.38, 1], ea455bf6: [0.38, 1] }
/** Works whose finest file is so heavy, a million triangles, that it begins only this near, in metres; in the hand it is there all the same. */
const CLOSE: Record<string, number> = { '05ba93c6': 1.5, '55a10e60': 1.5 }
const KEY = new V(-0.72, 0.78, 0.62).normalize(), RIM = new V(0.8, 0.55, -0.62).normalize()
const table = sizes as Record<string, { w: number; h: number; d: number; fine?: number[]; points?: number[][] }>
let aside = false
const dot = (...v: number[]) => { const t = new THREE.DataTexture(new Uint8Array(v), 1, 1); t.needsUpdate = true; return t }

/** Width, height and depth by the real points of a work, as it lies. */
const realSize = (pose: number[][], points: readonly (readonly number[])[]) => pose.map((m) => { const h = points.map((p) => m[0] * p[0] + m[1] * p[1] + m[2] * p[2]); return Math.max(...h) - Math.min(...h) })

/** Bytes of a shape on the card: its points and its pictures. */
const picturesOf = (m: THREE.Mesh) => { const u = (m.material as THREE.RawShaderMaterial).uniforms ?? {}; return ['uMap', 'uNrm', 'uMR', 'uHue', 'uForce'].flatMap((k) => (u[k]?.value ? [u[k].value as THREE.Texture] : [])) }
const weigh = (o: THREE.Object3D) => { const all = new Set<THREE.Texture>(); o.traverse((n) => { const m = n as THREE.Mesh; if (m.isMesh) for (const t of picturesOf(m)) all.add(t) }); return bytesOf(o) + [...all].reduce((n, t) => n + weightOf(t), 0) }
/** How coarsely each picture of a shape lies on it where it is stretched most. */
function spreadsOf(o: THREE.Object3D, maps: ReadonlySet<THREE.Texture>): Fold['maps'] {
  const by = new Map<THREE.Texture, number>(), v = new V()
  o.traverse((n) => {
    const m = n as THREE.Mesh, uv = m.isMesh ? m.geometry.getAttribute('uv') : null; if (!uv) return; const all = picturesOf(m).filter((t) => maps.has(t)); if (!all.length) return
    const p = m.geometry.getAttribute('position'), at = new Float32Array(p.count * 3), on = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).toArray(at, i * 3); on[i * 2] = uv.getX(i); on[i * 2 + 1] = uv.getY(i) }
    const s = spreadOf(at, on, m.geometry.index?.array ?? null); for (const t of all) by.set(t, Math.max(by.get(t) ?? 0, s))
  })
  return [...by].map(([t, spread]) => ({ t, spread }))
}

interface Eye { x: number; y: number; z: number }
/** What is seen from one place, wherever one turns: `rooms` null means every room of those zones. `only`: whoever begins in the open air, in this zone; until the cover lifts nothing else is fetched. `film`: the film stands before this place, or in the dark over it, until its works are here: they go before every finer file. */
export interface InSight { eye: Eye; zones: readonly P.ZoneId[]; rooms: ReadonlySet<string> | null; only?: P.ZoneId | null; film?: boolean }
const inView = (q: Placed, { eye, zones, rooms }: InSight) => zones.includes(q.slot.zone) && (!rooms || rooms.has(q.slot.room)) && Math.hypot(q.slot.x - eye.x, q.slot.z - eye.z) < SIGHT && !(q.slot.y < 6 && q.slot.y > -1 && behindCore(eye, q.slot.x, q.slot.z, q.radius + 1))
/** Metres from which a phone short of memory shows a work of another hall in its far form. */
const ACROSS = 10
export class Works {
  readonly placed = new Map<string, Placed>()
  /** Enlargements of works. They are drawn and loaded as works are, but no list, count or card knows them. */
  private large = new Map<string, Placed>()
  private props = new Map<string, THREE.Mesh>()
  /** All that is drawn. */
  private get all() { return this.said.of('all', () => [...this.placed.values(), ...this.large.values()]) }
  /** What is asked for every work is reckoned once a moment (moment.ts). */
  private said_?: Said
  private get said() { return (this.said_ ??= new Said()) }
  /** All that a click may mean; an enlargement tells of the work it was made from. */
  get aims(): Iterable<Placed> { return this.all.filter((q) => !isThing(q.piece.id)) }
  /** All that has a body, also what is no work: an eye that leans in keeps clear of it. */
  get bodies(): readonly Placed[] { return this.all }
  private loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  private busy = 0
  private turn_ = 0
  private dead = false
  private leave = new AbortController()
  onMoved: () => void = () => {}
  constructor(private e: Engine) { if (!aside) { aside = true; try { MeshoptDecoder['useWorkers'](2) } catch { } } }

  set(list: Piece[]) {
    const keep = new Set<string>()
    for (const pc of list.flatMap((p) => { const at = p.held ? [] : placesOf(p, list); return at.length < 2 ? [p] : [p, { ...p, id: twinId(p.id), slot: at.find((s) => s.id !== p.slot)!.id }] })) {
      const slot = P.slotOf({ id: plainId(pc.id), slot: pc.slot }); if (!slot || slot.bare || (pc.held && !get().studio)) continue
      keep.add(pc.id); let q = this.placed.get(pc.id); const finish = finishOf(plainId(pc.id)); if (q && (q.piece.model !== pc.model || (q.finish !== finish && !(q.finish && finish?.equals(q.finish))))) { this.drop(q); q = undefined }
      if (!q) { q = this.made(pc, slot, finish); this.placed.set(pc.id, q) }
      q.piece = pc; q.slot = slot; { const s = table[plainId(pc.id)]; if (s) this.size(q, s.w, s.h, s.d); else q.tall = pc.height } this.turn(q, 0)
    }
    for (const [id, q] of this.placed) if (!keep.has(id)) { this.drop(q); this.placed.delete(id) }
    this.lay(); this.enlarge()
    this.onMoved()
  }
  private made(pc: Piece, slot: P.Slot, finish: THREE.Vector4 | null): Placed {
    const root = new THREE.Group(), s = table[plainId(pc.id)]; root.name = pc.id; this.e.scene.add(root)
    return { piece: pc, slot, root, mid: new V(slot.x, slot.y + pc.height / 2, slot.z), low: slot.y, far: null, near: null, full: null, rest: null, uniforms: { ...this.e.u, ...this.e.house.ofSlot(slot), uRival: rivalOf(slot.room), uExpo: this.e.lights.expo(slot.zone, this.e.u.uExpo), uKeyDir: { value: new V() }, uRimDir: { value: new V() }, uKey: { value: new V(...KEY_LIGHT) }, uRim: { value: new V(...RIM_LIGHT) }, uLampOn: { value: 0 }, uLampWarm: { value: 0 }, uLampP: { value: new V() }, uDull: { value: 1 }, uKeyAt: { value: new THREE.Vector4(1, 1, 1, 1) }, uRimAt: { value: new THREE.Vector4(1, 1, 1, 1) }, uSpan: { value: new THREE.Vector2() } }, state: 0, radius: 0.5, foot: null, height: s?.h ?? pc.height, tall: pc.height, fade: 1, used: 0, lost: -1e9, finish, fine: (s?.fine as [number, number, number]) ?? [6, 1.2, 0.4], dims: null }
  }
  /** Works that share a case lie in it side by side, and a work with a turn or a shift of its own lies by them. All others keep to their stand. */
  private lay() {
    const by = new Map<string, Placed[]>(); for (const q of this.placed.values()) by.set(q.slot.id, [...(by.get(q.slot.id) ?? []), q])
    for (const [id, l] of by) {
      const s = P.SLOT_BY_ID[id]; if (!s || !(l.some((q) => q.piece.own) || (s.case && l.length > 1)) || l.some((q) => !q.dims)) continue
      layOut(s, l.map((q) => { const { w, h, d } = q.dims!, k = q.piece.height / h; return { size: [w * k, h * k, d * k], turn: q.piece.turn, own: q.piece.own, points: table[plainId(q.piece.id)]?.points?.map((p) => p.map((v) => v * k)) } })).forEach((slot, i) => { const q = l[i], { w, h, d } = q.dims!; q.slot = slot; this.size(q, w, h, d); const real = q.piece.own?.points && table[plainId(q.piece.id)]?.points; q.real = undefined; if (real && slot.pose) { const g = q.piece.height / h; q.real = real.map((p) => p.map((v) => v * g)); const t = realSize(slot.pose, real).map((v) => (v * q.piece.height) / h); q.tall = t[1]; q.radius = Math.max(t[0], t[2]) / 2 } this.turn(q, 0) })
    }
  }
  private enlarge() {
    const keep = new Set<string>()
    for (const e of BESIDE.enlarged) {
      const coin = this.placed.get(e.of), s = P.SLOT_BY_ID[e.stand], d = table[e.of], free = s && roomOver(s, [e]); if (!coin || !free || !d?.points || coin.slot.id !== s.id) continue
      const k = coin.piece.height / d.h, w = larger(e, { size: [d.w * k, d.h * k, d.d * k], points: d.points.map((p) => p.map((v) => v * k)) }), [slot] = layOut({ ...s, pose: undefined, shift: undefined }, [w]), boxes = propOf(e, w), takes = realSize(slot.pose!, w.points!); if (takes[1] + e.at[1] > free[1] - BELOW) continue
      const id = `${e.of}*`; keep.add(id); let q = this.large.get(id); if (q && (q.piece.model !== coin.piece.model || q.finish !== coin.finish)) { this.drop(q); q = undefined }
      const pc: Piece = { ...coin.piece, height: coin.piece.height * e.enlarge, own: undefined, turn: undefined }; if (!q) { q = this.made(pc, slot, coin.finish); q.uniforms.uKey = coin.uniforms.uKey; q.uniforms.uRim = coin.uniforms.uRim; q.fine = q.fine.map((v) => v * e.enlarge) as Placed['fine']; q.root.name = id; this.large.set(id, q) }
      q.piece = pc; q.slot = slot; this.size(q, d.w, d.h, d.d); q.real = w.points; q.tall = takes[1]; q.radius = Math.max(takes[0], takes[2]) / 2; this.turn(q, 0); this.unprop(id); this.props.set(id, this.prop(q, s, boxes))
    }
    for (const work of this.placed.values()) {
      const s = P.slotOf({ id: plainId(work.piece.id), slot: work.piece.slot }), b = s?.large; if (!b || work.slot.id !== s.id) continue
      const id = `${work.piece.id}*`, slot: P.Slot = { ...s, x: b.at[0], y: b.at[1], z: b.at[2], yaw: (((180 - b.turn) % 360) + 360) % 360, pose: b.pose, shift: b.shift, tilt: undefined, large: undefined }, pc: Piece = { ...work.piece, model: work.piece.model.replace(/[^/]+$/, b.file), height: work.piece.height * b.scale, own: undefined, turn: undefined }, d = work.dims
      keep.add(id); let q = this.large.get(id); if (q && (q.piece.model !== pc.model || q.finish !== work.finish)) { this.drop(q); q = undefined }
      if (!q) { q = this.made(pc, slot, work.finish); q.fine = q.fine.map((v) => v * b.scale) as Placed['fine']; q.root.name = id; this.large.set(id, q) }
      q.piece = pc; q.slot = slot; if (d) this.size(q, d.w, d.h, d.d); this.turn(q, 0)
    }
    for (const t of THINGS) {
      const slot = P.SLOT_BY_ID[t.slot], s = table[t.id]; if (!slot || slot.bare || [...this.placed.values()].some((q) => q.slot.id === t.slot)) continue
      keep.add(t.id); let q = this.large.get(t.id); if (!q) { q = this.made(asPiece(t), slot, finishOf(t.id)); this.large.set(t.id, q) }
      q.slot = slot; if (s) this.size(q, s.w, s.h, s.d); this.turn(q, 0)
    }
    for (const f of BESIDE.feet ?? []) { const id = `${f.of}_`, q = this.placed.get(f.of); this.unprop(id); if (q) this.props.set(id, this.prop(q, q.slot, [underOf(f, q.slot)])) }
    for (const [id, q] of this.large) if (!keep.has(id)) { this.drop(q); this.large.delete(id); this.unprop(id) }
  }
  private prop(q: Placed, s: P.Slot, boxes: Parameters<typeof blocksOf>[1]) {
    const b = blocksOf(s, boxes), g = new THREE.BufferGeometry(), a = (l: ArrayLike<number>, n: number) => new THREE.BufferAttribute(new Float32Array(l), n); g.setAttribute('position', a(b.position, 3)); g.setAttribute('normal', a(b.normal, 3)); g.setAttribute('uv', a(b.uv, 2)); g.setAttribute('color', a(new Float32Array((b.position.length / 3) * 4).fill(1), 4)); g.setIndex(b.index)
    const m = new THREE.Mesh(g, workMaterial(q.uniforms, { map: dot(43, 39, 37, 255), nrm: null, mr: dot(255, 120, 0, 255), up: true })); m.name = `stand ${q.root.name}`; m.visible = false; this.e.scene.add(m); return m
  }
  private unprop(id: string) { const m = this.props.get(id); if (m) { this.free(m); this.props.delete(id) } }
  /** How high and how wide it stands, once it is posed. */
  private size(q: Placed, w: number, h: number, d: number) { const [x, y, z] = sizeOf(w, h, d, { pose: q.slot.pose }); q.dims = { w, h, d }; q.height = h || 1; q.radius = Math.max(x, z) / 2; q.tall = (y * q.piece.height) / q.height }
  /** Where a room tells of its lamps, they are these two lamps, in their true places. A tall work gets at every height what they give there. */
  private aimed(q: Placed) {
    const half = q.tall > TALL ? q.tall / 2 : 0, mid = q.slot.y + q.tall / 2, l = this.e.house.lampsOn(q.slot, mid, half), u = q.uniforms; if (!l) return; const none = new V()
    ;(u.uKeyAt.value as THREE.Vector4).fromArray(l[0].gets); (u.uRimAt.value as THREE.Vector4).fromArray(l[1]?.gets ?? [1, 1, 1, 1]); (u.uSpan.value as THREE.Vector2).set(mid, half && 1 / half)
    const warm = WARMER[q.slot.zone], more = (c: readonly number[]): [number, number, number] => (warm ? [c[0] * warm[0], c[1] * warm[1], c[2] * warm[2]] : [c[0], c[1], c[2]]); q.lamps = { uKey: more(l[0].light), uRim: more(l[1]?.light ?? [0, 0, 0]) }; u.uDull.value = 1 / Math.PI; for (const [k, i] of [['uKey', 0], ['uRim', 1]] as const) { (u[k].value as THREE.Vector3).fromArray(q.lamps[k]); (u[`${k}Dir`].value as THREE.Vector3).copy(l[i]?.from ?? none.set(0, 1, 0)) }
  }
  /** The work's own small lamp, where its room has such lamps; else none. */
  lamp(q: Placed) {
    const u = q.uniforms, l = q.lamps && spotOn(q.slot.room, plainId(q.piece.id), q.mid.toArray(), q.tall, q.radius, (this.e.faces(q) * Math.PI) / 180, [q.lamps.uKey, q.lamps.uRim]); u.uLampOn.value = l?.on ?? 0; u.uLampWarm.value = l ? 1 : 0; if (l) (u.uLampP.value as THREE.Vector3).fromArray(l.at)
  }
  turn(q: Placed, spin: number) {
    const { piece: pc, slot, root, uniforms: u } = q, k = pc.height / (q.height || pc.height); if (!spin) { const m = middleOf(slot, q.dims && [q.dims.w * k, q.dims.h * k, q.dims.d * k], q.tall, pc.turn, q.real); q.mid = m.mid; q.low = m.low } const facing = spun(root, slot, pc.turn ?? 0, spin, q.mid); root.scale.setScalar(pc.height / (q.height || pc.height)); root.updateMatrixWorld(true)
    ;(u.uKeyDir.value as THREE.Vector3).copy(KEY).applyQuaternion(facing); (u.uRimDir.value as THREE.Vector3).copy(RIM).applyQuaternion(facing); this.aimed(q); this.lamp(q)
  }

  private free(o: THREE.Object3D) { renew(); o.traverse((n) => { const m = n as THREE.Mesh; if (!m.isMesh) return; m.geometry.dispose(); const x = m.material as THREE.RawShaderMaterial; for (const k of ['uMap', 'uNrm', 'uMR', 'uHue', 'uForce']) (x.uniforms[k]?.value as THREE.Texture | null)?.dispose(); x.dispose() }); o.removeFromParent() }
  private bareFoot(q: Placed) { const m = q.foot_?.mesh; if (m) { (m.material as THREE.RawShaderMaterial).uniforms.uMap.value.dispose(); (m.material as THREE.RawShaderMaterial).dispose(); m.geometry.dispose(); m.removeFromParent() } q.foot_ = undefined }
  /** The dark seam where a work touches its stand, finer than the light of the room can hold it. It waits for the room, and gives up after a few tries. Reckoned a little in every picture, for one work at a time; under the cover, where nobody sees a stutter, in longer pieces. */
  private tread(q: Placed) {
    const f = (q.foot_ ??= { mesh: null, tries: 0, next: 0 }), now = performance.now(), from = q.near ?? q.full; if (f.mesh || !from || RESTS.has(plainId(q.piece.id))) return
    if (this.seam?.of !== f) {
      if (f.tries > 5 || now < f.next || now - this.trod < 5 /* one in this picture is enough */ || (this.seam && now - this.seam.last < 500 /* another work has its turn, unless the visitor left it */)) return
      f.next = now + 1500; if (!this.e.house.ready(q.slot)) return; q.root.updateMatrixWorld(true); this.seam = { of: f, last: now, steps: footUnder(from, q.slot.y) }
    }
    const w = this.seam, most = this.e.unseen ? 30 : 4; w.last = now; let r = w.steps.next(); while (!r.done && performance.now() - now < most) r = w.steps.next(); if (!r.done) return
    this.seam = null; if (!this.e.unseen) this.trod = performance.now(); f.tries++; f.next = now + 1500; const s = r.value; if (!s) return; const level = this.e.house.level(q.slot, q.slot.y, s.min, s.max); if (!level.length) return
    f.mesh = footMesh(s, level); this.e.scene.add(f.mesh)
  }
  /** The seam that is being reckoned, and when it last had a turn. */
  private trod = 0
  private seam: { of: object; last: number; steps: Generator<void, Foot | null> } | null = null
  private drop(q: Placed) { this.bareFoot(q); for (const l of LEVELS) if (q[l]) { this.free(q[l]!); q[l] = null } this.unrest(q); q.root.removeFromParent() }
  private unrest(q: Placed) { if (q.rest) { this.free(q.rest); q.rest = null } }
  /** The support under a work, with its soft shadow. An enlargement lies on blocks of its own. If the file does not come, the work is shown without it and the next step of the work asks again. */
  private async support(q: Placed, gone: () => boolean) {
    if (q.rest || !RESTS.has(plainId(q.piece.id)) || this.placed.get(q.piece.id) !== q) return
    try { const { scene } = await parsed(this.loader, `${q.piece.model}.rest.glb`, { signal: this.leave.signal }); if (gone()) return; const o = dress(scene, q.root, q.uniforms); await within(READ, this.e.gl.compileAsync(o, this.e.camera, this.e.scene), 'a program').catch(() => {}); if (gone()) this.free(o); else { q.rest = o; q.root.add(o); came(`${q.piece.model}.rest.glb`) } } catch (x) { if (!this.dead) { console.warn('[metal] support not here', q.piece.id, x); fell(`${q.piece.model}.rest.glb`, x) } }
  }

  private pixel(q: Placed, metres: number) { return (Math.max(0.12, metres - q.radius * TALLEST) * 2000 * Math.tan((this.e.camera.fov * Math.PI) / 360)) / this.e.canvas.height }
  private apart(q: Placed) { const p = this.e.camera.position; return Math.hypot(q.slot.x - p.x, q.slot.y + q.tall / 2 - p.y, q.slot.z - p.z) }
  wants(q: Placed, d = this.apart(q)): Lod { if (this.e.held === q) return 'full'; const l = this.step(q, d, 1); return l === 'full' && this.yields(q, d) ? 'near' : l }
  /** A work and its enlargement may both be near enough for the finest file. Only one of them has it: the one that would lose more without it. */
  private yields(q: Placed, d: number) {
    const id = q.root.name, o = id.endsWith('*') ? this.placed.get(id.slice(0, -1)) : this.large.get(`${id}*`); if (!o) return false
    const at = this.apart(o), his = lossOf(o.fine, this.pixel(o, at)), mine = lossOf(q.fine, this.pixel(q, d)); return this.step(o, at, 1) === 'full' && (his > mine || (his === mine && id.endsWith('*')))
  }
  /** `share`: how large the picture is beside the one on the screen. */
  private step(q: Placed, d: number, share: number): Lod {
    const px = this.pixel(q, d) * (this.e.tier === 'low' ? 1.1 : 1)
    return stepOf(q.fine, px / share, d - q.radius * TALLEST <= this.reaches(q))
  }
  /** From how near a work may have its finest file, in metres. */
  private reaches(q: Placed) { const most = REACH[this.e.tier].full; return Math.min(most, CLOSE[plainId(q.piece.id)] ?? most) }
  private present(q: Placed, want: Lod) {
    const order: Lod[] = want === 'far' ? ['far', 'near', 'full'] : want === 'near' ? ['near', 'full', 'far'] : ['full', 'near', 'far'], on = order.find((l) => q[l]) ?? null
    for (const l of LEVELS) if (q[l]) q[l]!.visible = l === on
  }
  /** The mirror of a polished floor is a smaller picture: a point of it covers more, and each work is drawn into it in the file that is fine enough for such a point. `on`: before the mirror is drawn; without it every work is again as the eye wants it. */
  mirrored(on: boolean) { const k = SHARE[this.e.tier], due = this.shares; if (k) for (const q of this.all) { if (q.hid) q.root.visible = on && !q.buried; if (on ? q.root.visible && !this.e.house.reflects(q.slot) : q.out) { q.out = on; q.root.visible = !on && !q.hid } if (q.root.visible) this.present(q, !on ? due(q) : q.hid && !q.veiled ? 'far' : this.step(q, this.apart(q), k)) } }
  /** Whether the core of the great bell stands before a work of the ground floor, with its stand. */
  private behind(q: Placed) { return q.slot.y < 6 && q.slot.y > -1 && behindCore(this.e.camera.position, q.slot.x, q.slot.z, q.radius + 1) }
  /** Set while a picture is made to be shared: works that belong to their room only are not in it. */
  forShow = false
  /** Whether the room of a work is packed but not here: still on its way, or given back. Its works would hang black in the air before the sky; they come with their room. One in the hand stays. */
  private roomless(q: Placed) { const h = this.e.house; return this.e.held !== q && h.shows(q.slot.room) && !h.ready(q.slot) }
  /** Works that stood between the eye and the opened one. They are not drawn until it is put back, also when the eye goes round it: else they would come and go with every turn. */
  private aside = new Set<Placed>()
  /** A work as a ray meets it, as it lies on its stand. */
  private solid(q: Placed): Solid | null { if (!q.dims) return null; const { w, h, d } = q.dims; q.root.updateMatrixWorld(true); return { inv: q.root.matrixWorld.clone().invert(), box: new THREE.Box3(new V(-w / 2, 0, -d / 2), new V(w / 2, h, d / 2)) } }
  /** Takes away what stands between `eye` and a work, its own enlargement too. Null: all of them are back. */
  /** Whether a post at this place belongs to the opened work itself, or to another that stands on the floor and is taken aside when it is in the way: the rooms keep a long machine as a row of rounds under it. */
  within(q: Placed, far: number) {
    const l = this.all.filter((o) => o === q || (o.dims && o.mid.distanceTo(q.mid) < far + Math.hypot(o.radius, o.tall) + 0.3 && o.low - P.groundY(o.slot.x, o.slot.z, o.slot.y) < 0.6)).flatMap((o) => { const s = this.solid(o); return s ? [{ s, o, k: o.piece.height / o.height, r: Math.hypot(o.radius, o.tall) + 0.3 }] : [] }), p = new V()
    return (x: number, z: number) => l.some(({ s, o, k, r }) => Math.hypot(x - o.mid.x, z - o.mid.z) < r && s.box.distanceToPoint(p.set(x, o.mid.y, z).applyMatrix4(s.inv)) * k < 0.2)
  }
  clear(q: Placed | null, eye?: THREE.Vector3, corners: readonly THREE.Vector3[] = []) {
    if (!q || !eye) { this.aside.clear(); return }
    const far = eye.distanceTo(q.mid), l = this.all.filter((o) => o !== q && !this.aside.has(o) && o.mid.distanceTo(q.mid) < far + Math.hypot(o.radius, o.tall)).flatMap((o) => { const solid = this.solid(o); return solid ? [{ of: o, solid }] : [] })
    for (const o of inTheWay(eye, spread(q.mid, corners), l)) this.aside.add(o)
  }
  show(sees: readonly P.ZoneId[], all = false) {
    const p = this.e.camera.position, away = this.forShow || this.e.film.playing, due = (this.shares = this.due()); this.appearing(performance.now())
    for (const q of this.all) { const d = Math.hypot(q.slot.x - p.x, q.slot.z - p.z); const on = !!(q.far || q.near || q.full) && (all || sees.includes(q.slot.zone)) && d < SIGHT && !(away && roomOnly(q.piece.id)) && !this.roomless(q) && !this.aside.has(q); const veil = on && this.e.held !== q ? this.e.house.buries?.({ id: q.piece.id, at: q.slot }) : null; q.veiled = !!veil; q.buried = veil === 'all'; q.hid = on && (!!veil || this.behind(q)); q.root.visible = on && !q.hid; if (q.root.visible) { this.present(q, due(q)); } if (stands(q) && d < FOOT) this.tread(q); if (q.foot_?.mesh) q.foot_.mesh.visible = stands(q) /* its shade on the floor may be seen where it is not */ && d < FOOT * 1.5 && this.e.held !== q }
    for (const [id, m] of this.props) m.visible = stands(this.large.get(id) ?? this.placed.get(id.slice(0, -1)))
  }
  /** After the rooms have chosen their forms for this picture: a work whose stand is not drawn is not drawn either, so both come and go in the same picture. */
  stand() {
    let some = false; for (const q of this.all) if (stands(q) && this.e.held !== q && !this.e.house.holdsStand(q.slot)) { some = true; q.root.visible = q.veiled = q.hid = false; if (q.foot_?.mesh) q.foot_.mesh.visible = false }
    if (some) for (const [id, m] of this.props) if (m.visible) m.visible = stands(this.large.get(id) ?? this.placed.get(id.slice(0, -1)))
  }
  private near(q: Placed, sees: readonly P.ZoneId[]) { return sees.includes(q.slot.zone) || Math.hypot(q.slot.x - this.e.camera.position.x, q.slot.y - this.e.camera.position.y, q.slot.z - this.e.camera.position.z) < 30 }
  /** How many works are here or known not to come. While this number grows, something is moving. */
  get settled() { let n = 0; for (const q of this.all) if (q.far || q.lost >= 0) n++; return n }
  /** Whether a room is still without a work that has not been asked for yet. One whose file did not come once is asked for again, but the room is not closed for it a second time: it went black for a moment every quarter of a minute. */
  bare(sees: readonly P.ZoneId[]) { for (const q of this.all) if (!q.far && q.lost < 0 && sees.includes(q.slot.zone) && Math.hypot(q.slot.x - this.e.camera.position.x, q.slot.z - this.e.camera.position.z) < SIGHT) return true; return false }
  /** Whether a work that can be seen from this place, wherever one turns, is still without its far form: in a room that is in sight, and not behind the core of the great bell. */
  lacks(eye: Eye, zones: readonly P.ZoneId[], rooms: ReadonlySet<string> | null, least = 0) {
    const now = performance.now(); for (const q of this.all) if (!q.far && !q.near && !q.full && q.lost < 0 && !(q.state === 3 && now - Math.max(q.since ?? now, lastByte()) > HOLDS) && inView(q, { eye, zones, rooms }) && !(least && 2 * q.radius < least * Math.hypot(q.slot.x - eye.x, q.slot.y - eye.y, q.slot.z - eye.z))) return true
    return false
  }
  /** How many of the works in sight from a place are here, 0 to 1: the number on the cover goes on while the last of them come. */
  hereOf({ eye, zones, rooms }: InSight) { let all = 0, here = 0; for (const q of this.all) if (inView(q, { eye, zones, rooms })) { all++; if (q.far || q.near || q.full || q.lost >= 0) here++; else if (q.state === 3) here += partOf(this.url(q, 'far')) } return all ? here / all : 1 }
  /** How many works of this hall are still on their way: their stands are empty until then. */
  comingIn(zone: P.ZoneId) { let n = 0; for (const q of this.placed.values()) if (q.slot.zone === zone && !q.far && !q.near && !q.full && q.lost < 0) n++; return n }
  /** Whether a work that this view lacks can be asked for now: all others of it are on their way. */
  asks({ eye, zones, rooms }: InSight, least = 0) { return this.all.some((q) => !q.far && !q.near && !q.full && q.lost < 0 && q.state !== 3 && inView(q, { eye, zones, rooms }) && !(least && 2 * q.radius < least * Math.hypot(q.slot.x - eye.x, q.slot.y - eye.y, q.slot.z - eye.z))) }
  /** Works that came after their room was seen, and since when they appear, ms. */
  private coming = new Map<Placed, number>()
  private appearing(now: number) { for (const [q, t] of this.coming) { const k = q.far ? (now - t) / APPEARS : 1; if (q.far) appear(q.far, k); if (k >= 1) this.coming.delete(q) } }
  /** `view`: what the cover waits for. Its works go before all others, however near those are. */
  stream(sees: readonly P.ZoneId[], most = 2, view: InSight | null = null) {
    this.tidy(sees); const dark = most > 2; while (this.busy < (dark ? most : TOGETHER) && this.next(sees, dark || this.busy >= most, view) && dark) { /* behind the cover as many are asked for at once as may be on their way: one with each picture is too slow where a picture takes seconds */ }
  }
  /** The work one stands before, in a room in sight. An opened one is it from however far it is looked at: a furnace of twenty metres is seen whole from fifteen. */
  private facing(sees: readonly P.ZoneId[], view: InSight | null) { const id = get().open, opened = id === null ? undefined : (this.e.held ?? this.placed.get(id)); if (opened && (!view || inView(opened, view))) return opened; const c = this.e.camera, m = c.matrixWorld.elements; return facing([...this.all].filter((q) => sees.includes(q.slot.zone) && (!view || inView(q, view))), (q) => ({ x: q.slot.x, y: q.slot.y + q.tall / 2, z: q.slot.z, r: Math.hypot(q.radius, q.tall / 2) }), c.position, { x: -m[8], y: -m[9], z: -m[10] }) }
  /** Asks for the next file: what one stands before comes before everything else, its light form, then the near one. Behind a cover its near form waits only for the light forms the cover waits for. Then far forms, those of the rooms in sight and then of the ones that come next, so that all of a room's works stand there before one enters it. Finer files come behind them, but for what one stands right before. `far`: only far forms. */
  private next(sees: readonly P.ZoneId[], far = false, view: InSight | null = null) {
    const now = performance.now(), due = this.due(), eyes = this.facing(sees, view); let best: Placed | null = null, bs = 1e9, want: Lod = 'far'
    for (const q of this.all) {
      if (q.state === 3 || now - q.lost < LOST || !(this.near(q, sees) || (view && inView(q, view)))) continue; const d = this.apart(q)
      if (!q.far && q.gone?.has('far')) continue
      if (view?.only && q.slot.zone !== view.only && !inView(q, view)) continue
      if (view?.film && inView(q, view)) { if (q.far) q.used = now; else { const s = d - 1e4 + (q.lost < 0 ? 0 : AGAIN); if (s < bs) { bs = s; best = q; want = 'far' } continue } }
      if (q === eyes) { const l = this.instead(q, due(q, d)); if (l !== 'far') q.used = now; const w: Lod | null = !q.far && !q.gone?.has('far') ? 'far' : l !== 'far' && !q.near && !q.full && !q.gone?.has('near') ? 'near' : l === 'full' && !q.full && !view ? 'full' : null; if (w) { const s = w === 'far' ? -2 : view ? 900 : w === 'near' ? -1 : 25 /* after the light forms round about */; if (s < bs) { bs = s; best = q; want = w } continue } }
      if (!q.far) { const s = d + (sees.includes(q.slot.zone) ? 0 : 30) + (q.lost < 0 ? 0 : AGAIN) + (view && !inView(q, view) ? 1000 : 0); if (s < bs) { bs = s; best = q; want = 'far' } continue }
      if (!far && !q.near && !q.full && this.folded(q)) { const s = d * 0.5 + 2; if (s < bs) { bs = s; best = q; want = 'far' } }
      const l = this.instead(q, due(q, d)); if (l !== 'far') q.used = now; if (far || l === 'far' || q[l] || (l === 'near' && q.full && now - (q.wished ?? now) < LASTS)) continue; const s = d * 0.5 + (l === 'full' ? 0.5 : 0) + (d < BEFORE ? 4 : 60); if (s < bs) { bs = s; best = q; want = q.near || l === 'near' || q.gone?.has('near') ? l : 'near' }
    }
    const first = !!best && this.e.house.hallFirst, aside = !!best && !!view && !inView(best, view); if ((first || this.e.house.veiled) && aside && far) return false /* what the cover does not wait for begins once the hall is here, and all else it waits for */
    if (best) void this.fetch(best, want, first || aside || (!!view && want !== 'far')); return !!best
  }
  /** The works of one kind that may have their finest file now. One in the hand has it besides. */
  private finest(of: Map<string, Placed>) { return this.said.of(of === this.placed ? 'finest' : 'finest large', () => this.finest_(of)) }
  private finest_(of: Map<string, Placed>) { return finest([...of.values()].filter((q) => this.e.held !== q), REACH[this.e.tier].keepFull, (q) => this.wants(q) === 'full' && !q.gone?.has('full') && !q.gone?.has('far'), (q) => this.apart(q)) }
  /** The file each work should have now: what it wants, unless others nearer to the eye have all the places for finest files. */
  due() { return this.said.of('due', () => this.dues()) }
  private dues() { const may = new Set(this.full()); return (q: Placed, d?: number): Lod => { const l = this.wants(q, d); if (l === 'near' && this.spares(q)) return 'far'; return l === 'full' && ((this.e.held !== q && !may.has(q)) || this.tooMuch(q)) ? 'near' : l } }
  /** Whether a work in a room that cannot be seen from here does with its far file, because more is held than should be. Once given up the near file is asked for again only with a quarter of all to spare, or when its room comes in sight: else it would go and come. On a phone, whose limit is about half as high, the same holds for works in sight in another hall, farther away than `ACROSS`. */
  private spares(q: Placed) { const { house: h, sight } = this.e; return !!sight && !!q.far && !!h.most && this.e.held !== q && q.slot.zone !== get().zone && (!sight.rooms.has(q.slot.room) || (h.small && this.apart(q) > ACROSS)) && (q.near ? h.over : h.room < h.most / 4) }
  /** Bytes that may still be laid on the card for the finest file of this work. One in the hand may go further, High has no such limit. */
  private roomOf(q: Placed) { const h = this.e.house; if (this.e.tier === 'high' || h.room === undefined) return Infinity; return this.e.held === q ? IN_HAND - h.held : h.room }
  /** For the work in the hand: the finest files of others go first, then rooms that are not needed here. */
  private makeWay(q: Placed, bytes: number) { const h = this.e.house; if (this.e.tier === 'high') return; for (const o of this.all) if (o !== q && o.full && o.near && o.state !== 3 && h.held + bytes > h.most) { this.free(o.full); o.full = null; o.state = 2 } h.roomFor(bytes) }
  /** Whether the finest file may be laid on the card, now that its bytes are known. */
  private fits(q: Placed, bytes: number) { q.big = bytes; if (this.e.held === q) this.makeWay(q, bytes); return !this.tooMuch(q) }
  /** Its finest file would be too much: the near one stands until there is room, or until one takes the work in the hand. */
  private tooMuch(q: Placed) { return !q.full && (q.big ?? 0) > this.roomOf(q) }
  private first: Placed | null = null
  /** The files of this picture; its mirror asks for the same. */
  private shares: (q: Placed, d?: number) => Lod = () => 'far'
  /** The works and enlargements that are drawn in their finest file now, the one in the hand left out. */
  private full(): Placed[] { return this.said.of('full', () => this.nearest()) }
  private nearest(): Placed[] { const l = together([...this.finest(this.placed), ...this.finest(this.large)], (q) => this.apart(q), (q) => (heavy as Record<string, number>)[plainId(q.piece.id)] ?? USUAL, this.first, REACH[this.e.tier].keepFull * USUAL); this.first = l[0] ?? null; return l }
  /** The file that stands for one the store does not have: the next coarser one that it has. */
  private instead(q: Placed, l: Lod): Lod { return !q.gone ? l : q.gone.has('far') ? 'far' : l === 'full' && q.gone.has('full') ? this.instead(q, 'near') : l === 'near' && q.gone.has('near') ? 'far' : l }
  /** Whether a work is seen without the file it should have. */
  owing() { const now = performance.now(), due = this.due(); return [...this.placed.values()].some((q) => { if (!q.root.visible || now - q.lost <= LOST) return false; const l = this.instead(q, due(q)); return l !== 'far' && !q[l] && !(l === 'near' && q.full) }) }
  /** All that lies on the card for the works, bytes. */
  get weight() { let n = 0; for (const q of this.all) for (const o of [q.far, q.near, q.full, q.rest]) if (o) n += (o.userData.weight ??= weigh(o)) as number; return n }
  /** Metres of a work behind one point of the screen, at its nearest point; with what the visitor walks until a finer size is here. */
  private behindPoint(q: Placed) { const half = Math.hypot(q.radius, q.tall / 2), H = this.e.post.scene.height || 720; return (Math.max(0.3, this.apart(q) - half - this.e.house.need.lead) * 2 * Math.tan((this.e.camera.fov * Math.PI) / 360)) / H }
  /** Works whose far pictures may have sizes nobody can see. */
  private toFold = new Set<Placed>()
  /** Gives up the sizes of the far pictures of a work that are too fine to be seen from here, one picture for each picture of the screen, so that none of these waits for it. They are copied on the card, so nothing changes in the picture. */
  private foldUp(most = 1) {
    for (const q of this.toFold) { while (q.fold && q.far && this.foldOne(q, q.fold)) if (--most < 1) return; this.toFold.delete(q) }
  }
  /** The first picture of a work that is too large. Pictures of the shape that are one on the card go together. */
  private foldOne(q: Placed, f: Fold) {
    const px = this.behindPoint(q) / q.root.scale.x, { spare } = this.e.house.need, card = (t: THREE.Texture) => (this.e.gl.properties.get(t) as { __webglTexture?: WebGLTexture }).__webglTexture
    const texel = ({ t, spread }: Fold['maps'][number]) => { const { width, height } = (t.userData.lies ?? t.image) as { width: number; height: number }; return spread / Math.max(width, height) }
    const less = (m: Fold['maps'][number]) => { if (!(m.spread > 0)) return 0; const { width, height } = (m.t.userData.lies ?? m.t.image) as { width: number; height: number }; return Math.min(sizeAt(px, texel(m), spare), Math.max(0, Math.floor(Math.log2(Math.min(width, height) / 32)))) }
    for (const m of f.maps) {
      const on = card(m.t); if (!on || less(m) < 1) continue; const same = f.maps.filter((o) => card(o.t) === on), k = Math.min(...same.map(less)); if (k < 1) continue
      const moved = new Map<WebGLTexture, WebGLTexture>(), was = same.map(texel); let did = 0; same.forEach((o, i) => { const n = fewer(this.e.gl, o.t, k, moved); if (n) { did = n; f.fit = Math.max(f.fit, was[i] * 2 ** (n + spare)) } })
      if (did) { q.far!.userData.weight = undefined; renew(); return true }
    }
    return false
  }
  /** Whether the far shape is seen from so near by now that its pictures have to come again in a larger size. */
  private folded(q: Placed) { return !!q.fold && q.fold.fit > 0 && this.behindPoint(q) / q.root.scale.x < q.fold.fit }
  private tidy(sees: readonly P.ZoneId[]) {
    if (this.e.house.full && this.turn_++ % (this.e.house.over ? 4 : 30) === 0) { let best: Placed | null = null, far = 0; for (const q of this.all) if (q.fold && q.far && q.state !== 3) { const d = this.behindPoint(q) / q.root.scale.x / Math.max(q.fold.fit, 1e-5); if (d > 3 && d > far) { far = d; best = q } } if (best) this.toFold.add(best) }
    this.foldUp(this.e.hidden ? 4 : 1)
 this.lighten(sees, this.placed); this.lighten(sees, this.large) }
  /** Works and enlargements each keep their own nearest in full, so that neither takes the finest step from the other. */
  private lighten(sees: readonly P.ZoneId[], of: Map<string, Placed>) {
    const T = REACH[this.e.tier], now = performance.now(), all = [...of.values()].filter((q) => q.state !== 3 && this.e.held !== q), old = (l: Lod, keep: number) => all.filter((q) => q[l]).sort((a, b) => this.apart(a) - this.apart(b)).slice(keep)
    for (const q of over(all.filter((k) => k.full), T.keepFull, this.finest(of), (k) => this.apart(k))) if (this.wants(q) !== 'full' || q.near) { this.free(q.full!); q.full = null }
    /* where memory is short the last finest file goes too when nobody stands before its work any more: some take 500 MB, and one stayed through the whole Hold */ const may = new Set(this.full()); if (this.e.held) this.e.held.wished = now; for (const q of all) { if (may.has(q)) q.wished = now; else if (q.full && q.near && this.e.house.full && now - (q.wished ??= now) > LASTS) { this.free(q.full); q.full = null } }
    /* a work that should have its near file keeps it, also while all turns are taken and nobody asks for the next: else on a slow line it would go and come for ever */ let due: ReturnType<Works['due']> | undefined; const asked = (q: Placed) => this.near(q, sees) && this.instead(q, (due ??= this.due())(q)) !== 'far'
    for (const q of old('near', T.keepNear)) if (now - q.used > 1500 && !asked(q)) { this.free(q.near!); q.near = null }
    for (const q of all) { if (q.full && this.wants(q) !== 'full' && now - q.used > 4000) { this.free(q.full); q.full = null } if (q.near && now - q.used > (this.e.house.over && this.spares(q) ? 4000 : 20000) && !asked(q)) { this.free(q.near); q.near = null } if (q.far && !this.near(q, sees) && now - q.used > (this.e.house.over ? 20000 : 60000)) { this.free(q.far); q.far = null; if (!q.near && !q.full) this.unrest(q) } q.state = q.near || q.full ? 2 : q.far ? 1 : 0 }
  }
  url(q: Placed, l: Lod) { const m = q.piece.model; return m.endsWith('.glb') ? m : `${m}${l === 'near' ? '' : '.' + l}.glb` }
  /** `low`: behind everything the cover waits for. */
  async fetch(q: Placed, l: Lod, low = false) {
    this.busy++; const prev = q.state; q.state = 3; q.since = performance.now()
    try {
      const { scene } = await parsed(this.loader, this.url(q, l), { signal: this.leave.signal, low, rank: () => (q.slot.zone === get().zone ? RANK.now : RANK.soon) + (low ? 1 : 0) }), gone = () => this.dead || !this.all.includes(q); if (gone()) return
      const maps = new Set<THREE.Texture>(), fine = new Set<THREE.Texture>(), bb = new THREE.Box3(); scene.updateMatrixWorld(true)
      scene.traverse((o) => {
        const m = o as THREE.Mesh; if (!m.isMesh) return; const std = m.material as THREE.MeshStandardMaterial, gleam = gleamOf(std)
        if (isGlass(std) && isClear(std)) { m.material = workGlass(q.uniforms); m.renderOrder = 5; std.dispose(); bb.expandByObject(m); return }
        for (const t of [std.map, std.normalMap, std.roughnessMap, gleam?.hue, gleam?.force]) if (t) { t.anisotropy = l === 'far' ? 2 : 4; t.colorSpace = THREE.NoColorSpace; maps.add(t); if (t === std.map || t === std.normalMap) fine.add(t) }
        if (isGlass(std)) { m.material = workGlass(q.uniforms, { map: std.map, nrm: std.normalMap, mr: std.roughnessMap, up: alongV(std.userData.green), own: ownOf(std), tone: new THREE.Vector4(std.color.r, std.color.g, std.color.b, std.opacity) }); m.renderOrder = 5; std.dispose(); bb.expandByObject(m); return }
        m.material = workMaterial(q.uniforms, { map: std.map, nrm: std.normalMap, mr: std.roughnessMap, up: alongV(std.userData.green), shine: shineOf(std), own: ownOf(std, METAL[plainId(q.piece.id)]), gleam }, q.finish, OUTER_SIDE.has(plainId(q.piece.id))); catches(m.material as THREE.RawShaderMaterial, q.slot.room); std.dispose(); bb.expandByObject(m)
      })
      if (l === 'full' && q.near && !this.fits(q, bytesOf(scene) + takes(maps, this.e.tier, fine))) { came(this.url(q, l)); for (const t of maps) (t.source.data as { close?: () => void } | null)?.close?.(); this.free(scene); q.state = prev; return }
      lay(this.e.gl, maps, this.e.tier, fine)
      const fold: Fold | undefined = l === 'far' ? { maps: spreadsOf(scene, maps), fit: 0, loose: 0 } : undefined
      for (const t of maps) (t.source.data as { close?: () => void } | null)?.close?.()
      await within(READ, this.e.gl.compileAsync(scene, this.e.camera, this.e.scene), 'a program').catch(() => {}); if (gone()) { this.free(scene); return }
      if (!table[plainId(q.piece.id)]) { this.size(q, bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z); this.turn(q, 0); this.lay(); this.onMoved() }
      await this.support(q, gone); if (gone()) { this.free(scene); return }
      if (l === 'far' && prev === 0 && q.root.parent && this.e.shows) { appear(scene, 0); this.coming.set(q, performance.now()) }
      if (q[l]) this.free(q[l]!); scene.traverse((o) => o.layers.enable(LAYER)); q[l] = scene; if (fold) { q.fold = fold; this.toFold.add(q) } q.root.add(scene); q.root.updateMatrixWorld(true); q.used = performance.now(); came(this.url(q, l)); this.present(q, this.wants(q)); q.state = q.near || q.full ? 2 : 1
    } catch (x) { if (!this.dead) { console.warn('[metal] work not here', q.piece.id, l, x); fell(this.url(q, l), x); if (goneFor(x)) (q.gone ??= new Set()).add(l) } q.state = prev; q.lost = performance.now() } finally { this.busy-- }
  }
  get idle() { return !this.busy && !this.coming.size }
  async furnish(list: Placed[], onProgress: (k: number) => void) { let i = 0, done = 0; const one = async () => { while (i < list.length && !this.dead && !get().eager /* the hall first, whoever would not wait */) { const q = list[i++]; if (!q.far && q.state !== 3) await this.fetch(q, 'far'); onProgress(++done / list.length) } }; await Promise.all([one(), one(), one(), one()]) }

  floorOf(q: Placed) { const s = q.slot, y0 = P.groundY(s.x, s.z, s.y) - 0.2, y1 = s.y + q.tall; return rounds(s, standOf(s, q.radius, q.foot)).map((o) => ({ ...o, y0, y1 })) }
  obstacles() { return [...this.placed.values()].flatMap((q) => this.floorOf(q)) }
  stood(id: string): Placed | undefined { const h = this.e.held; if (h && plainId(h.piece.id) === plainId(id)) return h; const a = this.placed.get(plainId(id)), b = this.placed.get(twinId(plainId(id))), v = this.e.visitor.pos, d = (q: Placed) => Math.hypot(q.slot.x - v.x, q.slot.z - v.z) + Math.abs(q.slot.y - v.y); return a && b ? (d(b) < d(a) ? b : a) : a ?? b }
  /** The first work a ray strikes, and whether it is its form that is met and not only its box. Where the boxes of several lie on the ray their far forms are asked, which every work in sight has: one looks past a hammer, under a table and through a ring. Where no form is met the first box counts. */
  struck(ray: THREE.Ray, sees: readonly P.ZoneId[], max = Infinity): Struck | null {
    const l: { q: Placed; t: number }[] = []
    for (const q of this.aims) { if (!sees.includes(q.slot.zone) || ray.distanceToPoint(q.mid) > Math.hypot(q.radius * Math.SQRT2, q.tall / 2) + 0.2) continue; const s = this.solid(q), t = s ? meets(s, ray.origin, ray.direction) : Infinity; if (t < max) l.push({ q, t }) }
    l.sort((a, b) => a.t - b.t); let best: Struck | null = null
    for (const { q, t } of l) { if (best && t >= best.t) break; const u = q.far ? firstOf(meshesOf([q.far]), ray) : t; if (u < Math.min(max, best?.t ?? Infinity)) best = { q, t: u, form: !!q.far } }
    // a hair of room about a form only where the ray strikes none: else the edge of a near one would hide all of a small one behind it
    if (!best) for (const { q, t } of l) { if (best && t >= best.t) break; const u = q.far ? nearlyOf(meshesOf([q.far]), ray, Math.min(0.02, Math.max(0.003, Math.max(q.radius * 2, q.tall) * 0.015))) : Infinity; if (u < Math.min(max, best?.t ?? Infinity)) best = { q, t: u, form: true } }
    return best ?? (l[0] ? { ...l[0], form: false } : null)
  }
  /** The work under a point of the picture: the first one that is really struck, as it lies on its stand, however near another one's room begins. Where none is met, small ones have room about them, so that a finger finds them; where the rooms of several overlap, as on a tray of coins, the one that is missed by least is meant. */
  pick(ndc: THREE.Vector2, sees: readonly P.ZoneId[], max = 16): Placed | null {
    const r = new THREE.Raycaster(); r.setFromCamera(ndc, this.e.camera); const b = new THREE.Box3(), h = new V(), { origin: o } = r.ray, l: { q: Placed; t: number }[] = [], met = this.struck(r.ray, sees, max); if (met) return met.q
    for (const q of this.aims) {
      if (!sees.includes(q.slot.zone) || r.ray.distanceToPoint(q.mid) > Math.hypot(q.radius * Math.SQRT2, q.tall / 2) + 0.2) continue
      const rr = q.radius * 0.9 + 0.05; b.min.set(q.mid.x - rr, q.mid.y - q.tall / 2 - 0.1, q.mid.z - rr); b.max.set(q.mid.x + rr, q.mid.y + q.tall / 2, q.mid.z + rr); const u = b.containsPoint(o) ? 0 : r.ray.intersectBox(b, h) ? h.distanceTo(o) : Infinity; if (u < max) l.push({ q, t: u })
    }
    if (l.length < 2) return l[0]?.q ?? null
    const first = l.reduce((p, k) => (k.t < p.t ? k : p)).t + 4, off = ({ q }: { q: Placed }) => r.ray.distanceToPoint(q.mid) - Math.max(q.radius, q.tall / 2)
    return l.filter((k) => k.t < first).reduce((p, k) => (off(k) < off(p) ? k : p)).q
  }
  dispose() { this.dead = true; this.leave.abort(); for (const q of this.all) this.drop(q); for (const id of [...this.props.keys()]) this.unprop(id); this.placed.clear(); this.large.clear() }
}

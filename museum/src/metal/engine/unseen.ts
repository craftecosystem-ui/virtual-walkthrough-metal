import * as THREE from 'three'
import { DEEP } from './deep'

/**
 * What cannot be seen from where one stands (scripts/look/unseen.mjs): looked up once in the finished rooms themselves, from every square metre of floor and all round. Nine of ten calls of a picture went to rooms behind walls.
 * It answers from the place of the eye alone and never from what an earlier picture showed, so it is right in the very picture in which somebody steps through a door.
 * In doubt a thing is drawn: a part the table has not asked for, a place it was not looked from, a room that has changed since, or one of those that should be seen that is not here yet, for that one might be what hides the rest.
 */
export interface Head { tier: string; /** The rooms it was made with, by the names of their files. */ rooms: [id: string, stamp: string][]; parts: string[]; /** The room of each part. */ of: number[]; works: string[]; floors: string[]; sets: number; cells: number }
/** One place: `on`: 1 aboard the gong at a stop, whose height is `y` then; 2 aboard while it goes, and then the whole plate is one place, at x 0 and z 0. Numbers of sets: what was asked and what was seen, by the eye and in the mirror of the floor `floor`. */
interface Cell { x: number; z: number; y: number; on: number; floor: number; asked: number; seen: number; askedBelow: number; seenBelow: number }
export interface Hidden { /** From the eye. */ eye: ReadonlySet<number>; /** In the mirror of the floor. */ below: ReadonlySet<number>; floor: number; /** The rooms of which something is seen: all of them have to be here. */ needs: readonly string[]; /** The rooms, each in its own form, that stood there when it was looked from here. */ looked: ReadonlySet<string> }

/** The eye above its floor, metres: from a child's, seated, to a tall visitor's. */
export const EYES = { from: 1, to: 1.9 } as const
/** A cell beside or on the next step belongs to the same floor; the gong is asked every half metre of its way. */
const STEP = 1.2, RIDE = 0.8
/** So many metres round a place count with it: what is seen from any of them is drawn from here. Through a narrow gap between two walls something may show from one spot and not from the next. */
const ROUND = 3
const CELL = 24

/** Eight signs for a name. */
export function short(s: string): string { let a = 0x811c9dc5, b = 0x1b873593; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193) >>> 0; b = Math.imul(b ^ c, 0x5bd1e995) >>> 0; b = (b ^ (b >>> 13)) >>> 0 } return a.toString(36) + b.toString(36) }
/** A part by what it is and where: one that was made anew has another name, and is drawn. */
export function nameOfPart(room: string, m: THREE.Mesh): string { const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const c = g.boundingSphere!.center; return short([room, m.name, g.index?.count ?? g.getAttribute('position').count, ...[c.x, c.y, c.z].map((v) => Math.round(v * 20))].join('|')) }
export const nameOfWork = (id: string, at: { x: number; y: number; z: number }) => short(['work', id, ...[at.x, at.y, at.z].map((v) => Math.round(v * 10))].join('|'))
/** The parts of a room that stand still. What turns, opens, sinks or comes and goes by a rule of its own is not among them, nor is what lies under it. */
export function partsOf(shapes: readonly THREE.Object3D[], moving: ReadonlySet<THREE.Object3D>): THREE.Mesh[] {
  const l: THREE.Mesh[] = [], go = (o: THREE.Object3D) => { if (moving.has(o) || o.name === DEEP) return; const m = o as THREE.Mesh; if (m.isMesh && m.frustumCulled && !(m as THREE.InstancedMesh).isInstancedMesh) l.push(m); for (const c of o.children) go(c) }
  shapes.forEach(go); return l
}

/** A room of which something was seen from a place or from beside it, as it is now. `form`: which form of it stands there, the full one or that for afar, by its name in the table; null while neither does. `old`: its files are others than those the table was made with. `in`: whether it is in sight from this very place, so that it would be drawn. */
export interface Stands { form: string | null; old: boolean; in: boolean }
/** Whether the table may speak: every room that is in sight from here has to be here, and in a form with which it was `looked` from here, for what lacks may be what hides the rest, and two forms do not hide the same. A room that is in sight only from the metre beside is drawn from here neither with the table nor without; waiting for it kept the table silent on half of a walk. */
export const speaks = (needs: readonly string[], looked: ReadonlySet<string>, of: (id: string) => Stands | undefined) => needs.every((id) => { const s = of(id); return !!s && !s.old && (!s.in || (s.form !== null && looked.has(s.form))) })

const never = () => false
/** Taken out of the picture and put back, without a word to anybody who shows and hides it for reasons of their own: the part, and the copy that is drawn before it. */
export function put(m: THREE.Mesh, out: boolean) { for (const o of [m, ...m.children.filter((c) => c.name === DEEP)] as (THREE.Mesh & { intersectsFrustum?: unknown })[]) if (out) o.intersectsFrustum = never; else if (o.intersectsFrustum === never) o.intersectsFrustum = THREE.Mesh.prototype.intersectsFrustum /* not taken away: that would make the thing slow to read */ }

export class Unseen {
  readonly head: Head
  private at = new Map<number, Cell[]>()
  private from: Uint32Array
  private names: Map<string, number>
  private body: Uint8Array
  private last: { key: Cell; floor: number; out: Hidden | null } | null = null
  constructor(b: ArrayBuffer) {
    const v = new DataView(b), n = v.getUint32(0, true); this.head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) as Head; const { parts, works, sets, cells } = this.head; this.names = new Map([...parts, ...works].map((k, i) => [k, i])); let o = 4 + n
    for (let k = 0; k < cells; k++, o += CELL) { const c: Cell = { x: v.getInt16(o, true), z: v.getInt16(o + 2, true), y: v.getInt16(o + 4, true) / 100, on: v.getUint8(o + 6), floor: v.getUint8(o + 7), asked: v.getUint32(o + 8, true), seen: v.getUint32(o + 12, true), askedBelow: v.getUint32(o + 16, true), seenBelow: v.getUint32(o + 20, true) }, q = c.x * 4096 + c.z, l = this.at.get(q); if (l) l.push(c); else this.at.set(q, [c]) }
    this.from = new Uint32Array(sets + 1); for (let k = 0; k <= sets; k++, o += 4) this.from[k] = v.getUint32(o, true); this.body = new Uint8Array(b, o)
  }
  /** The number of a part or work, or none. */
  number(name: string): number | undefined { return this.names.get(name) }
  /** A set: its numbers go upwards, each kept as the step from the one before, seven bits to a byte. */
  private each(set: number, f: (n: number) => void) { let n = -1, step = 0, shift = 0; for (let i = this.from[set]; i < this.from[set + 1]; i++) { const b = this.body[i]; step |= (b & 127) << shift; if (b & 128) { shift += 7; continue } n += step + 1; f(n); step = shift = 0 } }
  /** Rooms whose files are other ones now. */
  changed(stamp: (id: string) => string | undefined): string[] { return this.head.rooms.filter(([id, s]) => stamp(id) !== s).map(([id]) => id) }
  private own(x: number, y: number, z: number, aboard: number | null, on: number): Cell | undefined {
    let best: Cell | undefined, d = Infinity; for (const c of this.at.get(Math.floor(x) * 4096 + Math.floor(z)) ?? []) { if (c.on !== on) continue; const up = y - c.y, k = aboard === null ? Math.abs(up - 1.6) : Math.abs(aboard - c.y), tall = aboard === null ? up : y - aboard; if (tall > EYES.from && tall < EYES.to && (aboard === null || k < RIDE) && k < d) { d = k; best = c } } return best
  }
  /** How many metres off the nearest place is from which this was seen, by the eye or in a floor; null if it is seen from nowhere near this height. For the proof: how wide the margin has to be. */
  nearest(n: number, x: number, y: number, z: number, aboard: number | null, goes = false): number | null {
    const own = goes ? this.own(0, y, 0, aboard, 2) : this.own(x, y, z, aboard, aboard === null ? 0 : 1); if (!own) return null; let best: number | null = null
    for (const l of this.at.values()) for (const c of l) { if (c.on !== own.on || Math.abs(c.y - own.y) > STEP) continue; const far = Math.max(Math.abs(c.x - own.x), Math.abs(c.z - own.z)); if (best !== null && far >= best) continue; const has = (set: number) => { let is = false; this.each(set, (k) => { is ||= k === n }); return is }; if (has(c.seen) || has(c.seenBelow)) best = far }
    return best
  }
  /** What is hidden from an eye there, or null where nothing is known. `aboard`: how high the gong is, if one stands on it, and `goes` while it is under way with its gates shut; `floor`: the polished floor that mirrors, by its name. */
  hidden(x: number, y: number, z: number, aboard: number | null, floor: string | null, goes = false): Hidden | null {
    const own = goes ? this.own(0, y, 0, aboard, 2) : this.own(x, y, z, aboard, aboard === null ? 0 : 1); if (!own) return null; const f = floor === null ? 0 : this.head.floors.indexOf(floor) + 1; if (this.last?.key === own && this.last.floor === f) return this.last.out
    const eye = new Set<number>(), below = new Set<number>(), needs = new Set<number>(), looked = new Set<number>(), P = this.head.parts.length; this.each(own.asked, (n) => { eye.add(n); if (n < P) looked.add(this.head.of[n]) }); if (f && own.floor === f) this.each(own.askedBelow, (n) => below.add(n))
    // the hair-thin look that opens some steps beside counts here already
    for (let i = -ROUND; i <= ROUND; i++) for (let j = -ROUND; j <= ROUND; j++) for (const c of this.at.get((own.x + i) * 4096 + own.z + j) ?? []) { if (c.on !== own.on || Math.abs(c.y - own.y) > STEP) continue; this.each(c.seen, (n) => { eye.delete(n); if (n < P) needs.add(this.head.of[n]) }); if (below.size) this.each(c.seenBelow, (n) => below.delete(n)) }
    const out: Hidden = { eye, below, floor: f, needs: [...needs].map((k) => this.head.rooms[k][0]), looked: new Set([...looked].map((k) => this.head.rooms[k][0])) }; this.last = { key: own, floor: f, out }; return out
  }
}

/** The table as a file. Equal sets are kept once. */
export function packed(head: Omit<Head, 'sets' | 'cells'>, cells: readonly { x: number; z: number; y: number; on: number; floor: number; asked: readonly number[]; seen: readonly number[]; askedBelow: readonly number[]; seenBelow: readonly number[] }[]): Uint8Array<ArrayBuffer> {
  const sets = new Map<string, number>(), bodies: number[][] = [], set = (l: readonly number[]) => { const s = [...new Set(l)].sort((a, b) => a - b), k = s.join(); let n = sets.get(k); if (n === undefined) { sets.set(k, (n = sets.size)); const out: number[] = []; let was = -1; for (const v of s) { let d = v - was - 1; was = v; while (d > 127) { out.push((d & 127) | 128); d >>>= 7 } out.push(d) } bodies.push(out) } return n }
  const rows = cells.map((c) => ({ ...c, k: [c.asked, c.seen, c.askedBelow, c.seenBelow].map(set) })), h = new TextEncoder().encode(JSON.stringify({ ...head, sets: bodies.length, cells: rows.length } satisfies Head)), bytes = bodies.reduce((n, l) => n + l.length, 0), out = new Uint8Array(4 + h.length + rows.length * CELL + (bodies.length + 1) * 4 + bytes), v = new DataView(out.buffer); v.setUint32(0, h.length, true); out.set(h, 4); let o = 4 + h.length
  for (const c of rows) { v.setInt16(o, c.x, true); v.setInt16(o + 2, c.z, true); v.setInt16(o + 4, Math.round(c.y * 100), true); v.setUint8(o + 6, c.on); v.setUint8(o + 7, c.floor); c.k.forEach((n, i) => v.setUint32(o + 8 + i * 4, n, true)); o += CELL }
  let at = 0; for (const l of [...bodies, []]) { v.setUint32(o, at, true); o += 4; at += l.length } for (const l of bodies) { out.set(l, o); o += l.length } return out
}
/** The room in whose entry the files of this piece are named: its form for afar, and its great rings, are pieces of their own. */
export const roomOf = (id: string) => id.replace(/-(?:far|rings)$/, '')
/** What a room's files are called now, which changes with what is in them. */
export const stampOf = (r: { glb?: string; far?: string; rings?: { glb?: string } } | undefined) => (r ? [r.glb, r.far, ...(r.rings ? [r.rings.glb] : [])].map((f) => f?.match(/\.([0-9a-f]{8})\./)?.[1] ?? '').join('-') : undefined)

import type { Mesh, Object3D } from 'three'

/** Which step of a room, or of one part of it, is shown at which distance. Only `visible` changes, and only when a step changes. */
export interface PartStep { part: string; at?: number[]; sector?: number[]; near: number; middle: number }
export const REST = 0.8

/** 0 near, 1 middle, 2 far. A step holds on for `rest` metres on the way back, so that nothing flickers at its border. */
export function stepAt(now: number, d: number, near: number, middle: number, rest = REST) {
  return d < near + (now === 0 ? rest : 0) ? 0 : d < middle + (now === 0 || now === 1 ? rest : 0) ? 1 : 2
}
export function awayFrom(s: PartStep, x: number, z: number) {
  if (s.at) return Math.hypot(x - s.at[0], z - s.at[2])
  const [a, b, r0, r1] = s.sector!, r = Math.hypot(x, z), g = ((Math.atan2(x, -z) * 180) / Math.PI + 360) % 360
  if (a <= b ? g >= a && g <= b : g >= a || g <= b) return Math.max(r0 - r, r - r1, 0)
  let best = Infinity
  for (const e of [a, b]) { const u = Math.sin((e * Math.PI) / 180), v = -Math.cos((e * Math.PI) / 180), t = Math.min(r1, Math.max(r0, x * u + z * v)); best = Math.min(best, Math.hypot(x - u * t, z - v * t)) }
  return best
}
/** The name in the file; the loader may have added a number to `name`. */
export const calledIn = (o: Object3D): string => { const n = (o.userData as { name?: string }).name ?? o.name; return n.includes('@') || !o.parent || (o as Mesh).isMesh !== true ? n : ((o.parent.userData as { name?: string }).name ?? o.parent.name).includes('@') ? (o.parent.userData as { name?: string }).name ?? o.parent.name : n }
export const belongs = (o: Object3D, part: string) => { const n = calledIn(o); return n === part || n.endsWith(`@${part}`) }

type Level = Object3D | null
/** The near, middle and far shapes of one room. `whole`: metres from the room at which all of it goes to its middle and its far step. */
export class Stepping {
  private parts: { s: PartStep; now: number; sets: Mesh[][] }[]
  private rest: Mesh[][]
  private levels: Level[]
  private all = -1
  private shown = -1
  private whole: [number, number]
  changes = 0
  constructor(near: Object3D, middle: Level, far: Level, steps: PartStep[] = [], whole: [number, number] = [6, 22]) {
    this.whole = whole
    this.levels = [near, middle, far]
    const meshes = this.levels.map((l) => { const q: Mesh[] = []; l?.traverse((o) => { if ((o as Mesh).isMesh) q.push(o as Mesh) }); return q })
    this.parts = steps.map((s) => ({ s, now: -1, sets: meshes.map((q) => q.filter((o) => belongs(o, s.part))) }))
    const own = new Set(this.parts.flatMap((p) => p.sets.flat())); this.rest = meshes.map((q) => q.filter((o) => !own.has(o)))
  }
  /** `away`: metres from the room itself, 0 inside; `x`, `z`: the visitor in the room's own frame. */
  show(away: number, x: number, z: number) {
    const [, middle, far] = this.levels, want = !middle ? (away < this.whole[0] + (this.all === 0 ? REST : 0) ? 0 : 2) : stepAt(this.all, away, this.whole[0], this.whole[1]), k = want === 2 && !far ? (middle ? 1 : 0) : want
    const mixed = k === 0 && this.parts.length > 0; if (k !== this.all) { this.all = k; this.changes++; this.levels.forEach((l, i) => { if (l) l.visible = mixed || i === k }); this.rest.forEach((q, i) => q.forEach((o) => { o.visible = i === k })); if (!mixed) this.parts.forEach((p) => { p.now = -1; p.sets.forEach((q, i) => q.forEach((o) => { o.visible = i === k })) }) }
    if (mixed) for (const p of this.parts) {
      let n = stepAt(p.now, awayFrom(p.s, x, z), p.s.near, p.s.middle); if (!p.sets[n].length) n = p.sets[1].length && n === 2 ? 1 : 0
      if (n === p.now) continue; p.now = n; this.changes++; p.sets.forEach((q, i) => q.forEach((o) => { o.visible = i === n }))
    }
    this.shown = k; return k
  }
  get step() { return this.shown }
}
/** Bytes of a shape on the card, each buffer counted once: a room's budget has to know them, and gets them back with the room. */
export function bytesOf(...levels: Level[]) {
  const seen = new Set<unknown>(); let n = 0
  for (const l of levels) l?.traverse((o) => { const m = o as Mesh; if (!m.isMesh) return; for (const a of [...Object.values(m.geometry.attributes), m.geometry.index]) { if (!a) continue; const b = ('data' in a ? a.data.array : a.array) as ArrayBufferView; if (seen.has(b)) continue; seen.add(b); n += b.byteLength } })
  return n
}

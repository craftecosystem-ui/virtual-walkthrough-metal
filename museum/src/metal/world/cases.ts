import type { Slot } from './plan'

export type Size3 = [width: number, height: number, depth: number]
export type Spot3 = readonly [number, number, number]
export type Cased = Pick<Slot, 'id' | 'x' | 'y' | 'z' | 'yaw' | 'case'>
/** The panes begin this far below the felt a work lies on. */
export const BELOW = 0.008
const FRAME = 0.011

export const isCase = (v: unknown): v is Size3 => Array.isArray(v) && v.length === 3 && v.every((q) => Number.isFinite(q) && q > 0 && q < 3)
/** A point of the case, x to the right of who looks at it, z towards that person, in the museum. */
const out = (s: Cased, x: number, y: number, z: number): [number, number, number] => { const a = (s.yaw * Math.PI) / 180, c = -Math.cos(a), n = Math.sin(a); return [s.x + x * c + z * n, y, s.z - x * n + z * c] }

/** The panes of all cases as one list of triangles: four sides and a lid each, no bottom, because the felt covers it. `no` tells which case a corner belongs to. */
export function panesOf(slots: readonly Cased[]) {
  const position: number[] = [], normal: number[] = [], no: number[] = [], index: number[] = []
  slots.forEach((s, i) => {
    const [w, h, d] = s.case!, X = w / 2, Z = d / 2, lo = s.y - BELOW, hi = lo + h, o = out(s, 0, 0, 0)
    const pane = (n: [number, number, number], q: [number, number, number][]) => { const k = position.length / 3, m = out(s, n[0], n[1], n[2]); for (const p of q) { position.push(...out(s, ...p)); normal.push(m[0] - o[0], n[1], m[2] - o[2]); no.push(i) } index.push(k, k + 1, k + 2, k, k + 2, k + 3) }
    pane([0, 0, 1], [[-X, lo, Z], [X, lo, Z], [X, hi, Z], [-X, hi, Z]]); pane([0, 0, -1], [[X, lo, -Z], [-X, lo, -Z], [-X, hi, -Z], [X, hi, -Z]])
    pane([1, 0, 0], [[X, lo, Z], [X, lo, -Z], [X, hi, -Z], [X, hi, Z]]); pane([-1, 0, 0], [[-X, lo, -Z], [-X, lo, Z], [-X, hi, Z], [-X, hi, -Z]])
    pane([0, 1, 0], [[-X, hi, Z], [X, hi, Z], [X, hi, -Z], [-X, hi, -Z]])
  })
  return { position, normal, no, index }
}

/** How far along a ray the case begins: 0 for an eye inside it, Infinity for a ray that goes past. */
export function through(s: Cased, o: Spot3, d: Spot3): number {
  if (!s.case) return Infinity
  const a = (s.yaw * Math.PI) / 180, c = -Math.cos(a), n = Math.sin(a), px = o[0] - s.x, pz = o[2] - s.z, [w, h, l] = s.case, lo = s.y - BELOW; let t0 = 0, t1 = Infinity
  for (const [p, v, from, to] of [[px * c - pz * n, d[0] * c - d[2] * n, -w / 2, w / 2], [o[1], d[1], lo, lo + h], [px * n + pz * c, d[0] * n + d[2] * c, -l / 2, l / 2]]) {
    if (Math.abs(v) < 1e-9) { if (p < from || p > to) return Infinity; continue }
    const q = (from - p) / v, r = (to - p) / v; t0 = Math.max(t0, Math.min(q, r)); t1 = Math.min(t1, Math.max(q, r))
  }
  return t0 <= t1 ? t0 : Infinity
}

interface Work { slot: Cased; radius: number; tall: number }
/** The first case on a ray that holds a work, and the work in it that the ray passes nearest. The glass itself is never what is pointed at. */
export function pointed<T extends Work>(works: Iterable<T>, o: Spot3, d: Spot3, of: (q: T) => Cased = (q) => q.slot): { t: number; q: T } | null {
  let best: { t: number; q: T } | null = null, off = Infinity; const seen = new Map<string, number>()
  for (const q of works) {
    const home = of(q); if (!home.case) continue
    let t = seen.get(home.id); if (t === undefined) seen.set(home.id, (t = through(home, o, d))); if (t === Infinity || (best && t > best.t)) continue
    const x = q.slot.x - o[0], y = q.slot.y + q.tall / 2 - o[1], z = q.slot.z - o[2], k = Math.max(0, x * d[0] + y * d[1] + z * d[2]), miss = Math.hypot(x - d[0] * k, y - d[1] * k, z - d[2] * k) - Math.max(q.radius, q.tall / 2)
    if (!best || t < best.t || miss < off) { best = { t, q }; off = miss }
  }
  return best
}

/** The middles of works that lie side by side in a case, from left to right with even gaps. */
function middles(across: number, wide: readonly number[]): number[] {
  const sum = wide.reduce((a, b) => a + b, 0), gap = Math.max(0, (across - FRAME * 2 - sum) / (wide.length + 1)); let x = -(sum + gap * (wide.length - 1)) / 2
  return wide.map((w) => { const at = x + w / 2; x += w + gap; return at })
}
/** A turn and a shift that belong to a work and not to its stand. The stand's pose and shift come first, the work's own after them.
 *  Axes for both, as one stands before the stand: x to the right, y up, z towards oneself. `turn` in degrees by the right hand: x is done first, then z, then y; plus x tips the top towards oneself (minus 90 lays a face that looks at one upon its back, face up), plus y goes against the clock seen from above, plus z against the clock seen from the front.
 *  A turned work is set down again where it lay: same middle, same lowest point. `shift` in metres then counts from its place on the stand, in a case from its place in the row; the work's turn does not turn it. The older `turn` of a piece, with the clock from above, goes round the upright through that place, last of all. */
/** `points`: the scan lies askew in its file, so it is set down by its real points and not by the box round it; they are measured by scripts/pieces/points.mjs.
 *  `centre`: where its middle comes to lie, x to the right and z towards oneself from the middle of the case. It takes the place of the even row; a shift counts from there. */
export interface Own { turn?: Size3; shift?: Size3; points?: boolean; centre?: [x: number, z: number] }
/** How far a work may lie from the middle of its stand, in metres: the longest open tables of the hull are 2.6 m long. */
const FAR = 1.3
const three = (v: unknown, most: number) => v === undefined || (Array.isArray(v) && v.length === 3 && v.every((q) => Number.isFinite(q) && Math.abs(q) <= most))
export const isOwn = (v: unknown): v is Own => { const o = v as Own | null; return typeof o === 'object' && o !== null && !Array.isArray(o) && Object.keys(o).every((k) => k === 'turn' || k === 'shift' || k === 'points' || k === 'centre') && three(o.turn, 360) && three(o.shift, FAR) && (o.points === undefined || typeof o.points === 'boolean') && (o.centre === undefined || (Array.isArray(o.centre) && o.centre.length === 2 && o.centre.every((q) => Number.isFinite(q) && Math.abs(q) <= FAR))) }

type M3 = readonly (readonly number[])[]
const SAME: M3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], RAD = Math.PI / 180
const times = (a: M3, b: M3): number[][] => a.map((r) => [0, 1, 2].map((k) => r[0] * b[0][k] + r[1] * b[1][k] + r[2] * b[2][k]))
const on = (m: M3, v: readonly number[]) => m.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2])
const ends = (l: readonly (readonly number[])[]) => ({ lo: [0, 1, 2].map((k) => l.reduce((m, p) => Math.min(m, p[k]), Infinity)), hi: [0, 1, 2].map((k) => l.reduce((m, p) => Math.max(m, p[k]), -Infinity)) })
const spread = (m: M3, v: readonly number[]) => m.map((r) => Math.abs(r[0]) * v[0] + Math.abs(r[1]) * v[1] + Math.abs(r[2]) * v[2]) as Size3
const about = (y: number): M3 => { const c = Math.cos(y * RAD), n = Math.sin(y * RAD); return [[c, 0, n], [0, 1, 0], [-n, 0, c]] }
export function turned([x, y, z]: Size3): number[][] {
  const a = Math.cos(x * RAD), b = Math.sin(x * RAD), c = Math.cos(z * RAD), d = Math.sin(z * RAD)
  return times(about(y), times([[c, -d, 0], [d, c, 0], [0, 0, 1]], [[1, 0, 0], [0, a, -b], [0, b, a]]))
}

export interface Held { pose?: number[][]; shift?: number[] }
/** A work with its true size as scanned: width, height and depth in metres. */
export interface Lying { size: Size3; turn?: number; own?: Own; points?: readonly (readonly number[])[] }
/** How a work lies on its stand: the whole turn of its scan, the shift that goes with it, the middle of its foot, and the room it takes to the right, up and to the front. `lo` and `hi` are its ends and `mid` the middle of its own box, all counted from `at`. */
function lay(stand: Held, { size, turn = 0, own, points }: Lying) {
  const first: M3 = stand.pose ?? SAME, s = stand.shift ?? [0, 0, 0], h = size[1] / 2, was = spread(first, size), all = own?.turn ? times(turned(own.turn), first) : first, now = spread(all, size), by = own?.shift ?? [0, 0, 0]
  const at = [first[0][1] * h + s[0] + by[0], first[1][1] * h + s[1] - was[1] / 2 + by[1], first[2][1] * h + s[2] + by[2]], back = about(-turn), shown = times(back, all), real = own?.points && points?.length ? points.map((p) => on(all, p)) : null, e = real && ends(real)
  if (own?.centre) { at[0] = own.centre[0] + by[0]; at[2] = own.centre[1] + by[2] }
  const shift = e ? [-(e.lo[0] + e.hi[0]) / 2, -e.lo[1], -(e.lo[2] + e.hi[2]) / 2] : [-all[0][1] * h, now[1] / 2 - all[1][1] * h, -all[2][1] * h], box = spread(shown, size), hull = real?.map((p) => on(back, p.map((v, k) => v + shift[k])))
  const { lo, hi } = hull ? ends(hull) : { lo: [-box[0] / 2, 0, -box[2] / 2], hi: [box[0] / 2, box[1], box[2] / 2] }
  return { pose: all.map((r) => [...r]), shift, at, shown, half: size.map((v) => v / 2), takes: hi.map((v, k) => v - lo[k]), lo, hi, hull, mid: on(back, all.map((r, k) => r[1] * h + shift[k])), own: !!own?.centre }
}

/** Where in the row each work lies. One that tells its own middle leaves its room to the others. */
function row(across: number, l: readonly { takes: number[]; own: boolean }[]): number[] {
  const free = l.filter((q) => !q.own), at = middles(across, free.map((q) => q.takes[0])); return l.map((q) => (q.own ? 0 : at[free.indexOf(q)]))
}
/** The stand of each work, moved and turned as the work itself lies: in a case side by side, elsewhere where the stand is. */
export function layOut<S extends Cased & Held & { tilt?: unknown }>(s: S, works: readonly Lying[]): S[] {
  const l = works.map((w) => lay(s, w)), across = s.case ? row(s.case[0], l) : l.map(() => 0)
  return l.map(({ pose, shift, at }, i) => {
    if (s.tilt) return { ...s, pose, shift: shift.map((v, k) => v + at[k]) }
    const [x, y, z] = out(s, across[i] + at[0], s.y + at[1], at[2]); return { ...s, x, y, z, pose, shift }
  })
}

export const MOST = 6
const SPARE = 0.0002, mm = (v: number) => `${Math.max(1, Math.round(v * 1000))} mm`
/** A box that may be turned: its middle, x to the right, y up from the felt and z towards oneself, its three directions and half its size along each. */
export interface Box { c: number[]; axes: number[][]; half: number[] }
type Solid = Box & { hull?: number[][] }
/** Whether two solids run into each other, however each is turned. A work of which the real points are known is measured by them. */
function meet(a: Solid, b: Solid): boolean {
  const cross = (u: number[], v: number[]) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], dot = (u: number[], v: number[]) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2], reach = (q: Solid, n: number[]) => { if (q.hull) { let lo = Infinity, hi = -Infinity; for (const p of q.hull) { const v = dot(p, n); if (v < lo) lo = v; if (v > hi) hi = v } return [lo, hi] } const m = dot(q.c, n), r = q.axes.reduce((s, u, k) => s + Math.abs(dot(u, n)) * q.half[k], 0); return [m - r, m + r] }
  for (const n of [...SAME.map((r) => [...r]), ...a.axes, ...b.axes, ...a.axes.flatMap((u) => b.axes.map((v) => cross(u, v)))]) {
    const l = Math.hypot(...n); if (l < 1e-6) continue
    const p = reach(a, n), q = reach(b, n); if (Math.max(p[0] - q[1], q[0] - p[1]) / l > -SPARE) return false
  }
  return true
}
/** One of the works of a case a second time, much larger, upright on a small dark stand behind the row, so that its relief can be read. It is no work: it is not counted, is in no list and has no page. `of` is the work, `turn` its whole turn, `at` the middle of its real points from the middle of the felt with y for the lowest of them, `tilt` how far it leans back. `room`, only for a stand without a case: the width, height and depth that are free over its felt, measured in the bake up to the lamp and its arm; all that stands there has to keep inside, as in a case. */
export interface Enlarged { stand: string; of: string; enlarge: number; turn: Size3; at: Size3; label: string; tilt: number; room?: Size3 }
/** A low step on the felt: its whole size, and its middle on the felt. `skin` is one of the room's own. */
export interface Step { stand: string; size: Size3; at: Size3; skin: string }
/** A small foot under a work that leans on a slope and would else hang over its edge: `of` is the work, `size` how wide, how high along the slope and how deep. */
export interface Foot { of: string; size: Size3 }
export interface Beside { enlarged: readonly Enlarged[]; steps: readonly Step[]; feet?: readonly Foot[] }
/** What the works of a stand and what stands beside them have to keep inside: its case, or the free room that an enlargement on an open stand names. */
export const roomOver = (stand: { case?: unknown }, enlarged: readonly Enlarged[]): Size3 | null => (isCase(stand.case) ? stand.case : enlarged.map((e) => e.room).find(isCase) ?? null)

export const larger = (e: Enlarged, { size, points }: Pick<Lying, 'size' | 'points'>): Lying => ({ size: size.map((v) => v * e.enlarge) as Size3, points: points?.map((p) => p.map((v) => v * e.enlarge)), own: { turn: e.turn, points: true, centre: [e.at[0], e.at[2]], shift: [0, e.at[1], 0] } })
const STRUT = { thick: 0.008, high: 0.6, wide: 0.1 }, FOOT = 0.6
const cornersOf = ({ c, axes, half }: Box) => [-1, 1].flatMap((i) => [-1, 1].flatMap((j) => [-1, 1].map((k) => c.map((v, a) => v + i * axes[0][a] * half[0] + j * axes[1][a] * half[1] + k * axes[2][a] * half[2]))))
function solid(l: ReturnType<typeof lay>, x = 0): Solid { const at = [x + l.at[0], l.at[1], l.at[2]]; return { c: l.mid.map((v, k) => v + at[k]), axes: [0, 1, 2].map((k) => l.shown.map((r) => r[k])), half: l.half, hull: l.hull?.map((p) => p.map((v, k) => v + at[k])) } }
/** The small stand under an enlargement: a foot as high as the enlargement stands over the felt and 0.6 of its width, and a strut that leans with it and touches its back. */
export function propOf(e: Enlarged, w: Lying): Box[] {
  const q = solid(lay({}, w)), l = q.hull ?? cornersOf(q), { lo, hi } = ends(l), wide = hi[0] - lo[0], x = (lo[0] + hi[0]) / 2, a = e.tilt * RAD, n = [0, Math.sin(a), Math.cos(a)], u = [0, Math.cos(a), -Math.sin(a)], foot = e.at[1]
  const back = l.reduce((m, p) => Math.min(m, p[1] * n[1] + p[2] * n[2]), Infinity) - STRUT.thick / 2, from = (foot * 0.5 - n[1] * back) / u[1], to = from + ((hi[1] - lo[1]) * STRUT.high) / u[1], m = (from + to) / 2, low = l.reduce((b, p) => (p[1] < b[1] ? p : b)), z0 = n[2] * back + u[2] * from - STRUT.thick / 2 - 0.006, z1 = low[2] + 0.012
  return [{ c: [x, foot / 2, (z0 + z1) / 2], axes: SAME.map((r) => [...r]), half: [(wide * FOOT) / 2, foot / 2, (z1 - z0) / 2] }, { c: [x, n[1] * back + u[1] * m, n[2] * back + u[2] * m], axes: [[1, 0, 0], u, n], half: [Math.max(0.012, wide * STRUT.wide) / 2, (to - from) / 2, STRUT.thick / 2] }]
}
/** The foot as it leans with its work, whose lowest point stands a millimetre deep in it. `hold`: how the work lies on its stand. */
export const underOf = ({ size }: Foot, { pose = SAME.map((r) => [...r]), shift = [0, 0, 0] }: { pose?: number[][]; shift?: number[] }): Box => { const y = 0.001 - size[1] / 2; return { c: [0, 1, 2].map((k) => pose[k][1] * y + shift[k]), axes: [0, 1, 2].map((k) => pose.map((r) => r[k])), half: size.map((v) => v / 2) } }
export const stepOf = (s: Step): Box => ({ c: [s.at[0], s.at[1] + s.size[1] / 2, s.at[2]], axes: SAME.map((r) => [...r]), half: s.size.map((v) => v / 2) })
/** Boxes of a case as triangles in the museum, with uv in metres. */
export function blocksOf(stand: Cased, boxes: readonly Box[]) {
  const position: number[] = [], normal: number[] = [], uv: number[] = [], index: number[] = [], o = out(stand, 0, 0, 0)
  for (const { c, axes, half } of boxes) for (let k = 0; k < 3; k++) for (const side of [-1, 1]) {
    const i = (k + 1) % 3, j = (k + 2) % 3, n = axes[k].map((v) => v * side), m = out(stand, n[0], n[1], n[2]), first = position.length / 3
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = c.map((v, q) => v + n[q] * half[k] + axes[i][q] * half[i] * a + axes[j][q] * half[j] * b); position.push(...out(stand, p[0], stand.y + p[1], p[2])); normal.push(m[0] - o[0], n[1], m[2] - o[2]); uv.push(half[i] * a, half[j] * b) }
    index.push(...(side > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map((v) => v + first))
  }
  return { position, normal, uv, index }
}

type Named = Lying & { id: string; title: string }
/** What is wrong with the works in a case, each fault with the work it belongs to. Works are measured by their real points where these are asked for, else as boxes of their true size, turned as they lie. What stands beside them is measured too, but not counted. */
export function faultsIn(stand: Held & { case: Size3; tilt?: unknown }, works: readonly Named[], { enlarged, steps }: Beside = { enlarged: [], steps: [] }): { id: string; text: string }[] {
  const out: { id: string; text: string }[] = [], say = (id: string, text: string) => out.push({ id, text })
  if (works.length > MOST) for (const w of works) say(w.id, `${works.length} works in one case, ${MOST} at most`)
  if (stand.tilt) for (const w of works) say(w.id, 'a stand with a case cannot lean')
  const bad = works.filter((w) => w.own !== undefined && !isOwn(w.own)); for (const w of bad) say(w.id, `"${w.title}": its own turn and shift are three numbers each, degrees and metres`)
  if (bad.length) return out
  const [W, H, D] = stand.case, top = H - BELOW, l = works.map((w) => lay(stand, w)), across = row(W, l), all: { id: string; name: string; of: string | null; s: Solid }[] = [], flat = steps.map((s, i) => ({ id: works[0]?.id ?? s.stand, name: `step ${i + 1}`, of: null, s: stepOf(s) }))
  const inside = (id: string, name: string, lo: number[], hi: number[]) => {
    if (lo[0] > W / 2 || hi[0] < -W / 2 || lo[2] > D / 2 || hi[2] < -D / 2 || lo[1] > top) { say(id, `${name} lies outside its case`); return }
    for (const [side, over] of [['right', hi[0] - W / 2 + FRAME], ['left', FRAME - W / 2 - lo[0]], ['front', hi[2] - D / 2 + FRAME], ['back', FRAME - D / 2 - lo[2]]] as const) if (over > SPARE) say(id, `${name} stands ${mm(over)} through the ${side} pane`)
    if (hi[1] - top > SPARE) say(id, `${name} stands ${mm(hi[1] - top)} through the lid`)
    if (-lo[1] > SPARE) say(id, `${name} sinks ${mm(-lo[1])} into the felt`)
  }
  const put = (id: string, name: string, of: string | null, s: Solid) => { for (const q of all) if ((!of || q.of !== of) && meet(q.s, s)) { say(id, `${name} runs into ${q.name}`); say(q.id, `${q.name} runs into ${name}`) } all.push({ id, name, of, s }) }
  for (const q of flat) { const e = ends(cornersOf(q.s)); inside(q.id, q.name, e.lo, e.hi); put(q.id, q.name, null, q.s) }
  works.forEach((w, i) => {
    const q = l[i], at = [across[i] + q.at[0], q.at[1], q.at[2]], name = `"${w.title}"`, lo = q.lo.map((v, k) => v + at[k]); inside(w.id, name, lo, q.hi.map((v, k) => v + at[k])); put(w.id, name, null, solid(q, across[i]))
    if (!w.own?.points) return
    if (!w.points?.length) { say(w.id, `${name} is to be seated by its points, and they have not been measured`); return }
    const under = Math.max(0, ...flat.filter(({ s }) => Math.abs(at[0] - s.c[0]) < s.half[0] && Math.abs(at[2] - s.c[2]) < s.half[2]).map(({ s }) => s.c[1] + s.half[1])); if (lo[1] - under > 0.001) say(w.id, `${name} floats ${mm(lo[1] - under)} over what it lies on`)
  })
  for (const e of enlarged) {
    const w = works.find((q) => q.id === e.of), name = `the enlargement of "${w?.title ?? e.of}"`; if (!w) { say(e.of, `${name}: that work does not lie in this case`); continue }
    if (!(e.enlarge > 1 && e.enlarge <= 20) || !three(e.turn, 360) || !e.turn || !three(e.at, 1) || !e.at || !(e.tilt >= 0 && e.tilt <= 45) || !e.label?.trim()) { say(e.of, `${name}: it needs how many times, a turn, a place, a tilt and a label`); continue }
    if (!w.points?.length) { say(e.of, `${name}: the points of the work have not been measured`); continue }
    const big = larger(e, w), s = solid(lay({}, big)), x = ends(s.hull!); inside(e.of, name, x.lo, x.hi); put(e.of, name, e.of, s); for (const b of propOf(e, big)) { const c = ends(cornersOf(b)); inside(e.of, `the small stand of ${name}`, c.lo, c.hi); put(e.of, `the small stand of ${name}`, e.of, b) }
  }
  return out
}

import type { Beam } from './beams'

/** What the lamps of a room throw into each cell of its box, in numbers alone: so a worker can reckon it too (gathered.worker.ts), and brings nothing else of the museum with it. */
export type V3 = [number, number, number]
export const RAD = Math.PI / 180, less = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], long = (a: V3) => Math.hypot(a[0], a[1], a[2]), one = (a: V3): V3 => { const l = long(a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }, cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

export interface Spark { p: V3; d: V3; c: V3; lum: number; half: number; gain: number; tan: number; inner: number; outer: number; spot: boolean; /** Half its length times half its width, m². */ wide: number }
export function sparksOf(beams: readonly Beam[]): Spark[] {
  return beams.flatMap((b): Spark[] => {
    const d = one(less(b.to, b.at)), lum = 0.2126 * b.power[0] + 0.7152 * b.power[1] + 0.0722 * b.power[2], c: V3 = [b.power[0] / lum, b.power[1] / lum, b.power[2] / lum]
    if (b.cone) { const outer = Math.cos((b.cone * RAD) / 2), inner = outer + (1 - outer) * (b.blend ?? 0.5); return [{ p: b.at, d, c, lum: lum / (4 * Math.PI), half: 0, gain: 1, tan: 0, inner, outer, spot: true, wide: 0.0025 }] }
    const [l, w] = b.size ?? [0.3, 0.3], half = Math.min(89, (b.spread ?? 180) / 2) * RAD, tan = Math.tan(half), gain = 1 / Math.max(1e-3, tan - half), side = b.axis ? one(b.axis) : one(cross(Math.abs(d[1]) > 0.99 ? [1, 0, 0] : [0, 1, 0], d)), n = l > 1 ? 5 : 1, over = one(cross(d, side)), rows = w >= 2 ? 3 : 1, all = n * rows
    return Array.from({ length: all }, (_, i) => { const k = (((i % n) + 0.5) / n - 0.5) * l, q = ((Math.floor(i / n) + 0.5) / rows - 0.5) * w; return { p: [0, 1, 2].map((m) => b.at[m] + side[m] * k + (rows > 1 ? over[m] * q : 0)) as V3, d, c, lum: (0.25 * lum) / all, half, gain: (b.spread ?? 180) >= 179 ? 0 : gain, tan, inner: 0, outer: 0, spot: false, wide: Math.max(0.0025, (l * w) / (4 * all)) } })
  })
}
export function fall(s: Spark, cos: number) {
  if (s.spot) { const k = Math.min(1, Math.max(0, (cos - s.outer) / Math.max(1e-4, s.inner - s.outer))); return k * k * (3 - 2 * k) }
  if (cos <= 0) return 0; if (!s.gain) return cos; const t = Math.sqrt(Math.max(0, 1 - cos * cos)) / cos; return cos * Math.max(0, (s.tan - t) * s.gain)
}
export function gather(list: readonly Spark[], x: number, y: number, z: number) {
  let vx = 0, vy = 0, vz = 0, all = 0, r = 0, g = 0, b = 0
  for (const s of list) { const dx = s.p[0] - x, dy = s.p[1] - y, dz = s.p[2] - z, q = Math.max(0.04, dx * dx + dy * dy + dz * dz), l = Math.sqrt(q), cos = -(dx * s.d[0] + dy * s.d[1] + dz * s.d[2]) / l, e = (s.lum * fall(s, cos)) / q; if (e <= 0) continue; vx += (dx / l) * e; vy += (dy / l) * e; vz += (dz / l) * e; all += e; r += s.c[0] * e; g += s.c[1] * e; b += s.c[2] * e }
  return { v: [vx, vy, vz] as V3, all, c: (all ? [r / all, g / all, b / all] : [1, 1, 1]) as V3 }
}
function meanOf(wide: readonly Spark[], few: readonly Spark[], x: number, y: number, z: number, half: V3) {
  const a = gather(wide, x, y, z), v = [...a.v] as V3, c: V3 = [a.c[0] * a.all, a.c[1] * a.all, a.c[2] * a.all]; let all = a.all; if (!few.length) return a
  for (let i = 0; i < 27; i++) { const b = gather(few, x + ((i % 3) - 1) * half[0] * (2 / 3), y + ((Math.floor(i / 3) % 3) - 1) * half[1] * (2 / 3), z + (Math.floor(i / 9) - 1) * half[2] * (2 / 3)); if (!b.all) continue; all += b.all / 27; for (let m = 0; m < 3; m++) { v[m] += b.v[m] / 27; c[m] += (b.c[m] * b.all) / 27 } }
  return { v, all, c: (all ? c.map((q) => q / all) : [1, 1, 1]) as V3 }
}
/** The lamps each cell is lit by. */
export type Whom = readonly (readonly number[])[]
/** A box, by its two corners. */
export interface Room { min: { x: number; y: number; z: number }; max: { x: number; y: number; z: number } }
export interface Rows { vector: Uint16Array; colour: Uint8Array; cells: V3; low: V3; size: V3 }
/** Row after row, so that whoever has no worker may rest between them. `h`: makes the short numbers of the picture. */
export function* gridRows(h: (v: number) => number, beams: readonly Beam[], box: Room, cell = 0.5, even = false, seen: Whom | null = null): Generator<void, Rows> {
  const list = sparksOf(beams), low = { x: box.min.x - 0.25, y: box.min.y - 0.25, z: box.min.z - 0.25 }, size = { x: box.max.x + 0.25 - low.x, y: box.max.y + 0.25 - low.y, z: box.max.z + 0.25 - low.z }, n = [size.x, size.y, size.z].map((s) => Math.min(56, Math.max(4, Math.ceil(s / cell)))), [X, Y, Z] = n, v = new Uint16Array(X * Y * Z * 4), c = new Uint8Array(X * Y * Z * 4), half: V3 = [size.x / X / 2, size.y / Y / 2, size.z / Z / 2], thin = (s: Spark) => (s.spot ? s.outer > 0.7 : s.gain > 0 && s.half < 0.8), sorted = (l: Spark[]) => ({ few: even ? l.filter(thin) : null, wide: even ? l.filter((s) => !thin(s)) : l }), every = sorted(list), each = seen && beams.map((b) => sorted(sparksOf([b]))), big = Math.hypot(...half)
  const meets = (s: Spark, x: number, y: number, z: number) => { const d: V3 = [x - s.p[0], y - s.p[1], z - s.p[2]], t = d[0] * s.d[0] + d[1] * s.d[1] + d[2] * s.d[2], off = Math.sqrt(Math.max(0, d[0] ** 2 + d[1] ** 2 + d[2] ** 2 - t * t)), tan = s.spot ? Math.sqrt(1 - s.outer ** 2) / s.outer : s.tan; return t > -big && off < (Math.max(0, t) + big) * tan + big }
  for (let k = 0, i = 0; k < Z; k++) for (let j = 0; j < Y; j++) for (let l = 0; l < X; l++, i += 4) {
    if (!(i & 31)) yield
    const x = low.x + ((l + 0.5) / X) * size.x, y = low.y + ((j + 0.5) / Y) * size.y, z = low.z + ((k + 0.5) / Z) * size.z, here = seen?.[i / 4].map((b) => each![b]), few = here ? (even ? here.flatMap((s) => s.few!) : null) : every.few, wide = here ? here.flatMap((s) => s.wide) : every.wide, q = few ? meanOf(wide, few.filter((s) => meets(s, x, y, z)), x, y, z, half) : gather(wide, x, y, z), s = long(q.v), top = Math.max(...q.c)
    for (let m = 0; m < 3; m++) { v[i + m] = h(q.v[m]); c[i + m] = Math.round((255 * q.c[m]) / top) } v[i + 3] = h(q.all ? 1 - s / q.all : 0); c[i + 3] = 255
  }
  return { vector: v, colour: c, cells: [X, Y, Z], low: [low.x, low.y, low.z], size: [size.x, size.y, size.z] }
}
/** How many lamps each cell names, the strongest first. A smooth surface seen at a flat angle mirrors lamps that are far from being its strongest: in the Lamp's vault 24 names hold 98 % of what it mirrors, and six as little as 2 %. */
export const NAMED = 24
/** The numbers of a cell: eight with three names each, then six with the corners of four names each, and two that say nothing. */
export const WORDS = 16
/** What the packer has chosen: the names in all cells, how many cells there are, and a sum over the lamps they were chosen from. */
export interface Named { who: Uint32Array; cells: V3; of: number; /** Cell after cell how many more lamps it sees than it names, and which. Empty where nobody asked what a cell sees. */ more: Uint16Array }
/** The lamps that light each cell, named or not; without word of what a cell sees, null. */
export function seenIn(n: Pick<Named, 'who' | 'more'>): number[][] | null {
  if (!n.more.length) return null
  let at = 0; return Array.from({ length: n.who.length / WORDS }, (_, c) => { const l: number[] = []; for (let m = 0; m < NAMED; m++) { const k = (n.who[c * WORDS + ((m / 3) | 0)] >>> (10 * (m % 3))) & 1023; if (k === 1023) break; l.push(k) } for (let left = n.more[at++]; left > 0; left--) l.push(n.more[at++]); return l })
}

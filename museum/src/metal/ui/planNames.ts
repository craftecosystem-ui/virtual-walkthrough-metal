/** Where the names go on the plan: in the room when there is space, on two lines when that helps, else below or above it; along the wall in a round gallery; never over another name or the frame. */
import { arc, polar, type Outline, type Pt, type Shape } from '../world/outline'
import type { ZoneId } from '../world/plan'

export interface Box { x0: number; x1: number; z0: number; z1: number }
/** The middle line of a round gallery: `wide` from wall to wall, sunwise from a0 to a1. */
export interface Arc { c: Pt; r: number; wide: number; a0: number; a1: number }
export const arcOf = (s: Shape): Arc | undefined => (s.k === 'ring' ? { c: s.c, r: (s.r0 + s.r1) / 2, wide: s.r1 - s.r0, a0: 0, a1: 360 } : s.k === 'sector' ? { c: s.c, r: (s.r0 + s.r1) / 2, wide: s.r1 - s.r0, a0: s.a0, a1: s.a1 } : undefined)
export interface Wanted { id: ZoneId; name: string; /** chosen by hand */ at?: readonly [number, number]; /** the room, when the place is to be found */ box?: Box; /** it is a round gallery */ arc?: Arc }
export interface Name { id: ZoneId; x: number; z: number; lines: string[]; box: Box; /** the line it is written along, as an SVG path; `parts` are the boxes round its letters */ curve?: string; parts?: Box[] }
export const LEAD = 1.02
/** How wide a letter of a script is at most, on average over a word, in units of the letters' size: measured in the faces of i18n/fonts.css. */
const WIDE: [from: number, to: number, wide: number][] = [[0x600, 0x6ff, 0.56], [0x900, 0x9ff, 0.66], [0xa00, 0xa7f, 0.66], [0xa80, 0xaff, 0.6], [0xb00, 0xb7f, 0.66], [0xb80, 0xbff, 1.2], [0xc00, 0xc7f, 0.95], [0xc80, 0xcff, 0.88], [0xd00, 0xd7f, 1.08], [0x1c50, 0x1c7f, 0.66], [0xabc0, 0xabff, 0.82]]
const wideAs = (c: string) => { const k = c.codePointAt(0)!; return WIDE.find(([a, b]) => k >= a && k <= b)?.[2] ?? (/[A-Z]/.test(c) ? 0.68 : 0.49) }
/** A cautious width: Cormorant is narrow, the faces of India are wider, and signs above and below a letter take no width. */
export const widthOf = (s: string, size: number) => size * [...s].reduce((w, c) => w + (/\p{M}/u.test(c) ? (/\p{Mc}/u.test(c) ? 0.3 : 0) : c === ' ' ? 0.25 : wideAs(c)), 0)
/** By how much a name on the rim of the map is set smaller, so that its first and last letters are not cut off: a field of the rim has room for `ROOM`, at the size and spacing of Map.css. */
const onRim = (s: string) => [...s].reduce((w, c) => w + (/\p{M}/u.test(c) ? (/\p{Mc}/u.test(c) ? 0.3 : 0) : c === ' ' ? 0.25 : /[\u0900-\u09ff]/.test(c) ? 0.66 : /[\u0c00-\u0c7f]/.test(c) ? 1.1 : /[\u0c80-\u0cff]/.test(c) ? 0.92 : /[A-Z]/.test(c) ? 0.68 : 0.49), 0)
const ROOM = 49, RIM = 7.4, SPACED = 0.09
export const fitRim = (s: string) => Math.min(1, ROOM / (RIM * (onRim(s) + SPACED * [...s].length)))
/** The name of a bell on the dial: beside its neighbour across the middle line there is room for twice its distance from it; a longer one goes on two lines, and what is still too long is set smaller. */
export function onBell(name: string, x: number, size: number): { lines: string[]; size: number } {
  const room = Math.abs(x) * (/[\u0d00-\u0d7f]/.test(name) ? 1.6 : 1.94), /* the vowel signs of Malayalam stand beside their letter */ wide = (l: string[]) => Math.max(...l.map((s) => widthOf(s, 1))), lines = wide([name]) * size > room ? two(name) : [name]
  return { lines, size: Math.min(size, room / wide(lines)) }
}
/** How large the word for north stands under the arrow, which is thirteen units from the plan's edge; 0 where the arrow has to do alone. */
export const northOf = (word: string) => { const size = Math.min(6.5, 23 / widthOf(word, 1)); return size < 4.5 ? 0 : size }
/** On two lines, broken at a space or after a hyphen, whichever leaves the shorter lines. */
export const two = (s: string) => { let best = [s]; for (const { index: i } of s.matchAll(/(?<=-)|(?= )/g)) { const l = [s.slice(0, i), s.slice(i).trimStart()]; if (l[0] && l[1] && Math.max(l[0].length, l[1].length) < Math.max(...best.map((x) => x.length))) best = l } return best }
export const meet = (a: Box, b: Box, gap = 0) => a.x0 < b.x1 + gap && b.x0 < a.x1 + gap && a.z0 < b.z1 + gap && b.z0 < a.z1 + gap
const within = (a: Box, b: Box, m: number) => a.x0 >= b.x0 + m && a.x1 <= b.x1 - m && a.z0 >= b.z0 + m && a.z1 <= b.z1 - m

const takes = (n: Name) => n.parts ?? [n.box]
/** Bent to the middle line of a gallery and never upside down: south of its middle it runs the other way about. */
function bent(id: ZoneId, name: string, a: Arc, size: number, free: (n: Name) => boolean): Name | undefined {
  const turn = (widthOf(name, size) / a.r) * (180 / Math.PI), span = a.a1 - a.a0, room = span - turn - (span < 360 ? 4 : 0); if (size * LEAD > a.wide - 0.6 || room < 0) return
  const mid = (a.a0 + a.a1) / 2, n = span < 360 ? 6 : 12
  for (let k = 0; k <= 2 * n; k++) { // the middle first, then to either side of it
    const az = mid + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (room / 2 / n), south = Math.cos((az * Math.PI) / 180) < 0, r = a.r, line = arc(a.c, r, south ? az + turn / 2 : az - turn / 2, south ? az - turn / 2 : az + turn / 2, 12), h = (size * LEAD) / 2
    const parts = line.map(([x, z]) => ({ x0: x - h, x1: x + h, z0: z - h, z1: z + h })), box = { x0: Math.min(...parts.map((p) => p.x0)), x1: Math.max(...parts.map((p) => p.x1)), z0: Math.min(...parts.map((p) => p.z0)), z1: Math.max(...parts.map((p) => p.z1)) }, [x, z] = polar(a.c, r, az)
    const f = (p: Pt) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`, /* the line runs on past the word, so that a letter broader than thought is not cut off */ long = Math.min(178, turn * 0.7), ends = south ? [polar(a.c, r, az + long), polar(a.c, r, az - long)] : [polar(a.c, r, az - long), polar(a.c, r, az + long)], made: Name = { id, x, z, lines: [name], box, parts, curve: `M${f(ends[0])}A${r} ${r} 0 ${long * 2 > 180 ? 1 : 0} ${south ? 0 : 1} ${f(ends[1])}` }
    if (free(made)) return made
  }
}

/** A name in level lines about a point. */
export const put = (id: ZoneId, lines: string[], x: number, z: number, size: number): Name => { const w = Math.max(...lines.map((l) => widthOf(l, size))) / 2, h = (lines.length * LEAD * size) / 2; return { id, lines, x, z, box: { x0: x - w, x1: x + w, z0: z - h, z1: z + h } } }
/** The drawing in squares of a metre: whose room each lies in, and for those out on the rock which room is nearest and how far off it is. */
export interface Ground { at(x: number, z: number): { id?: ZoneId; far: number } }
export function survey(frame: Box, rooms: readonly { id: ZoneId; out: Outline }[]): Ground {
  const W = Math.ceil(frame.x1 - frame.x0) + 1, H = Math.ceil(frame.z1 - frame.z0) + 1, id = new Int16Array(W * H).fill(-1), far = new Float32Array(W * H).fill(1e4), size = (o: Outline) => (o.box.x1 - o.box.x0) * (o.box.z1 - o.box.z0)
  const all = [...rooms].sort((p, q) => size(q.out) - size(p.out)) // a room that stands in another counts before it
  for (const [n, { out }] of all.entries()) for (let j = 0; j < H; j++) { // row by row, between every two walls
    const z = frame.z0 + j + 0.01, cut: number[] = []
    for (const ring of out.rings()) for (let k = 0; k < ring.length; k++) { const a = ring[k], b = ring[(k + 1) % ring.length]; if (a[1] > z !== b[1] > z) cut.push(a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1])) }
    cut.sort((p, q) => p - q); for (let c = 0; c + 1 < cut.length; c += 2) for (let i = Math.max(0, Math.ceil(cut[c] - frame.x0)); i < W && i <= cut[c + 1] - frame.x0; i++) { id[j * W + i] = n; far[j * W + i] = 0 }
  }
  const from = (k: number, q: number, d: number) => { if (far[q] + d < far[k]) { far[k] = far[q] + d; id[k] = id[q] } }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i; if (i) from(k, k - 1, 1); if (j) { from(k, k - W, 1); if (i) from(k, k - W - 1, 1.41); if (i < W - 1) from(k, k - W + 1, 1.41) } }
  for (let j = H - 1; j >= 0; j--) for (let i = W - 1; i >= 0; i--) { const k = j * W + i; if (i < W - 1) from(k, k + 1, 1); if (j < H - 1) { from(k, k + W, 1); if (i < W - 1) from(k, k + W + 1, 1.41); if (i) from(k, k + W - 1, 1.41) } }
  return { at: (x, z) => { const k = Math.max(0, Math.min(H - 1, Math.round(z - frame.z0))) * W + Math.max(0, Math.min(W - 1, Math.round(x - frame.x0))); return { id: all[id[k]]?.id, far: far[k] } } }
}
/**
 * For the small map, where the letters are large beside the rooms: a name stands in its own room or out on the rock beside it, across nobody's wall and clear of every other name.
 * It steps aside as far as it must, but never nearer to another room than to its own; one that finds no such place stays out until the map is opened large. `taken` is what else is drawn over the map.
 */
export function stepAside(list: readonly Wanted[], size: number, frame: Box, ground: Ground, taken: readonly Box[] = []): Name[] {
  const done: Name[] = [], gap = size * 0.22
  const clear = (n: Name) => within(n.box, frame, 4) && !taken.some((t) => meet(n.box, t)) && !done.some((o) => takes(o).some((p) => takes(n).some((q) => meet(p, q, gap))))
  const steps = [...Array(49 * 49)].map((_, k) => [(k % 49) - 24, Math.floor(k / 49) - 24]).sort((p, q) => Math.hypot(...p) - Math.hypot(...q))
  /** Looks at points across the letters themselves, without the air over and under them, so close together that no wall slips between; the ends of the lines first, since most places fail there. */
  const stands = (id: ZoneId, wide: readonly number[], x: number, z: number) => {
    let near = Infinity, whose: ZoneId | undefined, inside: boolean | undefined
    const fits = (px: number, pz: number) => { const g = ground.at(px, pz), on = g.far === 0; if ((on && g.id !== id) || (inside !== undefined && inside !== on)) return false; inside = on; if (g.far < near) { near = g.far; whose = g.id } return true }
    const top = (k: number) => z + (k - wide.length / 2 + 0.5) * LEAD * size - size * 0.42, tall = size * 0.84
    for (const [k, w] of wide.entries()) for (const sx of [-w, w]) for (const sz of [0, tall]) if (!fits(x + sx, top(k) + sz)) return false
    for (const [k, w] of wide.entries()) for (let i = 0, m = Math.ceil(w * 2); i <= m; i++) for (let j = 0, h = Math.ceil(tall); j <= h; j++) if (!fits(x - w + (w * 2 * i) / m, top(k) + (tall * j) / h)) return false
    return !!inside || (whose === id && near > size * 0.12 && near <= size * 1.9)
  }
  for (const { id, name, at, box: b, arc: a } of [...list].sort((p, q) => Number(!!q.at) - Number(!!p.at))) {
    const curved = a && bent(id, name, a, size, clear); if (curved) { done.push(curved); continue }
    const mid = at ?? (b ? ([(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2] as const) : undefined); if (!mid) continue
    const split = two(name), first = (lines: string[]) => { const w = Math.max(...lines.map((l) => widthOf(l, size))) / 2, wide = lines.map((l) => widthOf(l, size) / 2), h = (lines.length * LEAD * size) / 2; for (const [i, j] of steps) { const x = mid[0] + i * 1.6, z = mid[1] + j * 1.6; if (!stands(id, wide, x, z)) continue; const n: Name = { id, lines, x, z, box: { x0: x - w, x1: x + w, z0: z - h, z1: z + h } }; if (clear(n)) return { n, off: Math.hypot(i, j) * 1.6 + (lines.length - 1) * size * 0.5 } } }
    const one = first([name]), pair = split.length > 1 ? first(split) : undefined, best = pair && (!one || pair.off < one.off) ? pair : one; if (best) done.push(best.n)
  }
  return done
}

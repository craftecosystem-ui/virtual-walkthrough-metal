import { arc, polar, type Pt, type Shape } from '../world/outline'
import type { ZoneId } from '../world/plan'

export interface Box { x0: number; x1: number; z0: number; z1: number }
export interface Arc { c: Pt; r: number; wide: number; a0: number; a1: number }
export const arcOf = (s: Shape): Arc | undefined => (s.k === 'ring' ? { c: s.c, r: (s.r0 + s.r1) / 2, wide: s.r1 - s.r0, a0: 0, a1: 360 } : s.k === 'sector' ? { c: s.c, r: (s.r0 + s.r1) / 2, wide: s.r1 - s.r0, a0: s.a0, a1: s.a1 } : undefined)
export interface Wanted { id: ZoneId; name: string; at?: readonly [number, number]; box?: Box; arc?: Arc }
export interface Name { id: ZoneId; x: number; z: number; lines: string[]; box: Box; curve?: string; parts?: Box[] }
export const LEAD = 1.02
export const widthOf = (s: string, size: number) => size * [...s].reduce((w, c) => w + (/\p{M}/u.test(c) ? (/\p{Mc}/u.test(c) ? 0.3 : 0) : c === ' ' ? 0.25 : /[ऀ-৿]/.test(c) ? 0.66 : /[A-Z]/.test(c) ? 0.68 : 0.49), 0)
/** By how much a name on the rim of the map is set smaller, so that its first and last letters are not cut off: a field of the rim has room for `ROOM`, at the size and spacing of Map.css. */
const ROOM = 49, RIM = 7.4, SPACED = 0.09
export const fitRim = (s: string) => Math.min(1, ROOM / (RIM * (widthOf(s, 1) + SPACED * [...s].length)))
/** How large the word for north stands under the arrow, which is thirteen units from the plan's edge; 0 where the arrow has to do alone. */
export const northOf = (word: string) => { const size = Math.min(6.5, 23 / widthOf(word, 1)); return size < 4.5 ? 0 : size }
const two = (s: string) => { const w = s.split(' '); let best = [s]; for (let i = 1; i < w.length; i++) { const l = [w.slice(0, i).join(' '), w.slice(i).join(' ')]; if (Math.max(l[0].length, l[1].length) < Math.max(...best.map((x) => x.length))) best = l } return best }
export const meet = (a: Box, b: Box, gap = 0) => a.x0 < b.x1 + gap && b.x0 < a.x1 + gap && a.z0 < b.z1 + gap && b.z0 < a.z1 + gap
const within = (a: Box, b: Box, m: number) => a.x0 >= b.x0 + m && a.x1 <= b.x1 - m && a.z0 >= b.z0 + m && a.z1 <= b.z1 - m

const takes = (n: Name) => n.parts ?? [n.box]
function bent(id: ZoneId, name: string, a: Arc, size: number, free: (n: Name) => boolean): Name | undefined {
  const turn = (widthOf(name, size) / a.r) * (180 / Math.PI), span = a.a1 - a.a0, room = span - turn - (span < 360 ? 4 : 0); if (size * LEAD > a.wide - 0.6 || room < 0) return
  const mid = (a.a0 + a.a1) / 2, n = span < 360 ? 6 : 12
  for (let k = 0; k <= 2 * n; k++) {
    const az = mid + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (room / 2 / n), south = Math.cos((az * Math.PI) / 180) < 0, r = a.r, line = arc(a.c, r, south ? az + turn / 2 : az - turn / 2, south ? az - turn / 2 : az + turn / 2, 12), h = (size * LEAD) / 2
    const parts = line.map(([x, z]) => ({ x0: x - h, x1: x + h, z0: z - h, z1: z + h })), box = { x0: Math.min(...parts.map((p) => p.x0)), x1: Math.max(...parts.map((p) => p.x1)), z0: Math.min(...parts.map((p) => p.z0)), z1: Math.max(...parts.map((p) => p.z1)) }, [x, z] = polar(a.c, r, az)
    const f = (p: Pt) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`, made: Name = { id, x, z, lines: [name], box, parts, curve: `M${f(line[0])}A${r} ${r} 0 ${turn > 180 ? 1 : 0} ${south ? 0 : 1} ${f(line[12])}` }
    if (free(made)) return made
  }
}

export function placeNames(list: readonly Wanted[], size: number, frame: Box): Name[] {
  const done: Name[] = [], put = (id: ZoneId, lines: string[], x: number, z: number): Name => { const w = Math.max(...lines.map((l) => widthOf(l, size))) / 2, h = (lines.length * LEAD * size) / 2; return { id, lines, x, z, box: { x0: x - w, x1: x + w, z0: z - h, z1: z + h } } }
  for (const r of list) if (r.at) done.push(put(r.id, [r.name], r.at[0], r.at[1]))
  for (const { id, name, box: b, arc: a } of list) {
    if (!b) continue
    const clear = (n: Name) => within(n.box, frame, 2) && !done.some((o) => takes(o).some((p) => takes(n).some((q) => meet(p, q, 1))))
    const curved = a && bent(id, name, a, size, clear); if (curved) { done.push(curved); continue }
    const x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2, one = [name], split = two(name), off = (l: string[]) => (l.length * LEAD * size) / 2 + size * 0.3
    const inside = [one, split].map((l) => put(id, l, x, z)).filter((n) => within(n.box, b, 1.6))
    const near = (l: string[]) => { const w = Math.max(...l.map((q) => widthOf(q, size))) / 2 + 2.1; return Math.max(frame.x0 + w, Math.min(frame.x1 - w, x)) }
    const beside = [one, split].flatMap((l) => [put(id, l, near(l), b.z1 + off(l)), put(id, l, near(l), b.z0 - off(l))]), free = clear
    const wide = (n: Name) => Math.max(0, n.box.x1 - n.box.x0 - (b.x1 - b.x0))
    done.push([...inside, ...beside.sort((p, q) => wide(p) - wide(q))].find(free) ?? put(id, split, x, z))
  }
  return done
}

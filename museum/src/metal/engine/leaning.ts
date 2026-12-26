import type { Cased, Spot3 } from '../world/cases'
import { BELOW } from '../world/cases'
import type { Post } from '../world/collide'
import { outOf } from '../world/plot'

/** Leaning in: while a work is looked at, the eye goes nearer before the lens does. The feet stay where they are. */
export const LEAN = 0.47, LEAST = 0.3, WITHIN = 2.3
const CLOSEST = 2.5, NIP = 0.12, STEP = 0.01
export interface Lean { into: number; lens: number }
/** One turn of the wheel or pinch: `k` under 1 comes nearer. `away`: from the upright eye to the middle of the work, `free`: how far the eye may go towards it. The size in the picture changes by the same step whether the eye or the lens gives it. */
export function closer({ into, lens }: Lean, k: number, away = 0, free = 0): Lean {
  if (k < 1) { const to = Math.max(into, Math.min(free, away - (away - into) * k)), rest = to > into ? (k * (away - into)) / (away - to) : k; return { into: to, lens: Math.min(CLOSEST, lens / Math.min(1, rest)) } }
  const l = Math.max(1, lens / k), rest = (k * l) / lens; return { into: Math.max(0, Math.min(into, away - (away - into) * Math.max(1, rest))), lens: l }
}

/** What stands about: `rounds` are stands and furniture, `works` the works themselves, `wall` tells how far the nearest wall is, up to `most`. */
export interface About { rounds: Iterable<Post>; works: Iterable<Post>; cases: Iterable<Cased>; wall?: (p: Spot3, most: number) => number }
const toRound = (p: Spot3, q: Post) => Math.hypot(Math.max(0, q.poly ? outOf(q, p[0], p[2]).gap : Math.hypot(p[0] - q.x, p[2] - q.z) - q.r), Math.max(0, q.y0 - p[1], p[1] - (q.top ?? q.y1)))
function toCase(p: Spot3, s: Cased): number {
  const [w, h, l] = s.case!, a = (s.yaw * Math.PI) / 180, c = -Math.cos(a), n = Math.sin(a), x = p[0] - s.x, z = p[2] - s.z, lo = s.y - BELOW
  return Math.hypot(Math.max(0, Math.abs(x * c - z * n) - w / 2), Math.max(0, lo - p[1], p[1] - lo - h), Math.max(0, Math.abs(x * n + z * c) - l / 2))
}
/** How much room the eye needs about it, so that the picture is never cut open by a pane or a stand beside it. */
export const room = (fov: number, aspect: number) => NIP * Math.sqrt(1 + Math.tan((fov * Math.PI) / 360) ** 2 * (1 + aspect * aspect)) + 0.01
/** How far the eye may go from `o` along `d`. Works are kept `LEAST` away; of all else it keeps `clear`, or the little less that it has where it stands upright. No step is longer than the free space about the eye allows. */
export function freeWay(o: Spot3, d: Spot3, most: number, { rounds, works, cases, wall }: About, clear: number): number {
  const near = <T,>(l: Iterable<T>, far: (p: Spot3, q: T) => number, keep: number) => [...l].filter((q) => far(o, q) < most + keep), r = near(rounds, toRound, clear), w = near(works, toRound, LEAST), c = near(cases, toCase, clear)
  const about = (p: Spot3) => { let g = most + clear; for (const q of r) g = Math.min(g, toRound(p, q)); for (const q of c) g = Math.min(g, toCase(p, q)); return wall ? Math.min(g, wall(p, g)) : g }, keep = Math.min(clear, about(o) - 0.001); if (keep < STEP * 2) return 0
  const spare = (s: number) => { const p: Spot3 = [o[0] + d[0] * s, o[1] + d[1] * s, o[2] + d[2] * s]; let g = Infinity; for (const q of w) g = Math.min(g, toRound(p, q) - LEAST); return g < 0 ? g : Math.min(g, about(p) - keep) }
  let s = 0, gap = spare(0); if (gap < 0) return 0
  while (s < most) { const to = Math.min(most, s + Math.max(STEP, gap)), g = spare(to); if (g < -1e-7) break; s = to; gap = g }
  return s
}

import type { Pt } from '../world/outline'
import { GAP, GOLD } from './dusk'
import type { End } from './shut'

/* While a bell is still on its way its mouth is closed all round, from the deck to the rim: beside the door one would look into a hall without its works. The door sits in this band; both stand just inside the railing, whose posts and rails reach at most 0.36 m inwards from the edge of the gallery, on all eight bells. */
const STEP = 0.4
/** How far in the band stands where the straight pieces of a railing cut across the lobes of the rim: they reach 0.42 m in at Thread and 0.57 m at Gold, and stood through the leaves. Beside a door it keeps to the door. */
const DEEPER: Partial<Record<string, number>> = { thread: 0.5, gold: 0.65 }, FREE = [1.2, 0.5] as const
/** The band in the museum's metres. `across`: how far each point is from the edge of the door along the band. */
export interface Band { position: number[]; normal: number[]; across: number[]; index: number[] }
/** `way`: the door, at the edge of the gallery. `ring`: that edge. `other`: where the bell's other door is; each door has the half of the band that is nearer to it, and its lamp lights it. Gives the band and how far the edges of the door lie behind `way.at`, left and right. */
export function skirt(way: End, floor: number, ring: readonly Pt[], centre: Pt, other: Pt, /** So much higher than the gap: from within one looks up past the rim. */ rise = 0): { band: Band; depth: [number, number] } {
  const { half, high } = way.to === 'gold' ? GOLD : GAP, [ox, oz] = way.out
  const edge: Pt[] = ring.flatMap((a, i) => { const b = ring[(i + 1) % ring.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / STEP)); return Array.from({ length: n }, (_, k): Pt => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]) })
  const n = edge.length, at = (i: number) => edge[((i % n) + n) % n], outer = edge.map((p, i): Pt => { const a = at(i - 1), b = at(i + 1), x = b[1] - a[1], z = a[0] - b[0], l = Math.hypot(x, z) || 1, s = x * (p[0] - centre[0]) + z * (p[1] - centre[1]) < 0 ? -1 : 1; return [(x / l) * s, (z / l) * s] })
  const back = (p: Pt) => GAP.back + ((DEEPER[way.to] ?? GAP.back) - GAP.back) * Math.max(0, Math.min(1, (Math.min(...[way.at, other].map((d) => Math.hypot(p[0] - d[0], p[1] - d[1]))) - FREE[0]) / FREE[1]))
/* at a corner the band stands farther in, or the railing there came through it, as at the point of Thread's rim: each point lies equally far from both edges it joins */
  const inner = edge.map((p, i): Pt => { const flat = (a: Pt, b: Pt): Pt => { const x = b[1] - a[1], z = a[0] - b[0], l = (Math.hypot(x, z) || 1) * (x * outer[i][0] + z * outer[i][1] < 0 ? -1 : 1); return [x / l, z / l] }, u = flat(at(i - 1), p), v = flat(p, at(i + 1)), k = back(p) / Math.max(0.5, 1 + u[0] * v[0] + u[1] * v[1]); return [p[0] - (u[0] + v[0]) * k, p[1] - (u[1] + v[1]) * k] }), side = (p: Pt) => -(p[0] - way.at[0]) * oz + (p[1] - way.at[1]) * ox, deep = (p: Pt) => (p[0] - way.at[0]) * ox + (p[1] - way.at[1]) * oz
  const nearest = (q: Pt) => inner.reduce((b, p, i) => (Math.hypot(p[0] - q[0], p[1] - q[1]) < Math.hypot(inner[b][0] - q[0], inner[b][1] - q[1]) ? i : b), 0), here = nearest([way.at[0], way.at[1]]), there = nearest(other)
  const band: Band = { position: [], normal: [], across: [], index: [] }, depth: [number, number] = [GAP.back, GAP.back]
  for (const turn of [1, -1]) {
    const get = (i: number) => (((here + turn * i) % n) + n) % n, far = (turn * (there - here) + n) % n || n, last = turn > 0 ? Math.floor(far / 2) : far - Math.floor(far / 2); let i = 0; while (i < last && Math.abs(side(inner[get(i)])) < half) i++
    const a = inner[get(i - 1)], b = inner[get(i)], sa = Math.abs(side(a)), k = (half - sa) / (Math.abs(side(b)) - sa || 1), start: Pt = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; depth[side(b) < 0 ? 0 : 1] = deep(start)
    const line = [{ p: start, o: outer[get(i)] }, ...Array.from({ length: last - i + 1 }, (_, j) => ({ p: inner[get(i + j)], o: outer[get(i + j)] }))]; let s = 0
    line.forEach(({ p, o }, j) => { if (j) { const q = line[j - 1].p; s += Math.hypot(p[0] - q[0], p[1] - q[1]) } const v = band.position.length / 3; for (const y of [-0.02, high + rise]) { band.position.push(p[0], floor + y, p[1]); band.normal.push(o[0], 0, o[1]); band.across.push(s, y) } if (j) band.index.push(v - 2, v, v + 1, v - 2, v + 1, v - 1) })
  }
  return { band, depth }
}

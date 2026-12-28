/** Outlines on the floor where nobody walks: `blocked` (furniture) and `planted` (grain, reeds, beds) in room.json. The check of the room and the museum's engine both read it from here. */
export type Spot = [number, number]
export interface Outline { what: string; floor: number; high: number; poly: Spot[] }
export interface Disc { x: number; z: number; r: number; y0: number; y1: number }

export const isOutline = (b: Outline) => !!b.what && Number.isFinite(b.floor) && b.high > 0.1 && b.high <= 9 && Array.isArray(b.poly) && b.poly.length >= 3 && b.poly.every((p) => p.length === 2 && p.every(Number.isFinite))
export function inside(q: Spot[], x: number, z: number) { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const [a, b] = q[i], [d, e] = q[j]; if (b > z !== e > z && x < ((d - a) * (z - b)) / (e - b) + a) c = !c } return c }
const off = (x: number, z: number, a: Spot, b: Spot) => { const l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, t = l ? Math.min(1, Math.max(0, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / l)) : 0; return Math.hypot(x - a[0] - t * (b[0] - a[0]), z - a[1] - t * (b[1] - a[1])) }
export const edge = (q: Spot[], x: number, z: number) => Math.min(...q.map((a, i) => off(x, z, a, q[(i + 1) % q.length])))
/** Metres from an outline to a point; 0 inside. */
export const fromSpot = (q: Spot[], x: number, z: number) => (inside(q, x, z) ? 0 : edge(q, x, z))
/** Metres from an outline to a line between two points; 0 when they touch. */
export function fromLine(q: Spot[], a: Spot, b: Spot) {
  if (inside(q, ...a) || inside(q, ...b)) return 0; let best = Infinity; const side = (s: Spot, t: Spot, u: Spot) => (t[0] - s[0]) * (u[1] - s[1]) - (t[1] - s[1]) * (u[0] - s[0])
  for (let i = 0; i < q.length; i++) { const c = q[i], d = q[(i + 1) % q.length]; if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return 0; best = Math.min(best, off(...a, c, d), off(...b, c, d), off(...c, a, b), off(...d, a, b)) }
  return best
}
export const overlap = (q: Spot[], p: Spot[]) => inside(p, ...q[0]) || q.some((a, i) => fromLine(p, a, q[(i + 1) % q.length]) === 0)

interface Plan { doors: { level: string; a: string; b: string; p: Spot; q: Spot; w: number }[]; voids: { id: string; level: string; floor: number; shape: string; poly: Spot[] }[]; routes: Record<string, Spot[][]>; stands: { id: string; level: string; x: number; z: number; r: number; on?: string }[]; play: { name: string; level: string; p: Spot }[]; floors: Record<string, number> }
/** Half of 1.5 m: the way between two beds, and round the place one looks from, is wide enough for a wheelchair to turn. */
export const BODY = 0.27, CLEAR = 0.45, WHEEL = 0.75
/** Where one stands to look at a work: before it, on the side of the walk; on the walk itself if that is nearer. */
export function lookFrom(x: number, z: number, d: number, routes: Spot[][]): { at: Spot; way: Spot } | null {
  let best = Infinity, way: Spot | null = null
  for (const l of routes) for (let i = 0; i + 1 < l.length; i++) { const [a, b] = [l[i], l[i + 1]], n = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, t = n ? Math.min(1, Math.max(0, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / n)) : 0, q: Spot = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])], k = Math.hypot(x - q[0], z - q[1]); if (k < best) { best = k; way = q } }
  if (!way) return null; if (best <= d) return { at: way, way }; return { at: [x + ((way[0] - x) / best) * d, z + ((way[1] - z) / best) * d], way }
}
/** A work that lies on a bed or a bench is looked at from the edge of it: the first place on the way to the walk that is clear of the outline under the work, at most 2 m further off. Null where there is none. */
export function fromEdge(q: Spot[], at: Spot, way: Spot): Spot | null {
  const l = Math.hypot(way[0] - at[0], way[1] - at[1]); for (let k = 0; k <= Math.min(l, 2) + 1e-9; k += 0.02) { const p: Spot = l ? [at[0] + ((way[0] - at[0]) * k) / l, at[1] + ((way[1] - at[1]) * k) / l] : at; if (fromSpot(q, ...p) >= BODY) return p } return null
}
/** What an outline stands in the way of; empty when all is well. With `planted` the walk, the ways from it to the works and the places one looks from stay 1.5 m wide. */
export function touches(b: Outline, plan: Plan, planted = false): string[] {
  const clear = planted ? WHEEL : CLEAR
  const level = Object.keys(plan.floors).find((k) => Math.abs(plan.floors[k] - b.floor) < 0.1), out: string[] = []; if (!level) return [`no floor of the plan lies at ${b.floor} m`]
  for (const v of plan.voids) if (v.level === level && v.shape === 'landing' && overlap(b.poly, v.poly)) out.push(`stands on the landing ${v.id}`)
  for (const d of plan.doors) if (d.level === level && fromLine(b.poly, d.p, d.q) < d.w / 2) out.push(`stands in the door between ${d.a} and ${d.b}`)
  const routes = plan.routes[level] ?? []; let walk = Infinity; for (const l of routes) for (let i = 0; i + 1 < l.length; i++) walk = Math.min(walk, fromLine(b.poly, l[i], l[i + 1])); if (walk < clear) out.push(`stands ${walk.toFixed(2)} m from the walk, nearer than ${clear} m`)
  for (const s of [...plan.stands.filter((s) => s.level === level).map((s) => ({ name: s.id, x: s.x, z: s.z, d: s.r + 1.2, on: s.on })), ...plan.play.filter((s) => s.level === level).map((s) => ({ name: s.name, x: s.p[0], z: s.p[1], d: 2.1, on: undefined }))]) { const l = lookFrom(s.x, s.z, s.d, routes); if (!l) continue
    if (!planted && s.on && inside(b.poly, s.x, s.z) && fromEdge(b.poly, l.at, l.way)) continue
    if (fromSpot(b.poly, ...l.at) < (planted ? WHEEL : BODY)) out.push(`stands where one looks at "${s.name}" from`)
    else if (planted && fromLine(b.poly, l.way, l.at) < WHEEL) out.push(`stands in the way to "${s.name}"`) }
  return out
}

/** The same outline as round posts for the engine, which knows only these: none reaches over the outline, and the gaps along its edge are narrower than a visitor. Nobody jumps onto it. The packer works them out, not the visitor's machine. */
export function discsOf(b: Outline): Disc[] {
  const xs = b.poly.map((p) => p[0]), zs = b.poly.map((p) => p[1]), step = Math.max(0.12, Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) / 24), all: { x: number; z: number; r: number; held: boolean }[] = [], out: Disc[] = []
  for (let x = Math.min(...xs) + step / 2; x < Math.max(...xs); x += step) for (let z = Math.min(...zs) + step / 2; z < Math.max(...zs); z += step) if (inside(b.poly, x, z)) { const r = edge(b.poly, x, z); if (r > 0.05) all.push({ x, z, r, held: false }) }
  all.sort((p, q) => q.r - p.r); const need = all.filter((p) => p.r > 0.1), put = (c: { x: number; z: number; r: number }) => { out.push({ x: +c.x.toFixed(3), z: +c.z.toFixed(3), r: Math.floor(c.r * 1000 - 1) / 1000, y0: b.floor - 0.2, y1: b.floor + Math.max(b.high, 2.5) }) }
  while (out.length < 60) { let best = null, most = 0; for (const c of all) { let n = 0; for (const p of need) if (!p.held && Math.hypot(p.x - c.x, p.z - c.z) <= c.r) n++; if (n > most) { most = n; best = c } } if (!best) break; for (const p of need) if (Math.hypot(p.x - best.x, p.z - best.z) <= best.r) p.held = true; put(best) }
  for (const [x, z] of b.poly) { const gap = (c: { x: number; z: number; r: number }) => Math.hypot(c.x - x, c.z - z) - c.r; if (out.some((c) => gap(c) < BODY * 0.6)) continue; let best = null, least = Infinity; for (const c of all) if (gap(c) < least) { least = gap(c); best = c } if (best) put(best) }
  return out
}

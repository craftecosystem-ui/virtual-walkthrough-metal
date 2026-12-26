import type { Pt } from '../world/outline'
import { PLAN } from '../world/plan'

/** Where a finished room leads to one that is not built, the way ends at a dark wall in the skin of the room one stands in. */
export interface End { from: string; to: string; at: [number, number]; out: [number, number]; wide: number; pit?: boolean }
interface Way { a: string; b: string; p: Pt; q: Pt; w: number }
/** The rooms of the plan into which nobody is set down, because the place where one would arrive is not built. With nothing packed at all none is named. */
export function unbuilt(zones: readonly { id: string; arrive: readonly number[]; floor: number }[], rooms: readonly { id: string; zone: string; floor(x: number, z: number): number; holds(x: number, z: number): boolean }[], built: (id: string) => boolean): string[] {
  if (!rooms.some((r) => built(r.id))) return []
  return zones.filter((q) => { const own = rooms.filter((r) => r.zone === q.id), [x, z] = q.arrive, here = own.filter((r) => r.holds(x, z) && Math.abs(r.floor(x, z) - q.floor) < 1); return own.length > 0 && !(here.length ? here : own).some((r) => built(r.id)) }).map((q) => q.id)
}
/** The ways from the rooms `own` to rooms that nobody has built: each where it leaves the own room, `out` pointing away from it. */
export function ends(ways: readonly Way[], own: ReadonlySet<string>, built: (id: string) => boolean, holds: (id: string, x: number, z: number) => boolean): End[] {
  return ways.flatMap((d) => {
    const from = own.has(d.a) && !built(d.b) ? d.a : own.has(d.b) && !built(d.a) ? d.b : null; if (!from) return []
    const [s, e] = from === d.a ? [d.p, d.q] : [d.q, d.p], l = Math.hypot(e[0] - s[0], e[1] - s[1]), out: [number, number] = [(e[0] - s[0]) / l, (e[1] - s[1]) / l]; let k = 0; while (k < l - 0.05 && holds(from, s[0] + out[0] * k, s[1] + out[1] * k)) k += 0.02
    return [{ from, to: from === d.a ? d.b : d.a, at: [s[0] + out[0] * k, s[1] + out[1] * k] as [number, number], out, wide: d.w }]
  })
}
/** How much of its light the closed door keeps: it shows the metal of its room quietly and stays darker than the wall beside it. Told for an exposure of 0, and measured in the picture for each room, since their light differs. */
const KEEPS: Readonly<Record<string, number>> = { copper: 0.42, gold: 0.2, brass: 0.72 }, USUAL = 0.4
export const keepsOf = (room: string, expose = 0) => (KEEPS[room] ?? USUAL) / 2 ** expose
/** What one sees through the slits round its two leaves. */
export const DARK = 0.02
/** The closed opening above keeps a little more, so that it is a ceiling and no hole. */
export const LID = 0.3
/** An exposure that follows another one at a share of it. A skin's own colour cannot do this: where it has a picture its number is not read, and what metal mirrors would stay bright. */
export const dimmed = (from: { value: number }, share: number) => ({ get value() { return from.value * share } })
const DEEP = 0.5, HIGH = 3.6, SPARE = 0.5, IN = 0.05, UNDER = 0.03, LAP = 0.4, LEAF = 0.3, SLIT = 0.012, STILE = 0.2, SUNK = 0.05, SLOPE = 0.07
interface Sheet { position: number[]; normal: number[]; uv: number[]; index: number[] }
const quads = (s: Sheet) => (c: number[][], n: number[], a: number, b: number) => { const k = s.position.length / 3; for (const q of c) { s.position.push(...q); s.normal.push(...n) } s.uv.push(0, 0, a, 0, a, b, 0, b); s.index.push(k, k + 1, k + 2, k, k + 2, k + 3) }
/** A bell hangs in the open air: while it is not built no door may stand there alone, and the way ends at the railing. */
export const inAir = (to: string) => PLAN.bells.some((b) => b.id === to)
/** Where the way ends at a pit no wall can stand: the gap in the railing is closed by a plate as high and as wide as the gap, seen from both sides and from above. */
export function plate({ at, out, wide }: End, floor: number): Sheet {
  const s: Sheet = { position: [], normal: [], uv: [], index: [] }, quad = quads(s), w = wide / 2 + 0.3, high = 1.07, side = [-out[1], out[0]], p = (x: number, y: number, k: number) => [at[0] + side[0] * x + out[0] * k, floor + y, at[1] + side[1] * x + out[1] * k], a = -0.09, b = -0.05
  quad([p(-w, 0, a), p(w, 0, a), p(w, high, a), p(-w, high, a)], [-out[0], 0, -out[1]], w * 2, high); quad([p(w, 0, b), p(-w, 0, b), p(-w, high, b), p(w, high, b)], [out[0], 0, out[1]], w * 2, high); quad([p(-w, high, a), p(w, high, a), p(w, high, b), p(-w, high, b)], [0, 1, 0], w * 2, b - a)
  return s
}
/** The round opening above a room under the shaft, closed at the height `y` while nothing is built above it. It is seen from below only. */
export function lid(r: number, y: number, parts = 64): Sheet {
  const s: Sheet = { position: [0, y, 0], normal: [0, -1, 0], uv: [0, 0], index: [] }
  for (let i = 0; i < parts; i++) { const a = (i / parts) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; s.position.push(x, y, z); s.normal.push(0, -1, 0); s.uv.push(x, z); s.index.push(0, 1 + i, 1 + ((i + 1) % parts)) }
  return s
}
/** The two leaves of the closed door, a slit between them and round them, each with a raised frame and two sunken panels. They stand before the back of the closet. */
export function leaves({ at, out, wide }: End, floor: number): Sheet {
  const s: Sheet = { position: [], normal: [], uv: [], index: [] }, w = wide / 2 + SPARE, side = [-out[1], out[0]], tilt = Math.hypot(SUNK, SLOPE), a = SLOPE / tilt, b = SUNK / tilt, low = SUNK
  type P = [x: number, y: number, k: number]
  const face = (c: P[], x: number, y: number, k: number) => { const n = s.position.length / 3; for (const q of c) { s.position.push(at[0] + side[0] * q[0] + out[0] * (LEAF + q[2]), floor + q[1], at[1] + side[1] * q[0] + out[1] * (LEAF + q[2])); s.normal.push(side[0] * x - out[0] * k, y, side[1] * x - out[1] * k); s.uv.push(q[0] + w, q[1]) } s.index.push(n, n + 1, n + 2, n, n + 2, n + 3) }
  const flat = (x0: number, x1: number, y0: number, y1: number, k = 0) => face([[x0, y0, k], [x1, y0, k], [x1, y1, k], [x0, y1, k]], 0, 0, 1)
  for (const [l, r] of [[-w + SLIT, -SLIT / 2], [SLIT / 2, w - SLIT]]) {
    const x0 = l + STILE, x1 = r - STILE, top = HIGH - SLIT, rows = [[STILE, 1.05], [1.05 + STILE, top - STILE]]; flat(l, x0, 0, top); flat(x1, r, 0, top); flat(x0, x1, 0, STILE); flat(x0, x1, 1.05, 1.05 + STILE); flat(x0, x1, top - STILE, top)
    for (const [y0, y1] of rows) {
      const u0 = x0 + SLOPE, u1 = x1 - SLOPE, v0 = y0 + SLOPE, v1 = y1 - SLOPE; flat(u0, u1, v0, v1, low)
      face([[x0, y0, 0], [x1, y0, 0], [u1, v0, low], [u0, v0, low]], 0, b, a); face([[u0, v1, low], [u1, v1, low], [x1, y1, 0], [x0, y1, 0]], 0, -b, a)
      face([[x0, y0, 0], [u0, v0, low], [u0, v1, low], [x0, y1, 0]], b, 0, a); face([[u1, v0, low], [x1, y0, 0], [x1, y1, 0], [u1, v1, low]], -b, 0, a)
    }
  }
  return s
}
/** A short closet behind the opening, seen from the room only: back, two sides, a ceiling and a floor. Positions, normals, lengths in metres for the skin, and corners. */
export function closet({ at, out, wide }: End, floor: number): Sheet {
  const w = wide / 2 + SPARE, side = [-out[1], out[0]], p = (x: number, y: number, k: number) => [at[0] + side[0] * x + out[0] * k, floor + y, at[1] + side[1] * x + out[1] * k], s: Sheet = { position: [], normal: [], uv: [], index: [] }, quad = quads(s)
  quad([p(-w, -UNDER, DEEP), p(w, -UNDER, DEEP), p(w, HIGH, DEEP), p(-w, HIGH, DEEP)], [-out[0], 0, -out[1]], w * 2, HIGH)
  quad([p(-w, -UNDER, -IN), p(-w, -UNDER, DEEP), p(-w, HIGH, DEEP), p(-w, HIGH, -IN)], [side[0], 0, side[1]], DEEP + IN, HIGH); quad([p(w, -UNDER, DEEP), p(w, -UNDER, -IN), p(w, HIGH, -IN), p(w, HIGH, DEEP)], [-side[0], 0, -side[1]], DEEP + IN, HIGH)
  quad([p(-w, HIGH, DEEP), p(w, HIGH, DEEP), p(w, HIGH, -IN), p(-w, HIGH, -IN)], [0, -1, 0], w * 2, DEEP + IN); quad([p(-w, -0.01, -LAP), p(w, -0.01, -LAP), p(w, -0.01, DEEP), p(-w, -0.01, DEEP)], [0, 1, 0], w * 2, DEEP + LAP)
  return s
}

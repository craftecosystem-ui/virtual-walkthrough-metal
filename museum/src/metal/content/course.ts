import { FLOORS } from '../world/plan'
import type { FilmStop, Hour, Sky } from './types'

/** The course of a film between its stops, reckoned from the stops alone: the player, the test of the way and the studio all ask here. */
type V3 = [number, number, number]
/** So long the gates of the gong take at each end of a ride, seconds, and so long it gains and loses its speed. */
export const GATES = 1.4
const GAIN = 4
/** How far from the middle of the plate its rim is, and how high over it somebody on it may look: such an eye is carried. */
const RIM = 10.15, OVER = 4

/** The stops the eye flies through without a cut: the piece that `i` belongs to, from its first to its last. */
export function pieceOf(stops: readonly FilmStop[], i: number): [number, number] {
  let a = i, b = i; while (a > 0 && !stops[a].cut) a--; while (b + 1 < stops.length && !stops[b + 1].cut) b++; return [a, b]
}
/** The next cut after `t`: when the dark begins at the latest, and the second at which it opens again. */
export function cutAfter(stops: readonly FilmStop[], t: number): { from: number; to: number } | null {
  const i = stops.findIndex((k, n) => n > 0 && !!k.cut && k.t > t); return i < 0 ? null : { from: stops[i - 1].t, to: stops[i].t }
}

export interface Ride { t0: number; t1: number; from: string; to: string; y0: number; y1: number; /** The eye stands on the plate from its start to its end. */ carries: boolean }
const level = (id: string) => (FLOORS as Record<string, number>)[id] ?? 0
export function ridesOf(stops: readonly FilmStop[]): Ride[] {
  const out: Ride[] = []; let was = -1
  stops.forEach((k, i) => {
    if (k.gong === undefined) return; const a = stops[was]; const from = was; was = i; if (!a || a.gong === k.gong || pieceOf(stops, i)[0] > from) return
    const y0 = level(a.gong!), y1 = level(k.gong), on = (p: V3, y: number) => Math.hypot(p[0], p[2]) < RIM && p[1] > y && p[1] < y + OVER
    out.push({ t0: a.t, t1: k.t, from: a.gong!, to: k.gong, y0, y1, carries: on(a.p, y0) && on(k.p, y1) })
  })
  return out
}
/** How far a ride has come after `u` of its `T` seconds, 0 to 1. */
function gone(u: number, T: number): number {
  if (T <= 0) return u > 0 ? 1 : 0; const r = Math.min(GAIN, T / 2), v = 1 / (T - r), x = Math.max(0, Math.min(T, u))
  return x < r ? (v * x * x) / (2 * r) : x < T - r ? v * (x - r / 2) : 1 - (v * (T - x) ** 2) / (2 * r)
}
export interface Plate { y: number; /** The storey where it stands with open gates, or null on its way. */ at: string | null; /** How far its gates are open, 0 to 1. */ gate: number; ride: Ride | null }
/** The gong at this second of the film; null for a film that says nothing of it. */
export function gongAt(stops: readonly FilmStop[], t: number, rides = ridesOf(stops)): Plate | null {
  const first = stops.find((k) => k.gong !== undefined); if (!first) return null
  const ride = rides.find((r) => t > r.t0 && t < r.t1)
  if (ride) { const left = t - ride.t0, to = ride.t1 - t, y = ride.y0 + (ride.y1 - ride.y0) * gone(left - GATES, ride.t1 - ride.t0 - 2 * GATES); return { y, at: left < GATES ? ride.from : to < GATES ? ride.to : null, gate: Math.max(0, 1 - left / GATES, 1 - to / GATES), ride } }
  let id = first.gong!; for (const k of stops) if (k.gong !== undefined && k.t <= t) id = k.gong; return { y: level(id), at: id, gate: 1, ride: null }
}
/** The height of the plate of the gong at this second. */
export const plateAt = (stops: readonly FilmStop[], t: number) => gongAt(stops, t)?.y ?? 0

const cr = (a: number, b: number, c: number, d: number, ta: number, tb: number, tc: number, td: number, t: number) => {
  const m1 = (c - a) / (tc - ta || 1), m2 = (d - b) / (td - tb || 1), h = tc - tb, s = (t - tb) / h, s2 = s * s, s3 = s2 * s
  return (2 * s3 - 3 * s2 + 1) * b + (s3 - 2 * s2 + s) * h * m1 + (-2 * s3 + 3 * s2) * c + (s3 - s2) * h * m2
}
const ridden = new WeakMap<readonly FilmStop[], { n: number; last: FilmStop | undefined; rides: Ride[] }>()
/** The rides of a list, kept while it is the same list. The studio changes the list in place. */
function known(stops: readonly FilmStop[]) { const was = ridden.get(stops), last = stops[stops.length - 1]; if (was && was.n === stops.length && was.last === last) return was.rides; const rides = ridesOf(stops); ridden.set(stops, { n: stops.length, last, rides }); return rides }

/** Where the eye is at a second of the film, what it looks at, and the last stop it has passed. Over a cut it does not fly: it rests at the last stop before it. Somebody who rides on the gong is counted from its plate. */
export function filmAt(stops: readonly FilmStop[], t: number): { p: V3; l: V3; i: number } {
  const n = stops.length; let i = 0; while (i < n - 1 && stops[i + 1].t <= t) i++
  if (i === n - 1 && n > 1 && !stops[i].cut) i = n - 2
  const [a, b] = pieceOf(stops, i); if (i + 1 > b) return { p: [...stops[i].p], l: [...stops[i].l], i }
  const at = [Math.max(a, i - 1), i, i + 1, Math.min(b, i + 2)], K = at.map((k) => stops[k]), rides = known(stops), ride = rides.find((r) => r.carries && K.some((k) => k.t >= r.t0 && k.t <= r.t1)), low = K.map((k) => (ride ? gongAt(stops, k.t, rides)!.y : 0)), now = ride ? gongAt(stops, t, rides)!.y : 0
  const f = (k: 'p' | 'l') => [0, 1, 2].map((q) => { const v = (j: number) => K[j][k][q] - (q === 1 ? low[j] : 0); return cr(v(0), v(1), v(2), v(3), K[0].t, K[1].t, K[2].t, K[3].t, t) + (q === 1 ? now : 0) }) as V3
  return { p: f('p'), l: f('l'), i }
}
/** The hour and the weather a film asks for at this second; null where it has named none so far. */
export function moodAt(stops: readonly FilmStop[], t: number): { hour: Hour | null; sky: Sky | null } {
  let hour: Hour | null = null, sky: Sky | null = null; for (const k of stops) { if (k.t > t) break; hour = k.hour ?? hour; sky = k.sky ?? sky } return { hour, sky }
}

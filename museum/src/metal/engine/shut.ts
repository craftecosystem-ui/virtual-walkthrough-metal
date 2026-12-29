import type { Pt } from '../world/outline'
import { PLAN } from '../world/plan'

/** Where a finished room leads to one that is not built, the way ends at a dark wall in the skin of the room one stands in. */
export interface End { from: string; to: string; at: [number, number]; out: [number, number]; wide: number; pit?: boolean; high?: number; /** How far behind the end of the way the closet begins, so that no edge of it stands out of a wall that curves away. */ front?: number; /** How far the closet reaches past the opening on each side, where the frame is too narrow for the usual measure. */ spare?: number }
interface Way { a: string; b: string; p: Pt; q: Pt; w: number }
/** The rooms of the plan into which nobody is set down, because the place where one would arrive is not built. With nothing packed at all none is named. */
export function unbuilt(zones: readonly { id: string; arrive: readonly number[]; floor: number }[], rooms: readonly { id: string; zone: string; floor(x: number, z: number): number; holds(x: number, z: number): boolean }[], built: (id: string) => boolean): string[] {
  if (!rooms.some((r) => built(r.id))) return []
  return zones.filter((q) => { const own = rooms.filter((r) => r.zone === q.id), [x, z] = q.arrive, here = own.filter((r) => r.holds(x, z) && Math.abs(r.floor(x, z) - q.floor) < 1); return own.length > 0 && !(here.length ? here : own).some((r) => built(r.id)) }).map((q) => q.id)
}
/** Whether the room at a place is built; where rooms meet, a built one counts. Between two rooms the nearest one tells. Null where no room is near. */
export function builtAt(rooms: Iterable<{ id: string; floor(x: number, z: number): number; holds(x: number, z: number): boolean }>, built: (id: string) => boolean, x: number, z: number, y: number): boolean | null {
  const l = [...rooms], at = (u: number, w: number) => { const here = l.filter((r) => r.holds(u, w) && Math.abs(r.floor(u, w) - y) < 1.4); return here.length ? here.some((r) => built(r.id)) : null }, own = at(x, z); if (own !== null) return own
  for (const d of [0.4, 0.8, 1.2, 1.6]) { const near = Array.from({ length: 8 }, (_, k) => at(x + d * Math.cos((k * Math.PI) / 4), z + d * Math.sin((k * Math.PI) / 4))).filter((q) => q !== null); if (near.length) return near.includes(true) }
  return null
}
/** The ways from the rooms `own` to rooms that nobody has built: each where it leaves the own room, `out` pointing away from it. */
export function ends(ways: readonly Way[], own: ReadonlySet<string>, built: (id: string) => boolean, holds: (id: string, x: number, z: number) => boolean): End[] {
  return ways.flatMap((d) => {
    const from = own.has(d.a) && !built(d.b) ? d.a : own.has(d.b) && !built(d.a) ? d.b : null; if (!from) return []
    const [s, e] = from === d.a ? [d.p, d.q] : [d.q, d.p], l = Math.hypot(e[0] - s[0], e[1] - s[1]), out: [number, number] = [(e[0] - s[0]) / l, (e[1] - s[1]) / l]; let k = 0; while (k < l - 0.05 && holds(from, s[0] + out[0] * k, s[1] + out[1] * k)) k += 0.02
    return [{ from, to: from === d.a ? d.b : d.a, at: [s[0] + out[0] * k, s[1] + out[1] * k] as [number, number], out, wide: d.w }]
  })
}
/** The closed opening above keeps this much of the light beside it, so that it is a ceiling and no hole. */
export const LID = 0.3
/** An exposure that follows another one at a share of it. A skin's own colour cannot do this: where it has a picture its number is not read, and what metal mirrors would stay bright. */
export const dimmed = (from: { value: number }, share: number) => ({ get value() { return from.value * share } })
export const HIGH = 3.3
const DEEP = 0.5, SPARE = 0.5, OVER = 0.3, IN = 0.05, UNDER = 0.03, LAP = 0.4, LEAF = 0.3, SLIT = 0.012, STILE = 0.2, SUNK = 0.05, SLOPE = 0.07
export interface Sheet { position: number[]; normal: number[]; uv: number[]; index: number[] }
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
/** A closed floor over the pit, seen from above, round the middle of the shaft. */
export function cover(r: number, parts = 96): Sheet { const s = lid(r, 0, parts); s.normal = s.normal.map((v) => (v ? 1 : 0)); s.index = s.index.map((_, i) => s.index[i - (i % 3) + [0, 2, 1][i % 3]]); return s }
/** How far the leaves stand behind the end of the room, and how far behind it a wall of the room may close the way by itself. */
export const REACH = LEAF, BEHIND = 2.5
export type Corner = readonly [x: number, y: number, z: number]
/** The opening a visitor looks through where the way ends, read from the room's own shapes: every surface from a little before the end down to `upto` behind it is laid flat on the plane of the door, and what stays free round the middle of the way is the opening. Half its width to the farther side and its height above the floor; `open` where no frame closes it, `shut` where a wall stands in the way. `wall` tells how far behind the end the nearest surface lies at a place beside or above it, Infinity where there is none. */
export function openingIn(each: (take: (a: Corner, b: Corner, c: Corner) => void) => void, { at, out }: Pick<End, 'at' | 'out'>, floor: number, upto: number = REACH): { half: number; high: number; wall: (x: number, y: number) => number } | 'open' | 'shut' {
  const S = 0.04, W = 100, H = 200, N = 2 * W, FROM = -0.6, deep = new Float32Array(N * H).fill(Infinity), seen = new Uint8Array(N * H), p = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
  each((a, b, c) => {
    [a, b, c].forEach((q, i) => { const x = q[0] - at[0], z = q[2] - at[1]; p[i][0] = z * out[0] - x * out[1]; p[i][1] = q[1] - floor; p[i][2] = x * out[0] + z * out[1] })
    const [A, B, C] = p; if (Math.min(A[2], B[2], C[2]) > upto || Math.max(A[2], B[2], C[2]) < FROM) return
    const d = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]); if (Math.abs(d) < 1e-9) return
    const x0 = Math.max(0, Math.ceil(Math.min(A[0], B[0], C[0]) / S + W - 0.5)), x1 = Math.min(N - 1, Math.floor(Math.max(A[0], B[0], C[0]) / S + W - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(A[1], B[1], C[1]) / S - 0.5)), y1 = Math.min(H - 1, Math.floor(Math.max(A[1], B[1], C[1]) / S - 0.5))
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
      const x = (i - W + 0.5) * S - A[0], y = (j + 0.5) * S - A[1], u = (x * (C[1] - A[1]) - (C[0] - A[0]) * y) / d, v = ((B[0] - A[0]) * y - x * (B[1] - A[1])) / d; if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue
      const k = A[2] + u * (B[2] - A[2]) + v * (C[2] - A[2]); if (k >= FROM && k <= upto) deep[j * N + i] = Math.min(deep[j * N + i], k)
    }
  })
  const next: number[] = [], LOW = 4; for (let j = 25; j < 45; j++) for (let i = W - 10; i < W + 10; i++) if (deep[j * N + i] === Infinity) next.push(j * N + i)
  if (!next.length) return 'shut'; let half = 0, high = 0
  while (next.length) {
    const c = next.pop()!; if (seen[c]) continue; seen[c] = 1; const i = c % N, j = (c - i) / N; if (i === 0 || i === N - 1 || j === H - 1) return 'open'
    half = Math.max(half, W - i, i + 1 - W); high = Math.max(high, j + 1); for (const e of [c - 1, c + 1, c + N]) if (deep[e] === Infinity) next.push(e); if (j > LOW && deep[c - N] === Infinity) next.push(c - N)
  }
  return { half: half * S, high: high * S, wall: (x, y) => deep[Math.min(H - 1, Math.max(0, Math.floor(y / S))) * N + Math.min(N - 1, Math.max(0, Math.floor(x / S) + W))] }
}
/** The end of a way with the size of its opening, never smaller than the plan's door: about a low frame a second opening may stand. Where no frame is found the plan tells the width; where the room's own wall closes the way there is no door to put up. */
export function sized<T extends End>(end: T, floor: number, each: Parameters<typeof openingIn>[0]): T | null {
  const o = openingIn(each, end, floor); if (typeof o === 'object') {
    const wide = Math.max(end.wide, o.half * 2), high = Math.max(HIGH, o.high), S = 0.04, LEAST = 0.06; let front = -IN; const ask = (x: number, y: number) => { const k = o.wall(x, y); if (k < Infinity) front = Math.max(front, k + 0.03) }
    /* A closet wider than the frame stood out beside it as a black strip: it ends where the frame still covers it. Above it stays as high as ever, for a second opening may stand over the frame. */
    const behind = (x: number) => { for (let y = 0.2; y < o.high; y += S) if (o.wall(x, y) === Infinity) return false; return true }; let spare = 0; while (spare < SPARE && behind(-wide / 2 - spare - S) && behind(wide / 2 + spare + S)) spare += S; spare = spare < SPARE ? Math.max(LEAST, spare - S / 2) : SPARE
    const w = wide / 2 + spare, top = high + OVER
    for (let y = 0.2; y < top; y += S) { ask(-w, y); ask(w, y) } for (let x = -w; x <= w; x += S) ask(x, top)
    return { ...end, wide, high, front: Math.min(front, REACH - 0.04), ...(spare < SPARE && { spare }) }
  }
  return o === 'shut' || openingIn(each, end, floor, BEHIND) === 'shut' ? null : end
}
/** The two leaves of the closed door, a slit between them and round them, each with a raised frame and two sunken panels. They stand before the back of the closet. */
export function leaves({ at, out, wide, high = HIGH, spare = SPARE }: End, floor: number): Sheet {
  const s: Sheet = { position: [], normal: [], uv: [], index: [] }, w = wide / 2 + spare, side = [-out[1], out[0]], tilt = Math.hypot(SUNK, SLOPE), a = SLOPE / tilt, b = SUNK / tilt, low = SUNK
  type P = [x: number, y: number, k: number]
  const face = (c: P[], x: number, y: number, k: number) => { const n = s.position.length / 3; for (const q of c) { s.position.push(at[0] + side[0] * q[0] + out[0] * (LEAF + q[2]), floor + q[1], at[1] + side[1] * q[0] + out[1] * (LEAF + q[2])); s.normal.push(side[0] * x - out[0] * k, y, side[1] * x - out[1] * k); s.uv.push(q[0] + w, q[1]) } s.index.push(n, n + 1, n + 2, n, n + 2, n + 3) }
  const flat = (x0: number, x1: number, y0: number, y1: number, k = 0) => face([[x0, y0, k], [x1, y0, k], [x1, y1, k], [x0, y1, k]], 0, 0, 1)
  for (const [l, r] of [[-w + SLIT, -SLIT / 2], [SLIT / 2, w - SLIT]]) {
    const x0 = l + STILE, x1 = r - STILE, top = high + OVER - SLIT, rows = [[STILE, 1.05], [1.05 + STILE, top - STILE]]; flat(l, x0, 0, top); flat(x1, r, 0, top); flat(x0, x1, 0, STILE); flat(x0, x1, 1.05, 1.05 + STILE); flat(x0, x1, top - STILE, top)
    for (const [y0, y1] of rows) {
      const u0 = x0 + SLOPE, u1 = x1 - SLOPE, v0 = y0 + SLOPE, v1 = y1 - SLOPE; flat(u0, u1, v0, v1, low)
      face([[x0, y0, 0], [x1, y0, 0], [u1, v0, low], [u0, v0, low]], 0, b, a); face([[u0, v1, low], [u1, v1, low], [x1, y1, 0], [x0, y1, 0]], 0, -b, a)
      face([[x0, y0, 0], [u0, v0, low], [u0, v1, low], [x0, y1, 0]], b, 0, a); face([[u1, v0, low], [x1, y0, 0], [x1, y1, 0], [u1, v1, low]], -b, 0, a)
    }
  }
  return s
}
/** A short closet behind the opening, seen from the room only: back, two sides, a ceiling and a floor. Positions, normals, lengths in metres for the skin, and corners. */
export function closet({ at, out, wide, high = HIGH, front = -IN, spare = SPARE }: End, floor: number): Sheet {
  const w = wide / 2 + spare, top = high + OVER, side = [-out[1], out[0]], p = (x: number, y: number, k: number) => [at[0] + side[0] * x + out[0] * k, floor + y, at[1] + side[1] * x + out[1] * k], s: Sheet = { position: [], normal: [], uv: [], index: [] }, quad = quads(s)
  quad([p(-w, -UNDER, DEEP), p(w, -UNDER, DEEP), p(w, top, DEEP), p(-w, top, DEEP)], [-out[0], 0, -out[1]], w * 2, top)
  quad([p(-w, -UNDER, front), p(-w, -UNDER, DEEP), p(-w, top, DEEP), p(-w, top, front)], [side[0], 0, side[1]], DEEP - front, top); quad([p(w, -UNDER, DEEP), p(w, -UNDER, front), p(w, top, front), p(w, top, DEEP)], [-side[0], 0, -side[1]], DEEP - front, top)
  quad([p(-w, top, DEEP), p(w, top, DEEP), p(w, top, front), p(-w, top, front)], [0, -1, 0], w * 2, DEEP - front); quad([p(-w, -0.01, -LAP), p(w, -0.01, -LAP), p(w, -0.01, DEEP), p(-w, -0.01, DEEP)], [0, 1, 0], w * 2, DEEP + LAP)
  return s
}

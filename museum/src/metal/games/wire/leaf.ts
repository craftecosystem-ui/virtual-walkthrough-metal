/** The leaf: our own drawing, in millimetres, the stem at 0 and the point along +y. A frame, a rib and six veins of the thicker wire; eight openings, each filled by one scroll of the twisted thread. Numbers only: scene.ts gives them a body. */
export type P = [x: number, y: number]
const TALL = 62, WIDE = 19
/** The rib bends a little, as a leaf does that grew by itself. */
export const rib = (t: number): P => [3.4 * Math.sin(t * Math.PI * 1.25) - 1.2 * t, TALL * t]
const half = (t: number) => WIDE * 1.72 * Math.max(0, t) ** 0.62 * Math.max(0, 1 - t) ** 0.86
export function edge(t: number, side: number): P { const [x, y] = rib(t), e = 1e-3, a = rib(Math.max(0, t - e)), b = rib(Math.min(1, t + e)), n = Math.hypot(b[0] - a[0], b[1] - a[1]), w = half(t) * side; return [x + ((b[1] - a[1]) / n) * w, y - ((b[0] - a[0]) / n) * w] }
const RIB = [0, 0.13, 0.35, 0.58, 1], EDGE = [0, 0.37, 0.6, 0.79, 1]
const line = (a: number, b: number, n: number, f: (t: number) => P) => Array.from({ length: n + 1 }, (_, i) => f(a + ((b - a) * i) / n))
/** A vein leaves the rib steeply and leans over to the edge. */
export function vein(j: number, side: number): P[] { const a = rib(RIB[j]), b = edge(EDGE[j], side), c: P = [a[0] + (b[0] - a[0]) * 0.62, a[1] + (b[1] - a[1]) * 0.3]; return line(0, 1, 14, (t) => [(1 - t) ** 2 * a[0] + 2 * t * (1 - t) * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * c[1] + t * t * b[1]]) }
export const outline = (side: number) => line(0, 1, 64, (t) => edge(t, side))
export const ribLine = () => line(0, 1, 40, rib)
export const STEM: P[] = Array.from({ length: 13 }, (_, i): P => { const t = i / 12; return [-2.6 * t * t, -9.5 * t] })
/** How much of a flame held at `p` each scroll gets; and where a steady hand leads the flame next: to the scroll that is still the coldest. */
export const flameOn = (p: P) => (k: number) => Math.exp(-((cells[k].at[0] - p[0]) ** 2 + (cells[k].at[1] - p[1]) ** 2) / 121)
export const lead = (p: P, t: readonly number[], dt: number): P => { const q = cells[t.indexOf(Math.min(...t))].at, a = 1 - Math.exp(-dt * 3); return [p[0] + (q[0] - p[0]) * a, p[1] + (q[1] - p[1]) * a] }
export const lengthOf = (l: readonly P[]) => { let s = 0; for (let i = 1; i < l.length; i++) s += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); return s }
/** All the thicker wire in it. */
export const frameLength = () => [outline(1), outline(-1), ribLine(), STEM, ...[1, 2, 3].flatMap((j) => [vein(j, 1), vein(j, -1)])].reduce((s, l) => s + lengthOf(l), 0)

export const CELLS = 8, RAYS = 96
export interface Cell { at: P; /** the way from the middle to the frame, all round */ far: number[]; mean: number; least: number; poly: P[]; side: number }
function cell(j: number, side: number): Cell {
  const poly: P[] = [...line(RIB[j], RIB[j + 1], 12, rib), ...(j < 3 ? vein(j + 1, side).slice(1) : []), ...line(EDGE[j + 1], EDGE[j], 18, (t) => edge(t, side)).slice(1), ...(j ? vein(j, side).reverse().slice(1, -1) : [])]
  let A = 0, x = 0, y = 0; poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], c = a[0] * b[1] - b[0] * a[1]; A += c; x += (a[0] + b[0]) * c; y += (a[1] + b[1]) * c }); const at: P = [x / (3 * A), y / (3 * A)]
  const raw = Array.from({ length: RAYS }, (_, i) => {
    const u = (i / RAYS) * Math.PI * 2, dx = Math.cos(u), dy = Math.sin(u); let best = 99
    poly.forEach((a, k) => { const b = poly[(k + 1) % poly.length], ex = b[0] - a[0], ey = b[1] - a[1], q = dx * ey - dy * ex; if (Math.abs(q) < 1e-9) return; const wx = a[0] - at[0], wy = a[1] - at[1], t = (wx * ey - wy * ex) / q, s = (wx * dy - wy * dx) / q; if (t > 0 && s >= -1e-6 && s <= 1 + 1e-6) best = Math.min(best, t) }); return best
  })
  // a wound wire does not go into sharp corners: it runs round them
  let far = raw; for (let n = 0; n < 5; n++) far = far.map((_, i) => { let s = 0; for (let d = -4; d <= 4; d++) s += far[(i + d + RAYS) % RAYS]; return Math.min(raw[i], s / 9) })
  return { at, far, mean: far.reduce((s, v) => s + v, 0) / RAYS, least: Math.min(...far), poly, side }
}
export const cells: readonly Cell[] = [0, 1, 2, 3].flatMap((j) => [cell(j, 1), cell(j, -1)])
/** How often the thread goes round until the opening is full. `thick`: of the flattened thread. */
export const turnsOf = (c: Cell, thick: number) => Math.max(2.2, Math.min((c.mean - 0.7) / (thick * 2.3), (c.least - 0.4) / (thick * 1.35)))
/** The scroll at a fullness `fit`: from its eye outwards; the third number is how far it is pressed up where there is no more room. */
export function scroll(c: Cell, thick: number, fit: number, scale = 1): [x: number, y: number, up: number][] {
  const n = turnsOf(c, thick / scale), all = n * Math.max(0.02, fit), m = Math.max(6, Math.ceil(all * 44)), out: [number, number, number][] = []
  for (let i = 0; i <= m; i++) {
    const a = (i / m) * all, k = 0.07 + (0.93 * a) / n, u = -a * c.side + 1.1, r = ((((u * RAYS) % RAYS) + RAYS) % RAYS), i0 = Math.floor(r), f = r - i0, far = (c.far[i0] * (1 - f) + c.far[(i0 + 1) % RAYS] * f - 0.55), over = Math.max(0, k - 1), K = Math.min(k, 1 + 0.04 * Math.sin(a * 9)), R = Math.max(0.05, far * K), w = u * Math.PI * 2
    out.push([(c.at[0] + Math.cos(w) * R) * scale, (c.at[1] + Math.sin(w) * R) * scale, over * (4.2 + 2.6 * Math.sin(a * 21))])
  }
  return out
}
/** The thread of a whole leaf, in millimetres. */
export const threadFor = (thick: number, scale = 1) => cells.reduce((s, c) => s + lengthOf(scroll(c, thick, 1, scale).map((p) => [p[0], p[1]] as P)), 0)
/** How thick the flattened thread is: two wires, twisted, and beaten to a good half. */
export const thickOf = (d: number, flat = 0.6) => d * 1.7 * flat
/** The leaf becomes as large as the thread allows, and never larger than the frame. */
export function scaleFor(cord: number, thick: number) { let s = 1; for (let i = 0; i < 12 && threadFor(thick, s) > cord && s > 0.55; i++) s = Math.max(0.55, s * Math.max(0.8, Math.sqrt(cord / threadFor(thick, s)) * 0.995)); return s }

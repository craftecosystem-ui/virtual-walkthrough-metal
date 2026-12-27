/** The lid: how deep the groove is, where silver lies in it, whether it holds, and what file and paste do to it. Millimetres; no drawing here, so that all of it can be tried without a screen.
 *  Every line of the vine is a row of places half a millimetre apart. */
import { BORDER, LX, LY, STEP, VINE, type Line } from './vine'

export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
export const smooth = (a: number, b: number, v: number) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k) }
export const STEPS = ['dark', 'cut', 'lay', 'tap', 'file', 'paste', 'oil', 'shut'] as const
export type Step = (typeof STEPS)[number]
/** From this depth on the silver holds; from the other on a line takes any silver at all; deeper than the last the chisel does not go. */
export const HOLDS = 0.42, TAKES = 0.12, DEEP = 0.78
export interface Cut { depth: Float32Array; /** 0 nothing, 1 laid in, 2 sprung up, 3 torn off by the file */ silver: Uint8Array; /** how far it is beaten down, 0 to 1 */ seat: Float32Array; filed: Uint8Array }
export const fresh = (lines: Line[] = VINE): Cut[] => lines.map((l) => ({ depth: new Float32Array(l.n), silver: new Uint8Array(l.n), seat: new Float32Array(l.n), filed: new Uint8Array(l.n) }))
export interface Place { l: number; k: number; d: number }
/** The place of the vine nearest to a point. `keep` holds on to the line one is working on. */
export function near(x: number, y: number, keep = -1): Place { let l = -1, k = 0, d = 1e9; VINE.forEach((q, i) => { for (let j = 0; j < q.n; j++) { const e = Math.max(0, Math.hypot(q.x[j] - x, q.y[j] - y) - (i === keep ? 1.6 : 0)); if (e < d) { d = e; l = i; k = j } } }); return { l, k, d } }
/** One blow on the chisel: it goes deepest where it stands, and a little less on both sides. */
export function chisel(c: Cut[], l: number, k: number): number { const q = c[l], n = 5; for (let j = Math.max(0, k - n); j <= Math.min(q.depth.length - 1, k + n); j++) if (!q.silver[j]) q.depth[j] = Math.min(DEEP, q.depth[j] + 0.29 * (1 - 0.55 * (Math.abs(j - k) / n) ** 2)); return q.depth[k] }
/** Lays wire or sheet along the groove. */
export function lay(c: Cut[], l: number, k: number): boolean { const q = c[l]; let some = false; for (let j = Math.max(0, k - 2); j <= Math.min(q.depth.length - 1, k + 2); j++) if (!q.silver[j] && q.depth[j] >= TAKES) { q.silver[j] = 1; q.seat[j] = 0; some = true } return some }
export type Hit = 'none' | 'sinks' | 'sits' | 'lifts'
/** One light blow on the silver: in a deep groove it is held, out of a shallow one it springs. */
export function tap(c: Cut[], l: number, k: number): Hit { const q = c[l]; let said: Hit = 'none'; for (let j = Math.max(0, k - 5); j <= Math.min(q.depth.length - 1, k + 5); j++) { if (q.silver[j] !== 1) continue; q.seat[j] = Math.min(1, q.seat[j] + 0.62 * (1 - 0.4 * (Math.abs(j - k) / 5) ** 2)); if (q.seat[j] < 0.97) { if (said === 'none') said = 'sinks' } else if (q.depth[j] < HOLDS) { q.silver[j] = 2; said = 'lifts' } else if (said !== 'lifts') said = 'sits' } return said }
export const sprung = (c: Cut[]) => c.reduce((s, q) => s + q.silver.reduce((n, v) => n + (v === 2 ? 1 : 0), 0), 0)
/** Takes out the silver that sprang, and a little on both sides, so that the groove can be cut deeper. */
export function takeOut(c: Cut[]): number { let n = 0; for (const q of c) { const out = q.silver.map((v) => (v === 2 ? 1 : 0)); for (let j = 0; j < out.length; j++) if (out[j]) for (let i = Math.max(0, j - 2); i <= Math.min(out.length - 1, j + 2); i++) if (q.silver[i]) { q.silver[i] = 0; q.seat[i] = 0; n++ } } return n }
/** Share of the vine for which something is true. */
export function share(c: Cut[], is: (q: Cut, k: number) => boolean): number { let a = 0, b = 0; for (const q of c) for (let k = 0; k < q.depth.length; k++) { b++; if (is(q, k)) a++ } return a / b }
export const isCut = (q: Cut, k: number) => q.depth[k] >= TAKES
export const isLaid = (q: Cut, k: number) => q.silver[k] > 0
/** Where the groove was never cut, no silver can be laid and none beaten in. */
export const bare = (q: Cut, k: number) => !q.silver[k] && q.depth[k] < TAKES
export const isDown = (q: Cut, k: number) => q.silver[k] === 2 || q.seat[k] >= 0.97
export const isKept = (q: Cut, k: number) => q.silver[k] === 1 && q.depth[k] >= HOLDS
/** The next place, going on along the vine from here, where something is still to do. */
export function onward(c: Cut[], l: number, k: number, is: (q: Cut, k: number) => boolean): { l: number; k: number } | null { for (let n = 0; n <= c.length; n++) { const i = (l + n) % c.length, q = c[i]; for (let j = n ? 0 : k; j < q.depth.length; j++) if (!is(q, j)) return { l: i, k: j } } return null }

/* ---- what is rubbed over the whole lid, a net of places a millimetre apart */
export const NX = 128, NY = 88
export type Net = Float32Array
export const net = (v = 0): Net => new Float32Array(NX * NY).fill(v)
const on = (i: number, j: number) => { const x = Math.abs(((i + 0.5) / NX - 0.5) * LX) - LX / 2 + 9, y = Math.abs(((j + 0.5) / NY - 0.5) * LY) - LY / 2 + 9; return !(x > 0 && y > 0 && x * x + y * y > 81) }
export function rub(n: Net, x: number, y: number, wide: number, much: number) { const a = (x / LX + 0.5) * NX, b = (y / LY + 0.5) * NY, r = (wide / LX) * NX; for (let j = Math.max(0, Math.floor(b - r)); j <= Math.min(NY - 1, Math.ceil(b + r)); j++) for (let i = Math.max(0, Math.floor(a - r)); i <= Math.min(NX - 1, Math.ceil(a + r)); i++) { const d = Math.hypot(i + 0.5 - a, j + 0.5 - b) / r; if (d < 1) n[j * NX + i] = Math.min(1, n[j * NX + i] + much * (1 - smooth(0.4, 1, d))) } }
export const at = (n: Net, x: number, y: number) => n[clamp(Math.floor((y / LY + 0.5) * NY), 0, NY - 1) * NX + clamp(Math.floor((x / LX + 0.5) * NX), 0, NX - 1)]
export function done(n: Net, over = 0.5) { let a = 0, b = 0; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) if (on(i, j)) { b++; if (n[j * NX + i] >= over) a++ } return a / b }
/** The file takes everything down to one height. Silver that stands up is torn away. Gives the lines that changed. */
export function file(c: Cut[], n: Net): Set<number> { const out = new Set<number>(); VINE.forEach((l, i) => { const q = c[i]; for (let k = 0; k < l.n; k++) if (!q.filed[k] && at(n, l.x[k], l.y[k]) > 0.45) { q.filed[k] = 1; if (q.silver[k] === 2 || (q.silver[k] === 1 && q.seat[k] < 0.97)) q.silver[k] = 3; out.add(i) } }); return out }
/** The earth works while it lies there: `black` grows under the paste. */
export function blacken(black: Net, paste: Net, dt: number) { let more = false; for (let i = 0; i < black.length; i++) if (paste[i] > 0.3 && black[i] < 1) { black[i] = Math.min(1, black[i] + dt * 0.55 * paste[i]); more = true } return more }

/* ---- the end */
export type Find = 'line.whole' | 'line.broken' | 'face.even' | 'face.rough' | 'black.deep' | 'black.pale'
export function judge(c: Cut[], filed: Net, black: Net): Find[] { return [share(c, isKept) > 0.975 ? 'line.whole' : 'line.broken', done(filed) > 0.95 ? 'face.even' : 'face.rough', done(black, 0.8) > 0.95 ? 'black.deep' : 'black.pale'] }
export const marks = (f: Find[], kept: number) => Math.round(50 * clamp((kept - 0.3) / 0.67) + (f.includes('line.whole') ? 10 : 0) + (f.includes('face.even') ? 20 : 8) + (f.includes('black.deep') ? 20 : 8))

/* ---- the picture of the surface: each dot belongs to the nearest place of a line, once and for all */
export const W = 1280, H = 888, DOT = LX / W
export interface Map2 { /** the place it belongs to, over all lines, or -1 */ own: Int32Array; /** how far from the middle of the line, 1 at its edge */ off: Float32Array; /** where the lines begin in the count of places */ from: number[]; /** the dots of each place */ first: Int32Array; dots: Int32Array }
export const LINES = [...VINE, ...BORDER]
export function chart(lines = LINES): Map2 {
  const own = new Int32Array(W * H).fill(-1), off = new Float32Array(W * H).fill(9), from: number[] = []; let id = 0
  for (const l of lines) { from.push(id); for (let k = 0; k < l.n; k++, id++) { const w = l.w[k], a = (l.x[k] / LX + 0.5) * W, b = (l.y[k] / LY + 0.5) * H, r = Math.max(w, STEP * 0.6) / DOT + 2.5, p = Math.max(0, k - 1), n = Math.min(l.n - 1, k + 1), x0 = (l.x[p] + l.x[k]) / 2, y0 = (l.y[p] + l.y[k]) / 2, x1 = (l.x[n] + l.x[k]) / 2 - x0, y1 = (l.y[n] + l.y[k]) / 2 - y0, w0 = (l.w[p] + w) / 2, w1 = (l.w[n] + w) / 2, long = Math.max(1e-9, x1 * x1 + y1 * y1); for (let j = Math.max(0, Math.floor(b - r)); j <= Math.min(H - 1, Math.ceil(b + r)); j++) for (let i = Math.max(0, Math.floor(a - r)); i <= Math.min(W - 1, Math.ceil(a + r)); i++) { const x = ((i + 0.5) / W - 0.5) * LX - x0, y = ((j + 0.5) / H - 0.5) * LY - y0, t = clamp((x * x1 + y * y1) / long), d = Math.hypot(x - x1 * t, y - y1 * t) / (w0 + (w1 - w0) * t), o = j * W + i; if (d < 1.25 && d < off[o]) { off[o] = d; own[o] = id } } } } from.push(id)
  const first = new Int32Array(id + 1); for (const v of own) if (v >= 0) first[v + 1]++; for (let i = 0; i < id; i++) first[i + 1] += first[i]; const dots = new Int32Array(first[id]), next = first.slice(); own.forEach((v, o) => { if (v >= 0) dots[next[v]++] = o }); return { own, off, from, first, dots }
}
/** Height and silver of one dot: `z` in millimetres over the face, `m` how much of it is silver. */
export function dot(l: Line, q: Cut, k: number, off: number): [z: number, m: number] {
  const e = 1 - smooth(0.82, 1.06, off), d = q.depth[k] * e, s = q.silver[k]; if (s === 0 || s === 2 || s === 3) return [-d, 0]
  const round = Math.sqrt(Math.max(0, 1 - Math.min(1, off) ** 2)), loose = l.sheet ? 0.1 + 0.1 * round : 0.42 * round - 0.02, down = (l.sheet ? 0.06 : 0.12) * Math.sqrt(round), z = q.filed[k] ? 0 : loose + (down - loose) * q.seat[k]; return [off > 1.02 ? -d * 0.3 : z * e, 1 - smooth(0.9, 1.05, off)]
}

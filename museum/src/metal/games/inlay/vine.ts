/** The drawing on the lid: a vine that runs from corner to corner, with leaves and one open flower, and a border that was let in before the visitor came. Drawn here, after no work of any collection. Millimetres, 0 in the middle, x to the right, y away from the visitor. */
export const LX = 104, LY = 72, ROUND = 9
type P = [number, number]
/** A line to be cut. Where it is `sheet` it is wide, and cut silver goes into it instead of wire. */
export interface Line { sheet: boolean; /** a place at every step */ x: Float32Array; y: Float32Array; /** half as wide as it is cut */ w: Float32Array; n: number; /** in millimetres */ long: number }
export const STEP = 0.5, WIRE = 0.52
function even(l: P[], closed = false): P[] { const at = (i: number): P => (closed ? l[(i + l.length) % l.length] : l[Math.max(0, Math.min(l.length - 1, i))]), fine: P[] = []; for (let i = 0; i < l.length - (closed ? 0 : 1); i++) for (let k = 0; k < 24; k++) { const t = k / 24, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); fine.push([f(0), f(1)]) } fine.push(closed ? fine[0] : l[l.length - 1])
  const run = [0]; for (let i = 1; i < fine.length; i++) run.push(run[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1])); const all = run[run.length - 1], n = Math.max(2, Math.round(all / STEP)), out: P[] = []; let k = 0; for (let i = 0; i <= n; i++) { const want = (i / n) * all; while (k < run.length - 2 && run[k + 1] < want) k++; const t = (want - run[k]) / Math.max(1e-6, run[k + 1] - run[k]); out.push([fine[k][0] + (fine[k + 1][0] - fine[k][0]) * t, fine[k][1] + (fine[k + 1][1] - fine[k][1]) * t]) } return out }
const line = (l: P[], width: number | ((t: number) => number), closed = false): Line => { const p = even(l, closed), n = p.length, f = typeof width === 'number' ? () => width : width; return { sheet: typeof width !== 'number', x: Float32Array.from(p, (q) => q[0]), y: Float32Array.from(p, (q) => q[1]), w: Float32Array.from(p, (_, i) => f(i / (n - 1))), n, long: (n - 1) * STEP } }
/** A leaf from its stalk to its point: full in the middle, a little bent. */
const leaf = (x: number, y: number, turn: number, long: number, wide: number, bend: number): Line => { const a = (turn * Math.PI) / 180, p = (t: number): P => { const s = bend * Math.sin(t * Math.PI) * long; return [x + Math.cos(a) * long * t - Math.sin(a) * s, y + Math.sin(a) * long * t + Math.cos(a) * s] }; return line([0, 0.25, 0.5, 0.75, 1].map(p), (t) => Math.max(0.16, wide * Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.05) ** 0.8) ** 0.85)) }
const petal = (k: number, n: number): Line => { const a = (k / n) * Math.PI * 2 + 0.26, r0 = 2.9, r1 = 9.4; return line([0, 0.33, 0.66, 1].map((t) => { const r = r0 + (r1 - r0) * t, b = a + 0.1 * Math.sin(t * Math.PI); return [Math.cos(b) * r, Math.sin(b) * r] as P }), (t) => 0.35 + 1.75 * Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.82)) ** 1.15) }
/** In the order one would cut them: the stem on both sides of the flower, the curls, the leaves, the flower. */
export const VINE: Line[] = (() => {
  const half: Line[] = [
    line([[11.2, 1.6], [17, 7.5], [25, 10.5], [33, 6.5], [36.2, -1.5], [33.5, -9.6], [26, -12.6], [20.2, -8.8], [20.6, -2.8], [25.2, -0.6], [28.2, -3.8], [26.2, -6.6]], WIRE),
    line([[21.5, 9.9], [25, 16], [32, 19.4], [38.6, 17.4], [40, 12.6], [36.8, 10.6], [34.8, 13]], WIRE),
    line([[27.6, -12.5], [22, -17.6], [14.4, -19], [8.6, -15.8], [8.8, -11.4], [12.4, -10.8], [13, -13.8]], WIRE),
    leaf(14.2, 5.4, 102, 11.5, 2.5, 0.12), leaf(29, 18.6, 158, 10.5, 2.2, -0.12), leaf(35.9, 0.4, 24, 9, 2.1, 0.12), leaf(34.6, -7.6, -38, 10.5, 2.4, -0.1), leaf(18.4, -18.7, -140, 8, 1.9, 0.1),
  ], other = half.map((l): Line => ({ ...l, x: l.x.map((v) => -v), y: l.y.map((v) => -v) }))
  return [...half.slice(0, 3), ...other.slice(0, 3), ...half.slice(3), ...other.slice(3), ...Array.from({ length: 7 }, (_, k) => petal(k, 7)), line(Array.from({ length: 10 }, (_, k) => [Math.cos((k / 10) * 6.2832) * 1.55, Math.sin((k / 10) * 6.2832) * 1.55] as P), 0.5, true)]
})()
/** The edge of a lid of this size, drawn in by `d`. */
function frame(d: number): P[] { const a = LX / 2 - d, b = LY / 2 - d, r = Math.max(1, ROUND - d), l: P[] = []; for (const [sx, sy, from] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]] as const) for (let k = 0; k <= 4; k++) { const t = ((from + k / 4) * Math.PI) / 2; l.push([sx * (a - r) + Math.cos(t) * r, sy * (b - r) + Math.sin(t) * r]) } return l }
const walk = (d: number) => even(frame(d).flatMap((p, i, all): P[] => { const q = all[(i + 1) % all.length], n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 4)); return Array.from({ length: n }, (_, k) => [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n]) }), true)
/** Two fine lines round the lid and a row of small leaves between them: the master's part. */
export const BORDER: Line[] = (() => {
  const ring = (d: number, w: number): Line => { const p = walk(d); return { sheet: false, x: Float32Array.from(p, (q) => q[0]), y: Float32Array.from(p, (q) => q[1]), w: new Float32Array(p.length).fill(w), n: p.length, long: p.length * STEP } }, mid = walk(4.6), k = Math.round((mid.length * STEP) / 4.6), l = [ring(2.5, 0.3), ring(6.7, 0.3)]
  for (let i = 0; i < k; i++) { const j = Math.floor((i / k) * (mid.length - 1)), a = mid[j], b = mid[(j + 1) % (mid.length - 1)], d = Math.atan2(b[1] - a[1], b[0] - a[0]) + 0.72, c = Math.cos(d), s = Math.sin(d); l.push(line([[a[0] - c * 1.45, a[1] - s * 1.45], [a[0], a[1]], [a[0] + c * 1.45, a[1] + s * 1.45]], (t) => 0.1 + 0.62 * Math.sin(Math.PI * t))) } return l
})()
export const ALL = VINE.reduce((s, l) => s + l.long, 0)

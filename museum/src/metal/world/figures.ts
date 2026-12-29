import told from './figures.json'

/**
 * The sand figures of the bells: a plate of a bell's own plan lies flush in the floor of its hall, with sand on it. A stroke makes the plate sound one of its own tones, and the sand runs to where that tone leaves it at rest.
 * The figures are reckoned, not drawn: each is a free vibration of a thin bronze plate of that outline (Kirchhoff's plate, by the method of Ritz), kept as the factors of its Legendre polynomials (scripts/figures/plate.py).
 */
export interface Figure { /** Its own tone, beside the others of the same plate. */ tone: number; of: number[][] }
export interface Sands { /** The middle of the plate and its longer half, metres; the compass bearing of its longer axis. */ at: [number, number]; half: number; way: number; y: number; /** Half its width for half its length. */ b: number; figures: Figure[]; strikers: [number, number][] }
const PLACES: Record<string, Omit<Sands, 'b' | 'figures'>> = {
  bronze: { at: [-31.41, 13.01], half: 2.9, way: 157.5, y: 0, strikers: [[-1.13, 0], [1.13, 0]] },
}
export const SANDS: Record<string, Sands> = Object.fromEntries(Object.entries(PLACES).map(([id, p]) => [id, { ...p, ...(told as Record<string, { b: number; figures: Figure[] }>)[id] }]))

/** The strikers of all plates where they stand in the museum: as high as a hand. */
export const STRIKERS: readonly { id: string; i: number; x: number; z: number; y: number }[] = Object.entries(SANDS).flatMap(([id, s]) => s.strikers.map(([u, v], i) => { const a = (s.way * Math.PI) / 180; return { id, i, x: s.at[0] + (Math.sin(a) * u + Math.cos(a) * v) * s.half, z: s.at[1] + (-Math.cos(a) * u + Math.sin(a) * v) * s.half, y: s.y } }))
/** How long the grains run after a stroke, seconds. */
export const RUNS = 5
export const HIGH = 0.84, BROAD = 0.1
/** Which striker a line of sight meets and how far off it is; it is a little easier to hit than it is wide. */
export function strikerOn(o: readonly number[], d: readonly number[]): { n: number; t: number } | null {
  let best: { n: number; t: number } | null = null; const l = Math.hypot(d[0], d[1], d[2]), g = Math.hypot(d[0], d[2]); if (g < 1e-6) return null
  STRIKERS.forEach((s, n) => { const x = s.x - o[0], z = s.z - o[2], t = (x * d[0] + z * d[2]) / (g * g), y = o[1] + d[1] * t - s.y; if (t <= 0 || t * l > 16 || y < 0.1 || y > HIGH + 0.12 || Math.abs(x * d[2] - z * d[0]) / g > BROAD + 0.1) return; if (!best || t * l < best.t) best = { n, t: t * l } })
  return best
}

const legendre = (n: number, t: number) => { let a = 1, b = t; if (!n) return 1; for (let k = 1; k < n; k++) [a, b] = [b, ((2 * k + 1) * t * b - k * a) / (k + 1)]; return b }
/** How far the plate swings at a place: x along its longer half, 1 at the tip; the mean of the square over the plate is 1. */
export function swing(f: Figure, b: number, x: number, y: number) { let s = 0; for (const [i, j, c] of f.of) s += c * legendre(i, x) * legendre(j, y / b); return s }
/** Half the width of the plate at x: two equal arcs that meet in a point at either end. */
export const wideAt = (b: number, x: number) => { const r = (1 + b * b) / (2 * b); return Math.sqrt(Math.max(0, r * r - x * x)) - (r - b) }
/** A picture of the swing of both figures, `n` points a side over the square from -1 to 1, 0 in the middle of the scale. */
export function swings(s: Sands, n: number): Float32Array {
  const out = new Float32Array(n * n * 2), row = s.figures.map((f) => f.of.map(([i, , c]) => Float32Array.from({ length: n }, (_, k) => c * legendre(i, (k / (n - 1)) * 2 - 1)))), col = s.figures.map((f) => f.of.map(([, j]) => Float32Array.from({ length: n }, (_, k) => legendre(j, (k / (n - 1)) * 2 - 1))))
  for (let f = 0; f < 2; f++) for (let q = 0; q < s.figures[f].of.length; q++) { const a = row[f][q], c = col[f][q]; for (let v = 0, i = f; v < n; v++) for (let u = 0; u < n; u++, i += 2) out[i] += a[u] * c[v] }
  return out
}

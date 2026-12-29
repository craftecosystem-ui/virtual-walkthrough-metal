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

import { blank, clamp, hall, noise, put, smooth, type Picture, type RGB } from '../kit/light'
import { SPAN, STROKES, WALL, type Bell, type Stroke } from './rules'
const OUT = [[-0.04, 1], [0, 1], [0.035, 0.992], [0.08, 0.945], [0.13, 0.88], [0.19, 0.812], [0.27, 0.746], [0.35, 0.7], [0.44, 0.661], [0.54, 0.629], [0.65, 0.601], [0.76, 0.577], [0.87, 0.557], [1.1, 0.525]] as const
const THICK = [[0, 0.03], [0.035, 0.1], [0.09, 0.145], [0.16, 0.12], [0.27, 0.085], [0.42, 0.068], [0.6, 0.06], [0.78, 0.062], [0.9, 0.08], [1, 0.08]] as const
const along = (l: readonly (readonly [number, number])[], v: number) => { let i = 1; while (i < l.length - 1 && l[i][0] < v) i++; const [a, b] = [l[i - 1], l[i]], t = clamp((v - a[0]) / (b[0] - a[0])); return a[1] + (b[1] - a[1]) * t }
const soft = (l: readonly (readonly [number, number])[], v: number) => (along(l, v - 0.02) + 2 * along(l, v) + along(l, v + 0.02)) / 4
const dome = (v: number, from: number, high: number) => (v <= from ? 1 : Math.max(0, 1 - ((v - from) / high) ** 2.6) ** (1 / 2.6))
export const outer = (v: number) => soft(OUT, v) * dome(v, 0.84, 0.16)
const INSIDE = 0.92
const span = (k: Stroke): [number, number] => [SPAN[k][0] * INSIDE, SPAN[k][1] * INSIDE]
export function worn(b: Bell, v: number): number { let s = 0; for (const k of STROKES) { const [lo, hi] = span(k); if (v > lo && v < hi) s += (b.taken[k] / WALL) * smooth(lo, lo + 0.02, v) * smooth(hi, hi - 0.02, v) } return s }
export const inner = (b: Bell, v: number) => Math.max(0, soft(OUT, v) - soft(THICK, v) + 0.014 * worn(b, v)) * dome(v, 0.8, 0.14)
const FRESH: RGB = [0.82, 0.52, 0.26], CAST: RGB = [0.3, 0.2, 0.12]
export const FOOT = 0.93, HIGH = 0.84, WIDE = 0.455
export const heightAt = (y: number) => (FOOT - y) / HIGH
export const strokeAt = (v: number): Stroke => { let best: Stroke = 'whole', d = 0.075; for (const k of STROKES) { const [lo, hi] = span(k), m = (lo + hi) / 2; if (k !== 'whole' && Math.abs(v - m) < d) { d = Math.abs(v - m); best = k } } return best }
export function paintBell(b: Bell, w: number, h: number, aim: Stroke | null): Picture {
  const p = blank(w, h), size = Math.min(w, h), ax = w / 2, [lo, hi] = aim ? span(aim) : [2, 2]
  for (let y = 0; y < h; y++) {
    const v = heightAt(y / h), dv = 1 / (h * HIGH), ro = v < 0 || v > 1 ? 0 : outer(v), ri = v < 0 || v > 1 ? 0 : inner(b, v), slope = (inner(b, v + 0.02) - inner(b, Math.max(0, v))) / 0.02 * (WIDE / HIGH) * 1.05, cutHere = clamp(worn(b, v) * 6), lit = v > lo && v < hi, edge = Math.abs(v - lo) < dv * 1.2 || Math.abs(v - hi) < dv * 1.2
    const turned = 0.055 * Math.sin(v * 900) * cutHere, rough = (noise(3, v * 160) - 0.5) * 0.12
    for (let x = 0; x < w; x++) {
      const i = y * w + x, r = Math.abs(x + 0.5 - ax) / (size * WIDE), sx = (x + 0.5 - ax) / (size * WIDE)
      if (v < 0 || v > 1 || r > ro) { p.px[i * 4 + 3] = 0; if (v < 0 && v > -0.035 && r < 1.05) put(p, i, 0, 0, 0, 0.55 * (1 - r / 1.05) ** 0.4 * (1 + v / 0.035)); continue }
      const a = clamp((ro - r) * size * WIDE)
      if (r > ri) {
        const saw = 0.93 + 0.1 * noise(x * 0.9 + y * 0.35, (y - x * 0.4) * 0.11), rim = 1 + (ri ? 0.55 : 0) * smooth(3, 0, (r - ri) * size * WIDE), k = (0.42 + 0.2 * v + 0.14 * sx) * saw * rim
        put(p, i, FRESH[0] * k, FRESH[1] * k, FRESH[2] * k, a); continue
      }
      const nx0 = -sx / (ri || 1), nz0 = Math.sqrt(Math.max(0, 1 - nx0 * nx0)), grain = (noise(x * 0.35, y * 0.35) - 0.5) * 0.5 * (1 - cutHere) + (noise(x * 0.06, y * 1.7) - 0.5) * 0.05, ny0 = slope * 0.9 + turned + rough * (1 - cutHere) + grain * 0.4, l = 1 / Math.hypot(nx0, ny0, nz0), nx = nx0 * l, ny = ny0 * l, nz = nz0 * l
      const e = hall(2 * nz * nx, 2 * nz * ny, 2 * nz * nz - 1), e2 = hall(nx, ny, nz), m = 0.25 + 0.55 * cutHere, deep = 0.35 + 0.65 * smooth(0, 0.5, 1 - r / ro + (1 - v) * 0.35), warm = 0.5 * smooth(0.75, 0, v)
      const c = [0, 1, 2].map((q) => (CAST[q] + (FRESH[q] - CAST[q]) * cutHere) * (e[q] * m + e2[q] * (1 - m) * 0.8 + 0.12 + [0.5, 0.2, 0.07][q] * warm) * deep)
      const g = lit ? 1.7 : 1, line = edge ? 0.5 : 0; put(p, i, c[0] * g + line, c[1] * g + line * 0.72, c[2] * g + line * 0.36, a)
    }
  }
  return p
}

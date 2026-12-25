import { blank, clamp, hall, hash, noise, put, smooth, type Picture } from '../kit/light'
import { MOST, TABLE } from './film'
import { thick, type Leaf } from './rules'
const UPPER = [[0.41, 0.42], [0.63, 0.55], [0.8, 0.35]] as const, LOWER = [[0.34, 0.6], [0.56, 0.3], [0.72, 0.62]] as const
export function shape(u: number, v: number): number {
  const s = clamp((u - 0.16) / 0.83), vane = 0.94 * Math.sin(Math.PI * s ** 0.8) ** 0.55, root = u - Math.abs(v) * 0.16
  const barb = 1 - 0.035 * noise(1.3, root * 120), slits = v < 0 ? UPPER : LOWER, across = Math.abs(v) / (vane || 1)
  for (const [at, deep] of slits) { const gap = 0.0065 * smooth(deep, 1, across); if (gap && Math.abs(root - at) < gap) return 0 }
  const a = u > 0.16 && u < 0.99 ? (vane * barb - Math.abs(v)) * 40 : -1, shaft = u > 0.02 && u < 0.965 ? (0.05 * (1 - u * 0.75) + 0.012 - Math.abs(v)) * 60 : -1
  return clamp(Math.max(a, shaft))
}
interface Still { w: number; h: number; tilt: number; dots: Uint32Array; light: Float32Array; on: Float32Array }
let kept: Still | null = null
function still(w: number, h: number, tilt: number): Still {
  if (kept && kept.w === w && kept.h === h && kept.tilt === tilt) return kept
  const dots: number[] = [], light: number[] = [], cover: number[] = []
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = (x + 0.5) / w, v = ((y + 0.5) / h - 0.5) * 2, on = shape(u, v); if (!on) continue
    const run = (u - Math.abs(v) * 0.16) * 120, barb = Math.sin(run * 6.283) * 0.16 + (noise(run * 4, v * 9) - 0.5) * 0.22, side = v < 0 ? -1 : 1, shaft = clamp((0.05 * (1 - u * 0.75) + 0.012 - Math.abs(v)) * 60)
    const nx = barb * 0.55 * (1 - shaft) + tilt * 0.35, ny = -v * 0.55 - side * 0.12 * (1 - shaft) - (shaft ? v * 9 : 0), q = 2 / (nx * nx + ny * ny + 1), e = hall(nx * q, ny * q, q - 1)
    const sheen = 0.3 + 0.75 * Math.exp(-((u - 0.5 - tilt * 0.6 + v * 0.12) ** 2) / 0.05), g = (0.96 + 0.08 * hash(x, y)) * (1 - 0.35 * shaft * smooth(0, 0.05, Math.abs(v)))
    dots.push(y * w + x); cover.push(on); for (const c of e) light.push((sheen + c * 0.7) * g)
  }
  return (kept = { w, h, tilt, dots: Uint32Array.from(dots), light: Float32Array.from(light), on: Float32Array.from(cover) })
}
export function paintLeaf(l: Leaf, w: number, h: number, tilt = 0, marks: ((nm: number) => number) | null = null): Picture {
  const p = blank(w, h), s = still(w, h, tilt), n = l.w * l.h, nms = new Float32Array(n), hot = new Float32Array(n)
  for (let i = 0; i < l.w; i++) for (let j = 0; j < l.h; j++) { const c = (l.h - 1) / 2; let q = j; while (!l.on[q * l.w + i] && Math.abs(q - c) > 0.6) q += q < c ? 1 : -1; nms[j * l.w + i] = thick(l.age[q * l.w + i]); hot[j * l.w + i] = l.heat[q * l.w + i] }
  for (let d = 0; d < s.dots.length; d++) {
    const i = s.dots[d], x = i % w, y = (i - x) / w, gx = clamp(((x + 0.5) / w) * l.w - 0.5, 0, l.w - 1.001), gy = clamp(((y + 0.5) / h) * l.h - 0.5, 0, l.h - 1.001), a = gx | 0, b = gy | 0, tx = gx - a, ty = gy - b, o = b * l.w + a, A = (1 - tx) * (1 - ty), B = tx * (1 - ty), C = (1 - tx) * ty, D = tx * ty
    const nm = nms[o] * A + nms[o + 1] * B + nms[o + l.w] * C + nms[o + l.w + 1] * D, heat = hot[o] * A + hot[o + 1] * B + hot[o + l.w] * C + hot[o + l.w + 1] * D
    const f = clamp(nm, 0, MOST - 1), k = f | 0, t = f - k, c0 = TABLE[k], c1 = TABLE[k + 1], red = heat > 480 ? smooth(480, 700, heat) * 0.8 : 0, m = marks ? marks(nm) : 0, dim = m && (x + y * m) % (6 + 3 * m) < 2 ? 0.45 : 1
    put(p, i, (c0[0] + (c1[0] - c0[0]) * t) * s.light[d * 3] * dim + red, (c0[1] + (c1[1] - c0[1]) * t) * s.light[d * 3 + 1] * dim + red * 0.16, (c0[2] + (c1[2] - c0[2]) * t) * s.light[d * 3 + 2] * dim + red * 0.02, s.on[d])
  }
  return p
}

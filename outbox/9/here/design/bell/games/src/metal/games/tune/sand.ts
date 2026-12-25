import { blank, hash, noise, put, smooth, type Picture } from '../kit/light'
export const LINES: readonly { across: number; ring: number }[] = [{ across: 2, ring: 0 }, { across: 2, ring: 0.62 }, { across: 3, ring: 0 }, { across: 3, ring: 0.62 }, { across: 4, ring: 0 }]
export const swing = (tone: number, a: number, r: number) => { const l = LINES[tone]; return Math.abs(Math.cos(l.across * a)) * Math.min(1, r * 1.6) ** 1.2 * (l.ring ? Math.min(1, Math.abs(r - l.ring) * 4) : 1) }
export interface Grains { x: Float32Array; y: Float32Array }
export function strew(n: number): Grains { const x = new Float32Array(n), y = new Float32Array(n); for (let i = 0; i < n; i++) { const r = Math.sqrt(hash(i, 1)) * 0.94, a = hash(i, 2) * 2 * Math.PI; x[i] = Math.cos(a) * r; y[i] = Math.sin(a) * r } return { x, y } }
export function hop(g: Grains, tone: number, step: number, loud = 1) {
  for (let i = 0; i < g.x.length; i++) {
    const s = swing(tone, Math.atan2(g.y[i], g.x[i]), Math.hypot(g.x[i], g.y[i])); if (s < 0.012) continue
    const a = hash(i, step * 7 + 3) * 2 * Math.PI, d = 0.13 * s * loud * hash(i, step * 7 + 5), x = g.x[i] + Math.cos(a) * d, y = g.y[i] + Math.sin(a) * d; if (Math.hypot(x, y) < 0.95) { g.x[i] = x; g.y[i] = y }
  }
}
export const unrest = (g: Grains, tone: number) => { let s = 0; for (let i = 0; i < g.x.length; i++) s += swing(tone, Math.atan2(g.y[i], g.x[i]), Math.hypot(g.x[i], g.y[i])); return s / g.x.length }
export function paintSand(g: Grains, size: number): Picture {
  const p = blank(size, size), R = size / 2, heap = new Float32Array(size * size)
  for (let i = 0; i < g.x.length; i++) { const x = Math.round(R + g.x[i] * R * 0.98), y = Math.round(R + g.y[i] * R * 0.98), k = y * size + x; heap[k] += 1; heap[k + 1] += 0.45; heap[k + size] += 0.45 }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, u = (x + 0.5) / R - 1, v = (y + 0.5) / R - 1, r = Math.hypot(u, v); if (r > 1) continue
    const a = Math.atan2(v, u), shine = 0.5 + 0.5 * Math.cos(2 * (a + 0.9)), ring = 0.94 + 0.1 * noise(r * R * 0.9, 1), rim = smooth(0.955, 0.99, r), base = (0.05 + 0.17 * shine ** 3 + 0.03 * noise(x * 0.05, y * 0.05)) * ring * (1 + rim * 1.6), s = Math.min(1, heap[i] * 0.62), up = heap[Math.max(0, i - size - 1)] * 0.18, dark = 1 - Math.min(0.5, up), grain = 0.55 + 0.4 * hash(x, y), edge = Math.min(1, (1 - r) * R)
    put(p, i, base * 1.25 * dark * (1 - s) + 0.86 * grain * s, base * 0.86 * dark * (1 - s) + 0.7 * grain * s, base * 0.5 * dark * (1 - s) + 0.46 * grain * s, edge)
  }
  return p
}

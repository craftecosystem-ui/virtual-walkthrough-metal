/** The pictures on the dies, drawn by us: a sun, a leaf, a fish, and an open flower for the other side. A height between 0 and 1 for each place, in millimetres from the middle, as one sees it on the coin (x to the right, y up). No letters, no ruler, no sign of any faith. */
import { clamp, DIE, melt, press, pressAt, smooth, type Coin, type Design } from './rules'

export type Picture = Design | 'flower'
const TAU = Math.PI * 2, dome = (d: number, r: number) => (d >= r ? 0 : Math.sqrt(1 - (d / r) ** 2)), ridge = (d: number, w: number) => { const k = Math.abs(d) / w; return k >= 1 ? 0 : Math.sqrt(1 - k * k) }
/** The distance to a line between two points. */
const seg = (x: number, y: number, ax: number, ay: number, bx: number, by: number) => { const dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)); return Math.hypot(x - ax - dx * t, y - ay - dy * t) }
/** A ring of beads and a fine line inside it. */
function border(r: number, a: number) { const n = 46, k = (Math.round((a / TAU) * n) / n) * TAU, d = Math.sqrt(Math.max(0, r * r + 10.15 ** 2 - 2 * r * 10.15 * Math.cos(a - k))); return Math.max(0.78 * dome(d, 0.5), 0.42 * ridge(r - 9.2, 0.17)) }
function sun(r: number, a: number) {
  const p = ((((a / TAU) * 12) % 1) + 1) % 1 - 0.5; let h = r < 3.1 ? 0.5 + 0.2 * dome(r, 3.1) : 0; if (r < 3.1) h = Math.max(h, 0.98 * dome(r, 1.05), 0.88 * dome(Math.hypot(r - 2.15, (p * TAU * 2.15) / 12), 0.46)); h = Math.max(h, 0.5 * ridge(r - 3.75, 0.24)); if (r > 4.1 && r < 8.7) { const n = 16, i = Math.round((a / TAU) * n), wave = i % 2 !== 0, t = (r - 4.1) / (wave ? 4.4 : 4), da = a - (i / n) * TAU, d = r * da - (wave ? 0.34 * Math.sin(t * 7.2) * (1 - t * 0.4) : 0); if (t < 1) h = Math.max(h, (wave ? 0.62 : 0.86) * ridge(d, (wave ? 0.46 : 0.8) * (1 - t) ** 0.75 + 0.06)) } return h
}
function leaf(x0: number, y0: number) {
  const c = Math.cos(0.42), s = Math.sin(0.42), x = x0 * c - y0 * s, y = x0 * s + y0 * c, t = (y + 5.1) / 12.9, bend = 0.5 * Math.sin(t * 2.6) - 0.25, X = x - bend; let h = 0
  if (t > 0 && t < 1) { const half = 4.35 * Math.sin(Math.PI * t ** 0.78) ** 0.85 * (1 - 0.3 * t) + 0.02, k = Math.abs(X) / half; if (k < 1) { h = 0.34 + 0.24 * Math.sqrt(1 - k * k); const u = y - Math.abs(X) * 0.72 - 0.05 * X * X, v = u / 1.42, d = Math.abs(v - Math.round(v)) * 1.42 * 0.8; if (t < 0.93) h = Math.max(h, h + 0.3 * ridge(d, 0.24) * (1 - k * 0.55)); h -= 0.12 * smooth(0.86, 0.95, k) * (k < 0.97 ? 1 : 0) } h = Math.max(h, (1 - 0.35 * t) * ridge(X, 0.36 * (1 - 0.6 * t) + 0.06)) }
  const stem = seg(x, y, -0.05, -5, -0.75, -8.1); return Math.max(h, y < -4.9 ? 0.9 * ridge(stem, 0.34) : 0, 0.7 * dome(Math.hypot(x0 - 5.6, y0 + 4.6), 0.55), 0.7 * dome(Math.hypot(x0 + 6.1, y0 - 2.9), 0.55))
}
function fish(x: number, y0: number) {
  const y = y0 - 0.9 - 0.35 * Math.sin(x * 0.45); let h = 0; const t = (x + 4.6) / 11.4; if (t > 0 && t < 1) { const half = 3.05 * Math.sin(Math.PI * t ** 1.12) ** 0.72 + 0.3 * (1 - t), k = Math.abs(y) / half
    if (k < 1) { h = 0.4 + 0.42 * Math.sqrt(1 - k * k); if (x < 2.6) { const w = 1.02, j = Math.floor(x / w), row = (n: number) => { const X = (n + 0.15) * w, Y = y / 0.98 + (n % 2 ? 0.5 : 0), dy = (Y - Math.round(Y)) * 0.98; return Math.hypot(x - X, dy * 1.05) }; const d = Math.min(...[j, j + 1, j + 2].map((n) => Math.abs(row(n) - 0.86) + (x > (n + 0.15) * w ? 1 : 0))); h += 0.2 * ridge(d, 0.2) } else { const gill = Math.hypot(x - 5.2, y * 0.85) - 2.55; h += 0.26 * ridge(gill, 0.24); const eye = Math.hypot(x - 4.75, y - 0.72); h = eye < 0.62 ? 0.45 + 0.55 * dome(eye, 0.4) : h; h = Math.max(h - 0.4 * ridge(seg(x, y, 5.6, -0.55, 6.9, -0.25), 0.16), 0.2) } } }
  // tail and fins, with rays
  if (x < -3.9 && x > -8.1) { const u = (-3.9 - x) / 4.2, half = 0.45 + 2.9 * u ** 0.85, notch = Math.max(0, (u - 0.62) * 2.7); if (Math.abs(y) < half && Math.abs(y) > notch) h = Math.max(h, 0.42 + 0.3 * ridge(((((y / half) * 4.5) % 1) + 1) % 1 - 0.5, 0.3)) }
  const fin = (x1: number, len: number, up: number, tall: number) => { const u = (x - x1) / len; if (u <= 0 || u >= 1) return 0; const base = up * 2.35 * Math.sin(Math.PI * clamp((x + 4.6) / 11.4) ** 1.12) ** 0.72, top = tall * Math.sin(Math.PI * u ** 1.5) ** 0.8, d = (y - base) * up; return d > -0.3 && d < top + 0.4 ? 0.36 + 0.26 * ridge(((((x + d * 0.5) / 0.62) % 1) + 1) % 1 - 0.5, 0.3) : 0 }
  if (h < 0.4) h = Math.max(h, fin(-2.4, 5.4, 1, 1.5), fin(-1.2, 2.6, -1, 1.2)); const wave = (Y: number, k: number) => ridge(y0 - Y - 0.34 * Math.sin(x * 1.75 + k), 0.24) * (x * x + Y * Y < 58 ? 1 : 0); return Math.max(h, 0.6 * wave(-4.7, 0), 0.6 * wave(-6.1, 1.6))
}
function flower(r: number, a: number) {
  let h = r < 1.5 ? 0.55 + 0.35 * dome(r, 1.5) : 0; if (r < 1.5) h -= 0.25 * ridge(((a / TAU) * 12 % 1 + 1) % 1 - 0.5, 0.16) * smooth(0.5, 1, r); const n = 8, da = a - (Math.round((a / TAU) * n) / n) * TAU, t = (r - 1.8) / 5.9; if (t > 0 && t < 1) { const half = 1.42 * Math.sin(Math.PI * t ** 1.35) ** 0.7, d = r * da, k = Math.abs(d) / half; if (k < 1) { h = Math.max(h, 0.42 + 0.3 * k ** 3 + 0.1 * (1 - t)); h = Math.max(h, 0.8 * ridge(d, 0.2) * (1 - smooth(0.6, 0.85, t))) } }
  const db = a - ((Math.floor((a / TAU) * n) + 0.5) / n) * TAU; return Math.max(h, 0.75 * dome(Math.hypot(r * Math.cos(db) - 7.35, r * Math.sin(db)), 0.62), 0.5 * ridge(r * db, 0.16) * (r > 3.6 && r < 6.3 ? 1 : 0))
}
export function height(p: Picture, x: number, y: number): number { const r = Math.hypot(x, y); if (r > 10.9) return 0; const a = Math.atan2(y, x), b = border(r, a); if (r > 8.95) return b; return clamp(p === 'sun' ? sun(r, a) : p === 'leaf' ? leaf(x, y) : p === 'fish' ? fish(x * 1.07 - 0.75, y * 1.07) : flower(r, a)) }

/* ---- pictures as fields of numbers */
/** Half the side of a field, in mm. */
export const HALF = 13
export interface Field { n: number; h: Float32Array; /** how hard the die lay there: 0 untouched */ p: Float32Array }
export function engrave(p: Picture, n: number): Float32Array { const h = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = height(p, ((i + 0.5) / n - 0.5) * 2 * HALF, ((j + 0.5) / n - 0.5) * 2 * HALF); return h }
const read = (h: Float32Array, n: number, x: number, y: number) => { const u = (x / (2 * HALF) + 0.5) * n - 0.5, v = (y / (2 * HALF) + 0.5) * n - 0.5, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= n - 1 || j >= n - 1) return 0; const a = u - i, b = v - j, o = j * n + i; return (h[o] * (1 - a) + h[o + 1] * a) * (1 - b) + (h[o + n] * (1 - a) + h[o + n + 1] * a) * b }
/** One side of the coin after all its blows. `die`: the picture on that die; `under`: the side that lay on the lower die, which one sees turned over. */
export function stamp(q: Coin, die: Float32Array, n: number, under: boolean, out: Field = { n, h: new Float32Array(n * n), p: new Float32Array(n * n) }): Field {
  out.h.fill(0); out.p.fill(0); const m = under ? -1 : 1, thin = q.burnt > 0 ? Array.from({ length: 256 }, (_, i) => Math.min(0, melt(q, (i / 256) * TAU).thick - 1)) : null // a thin place does not reach the bottom of the die
  for (const b of q.blows) { const c = Math.cos(b.turn), s = Math.sin(b.turn), all = press(b); if (all <= 0) continue
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const X = ((i + 0.5) / n - 0.5) * 2 * HALF * m, Y = ((j + 0.5) / n - 0.5) * 2 * HALF; if (X * X + Y * Y > 169) continue; const dx = c * X - s * Y + b.x, dy = s * X + c * Y + b.y, r = Math.hypot(dx, dy); if (r > DIE + 0.4) continue
      const o = j * n + i, P = pressAt(b, dx, dy) * (1 - smooth(DIE - 0.3, DIE + 0.3, r)) * (thin ? 1 + 1.3 * thin[Math.round((Math.atan2(-Y, X) / TAU + 1) * 256) % 256] * smooth(7, 10.5, Math.hypot(X, Y)) : 1), cap = clamp(P * 1.08), want = read(die, n, dx * m, dy), got = (want < cap ? want : cap + (want - cap) * 0.08) * (0.3 + 0.7 * smooth(0.15, 0.95, cap)), old = out.h[o] * (1 - 0.72 * clamp(P)); out.h[o] = Math.max(old, got); out.p[o] = Math.max(out.p[o], clamp(P * 1.3))
    } }
  return out
}
/** A field as a picture for the graphics chip: height, its two slopes, how hard it was pressed. */
export function bytes(h: Float32Array, p: Float32Array | null, n: number, out = new Uint8Array(n * n * 4)): Uint8Array { const step = (2 * HALF) / n, at = (i: number, j: number) => h[Math.min(n - 1, Math.max(0, j)) * n + Math.min(n - 1, Math.max(0, i))], b = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255))); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = (j * n + i) * 4; out[o] = b(h[j * n + i]); out[o + 1] = b(0.5 + ((at(i + 1, j) - at(i - 1, j)) / (2 * step)) * 0.12); out[o + 2] = b(0.5 + ((at(i, j + 1) - at(i, j - 1)) / (2 * step)) * 0.12); out[o + 3] = p ? b(p[j * n + i]) : 255 } return out }

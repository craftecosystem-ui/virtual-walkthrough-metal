export type RGB = [number, number, number]
export interface Picture { w: number; h: number; px: Uint8ClampedArray<ArrayBuffer> }
export const blank = (w: number, h: number): Picture => ({ w, h, px: new Uint8ClampedArray(new ArrayBuffer(w * h * 4)) })
const CURVE = Uint8Array.from({ length: 4097 }, (_, i) => { const v = i / 4096; return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)) })
export const tone = (v: number) => CURVE[Math.min(4096, Math.max(0, Math.round((v < 0.6 ? v : 0.6 + 0.4 * (1 - Math.exp(-(v - 0.6) / 0.4))) * 4096)))]
export const put = (p: Picture, i: number, r: number, g: number, b: number, a = 1) => { const k = i * 4; p.px[k] = tone(r); p.px[k + 1] = tone(g); p.px[k + 2] = tone(b); p.px[k + 3] = a * 255 }
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
export const hash = (x: number, y: number) => { let h = (x | 0) * 374761393 + (y | 0) * 668265263; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
export function noise(x: number, y: number) { const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j), a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v }
export function hall(x: number, y: number, z: number): RGB {
  const glow = smooth(0.15, -0.8, y), sky = Math.exp(-((x + 0.55) ** 2 + (y - 0.62) ** 2) / 0.05) * (z > -0.2 ? 1 : 0), lamp = Math.exp(-((x - 0.62) ** 2 + (y - 0.3) ** 2) / 0.022), wall = 0.1 + 0.1 * smooth(-0.6, 0.7, y) + 0.05 * Math.sin(x * 9)
  return [wall * 0.95 + glow * 0.62 + sky * 1.15 + lamp * 2.4, wall * 0.86 + glow * 0.27 + sky * 1.3 + lamp * 1.7, wall * 0.8 + glow * 0.1 + sky * 1.55 + lamp * 0.95]
}

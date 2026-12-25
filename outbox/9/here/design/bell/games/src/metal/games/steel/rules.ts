export const W = 72, H = 28, ROOM = 20
const HOT = 643.15, COOL = 533.15, SLOW = 4500, FAST = 60
const PULL = Math.log(SLOW / FAST) / (1 / COOL - 1 / HOT)
export const BLUE = 48
export const SLOWS = 6
export const HASTE = 10
export const untilBlue = (c: number) => FAST * Math.exp(PULL * (1 / (c + 273.15) - 1 / HOT))
export interface Leaf { w: number; h: number; on: Uint8Array; heat: Float32Array; age: Float32Array }
export const thick = (age: number) => (age <= 0 ? 0 : BLUE * age ** (1 / SLOWS))
export const ageAt = (nm: number) => (nm <= 0 ? 0 : (nm / BLUE) ** SLOWS)

export function feather(w = W, h = H): Uint8Array {
  const on = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = (x + 0.5) / w, v = ((y + 0.5) / h - 0.5) * 2, vane = 0.94 * Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.16) / 0.83)) ** 0.8) ** 0.55
    if (Math.abs(v) < vane || (u < 0.3 && u > 0.02 && Math.abs(v) < 0.075)) on[y * w + x] = 1
  }
  return on
}
export const leaf = (on = feather(), w = W, h = H): Leaf => ({ w, h, on, heat: new Float32Array(w * h).fill(ROOM), age: new Float32Array(w * h) })

export interface Flame { x: number; y: number; r: number }
const SPREAD = 4, LOSE = 0.09, FIRE = 520
function step(l: Leaf, dt: number, f: Flame | null, was: Float32Array) {
  const { w, h, on, heat, age } = l; was.set(heat)
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    if (!on[i]) continue
    const t = was[i]; let sum = 0
    if (x > 0 && on[i - 1]) sum += was[i - 1] - t
    if (x < w - 1 && on[i + 1]) sum += was[i + 1] - t
    if (y > 0 && on[i - w]) sum += was[i - w] - t
    if (y < h - 1 && on[i + w]) sum += was[i + w] - t
    let to = t + dt * (SPREAD * sum - LOSE * (t - ROOM))
    if (f) { const d = ((x + 0.5 - f.x) ** 2 + (y + 0.5 - f.y) ** 2) / (f.r * f.r); if (d < 6) to += dt * FIRE * Math.exp(-d) * Math.max(0, 1 - t / 620) }
    heat[i] = to
    if (to > 120) age[i] += (dt * HASTE) / untilBlue(to)
  }
}
const spare = new WeakMap<Leaf, Float32Array>()
export function warm(l: Leaf, seconds: number, f: Flame | null) {
  let was = spare.get(l); if (!was) spare.set(l, (was = new Float32Array(l.heat.length)))
  const n = Math.max(1, Math.ceil(seconds * 30)); for (let k = 0; k < n; k++) step(l, seconds / n, f, was)
}
export const quench = (l: Leaf) => { l.heat.fill(ROOM) }
export function polish(l: Leaf, x: number, y: number, r: number) {
  let n = 0
  for (let j = Math.max(0, Math.floor(y - r)); j <= Math.min(l.h - 1, Math.ceil(y + r)); j++) for (let i = Math.max(0, Math.floor(x - r)); i <= Math.min(l.w - 1, Math.ceil(x + r)); i++) {
    const k = j * l.w + i; if (l.on[k] && l.age[k] > 0 && (i + 0.5 - x) ** 2 + (j + 0.5 - y) ** 2 <= r * r) { l.age[k] = 0; n++ }
  }
  return n
}
export const TOUCH = 50
export const hottest = (l: Leaf) => { let m = ROOM; for (let i = 0; i < l.heat.length; i++) if (l.on[i] && l.heat[i] > m) m = l.heat[i]; return m }

export const NAMES = ['white', 'straw', 'gold', 'brown', 'purple', 'blue', 'sky', 'grey'] as const
export type Colour = (typeof NAMES)[number]
export const FROM: Record<Colour, number> = { white: 0, straw: 13, gold: 23, brown: 31, purple: 38, blue: 44, sky: 57, grey: 68 }
export function named(nm: number): Colour { let c: Colour = 'white'; for (const n of NAMES) if (nm >= FROM[n]) c = n; return c }
export const at = (l: Leaf, x: number, y: number) => { const i = Math.min(l.h - 1, Math.max(0, Math.floor(y))) * l.w + Math.min(l.w - 1, Math.max(0, Math.floor(x))); return l.on[i] ? { heat: l.heat[i], nm: thick(l.age[i]), colour: named(thick(l.age[i])) } : null }
export function shares(l: Leaf): { colour: Colour; share: number }[] {
  const n = new Map<Colour, number>(); let all = 0
  for (let i = 0; i < l.on.length; i++) if (l.on[i]) { const c = named(thick(l.age[i])); n.set(c, (n.get(c) ?? 0) + 1); all++ }
  return NAMES.filter((c) => n.has(c)).map((colour) => ({ colour, share: n.get(colour)! / all }))
}
export const worthShowing = (l: Leaf) => shares(l).some((s) => s.colour !== 'white' && s.share > 0.02)

/** What happens to a small blank of copper between the shears and the last look at it: numbers only, no picture. Measures in millimetres. What the sources say is in sources.md; the numbers are ours. */
export const STEPS = ['trim', 'heat', 'cool', 'set', 'strike', 'look'] as const
export type Step = (typeof STEPS)[number]
export type Design = 'sun' | 'leaf' | 'fish'
export const DESIGNS: readonly Design[] = ['sun', 'leaf', 'fish']
/** One blow: where the blank lay and how it was turned, how the upper die leaned, how hard the hammer came and how soft the copper was. */
export interface Blow { x: number; y: number; turn: number; lx: number; ly: number; force: number; soft: number }
export interface Coin {
  /** How far the edge is from the middle, round about. */ edge: number[]
  temp: number; /** 0: hard from the hammer, 1: as soft as it gets. */ soft: number; /** Black skin from the fire, 0 to 1. */ scale: number; /** How far the edge began to melt. */ burnt: number; wet: boolean
  design: Design; x: number; y: number; turn: number; blows: Blow[]
}
export const ROUND = 96, GOOD_R = 11, THICK = 2.2, DIE = 11.8, ROOM = 25, READY = 600, HOT = 860, MELTS = 1040, MOST = 4
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const TAU = Math.PI * 2, mean = (l: readonly number[]) => l.reduce((s, v) => s + v, 0) / l.length
/** A blank as it was cut from the bar: too heavy, and not quite round. Each one is a little different. */
export function blank(seed = 1): number[] { return Array.from({ length: ROUND }, (_, i) => { const a = (i / ROUND) * TAU; return 11.72 + 0.2 * Math.sin(a * 2 + seed * 1.7) + 0.12 * Math.sin(a * 3 - seed * 2.3) + 0.06 * Math.sin(a * 5 + seed) }) }
export const fresh = (seed = 1): Coin => ({ edge: blank(seed), temp: ROOM, soft: 0.12, scale: 0, burnt: 0, wet: false, design: 'sun', x: 3.6 * Math.cos(seed * 2.1 + 0.5), y: 3.2 * Math.sin(seed * 2.1 + 0.5), turn: 0, blows: [] })

/* ---- weight */
/** Against the weight on the other pan: 1 is right. */
export const weight = (q: Coin) => mean(q.edge.map((r) => r * r)) / GOOD_R ** 2
export const NEAR = 0.02
export const scales = (q: Coin): 'heavy' | 'light' | 'right' => { const d = weight(q) - 1; return d > NEAR ? 'heavy' : d < -NEAR ? 'light' : 'right' }
/** Where most stands out, felt over a finger's breadth, so that no single corner counts. */
export const widest = (q: Coin) => { let b = 0, most = 0; q.edge.forEach((_, i) => { let s = 0; for (let k = -7; k <= 7; k++) s += q.edge[(i + k + ROUND) % ROUND]; if (s > most + 0.001) { most = s; b = i } }); return b }
/** The hand turns the blank as it cuts, so that the cut is nearly round. What the shears would leave at each place if they cut so deep (mm) at place `i`. */
export function bitten(q: Coin, i: number, deep: number): number[] { const line = q.edge[i] - deep; return q.edge.map((r, k) => { const d = ((((k - i) % ROUND) + ROUND * 1.5) % ROUND) - ROUND / 2, c = Math.cos((d / ROUND) * TAU); return c > 0.2 ? Math.min(r, line * (1 + 0.2 * (1 / c - 1))) : r }) }
export function snip(q: Coin, i: number, deep: number) { q.edge = bitten(q, i, clamp(deep, 0, 2.4)) }

/* ---- fire and water */
export const kindle = (fire: number, blowing: boolean, dt: number) => (blowing ? fire + (1 - fire) * (1 - Math.exp(-dt * 0.5)) : fire + (0.3 - fire) * (1 - Math.exp(-dt * 0.22)))
export const fireHeat = (fire: number) => 330 + 850 * fire
export function heat(q: Coin, fire: number, dt: number) {
  q.temp += (fireHeat(fire) - q.temp) * (1 - Math.exp(-dt * 0.55)); q.soft = clamp(q.soft + dt * 0.55 * smooth(430, 640, q.temp) * (1 - q.soft) * 1.6); q.scale = clamp(q.scale + dt * 0.95 * smooth(470, 700, q.temp)); q.burnt = clamp(q.burnt + dt * 0.3 * smooth(MELTS - 25, MELTS + 90, q.temp))
}
/** Where the edge melted, at an angle: how much is gone (mm; less than 0 stands out) and how thick the rim still is (1: as it was). The copper runs to one side of the blank: bites of unlike size, thin places, and two beads where drops drew together. */
export function melt(q: Coin, a: number): { cut: number; thick: number } {
  if (q.burnt <= 0) return { cut: 0, thick: 1 }; const k = Math.min(1, 1.5 * q.burnt ** 0.7), side = 3.95 + 0.25 * Math.sin(q.edge[3] * 9), d = ((((a - side) % TAU) + TAU * 1.5) % TAU) - TAU / 2, g = (c: number, w: number) => Math.exp(-(((d - c) / w) ** 2)), drop = g(-0.36, 0.13), small = g(0.8, 0.09)
  const cut = 1.9 * g(0.05, 0.4) + 1.35 * g(-0.68, 0.19) + 0.6 * g(0.6, 0.13) + 0.4 * g(1.7, 0.45) + 0.22 * g(-2.1, 0.6) - 0.45 * g(1.12, 0.24) + 0.1 * Math.sin(d * 17 + 1) * g(0, 0.8)
  // a drop is round: its middle lies at `far` from the middle of the blank, and it is `r` thick
  const round = (c: number, far: number, r: number) => { const s = far * Math.sin(d - c); return Math.abs(d - c) < 1 && Math.abs(s) < r ? GOOD_R - far * Math.cos(d - c) - Math.sqrt(r * r - s * s) : 9 }
  return { cut: Math.min(cut * k, round(-0.36, 10.7 - 0.7 * k, 0.5 + 1.05 * k), round(0.8, 10.75 - 0.4 * k, 0.4 + 0.6 * k)), thick: 1 - k * (0.6 * g(0.1, 0.42) + 0.45 * g(-0.68, 0.24)) + k * (0.75 * drop + 0.4 * small) }
}
export type Heat = 'cold' | 'warm' | 'ready' | 'hot'
export const heatOf = (q: Coin): Heat => (q.temp >= HOT ? 'hot' : q.temp >= READY ? 'ready' : q.temp >= 480 ? 'warm' : 'cold')
export function dip(q: Coin) { q.wet = true; q.temp = ROOM; q.scale *= 0.62 }

/* ---- on the die */
export function move(q: Coin, dx: number, dy: number) { const x = q.x + dx, y = q.y + dy, d = Math.hypot(x, y), k = d > 8 ? 8 / d : 1; q.x = x * k; q.y = y * k }
export const off = (b: { x: number; y: number }) => Math.hypot(b.x, b.y)
/** The hammer falls. After it the blank may have jumped a little, the more the more the die leaned, and the copper is harder. */
export function blow(q: Coin, force: number, lx: number, ly: number) {
  if (q.blows.length >= MOST) return; const l = Math.hypot(lx, ly), k = l > 1 ? 1 / l : 1, f = clamp(force, 0.08, 1); q.blows.push({ x: q.x, y: q.y, turn: q.turn, lx: lx * k, ly: ly * k, force: f, soft: q.soft })
  const n = q.blows.length; q.x += lx * k * 1.1 + 0.16 * Math.sin(n * 2.4 + q.edge[0]); q.y += ly * k * 1.1 + 0.16 * Math.cos(n * 1.9 + q.edge[7]); q.turn += (lx - ly) * k * 0.09 + 0.035 * Math.sin(n * 3.1 + q.edge[20]); q.soft *= 1 - 0.5 * f
}
/** How much of the die the copper can fill: 1 and more is all of it. */
export const press = (b: Blow) => b.force * (0.3 + 0.7 * b.soft) * 1.36
/** The press at a place on the die: more on the side to which the upper die leans. */
export const pressAt = (b: Blow, x: number, y: number) => press(b) * Math.max(0, 1 + (1.2 * (b.lx * x + b.ly * y)) / GOOD_R)

/* ---- what came of it */
export type Finding = 'weight.right' | 'weight.heavy' | 'weight.light' | 'edge.burnt' | 'edge.split' | 'set.good' | 'set.off' | 'full' | 'weak' | 'slant' | 'hard' | 'double'
/** Hard copper struck with force splits at its edge. */
export const split = (q: Coin) => q.blows.reduce((s, b) => Math.max(s, smooth(0.45, 0.2, b.soft) * smooth(0.6, 0.95, b.force)), 0)
const lean = (b: Blow) => Math.hypot(b.lx, b.ly)
/** How far the deepest blow stands beside the others, in mm at the edge of the picture. */
export function ghost(q: Coin) { const main = strongest(q); return q.blows.reduce((s, b) => (b === main ? s : Math.max(s, Math.min(1, press(b) / 0.25) * (Math.hypot(b.x - main.x, b.y - main.y) + Math.abs(b.turn - main.turn) * 6))), 0) }
export const strongest = (q: Coin): Blow => q.blows.reduce((a, b) => (press(b) >= press(a) ? b : a), q.blows[0])
export function judge(q: Coin): Finding[] {
  const w = scales(q), l: Finding[] = [w === 'right' ? 'weight.right' : w === 'heavy' ? 'weight.heavy' : 'weight.light']; if (!q.blows.length) return l; const b = strongest(q), p = press(b)
  l.push(off(b) > 0.9 ? 'set.off' : 'set.good'); if (lean(b) > 0.34) l.push('slant'); if (p < 0.85) l.push(b.soft < 0.5 && b.force > 0.6 ? 'hard' : 'weak'); else if (lean(b) <= 0.34) l.push('full'); if (ghost(q) > 0.45) l.push('double'); if (split(q) > 0.3) l.push('edge.split'); if (q.burnt > 0.12) l.push('edge.burnt'); return l
}
export function marks(q: Coin) {
  if (!q.blows.length) return 0; const b = strongest(q); return Math.round(clamp(100 - 260 * Math.max(0, Math.abs(weight(q) - 1) - 0.012) - 13 * Math.max(0, off(b) - 0.35) - 34 * Math.max(0, lean(b) - 0.12) - 75 * Math.max(0, 1 - press(b)) - 14 * Math.min(2, Math.max(0, ghost(q) - 0.3)) - 22 * split(q) - 75 * q.burnt, 5, 100))
}
export function progress(q: Coin, s: Step): number { if (s === 'trim') return clamp(1 - Math.max(0, weight(q) - 1 - NEAR) / 0.13); if (s === 'heat') return clamp(q.soft / 0.9); if (s === 'cool') return q.wet ? 1 : 0; if (s === 'set') return clamp(1 - Math.max(0, off(q) - 0.5) / 4); if (s === 'strike') return q.blows.length ? clamp(Math.max(...q.blows.map(press))) : 0; return 1 }
/** From here on one may go to the next step, or stay and make it better. A light, a hard or a badly laid blank may go on too: the coin will show it. */
export function enough(q: Coin, s: Step): boolean { if (s === 'trim') return weight(q) <= 1 + NEAR; if (s === 'heat') return q.temp > 300; if (s === 'cool') return q.wet; if (s === 'strike') return q.blows.length > 0; return true }
/** Another blank, the same dies. */
export function another(q: Coin, seed: number): Coin { return { ...fresh(seed), design: q.design } }

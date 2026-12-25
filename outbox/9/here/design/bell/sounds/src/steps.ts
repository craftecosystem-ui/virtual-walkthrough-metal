import { METALS, speedIn, type Metal } from './metals.ts'
import { blank, finish, hiss, RATE, ring, seeded, type Partial } from './tone.ts'

export type Zone =
  | 'link' | 'chain' | 'cymbals' | 'round' | 'copper' | 'bronze' | 'brass' | 'thread' | 'iron' | 'bidri' | 'silver' | 'gold' | 'gong' | 'treasury' | 'drawers' | 'lamps' | 'images' | 'steps' | 'dancer'
  | 'table' | 'house' | 'counter' | 'scales' | 'blade' | 'shield' | 'struck' | 'blown' | 'necklace' | 'mirror' | 'heavens' | 'hours' | 'fire' | 'ironworks' | 'carillon' | 'bazaar'
export type Ground = Metal | 'loam' | 'chain' | 'gong'
export type Sole = 'shoe' | 'bare'
export interface Floor { ground: Ground; sole: Sole; known: 'read' | 'assumed' }
const F = (ground: Ground, known: Floor['known'] = 'assumed', sole: Sole = 'shoe'): Floor => ({ ground, sole, known })

export const FLOORS: Record<Zone, Floor> = {
  link: F('iron'), chain: F('chain', 'read'), cymbals: F('brass'), round: F('loam', 'read'),
  copper: F('copper'), bronze: F('bronze', 'read'), brass: F('brass'), thread: F('thread'), iron: F('iron'), bidri: F('bidri'), silver: F('silver'), gold: F('gold'),
  gong: F('gong', 'read'), treasury: F('bronze'), drawers: F('bronze'),
  table: F('bronze'), house: F('bronze'), counter: F('bronze'), scales: F('bronze'), blade: F('iron'), shield: F('iron'), struck: F('bronze'), blown: F('brass'), necklace: F('silver'), mirror: F('silver'), heavens: F('brass'), hours: F('brass'),
  lamps: F('bronze', 'assumed', 'bare'), images: F('bronze', 'assumed', 'bare'), steps: F('bronze', 'assumed', 'bare'), dancer: F('bronze', 'assumed', 'bare'),
  fire: F('loam'), ironworks: F('loam'), carillon: F('bronze'), bazaar: F('bronze'),
}

export const PLATE = { thick: 0.012, side: 0.8 }
const TAPS: readonly [number, number][] = [[1, 1], [1, 2], [2, 2], [1, 3], [2, 3], [1, 4], [3, 3], [2, 4], [3, 4], [1, 5], [2, 5], [4, 4], [3, 5], [4, 5], [2, 6], [5, 5]]
export function plate(m: Metal, x: number, z: number): Partial[] {
  const bend = (PLATE.thick * speedIn(m)) / Math.sqrt(12 * (1 - 0.33 ** 2)), base = ((Math.PI / 2) * bend) / PLATE.side ** 2
  return TAPS.map(([a, b]) => { const hz = base * (a * a + b * b), at = Math.abs(Math.sin(a * Math.PI * x) * Math.sin(b * Math.PI * z)); return { hz, gain: (at * 0.9) / (1 + (hz / 900) ** 1.1), t60: METALS[m].ring / (1 + (hz / 1500) ** 0.7) } })
}
const metalOf = (g: Ground): Metal | null => (g === 'loam' ? null : g === 'chain' ? 'iron' : g === 'gong' ? 'bronze' : g)
export const VARIANTS = 6
export function step(ground: Ground, sole: Sole, n: number, rate = RATE): Float32Array {
  const id = Object.keys(METALS).indexOf(metalOf(ground) ?? 'copper') + (ground === 'loam' ? 40 : ground === 'chain' ? 60 : ground === 'gong' ? 80 : 0), rnd = seeded(300 + id * 17 + n * 101 + (sole === 'bare' ? 5000 : 0)), m = metalOf(ground), bare = sole === 'bare', long = ground === 'gong' ? 1.7 : ground === 'chain' ? 0.75 : 0.5
  const out = blank(long, rate), roll = 0.075 + 0.03 * rnd()
  for (const [k, part] of [[0, 1], [roll, 0.55]] as const) {
    const from = Math.round(k * rate), hard = bare ? 0.3 : 1
    ring(out, [{ hz: 82 + 26 * rnd(), gain: part * (ground === 'loam' ? 0.75 : 0.5), t60: 0.075 }, { hz: 148 + 40 * rnd(), gain: part * 0.3, t60: 0.06 }], from, rate)
    if (m) ring(out, plate(m, 0.2 + 0.6 * rnd(), 0.2 + 0.6 * rnd()).map((p) => ({ hz: p.hz * (ground === 'gong' ? 0.72 : 1), gain: p.gain * part * (bare ? 0.35 / (1 + p.hz / 600) : 0.8), t60: p.t60 * (ground === 'gong' ? 3.4 : ground === 'chain' ? 1.7 : 1) * (bare ? 0.6 : 1) })), from, rate)
    hiss(out, rnd, { from: k, gain: part * hard * (ground === 'loam' ? 0.55 : 0.8), rise: bare ? 0.006 : 0.0015, fall: ground === 'loam' ? 0.022 : bare ? 0.014 : 0.006, low: ground === 'loam' ? 180 : 500, high: bare ? 1300 : ground === 'loam' ? 2600 : 5200 }, rate)
    if (ground === 'loam') for (let g = 0; g < 7; g++) hiss(out, rnd, { from: k + 0.012 + 0.07 * rnd(), gain: 0.22 * part * hard * rnd(), rise: 0.0005, fall: 0.0018, low: 900, high: 5000 }, rate)
  }
  return finish(out, bare ? 0.35 : 0.6, 0.12, rate)
}
export const nextOf = (last: number, r: number) => { const n = Math.floor(r * (VARIANTS - 1)); return n >= last ? n + 1 : n }

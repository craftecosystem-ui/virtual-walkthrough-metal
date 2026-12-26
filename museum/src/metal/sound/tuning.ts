import type { Vec3, ZoneId } from '../world/base'
import { FLOORS, PLAN } from '../world/plan'

export type BellId = Extract<ZoneId, 'copper' | 'bronze' | 'brass' | 'thread' | 'iron' | 'bidri' | 'silver' | 'gold'>
export type Note = 'sa' | 're' | 'ga' | 'ma' | 'pa' | 'dha' | 'ni' | 'high'
export const BELLS: readonly BellId[] = ['copper', 'bronze', 'brass', 'thread', 'iron', 'bidri', 'silver', 'gold']
export const NOTE: Record<BellId, Note> = { copper: 'sa', bronze: 're', brass: 'ga', thread: 'ma', iron: 'pa', bidri: 'dha', silver: 'ni', gold: 'high' }
export const RATIO: Record<BellId, number> = { copper: 1, bronze: 9 / 8, brass: 5 / 4, thread: 4 / 3, iron: 3 / 2, bidri: 5 / 3, silver: 15 / 8, gold: 2 }
export const SA = 132

const CLOSE = [2, 3 / 2, 4 / 3]
export const isBell = (z: string): z is BellId => (BELLS as readonly string[]).includes(z)
export const answers = (id: BellId): BellId[] => BELLS.filter((b) => b !== id && CLOSE.some((k) => Math.abs(Math.max(RATIO[b], RATIO[id]) / Math.min(RATIO[b], RATIO[id]) - k) < 1e-6))

export const centreOf = (id: BellId): Vec3 => { const b = PLAN.bells.find((q) => q.id === id)!; return [b.centre[0], (b.lip + b.high) / 2, b.centre[1]] }

const RINGS = PLAN.order.filter((l) => l !== 'fire' && l !== 'crown')
export const RISE: { level: string; y: number; bell: BellId }[] = BELLS.map((bell, i) => ({ level: RINGS[i], y: FLOORS[RINGS[i]], bell }))
export function noteAt(y: number): number {
  const l = RISE, last = l.length - 1
  if (y <= l[0].y) return 2 ** ((y - l[0].y) / 24)
  if (y >= l[last].y) return RATIO.gold * 2 ** ((y - l[last].y) / 45)
  const i = l.findIndex((q) => q.y > y), a = l[i - 1], b = l[i], u = (y - a.y) / (b.y - a.y), s = u * u * (3 - 2 * u)
  return RATIO[a.bell] * (RATIO[b.bell] / RATIO[a.bell]) ** s
}

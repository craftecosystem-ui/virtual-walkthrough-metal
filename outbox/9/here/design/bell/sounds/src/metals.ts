export type Metal = 'copper' | 'bronze' | 'brass' | 'thread' | 'iron' | 'bidri' | 'silver' | 'gold'
export interface Stuff { stiff: number; heavy: number; ring: number; says: string }

export const METALS: Record<Metal, Stuff> = {
  copper: { stiff: 125, heavy: 8940, ring: 0.18, says: 'copper' },
  bronze: { stiff: 100, heavy: 8700, ring: 0.45, says: 'bronze with about a fifth of tin' },
  brass: { stiff: 103, heavy: 8500, ring: 0.36, says: 'brass' },
  thread: { stiff: 103, heavy: 8500, ring: 0.3, says: 'cast brass' },
  iron: { stiff: 205, heavy: 7850, ring: 0.34, says: 'wrought iron' },
  bidri: { stiff: 100, heavy: 7140, ring: 0.1, says: 'zinc with a little copper' },
  silver: { stiff: 80, heavy: 10490, ring: 0.28, says: 'silver' },
  gold: { stiff: 78, heavy: 19300, ring: 0.12, says: 'gold' },
}
export const speedIn = (m: Metal) => Math.sqrt((METALS[m].stiff * 1e9) / METALS[m].heavy)

export const PRIME_TIMES_WIDTH = 410
export const primeOf = (width: number, m: Metal = 'bronze') => (PRIME_TIMES_WIDTH / width) * (speedIn(m) / speedIn('bronze'))
export const widthFor = (hz: number, m: Metal = 'bronze') => (PRIME_TIMES_WIDTH / hz) * (speedIn(m) / speedIn('bronze'))
export const LOWEST_HEARD = 20

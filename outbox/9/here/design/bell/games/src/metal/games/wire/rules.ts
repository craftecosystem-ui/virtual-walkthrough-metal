export const HOLES = [6, 5.2, 4.5, 3.9, 3.4, 2.9, 2.5, 2.2, 1.9, 1.6, 1.4, 1.2, 1, 0.9, 0.75, 0.65, 0.55, 0.48, 0.42, 0.36, 0.3, 0.25] as const
export const PULL = 0.45, TIRED = 0.5
export interface Wire { d: number; mm: number; soft: number; pieces: number }
export const bar = (d = 6, mm = 100): Wire => ({ d, mm, soft: d, pieces: 1 })
export const volume = (w: Wire) => (Math.PI / 4) * w.d ** 2 * w.mm
export const smaller = (from: number, to: number) => 1 - (to / from) ** 2
export type Answer = 'drawn' | 'loose' | 'snapped'
export function draw(w: Wire, hole: number): { wire: Wire; answer: Answer } {
  if (hole >= w.d) return { wire: w, answer: 'loose' }
  if (smaller(w.d, hole) > PULL || (w.d < w.soft && smaller(w.soft, hole) > TIRED)) return { wire: { ...w, pieces: w.pieces + 1 }, answer: 'snapped' }
  return { wire: { ...w, d: hole, mm: w.mm * (w.d / hole) ** 2 }, answer: 'drawn' }
}
export const anneal = (w: Wire): Wire => ({ ...w, soft: w.d })
export const melt = (w: Wire, d = 6): Wire => ({ d, mm: volume(w) / ((Math.PI / 4) * d * d), soft: d, pieces: 1 })
export const twisted = (w: Wire, pitch: number) => (w.mm / 2) * (pitch / Math.hypot(pitch, Math.PI * w.d))
export const curls = (mm: number, wide: number) => Math.floor(mm / (Math.PI * wide * 2.5))

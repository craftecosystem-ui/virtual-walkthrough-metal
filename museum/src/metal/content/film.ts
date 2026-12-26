import { FILM } from '../i18n/en'
import type { FilmStop } from './types'

export const FILM_STOPS: FilmStop[] = [
  { t: 0, p: [-196, 92, 236], l: [0, 34, 0] },
  { t: 1.2, p: [-190, 89, 236], l: [0, 34, 0], say: FILM[0] },
  { t: 8, p: [-128, 60, 226], l: [0, 34, 2], say: FILM[1] },
  { t: 15, p: [-46, 27, 204], l: [0, 30, 22] },
  { t: 17, p: [-26, 18, 192], l: [0, 26, 36], say: FILM[2] },
  { t: 21, p: [-3.5, 4.6, 166], l: [0, 12, 80] },
  { t: 24, p: [0, 1.62, 150], l: [0, 1.62, 110] },
]
export const ARRIVED = FILM_STOPS[FILM_STOPS.length - 1].t

export interface Line { t: number; end: number; say: string }
export function linesOf(stops: readonly FilmStop[]): Line[] {
  const said = stops.filter((k) => k.say), last = stops.length ? stops[stops.length - 1].t : 0
  return said.map((k, i) => ({ t: k.t, say: k.say!, end: Math.min(k.t + Math.max(4, k.say!.split(/\s+/).length / 2.4 + 0.6), said[i + 1]?.t ?? last) }))
}
export const captionAt = (lines: readonly Line[], t: number): string => lines.find((l) => t >= l.t && t < l.end)?.say ?? ''

const cr = (a: number, b: number, c: number, d: number, ta: number, tb: number, tc: number, td: number, t: number) => {
  const m1 = (c - a) / (tc - ta || 1), m2 = (d - b) / (td - tb || 1), h = tc - tb, s = (t - tb) / h, s2 = s * s, s3 = s2 * s
  return (2 * s3 - 3 * s2 + 1) * b + (s3 - 2 * s2 + s) * h * m1 + (-2 * s3 + 3 * s2) * c + (s3 - s2) * h * m2
}
export function filmAt(stops: readonly FilmStop[], t: number): { p: [number, number, number]; l: [number, number, number]; i: number } {
  const n = stops.length; let i = 0; while (i < n - 2 && stops[i + 1].t <= t) i++
  const K = [stops[Math.max(0, i - 1)], stops[i], stops[i + 1], stops[Math.min(n - 1, i + 2)]], f = (k: 'p' | 'l') => [0, 1, 2].map((q) => cr(K[0][k][q], K[1][k][q], K[2][k][q], K[3][k][q], K[0].t, K[1].t, K[2].t, K[3].t, t)) as [number, number, number]
  return { p: f('p'), l: f('l'), i }
}

import { FILM } from '../i18n/en'
import tour from './tour.json'
import type { FilmStop } from './types'

export { filmAt, plateAt } from './course'

export const FILM_STOPS: FilmStop[] = [
  { t: 0, p: [-196, 92, 236], l: [0, 34, 0] },
  { t: 1.2, p: [-190, 89, 236], l: [0, 34, 0], say: FILM[0] },
  { t: 8, p: [-128, 60, 226], l: [0, 34, 2], say: FILM[1] },
  { t: 15, p: [-46, 27, 204], l: [0, 30, 22] },
  { t: 17, p: [-26, 18, 192], l: [0, 26, 36], say: FILM[2] },
  { t: 21, p: [-3.5, 4.6, 166], l: [0, 12, 80] },
  { t: 24, p: [0, 1.62, 150], l: [0, 1.62, 110] },
]
/** The film: from the air through all levels, as scripts/film/path.ts draws it. The arrival alone is `FILM_STOPS`. */
export const TOUR_STOPS: FilmStop[] = tour as unknown as FilmStop[]
export const ARRIVED = FILM_STOPS[FILM_STOPS.length - 1].t

/** A line is over so long before the next cut, seconds: nothing is said into the dark. */
const BEFORE_CUT = 0.9
export interface Line { t: number; end: number; say: string }
export function linesOf(stops: readonly FilmStop[]): Line[] {
  const said = stops.filter((k) => k.say), last = stops.length ? stops[stops.length - 1].t : 0
  return said.map((k, i) => ({ t: k.t, say: k.say!, end: Math.min(k.t + Math.max(4, k.say!.split(/\s+/).length / 2.4 + 0.6), said[i + 1]?.t ?? last, (stops.find((c) => c.cut && c.t > k.t)?.t ?? Infinity) - BEFORE_CUT) }))
}
export const captionAt = (lines: readonly Line[], t: number): string => lines.find((l) => t >= l.t && t < l.end)?.say ?? ''

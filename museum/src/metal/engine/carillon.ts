import { CARILLON } from '../world/carillon'
import { tell } from './events'

/** The bell struck last, for its short gleam: from 0, and how many strokes there have been. */
export const struck = { i: 0, strokes: 0 }
/** Strikes bell n of the carillon: 1 is the deepest, Sa, and 8 the upper Sa. Several may ring together. */
export function strikeBell(n: number) {
  if (!Number.isInteger(n) || n < 1 || n > CARILLON.length) return
  struck.i = n - 1; struck.strokes++; tell({ k: 'chime', n })
}

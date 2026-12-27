import type { Own } from './cases'
import list from './collection.json'

export const BY_PERMISSION: readonly string[] = []

export interface Piece {
  id: string
  title: string
  place: string
  date: string
  material: string
  text: string
  slot: string
  height: number
  real?: number
  below?: number
  sacred?: boolean
  mirror?: boolean
  turn?: number
  /** Where its front looks, in degrees from where its stand faces, when the room turned the work on its stand; clockwise from above. The work itself does not move. */
  front?: number
  /** Its own turn and shift: the stand's pose and shift first, then these. Axes and signs are told at `Own`. */
  own?: Own
  warmth?: number
  light?: number
  polish?: number
  tint?: string
  grey?: boolean
  mount?: number
  model: string
  credit: string
  source?: string
  license?: 'CC0' | 'CC BY 4.0' | 'Public domain' | 'Workshop'
  confirmed: boolean
  held?: boolean
}
export const PIECES: Piece[] = list as Piece[]

import type { ZoneId } from '../world/base'
import type { Leaf } from '../world/gates'

export type Surface = 'plate' | 'link' | 'gong'
export type Wet = 'dry' | 'wade' | 'swim' | 'under'
export type Moment =
  | { k: 'step'; surface: Surface; speed: number; depth: number; foot: 0 | 1 }
  | { k: 'jump'; surface: Surface; depth: number }
  | { k: 'land'; surface: Surface; speed: number; depth: number }
  | { k: 'splash'; speed: number; x: number; y: number; z: number; out: boolean }
  | { k: 'stroke'; under: boolean; speed: number }
  | { k: 'climb'; height: number }
  | { k: 'under'; on: boolean }
  | { k: 'mark'; id: string }
  | { k: 'flock'; x: number; y: number; z: number }
  | { k: 'bell'; id: ZoneId; hard: number }
  | { k: 'cymbals' }
  /** Lightning, so many metres away. power: 0 to 1; yaw: radians, 0 north, clockwise. */
  | { k: 'flash'; away: number; power: number; yaw: number }
  /** A bell of the carillon, 1 to 8. */
  | { k: 'chime'; n: number }
  /** A gong (0, 1) or a great horn (2, 3) of the Voice; its fellow answers last. */
  | { k: 'sounder'; i: number }
  /** The plate of sand in a bell sounds its first or its second tone. */
  | { k: 'sand'; id: string; i: number; /** No grain runs: the other figure is there at once. */ still?: true }
  | { k: 'gong'; to: string }
  /** The great gong is struck, in the film. */
  | { k: 'struck' }
  | { k: 'leaves'; open: boolean }
  /** A gate of the gong on the visitor's own floor starts to move, or comes to rest; `y`: that floor. */
  | ({ k: 'gate' } & Leaf)
  /** The soft Sa of a room that wakes round who stands still in it. */
  | { k: 'wake'; loud: number }
  /** At the door of a room that is closed at present. */
  | { k: 'shut'; zone: ZoneId }
  /** No way leads on foot to the place that was pointed at; `nearer`: one goes as near as one can. */
  | { k: 'noway'; nearer: boolean }
const subs = new Set<(m: Moment) => void>()
export const onMoment = (f: (m: Moment) => void) => { subs.add(f); return () => { subs.delete(f) } }
export const tell = (m: Moment) => { for (const f of subs) f(m) }

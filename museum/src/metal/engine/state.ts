import { useSyncExternalStore } from 'react'
import type { Wet } from './events'
import type { ZoneId } from '../world/plan'
import type { Piece } from '../world/collection'

export type Hour = 'day' | 'gold' | 'night'
export type Tier = 'low' | 'medium' | 'high'
export type Phase = 'loading' | 'ready' | 'film' | 'walk' | 'inspect'
export interface State {
  phase: Phase
  progress: number
  hour: Hour
  zone: ZoneId
  /** the part of the Hold one is in */
  hall: string | null
  held: boolean
  bringing: boolean
  /** What is brought behind a closed gate while the visitor sees the hall before it. Null where the room itself is meant. */
  behind: ZoneId | null
  /** The room that is waited for in the dark and under the cover: not always the one the visitor counts to. */
  awaited: ZoneId | null
  /** What is behind the closed gate cannot be fetched just now. */
  stalled: boolean
  /** And a try for it has failed; else it is only on its way. */
  fails: boolean
  /** How much of the room is here, in per cent, once that takes long; else null. */
  share: number | null
  /** the room has let one wait so long that the way back is offered */
  slow: boolean
  /** the wait has lasted long enough that one may go in without the rest of it */
  offers: boolean
  /** the visitor would not wait: a cover lifts as soon as the hall stands, and the works come before their eyes, on empty stands */
  eager: boolean
  tier: Tier
  near: string | null
  sense: number
  buzz: boolean
  wet: Wet
  ghost: boolean
  open: string | null
  caption: string
  filmT: number
  sound: boolean
  rain: boolean
  /** The rain is a monsoon storm, with gusts, lightning and thunder; only together with `rain`. */
  storm: boolean
  torch: boolean
  map: boolean
  help: boolean
  still: boolean
  pieces: Piece[]
  studio: boolean
  error: string
}
let state: State = { phase: 'loading', progress: 0, held: false, bringing: false, behind: null, awaited: null, stalled: false, fails: false, share: null, slow: false, offers: false, eager: false, hour: 'day', zone: 'link', hall: null, tier: 'medium', near: null, sense: 1, buzz: true, wet: 'dry', ghost: false, open: null, caption: '', filmT: 0, sound: false, rain: false, storm: false, torch: false, map: false, help: false, still: false, pieces: [], studio: false, error: '' }
const subs = new Set<() => void>()
export const get = () => state
export function set(p: Partial<State>) {
  let same = true
  for (const k in p) if (state[k as keyof State] !== p[k as keyof State]) same = false
  if (same) return
  state = { ...state, ...p }
  for (const s of subs) s()
}
export const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export type Weather = 'clear' | 'rain' | 'storm'
export const WEATHERS: readonly Weather[] = ['clear', 'rain', 'storm']
export const weatherOf = (s: { rain: boolean; storm: boolean }): Weather => (s.storm && s.rain ? 'storm' : s.rain ? 'rain' : 'clear')
export const setWeather = (w: Weather) => set({ rain: w !== 'clear', storm: w === 'storm' })
export const useStone = <T,>(pick: (s: State) => T): T => useSyncExternalStore(subscribe, () => pick(state), () => pick(state))

export interface State { pressed: boolean; wanted: boolean; shown: boolean; gone: boolean }
export type Event = { k: 'press'; own: boolean } | { k: 'sound'; on: boolean } | { k: 'seen'; on: boolean } | { k: 'leave' }
export const FRESH: State = { pressed: false, wanted: true, shown: true, gone: false }
export function next(s: State, e: Event): State {
  switch (e.k) {
    case 'press': return e.own ? { ...s, pressed: true } : s
    case 'sound': return { ...s, wanted: e.on }
    case 'seen': return { ...s, shown: e.on }
    case 'leave': return { ...s, gone: true }
  }
}
export const mayMake = (s: State) => s.pressed && !s.gone
export const sounding = (s: State) => mayMake(s) && s.wanted && s.shown
export const FADE_OUT = 0.12
export const silentAfter = (db = 60) => (FADE_OUT * db) / (20 * Math.log10(Math.E))

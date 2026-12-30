/** What the gong mirrors. A panorama of a storey is as fine as this at least before it is worn, counted in halvings of its full size: about 0.4 MB, and the rest follows. */
export const WORN_AT = 2
/** So long one panorama gives way to another where the visitor sees it, s. */
export const FADE = 1
export interface Shown<T> { from: T; to: T; mix: number }
/**
 * The panoramas the gong wears, two at the most, and how far the second has taken the place of the first. At a stop that is the storey's own, on a ride those of the two storeys it is
 * between. One that is not here yet is left out, and the one worn until then stays: nothing else ever stands in for a storey that was seen, and none takes another's place at once.
 */
export class Worn<T> {
  shown: Shown<T> | null = null
  /** `first`: what is worn as long as no storey was ready. `unseen`: nobody sees the gong, so nothing has to fade. */
  step(a: T, b: T, k: number, ready: (t: T) => boolean, first: T, unseen: boolean, dt: number): Shown<T> {
    const here = [a, b].map(ready); let goal: Shown<T> | null = here[0] && here[1] ? { from: a, to: b, mix: a === b ? 0 : k } : here[0] ? { from: a, to: a, mix: 0 } : here[1] ? { from: b, to: b, mix: 0 } : null
    const s = (this.shown ??= goal ? { ...goal } : { from: first, to: first, mix: 0 }); if (unseen && goal) return (this.shown = goal)
    const settle = () => { if (s.mix >= 1) s.from = s.to; if (s.from === s.to || s.mix <= 0) { s.to = s.from; s.mix = 0 } }
    settle(); if (!goal) goal = s.from === s.to ? s : { from: s.from, to: s.from, mix: 0 }
    if (goal.from !== goal.to && s.from === goal.to && (s.to === goal.from || s.to === s.from)) { s.to = s.from; s.from = goal.from; s.mix = 1 - s.mix } /* the same two the other way round */
    else if (s.from === s.to && goal.from !== goal.to && s.from === goal.from) s.to = goal.to
    const both = s.from === goal.from && s.to === goal.to, most = Math.max(0, dt) / FADE; let to: number
    if (both) to = goal.mix
    else { const next = goal.mix < 0.5 ? goal.from : goal.to; if (s.from === s.to) { if (next === s.from) return s; s.to = next } to = s.to === next ? 1 : s.from === next ? 0 : Math.round(s.mix) }
    s.mix += Math.max(-most, Math.min(most, to - s.mix)); if (!both || goal.from === goal.to) settle(); return s
  }
}

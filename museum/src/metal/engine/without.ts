import { Lost } from './again'

/**
 * What the visitor goes on without. A file that does not come is asked for again twice; then a work stays hidden, a room is drawn in the forms and skins it has, and nobody stands before a door
 * that never opens. Each such thing is told once in the console and kept here under its address: the checks read this list, and for them it is a fault.
 */
const left = new Map<string, string>(), fails = new Map<string, number>()
export const without: ReadonlyMap<string, string> = left
/** So often it is asked for when the way there is at fault (no network, a busy server). A file that is not there, or cannot be read, has been asked for three times already. */
export const TIMES = 3

export function goOn(what: string, why: unknown) {
  if (left.has(what)) return
  const w = why instanceof Error ? why.message : String(why); left.set(what, w); console.warn('[metal] goes on without', what, w)
}
/** It did not come. True as soon as nobody waits for it any more. */
export function fell(what: string, why: unknown) {
  const n = (fails.get(what) ?? 0) + 1; fails.set(what, n); if (n >= TIMES || !(why instanceof Lost && why.passing)) goOn(what, why); return left.has(what)
}
/** It came after all. */
export function came(what: string) { fails.delete(what); left.delete(what) }

/** So long nothing moves before the visitor goes on, and so long at the very most while there are still bytes on their way, ms. */
const STILL = 30000, SLEPT = 10000
export const MOST = 120000
/** The last end of every wait in the dark, whatever it is for: time stands still only as long as something is moving. `share`: how much is here; `heard`: when the last byte came. */
export class Patience {
  private since = 0
  private share = -1
  private at = ''
  private over = false
  private asked = 0
  /** While the page stood still, a computer asleep or a tab behind another, nothing could come: that time does not count. */
  ended(lack: boolean, at: string, share: number, heard: number, now: number): boolean {
    const slept = this.asked > 0 && now - this.asked > SLEPT ? now - this.asked : 0; this.asked = now; if (slept) { this.since += slept; heard += slept }
    if (!lack) { this.at = ''; return (this.over = false) }
    if (at !== this.at) { this.at = at; this.since = now; this.share = share; this.over = false }
    if (this.over) return true
    if (share !== this.share) { this.share = share; this.since = now }
    return (this.over = now - Math.max(this.since, heard) > STILL || now - this.since > MOST)
  }
}

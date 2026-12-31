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

/** So long nothing moves before the visitor goes on, ms. While bytes are still on their way nothing ends a wait, however long it takes: nothing unfinished is shown. */
const STILL = 30000, SLEPT = 10000, AGAIN = 2000
/** The last end of every wait in the dark, whatever it is for: time stands still only as long as something is moving. `share`: how much is here; `heard`: when the last byte came. */
export class Patience {
  private since = 0
  private share = -1
  private at = ''
  private over = false
  private asked = 0
  private first = 0
  private left = -1e9
  private last = ''
  /** `most`: the end of the whole wait, ms, which no arrival sets back. Only the home page has one (opening.ts), for behind its door nothing is seen yet. */
  constructor(private most = Infinity) {}
  /** While the page stood still, a computer asleep or a tab behind another, nothing could come: that time does not count. */
  ended(lack: boolean, at: string, share: number, heard: number, now: number): boolean {
    const slept = this.asked > 0 && now - this.asked > SLEPT ? now - this.asked : 0; this.asked = now; if (slept) { this.since += slept; this.first += slept; heard += slept }
    if (!lack) { if (this.at) this.left = now; this.at = ''; return (this.over = false) }
    if (at !== this.at) { /* a moment of light between two waits at the same place is no new wait */ if (at !== this.last || now - this.left > AGAIN) this.first = now; this.at = this.last = at; this.since = now; this.share = share; this.over = false }
    if (this.over) return true
    if (share !== this.share) { this.share = share; this.since = now }
    return (this.over = now - Math.max(this.since, heard) > STILL || now - this.first > this.most)
  }
}

/** A wait for something that is not on its way at all: nothing moves, and no file that was asked for is still coming. Then no patience helps. After `ASKS_ANEW` it is asked for, and after `LIFTS` the cover goes on with what stands there; both are written to the console. */
export const ASKS_ANEW = 5000, LIFTS = 15000
export class Vain {
  private since = 0
  private sign = NaN
  private asked = 0
  private last = 0
  /** `sign`: changes whenever something has arrived. */
  look(vain: boolean, sign: number, heard: number, now: number): 'asks' | 'lifts' | null {
    const slept = now - this.last > SLEPT; this.last = now
    if (!vain || sign !== this.sign || !this.since || slept) { this.sign = sign; this.since = now; if (!vain) this.asked = 0; return null }
    const still = now - Math.max(this.since, heard); if (still > LIFTS) return 'lifts'; if (still > ASKS_ANEW && now - this.asked > ASKS_ANEW) { this.asked = now; return 'asks' } return null
  }
}

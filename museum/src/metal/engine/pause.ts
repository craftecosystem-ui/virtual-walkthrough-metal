/** Under the cover the museum is drawn only now and then. The pause runs from the end of a picture, not from its start: a machine that needs longer than the pause for one picture would otherwise draw one after the other and never come to set up the rooms for which the cover waits. */
export const PAUSE = 1000

export class Pause {
  private end = -Infinity
  private fresh = false
  /** Whether a picture is due. The card may still be at work on the last one when the engine is through with it; the next one is only asked for after that, so its pause begins then. */
  due(now: number): boolean { if (this.fresh) { this.fresh = false; this.end = Math.max(this.end, now) } return now - this.end >= PAUSE }
  /** A picture under the cover is done. */
  drew(now: number) { this.end = now; this.fresh = true }
  /** The cover is up: when it falls again, nothing of the last time counts but the end of that picture. */
  up() { this.fresh = false }
}

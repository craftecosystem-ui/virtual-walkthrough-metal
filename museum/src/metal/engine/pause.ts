/** Under the cover the museum is drawn only now and then. The pause runs from the end of a picture, not from its start: a machine that needs longer than the pause for one picture would otherwise draw one after the other and never come to set up the rooms for which the cover waits. */
export const PAUSE = 1000
/** And so many times as long as the last picture took, but never longer than this, ms: without a graphics chip an unseen picture took six seconds of the processor that was to unpack the hall, and the next one began a second later. */
export const TIMES = 4, AT_MOST = 20000

/** On foot, on a machine that needs longer than this for one picture, setting up a room took one step a picture: the hall behind a closed door was ready after many minutes. */
export const LONG = 200
/** The part of a picture's time that is then given to the room the visitor waits for, before the next picture, and the most of it, ms. */
const PART = 0.5, MOST = 1000
export class Spare {
  private from = 0
  private end = 0
  private fresh = false
  /** Whether the next picture waits a little longer. `waited`: a room somebody stands before, or in the dark for, is being set up. */
  holds(now: number, waited: boolean): boolean { if (this.fresh) { this.fresh = false; this.end = now } const took = this.end - this.from; return waited && took > LONG && now - this.end < Math.min(MOST, took * PART) }
  /** A picture has begun; the card may be at work on it until the engine is called again. */
  drew(now: number) { this.from = now; this.fresh = true }
  /** Nothing was drawn for the eye: the time until the next picture is not that picture's. A whole wait counted as one slow picture, and after it the museum stood still for up to a second more, without a word. */
  up() { this.fresh = false; this.from = this.end = 0 }
}
export class Pause {
  /** `busy`: whether the card is still at the last one. */
  constructor(private busy: () => boolean = () => false) {}
  private from = 0
  private end = -Infinity
  private fresh = false
  /** Whether a picture is due. The card may still be at work on the last one when the engine is through with it; the next one is only asked for after that, so its pause begins then. */
  due(now: number): boolean { if (this.busy()) return false; if (this.fresh) { this.fresh = false; this.end = Math.max(this.end, now) } if (now - this.end < Math.max(PAUSE, Math.min(AT_MOST, TIMES * (this.end - this.from)))) return false; this.from = now; return true }
  /** A picture under the cover is done. */
  drew(now: number) { this.end = now; this.fresh = true }
  /** The cover is up: when it falls again, nothing of the last time counts but the end of that picture. */
  up() { this.fresh = false }
}

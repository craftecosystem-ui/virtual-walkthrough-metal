/**
 * Catches one phrase of a voice and nothing else: it opens when somebody speaks, closes when they stop, and then stays shut until the echo is over.
 * So the microphone is never listened to while the museum answers, and nothing can whistle or go round for ever. Plain numbers: a test can feed it its own echo.
 */
export const CATCH = {
  /** The voice stands so far above the room, as a factor, and never below this. */ over: 3.6, least: 0.0035,
  /** Seconds: what lies before the first sound, how long a rest ends a phrase (people who speak to a bell wait nearly a second between two sentences), how short a sound is no phrase, and how long one may be. */ before: 0.3, rest: 1.25, short: 0.18, long: 6,
  /** How loud a phrase is given on, whatever the microphone gave: its loudness while it speaks, its highest point, and how far a faint voice is lifted. */ loud: 0.11, top: 0.5, lift: 22,
} as const
const rms = (x: Float32Array) => { let s = 0; for (const v of x) s += v * v; return Math.sqrt(s / (x.length || 1)) }

export class Catcher {
  /** Loudness of the room when nobody speaks. */
  floor = 0.002
  open = false
  /** Nothing is taken before this moment; seconds on its own clock, which runs only by what it is fed. */
  private shut = 0
  private now = 0
  private held: Float32Array[] = []
  private size = 0
  private lead: Float32Array[] = []
  private voiced = 0
  private quiet = 0
  private first = 0
  constructor(readonly rate: number) {}
  get closed() { return this.now < this.shut }
  /** Shut for so many seconds from now; what was caught until then is dropped. */
  close(seconds: number) { this.shut = Math.max(this.shut, this.now + seconds); this.drop() }
  drop() { this.held = []; this.lead = []; this.size = 0; this.open = false; this.voiced = this.quiet = this.first = 0 }
  /** A piece of sound goes in, some hundredths of a second long. When a phrase has ended it comes out, and the gate is shut until `close` has been told how long the answer takes. */
  feed(x: Float32Array): Float32Array<ArrayBuffer> | null {
    const secs = x.length / this.rate, was = this.closed; this.now += secs; if (was || !x.length) return null
    const loud = rms(x), need = Math.max(CATCH.least, this.floor * CATCH.over)
    if (!this.open) {
      this.first = loud > need ? this.first + secs : 0; this.lead.push(x.slice()); let n = this.lead.reduce((s, q) => s + q.length, 0); while (this.lead.length > 1 && n - this.lead[0].length >= CATCH.before * this.rate) n -= this.lead.shift()!.length
      if (this.first < 0.03) { this.floor += (loud - this.floor) * (loud < this.floor ? 0.2 : Math.min(1, secs / 1.5)); return null }
      this.open = true; this.held = this.lead; this.size = n; this.lead = []; this.voiced = this.first; this.quiet = 0; return null
    }
    this.held.push(x.slice()); this.size += x.length; if (loud > need * 0.6) { this.voiced += secs; this.quiet = 0 } else this.quiet += secs
    if (this.quiet < CATCH.rest && this.size < CATCH.long * this.rate) return null
    const long = this.voiced >= CATCH.short, end = Math.max(0, this.size - Math.floor(Math.max(0, this.quiet - 0.12) * this.rate)), all = long ? this.join(end) : null
    // a hum that never rests is the room and no voice: it counts as the floor from now on
    if (this.size >= CATCH.long * this.rate && this.quiet === 0) this.floor = Math.max(this.floor, loud * 0.7)
    this.drop(); if (all) this.shut = Infinity; return all && even(all, this.rate)
  }
  /** The answer is known: shut for as long as it takes, and no longer. */
  until(seconds: number) { this.shut = this.now + seconds; this.drop() }
  private join(end: number) { const d = new Float32Array(end); let o = 0; for (const q of this.held) { if (o >= end) break; d.set(q.subarray(0, Math.min(q.length, end - o)), o); o += q.length } return d }
}

/** Every phrase equally loud, however near the microphone was: soft at both ends, without the rumble below a voice, never above `top`. */
export function even(d: Float32Array<ArrayBuffer>, rate: number): Float32Array<ArrayBuffer> {
  const k = 1 - Math.exp((-2 * Math.PI * 90) / rate); let low = 0; for (let i = 0; i < d.length; i++) { low += (d[i] - low) * k; d[i] -= low }
  const step = Math.max(1, Math.floor(rate * 0.02)), parts: number[] = []; let top = 0; for (const v of d) top = Math.max(top, Math.abs(v)); for (let i = 0; i + step <= d.length; i += step) parts.push(rms(d.subarray(i, i + step)))
  const most = Math.max(...parts, 1e-9), said = parts.filter((p) => p > most * 0.2), loud = Math.sqrt(said.reduce((s, p) => s + p * p, 0) / (said.length || 1)) || 1e-9, g = Math.min(CATCH.loud / loud, CATCH.top / (top || 1), CATCH.lift), a = Math.min(d.length, Math.floor(0.012 * rate)), b = Math.min(d.length, Math.floor(0.09 * rate))
  for (let i = 0; i < d.length; i++) d[i] *= g * Math.min(1, i / a, (d.length - 1 - i) / b); return d
}

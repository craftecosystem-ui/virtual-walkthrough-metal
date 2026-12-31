/**
 * How many files are on their way at once. On a good line as many as are asked for; on a slow one few, or each of them stands still for so long that it looks lost, and none is finished.
 * Whoever waits here has asked for nothing yet, so no clock runs for it. Its rank is asked for anew whenever a place is free: the visitor may have jumped to another hall meanwhile, and then the files of that hall go before all that waited longer. What is on its way already may finish.
 */
const SLOW = 1e6, MEMORY = 10000, LOOK = 500
/** So many at once: before anything is known of the line, and when it is slow. */
export const FEW = { unknown: 12, slow: 6 }
/** So many of them only for what the visitor waits for, so that it never waits for a place. */
export const KEPT = 2
/** What the visitor waits for now; what is wanted soon, or by no room in particular; what is only fetched ahead. */
export const RANK = { now: 0, soon: 1, later: 2 }
export type Rank = number | (() => number)
const of = (r: Rank) => (typeof r === 'number' ? r : r())

export class Line {
  private on = 0
  private queue: { rank: Rank; go: () => void }[] = []
  private log: [at: number, n: number][] = []
  private fast = -Infinity
  private since = Infinity
  private bell: ReturnType<typeof setTimeout> | undefined
  /** Somebody would not wait: nothing is known of the line, so few files go at once. */
  few = false
  constructor(private now: () => number = () => performance.now()) {}
  /** So many bytes have come over the line. */
  add(n: number) { const t = this.now(); this.log.push([t, n]); while (this.log[0][0] < t - 1000) this.log.shift(); if (this.log.reduce((s, [, k]) => s + k, 0) >= SLOW) { this.fast = t; this.next() } }
  /** A second with a megabyte in it lately: a good line. None in two seconds of fetching: a slow one. */
  get slow(): boolean | null { const t = this.now(); return t - this.fast < MEMORY ? false : t - this.since > 2000 ? true : null }
  private get most() { const s = this.slow; return s === false ? Infinity : s || this.few ? FEW.slow : FEW.unknown }
  private room(rank: number) { return this.on < (rank <= RANK.now ? this.most : this.most - KEPT) }
  /** Whoever is first now goes first; of the same rank whoever has waited longest. */
  private next() {
    while (this.queue.length) { let best = 0, least = Infinity; this.queue.forEach((q, k) => { const r = of(q.rank); if (r < least) { least = r; best = k } }); if (!this.room(least)) break; this.queue.splice(best, 1)[0].go() }
    clearTimeout(this.bell); if (this.queue.length) this.bell = setTimeout(() => this.next(), LOOK)
  }
  private place(): () => void {
    this.on++; if (this.since === Infinity) this.since = this.now()
    let given = false; return () => { if (given) return; given = true; if (!--this.on) this.since = Infinity; this.next() }
  }
  /** A place, at once if there is one, or as soon as there is; what it gives is called when the file is here, or lost. */
  take(rank: Rank = RANK.soon, signal?: AbortSignal): (() => void) | Promise<() => void> {
    const r = of(rank); if (this.room(r) && !this.queue.some((q) => of(q.rank) <= r)) return this.place()
    return new Promise((ok, no) => {
      const q = { rank, go: () => { signal?.removeEventListener('abort', off); ok(this.place()) } }, off = () => { this.queue = this.queue.filter((x) => x !== q); this.next(); no(signal!.reason instanceof Error ? signal!.reason : new DOMException('stopped', 'AbortError')) }
      signal?.addEventListener('abort', off, { once: true }); this.queue.push(q); this.next()
    })
  }
}
export const line = new Line()

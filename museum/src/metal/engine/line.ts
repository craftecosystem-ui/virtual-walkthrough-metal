/**
 * How many files are on their way at once. On a good line as many as are asked for; on a slow one few, or each of them stands still for so long that it looks lost, and none is finished.
 * Whoever waits here has asked for nothing yet, so no clock runs for it. What a visitor stands before goes ahead of what is only fetched for later, and always finds a place or two that the latter may not take.
 */
const SLOW = 1e6, MEMORY = 10000
/** So many at once: before anything is known of the line, and when it is slow. */
export const FEW = { unknown: 12, slow: 6 }
/** So many of them only for what is needed now. */
const KEPT = 2

export class Line {
  private on = { now: 0, later: 0 }
  private queue: { low: boolean; go: () => void }[] = []
  private log: [at: number, n: number][] = []
  private fast = -Infinity
  private since = Infinity
  constructor(private now: () => number = () => performance.now()) {}
  /** So many bytes have come over the line. */
  add(n: number) { const t = this.now(); this.log.push([t, n]); while (this.log[0][0] < t - 1000) this.log.shift(); if (this.log.reduce((s, [, k]) => s + k, 0) >= SLOW) { this.fast = t; this.next() } }
  /** A second with a megabyte in it lately: a good line. None in two seconds of fetching: a slow one. */
  get slow(): boolean | null { const t = this.now(); return t - this.fast < MEMORY ? false : t - this.since > 2000 ? true : null }
  private get most() { const s = this.slow; return s === false ? Infinity : s ? FEW.slow : FEW.unknown }
  private room(low: boolean) { const m = this.most, all = this.on.now + this.on.later; return all < (low ? m - KEPT : m) }
  private next() { for (;;) { const i = this.queue.findIndex((q) => !q.low), k = i >= 0 ? i : 0, q = this.queue[k]; if (!q || !this.room(q.low)) return; this.queue.splice(k, 1); q.go() } }
  private place(low: boolean): () => void {
    const k = low ? 'later' : 'now'; this.on[k]++; if (this.since === Infinity) this.since = this.now()
    let given = false; return () => { if (given) return; given = true; this.on[k]--; if (!this.on.now && !this.on.later) this.since = Infinity; this.next() }
  }
  /** A place, at once if there is one, or as soon as there is; what it gives is called when the file is here, or lost. */
  take(low = false, signal?: AbortSignal): (() => void) | Promise<() => void> {
    if (this.room(low) && !this.queue.some((q) => q.low === low)) return this.place(low)
    return new Promise((ok, no) => {
      const q = { low, go: () => { signal?.removeEventListener('abort', off); ok(this.place(low)) } }, off = () => { this.queue = this.queue.filter((x) => x !== q); no(signal!.reason instanceof Error ? signal!.reason : new DOMException('stopped', 'AbortError')) }
      signal?.addEventListener('abort', off, { once: true }); this.queue.push(q)
    })
  }
}
export const line = new Line()

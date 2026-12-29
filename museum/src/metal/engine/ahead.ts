/** So long a file that is wanted now may still come the slow way, behind everything else, ms. Then it is asked for anew, before the rest: at 20 Mbit/s the hall one had jumped into got no byte for 25 seconds, for the works of all halls went before what had once been asked for ahead. */
export const GRACE = 400
/**
 * The shapes of the rooms that come next, fetched while the one before is still being built, so that nobody waits for them at a door. One file at a time, behind all that is
 * needed now; a room that is no longer among the next lets go of its files.
 */
export class Ahead {
  private kept = new Map<string, ArrayBuffer>()
  private going = new Map<string, Promise<ArrayBuffer>>()
  private stops = new Map<string, AbortController>()
  private lost = new Set<string>()
  private list: string[] = []
  private held = 0
  private running = false
  /** `most`: bytes that may wait in memory; `soon`: how a file is fetched ahead, `now`: how it is fetched when it is wanted at once. */
  constructor(private most: number, private soon: (url: string, stop: AbortSignal) => Promise<ArrayBuffer>, private now: (url: string, stop?: AbortSignal) => Promise<ArrayBuffer>) {}

  /** The files of the next rooms, the nearest first. */
  want(files: readonly string[]) {
    this.list = [...files]; for (const u of [...this.kept.keys()]) if (!files.includes(u)) this.drop(u)
    if (!this.running) void this.run()
  }
  private drop(u: string) { const b = this.kept.get(u); if (b) { this.held -= b.byteLength; this.kept.delete(u) } }
  private async run() {
    this.running = true
    for (;;) {
      const u = this.held < this.most ? this.list.find((f) => !this.kept.has(f) && !this.going.has(f) && !this.lost.has(f)) : undefined; if (!u) break
      const stop = new AbortController(), p = this.soon(u, stop.signal); this.going.set(u, p); this.stops.set(u, stop)
      try { const b = await p; if (this.going.get(u) === p && this.list.includes(u)) { this.kept.set(u, b); this.held += b.byteLength } } catch { if (!stop.signal.aborted) this.lost.add(u) }
      if (this.going.get(u) === p) this.going.delete(u); if (this.stops.get(u) === stop) this.stops.delete(u)
    }
    this.running = false
  }
  /** One file, now: out of memory, or the one on its way, or fetched. It is handed out once. */
  async take(u: string, stop?: AbortSignal): Promise<ArrayBuffer> {
    this.list = this.list.filter((f) => f !== u); this.lost.delete(u); const b = this.kept.get(u); if (b) { this.drop(u); return b }
    const on = this.going.get(u); if (on) { const own = this.stops.get(u), off = () => own?.abort(); this.going.delete(u); stop?.addEventListener('abort', off, { once: true }); const bell = setTimeout(off, GRACE); try { return await on } catch (x) { if (stop?.aborted) throw x /* else it is asked for once more, now for itself */ } finally { clearTimeout(bell); stop?.removeEventListener('abort', off) } }
    return this.now(u, stop)
  }
  /** The next room waits for the line: what is fetched ahead for any other is broken off, and nothing more begins until it is wanted again. */
  cut(keeps: (url: string) => boolean) { this.list = this.list.filter(keeps); for (const [u, s] of this.stops) if (this.going.has(u) && !keeps(u)) s.abort() }
  get busy() { return this.stops.size > 0 }
  get weight() { return this.held }
  stop() { for (const s of this.stops.values()) s.abort(); this.list = []; this.kept.clear(); this.held = 0 }
}
/** Somebody who saves data is not sent what may never be looked at. */
export const spares = () => typeof navigator !== 'undefined' && (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true

/**
 * The shapes of the rooms that come next, fetched while the one before is still being built, so that nobody waits for them at a door. One file at a time, behind all that is
 * needed now; a room that is no longer among the next lets go of its files.
 */
export class Ahead {
  private kept = new Map<string, ArrayBuffer>()
  private going = new Map<string, Promise<ArrayBuffer>>()
  private stops = new Map<string, AbortController>()
  private lost = new Set<string>()
  /** Files on their way of which something has come already. */
  private flows = new Set<string>()
  /** Files that somebody waits for: they are not fetched behind everything else. */
  private first: ReadonlySet<string> = new Set()
  private list: string[] = []
  private held = 0
  private running = false
  /** `most`: bytes that may wait in memory; `soon`: how a file is fetched ahead, behind all else, unless it is `first`; it tells when the first bytes are here. `now`: how it is fetched when it is wanted at once. */
  constructor(private most: number, private soon: (url: string, stop: AbortSignal, began: () => void, first: boolean) => Promise<ArrayBuffer>, private now: (url: string, stop?: AbortSignal) => Promise<ArrayBuffer>) {}

  /** The files of the next rooms, the nearest first. `first`: those that somebody waits for now, under the cover, in the dark or before a door. One that was asked for behind all else and of which nothing has come is asked for anew: a request keeps the rank it began with. */
  want(files: readonly string[], first: ReadonlySet<string> = new Set()) {
    for (const [u, s] of this.stops) if (this.going.has(u) && first.has(u) && !this.first.has(u) && files.includes(u) && !this.flows.has(u)) { this.going.delete(u); s.abort() }
    this.first = first; this.list = [...files]; for (const u of [...this.kept.keys()]) if (!files.includes(u)) this.drop(u)
    if (!this.running) void this.run()
  }
  private drop(u: string) { const b = this.kept.get(u); if (b) { this.held -= b.byteLength; this.kept.delete(u) } }
  private async run() {
    this.running = true
    for (;;) {
      const u = this.held < this.most ? this.list.find((f) => !this.kept.has(f) && !this.going.has(f) && !this.lost.has(f)) : undefined; if (!u) break
      const stop = new AbortController(); this.flows.delete(u); this.stops.set(u, stop); const p = this.soon(u, stop.signal, () => { if (this.stops.get(u) === stop) this.flows.add(u) }, this.first.has(u)); this.going.set(u, p)
      try { const b = await p; if (this.going.get(u) === p && this.list.includes(u)) { this.kept.set(u, b); this.held += b.byteLength } } catch { if (!stop.signal.aborted) this.lost.add(u) }
      if (this.going.get(u) === p) this.going.delete(u); if (this.stops.get(u) === stop) { this.stops.delete(u); this.flows.delete(u) }
    }
    this.running = false
  }
  /** One file, now: out of memory, or the one on its way, or fetched. It is handed out once. If nothing of it has come yet it still stands in the line behind everything else, and its rank cannot be changed: at 20 Mbit/s the hall one had jumped into waited there for 37 seconds, behind 99 MB of other files. So it is broken off and asked for anew, before the rest; never beside the first request, for the second would wait for it in the browser's store. */
  async take(u: string, stop?: AbortSignal): Promise<ArrayBuffer> {
    this.list = this.list.filter((f) => f !== u); this.lost.delete(u); const b = this.kept.get(u); if (b) { this.drop(u); return b }
    const on = this.going.get(u); if (on) { const own = this.stops.get(u), off = () => own?.abort(); this.going.delete(u); if (!this.flows.has(u) && !this.first.has(u)) { off(); return this.now(u, stop) } stop?.addEventListener('abort', off, { once: true }); try { return await on } catch (x) { if (stop?.aborted) throw x /* else it is asked for once more, now for itself */ } finally { stop?.removeEventListener('abort', off) } }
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

/**
 * The shapes of the rooms that come next, fetched while the one before is still being built, so that nobody waits for them at a door. One file at a time, behind all that is
 * needed now; a room that is no longer among the next lets go of its files.
 */
export class Ahead {
  private kept = new Map<string, ArrayBuffer>()
  private going = new Map<string, Promise<ArrayBuffer>>()
  private lost = new Set<string>()
  private list: string[] = []
  private held = 0
  private running = false
  /** `most`: bytes that may wait in memory; `soon`: how a file is fetched ahead, `now`: how it is fetched when it is wanted at once. */
  constructor(private most: number, private soon: (url: string) => Promise<ArrayBuffer>, private now: (url: string) => Promise<ArrayBuffer>) {}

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
      const p = this.soon(u); this.going.set(u, p)
      try { const b = await p; if (this.going.get(u) === p && this.list.includes(u)) { this.kept.set(u, b); this.held += b.byteLength } } catch { this.lost.add(u) }
      if (this.going.get(u) === p) this.going.delete(u)
    }
    this.running = false
  }
  /** One file, now: out of memory, or the one on its way, or fetched. It is handed out once. */
  async take(u: string): Promise<ArrayBuffer> {
    this.list = this.list.filter((f) => f !== u); this.lost.delete(u); const b = this.kept.get(u); if (b) { this.drop(u); return b }
    const on = this.going.get(u); if (on) { this.going.delete(u); try { return await on } catch { /* it is asked for once more, now for itself */ } }
    return this.now(u)
  }
  get weight() { return this.held }
  stop() { this.list = []; this.kept.clear(); this.held = 0 }
}
/** Somebody who saves data is not sent what may never be looked at. */
export const spares = () => typeof navigator !== 'undefined' && (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true

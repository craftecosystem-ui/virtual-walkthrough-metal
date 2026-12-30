import type { Beam } from './beams'
import type { Named, Room, Rows, Whom } from './gathered'

export interface Question { beams: readonly Beam[]; box: Room; cell?: number; even?: boolean; seen?: Whom; named?: Pick<Named, 'who' | 'more'> }
/** A worker that says nothing for so long is given up, ms: the grid is made on the page then, as where there is none. */
const PATIENCE = 60000

/** Reckons the light of the lamps in a room aside: on the page itself it took a third of every picture while rooms came, some seconds for each. */
export class Gathering {
  private worker: Worker | null = null
  private over = typeof Worker === 'undefined'
  private waiting = new Map<number, (r: Rows | null) => void>()
  private n = 0
  /** The light in each cell, or null where no worker can do it. */
  make({ box: { min, max }, ...q }: Question): Promise<Rows | null> {
    if (!this.over && !this.worker) try {
      const w = (this.worker = new Worker(new URL('./gathered.worker.ts', import.meta.url), { type: 'module' }))
      w.onmessage = ({ data }: MessageEvent<{ n: number; rows?: Rows }>) => this.tell(data.n, data.rows ?? null); w.onerror = () => this.dismiss()
    } catch { this.dismiss() }
    const w = this.worker; if (!w) return Promise.resolve(null)
    const n = this.n++, box: Room = { min: { x: min.x, y: min.y, z: min.z }, max: { x: max.x, y: max.y, z: max.z } }
    return new Promise((done) => { const bell = setTimeout(() => this.dismiss(), PATIENCE * (1 + this.waiting.size)); this.waiting.set(n, (r) => { clearTimeout(bell); done(r) }); w.postMessage({ n, ...q, box }) })
  }
  private tell(n: number, r: Rows | null) { const to = this.waiting.get(n); this.waiting.delete(n); to?.(r) }
  private dismiss() { this.over = true; this.worker?.terminate(); this.worker = null; for (const n of [...this.waiting.keys()]) this.tell(n, null) }
}

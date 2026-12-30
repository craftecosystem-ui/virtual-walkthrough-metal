import * as THREE from 'three'
import { gridSliced as onPage, type Beam, type Grid } from './beams'
import { flat, type Cells } from './cells'

type V3 = [number, number, number]
export interface Question { n: number; beams: readonly Beam[]; min: V3; max: V3; cell?: number; even?: boolean; cells?: Cells }
interface Made { vector: Uint16Array<ArrayBuffer>; colour: Uint8Array<ArrayBuffer>; size: V3; low: V3; per: V3 }
/** What a worker says: that it runs, or that it broke, and then one answer to each question. */
export type Told = { up: true } | { down: string } | { n: number; made?: Made }
type Asked = [beams: readonly Beam[], box: THREE.Box3, cell?: number, even?: boolean, seen?: readonly (readonly number[])[] | null]
/** ms: nobody waits longer for the worker. The page begins then as if there were none, and takes whichever is done first. */
export const PATIENCE = 1500
/** ms: a worker that says nothing for so long is given up. */
const SILENT = 20000

const block = (data: Uint16Array<ArrayBuffer> | Uint8Array<ArrayBuffer>, [X, Y, Z]: V3, type: THREE.TextureDataType) => { const t = new THREE.Data3DTexture(data, X, Y, Z); t.type = type; t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 4; t.needsUpdate = true; return t }

/** Reckons the light of the lamps in a room aside: on the page itself it took a third of every picture while rooms came, some seconds for each. The worker asks beams.ts itself, so there is one reckoning and not two. */
export class Gathering {
  private worker: Worker | null = null
  private over = typeof Worker === 'undefined'
  private waiting = new Map<number, (r: Made | null) => void>()
  private n = 0
  private up = false
  /** Begins the worker, before the first room comes. It is asked only once it has said that it runs: one that stops while it loads does so without a word, and a room stood black for a minute. */
  begin() {
    if (this.over || this.worker) return
    try {
      const w = (this.worker = new Worker(new URL('./gathered.worker.ts', import.meta.url), { type: 'module' }))
      w.onmessage = ({ data }: MessageEvent<Told>) => { if ('up' in data) this.up = true; else if ('down' in data) { console.warn('[metal] the worker of the light', data.down); this.dismiss() } else this.tell(data.n, data.made ?? null) }; w.onerror = w.onmessageerror = () => this.dismiss()
    } catch { this.dismiss() }
  }
  /** The grid of a room, or null where no worker can make it, or not yet. */
  async make(...[beams, box, cell, even, seen]: Asked): Promise<Grid | null> {
    this.begin(); const w = this.up ? this.worker : null; if (!w) return null
    const n = this.n++, q: Question = { n, beams, min: box.min.toArray(), max: box.max.toArray(), cell, even, ...(seen ? { cells: flat(seen) } : {}) }
    const r = await new Promise<Made | null>((done) => { const bell = setTimeout(() => this.dismiss(), SILENT * (1 + this.waiting.size)); this.waiting.set(n, (a) => { clearTimeout(bell); done(a) }); try { w.postMessage(q, q.cells ? [q.cells.to.buffer, q.cells.of.buffer] : []) } catch { this.dismiss() } })
    return r && { vector: block(r.vector, r.size, THREE.HalfFloatType), colour: block(r.colour, r.size, THREE.UnsignedByteType), low: new THREE.Vector3(...r.low), per: new THREE.Vector3(...r.per) }
  }
  private tell(n: number, r: Made | null) { const to = this.waiting.get(n); this.waiting.delete(n); to?.(r) }
  private dismiss() { this.over = true; this.up = false; this.worker?.terminate(); this.worker = null; for (const n of [...this.waiting.keys()]) this.tell(n, null) }
}
const aside = new Gathering()
export const beginAside = () => aside.begin()
/** The grid from the worker, or from the page in short pieces, as beams.ts makes it, where there is no worker or it lets one wait. `over`: nobody wants it any more. */
export async function gridSliced(rest: () => Promise<unknown>, over: () => boolean, seen: () => boolean, ...of: Asked): Promise<Grid | null> { return firstOf(aside, rest, over, seen, ...of) }
export async function firstOf(by: Pick<Gathering, 'make'>, rest: () => Promise<unknown>, over: () => boolean, seen: () => boolean, ...of: Asked): Promise<Grid | null> {
  const kept: { made: Grid | null } = { made: null }, asked = by.make(...of).then((g) => { kept.made = g }), free = (g: Grid) => { g.vector.dispose(); g.colour.dispose() }
  let bell: ReturnType<typeof setTimeout> | undefined; await Promise.race([asked, new Promise((r) => { bell = setTimeout(r, PATIENCE) })]); clearTimeout(bell)
  const own = kept.made ? null : await onPage(rest, () => over() || !!kept.made, seen, ...of), got = kept.made ?? own; if (own && got !== own) free(own)
  if (got && over()) { free(got); return null } return got
}

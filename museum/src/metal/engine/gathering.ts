import * as THREE from 'three'
import { gridSliced as onPage, type Beam, type Grid } from './beams'
import { flat, type Cells } from './cells'

type V3 = [number, number, number]
export interface Question { n: number; beams: readonly Beam[]; min: V3; max: V3; cell?: number; even?: boolean; cells?: Cells }
interface Made { vector: Uint16Array<ArrayBuffer>; colour: Uint8Array<ArrayBuffer>; size: V3; low: V3; per: V3 }
export interface Answer { n: number; made?: Made }
type Asked = [beams: readonly Beam[], box: THREE.Box3, cell?: number, even?: boolean, seen?: readonly (readonly number[])[] | null]
/** A worker that says nothing for so long is given up, ms: the grid is made on the page then, as where there is none. */
const PATIENCE = 60000

const block = (data: Uint16Array<ArrayBuffer> | Uint8Array<ArrayBuffer>, [X, Y, Z]: V3, type: THREE.TextureDataType) => { const t = new THREE.Data3DTexture(data, X, Y, Z); t.type = type; t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 4; t.needsUpdate = true; return t }

/** Reckons the light of the lamps in a room aside: on the page itself it took a third of every picture while rooms came, some seconds for each. The worker asks beams.ts itself, so there is one reckoning and not two. */
export class Gathering {
  private worker: Worker | null = null
  private over = typeof Worker === 'undefined'
  private waiting = new Map<number, (r: Made | null) => void>()
  private n = 0
  /** The grid of a room, or null where no worker can make it. */
  async make(...[beams, box, cell, even, seen]: Asked): Promise<Grid | null> {
    if (!this.over && !this.worker) try {
      const w = (this.worker = new Worker(new URL('./gathered.worker.ts', import.meta.url), { type: 'module' }))
      w.onmessage = ({ data }: MessageEvent<Answer>) => this.tell(data.n, data.made ?? null); w.onerror = () => this.dismiss()
    } catch { this.dismiss() }
    const w = this.worker; if (!w) return null
    const n = this.n++, q: Question = { n, beams, min: box.min.toArray(), max: box.max.toArray(), cell, even, ...(seen ? { cells: flat(seen) } : {}) }
    const r = await new Promise<Made | null>((done) => { const bell = setTimeout(() => this.dismiss(), PATIENCE * (1 + this.waiting.size)); this.waiting.set(n, (a) => { clearTimeout(bell); done(a) }); w.postMessage(q, q.cells ? [q.cells.to.buffer, q.cells.of.buffer] : []) })
    return r && { vector: block(r.vector, r.size, THREE.HalfFloatType), colour: block(r.colour, r.size, THREE.UnsignedByteType), low: new THREE.Vector3(...r.low), per: new THREE.Vector3(...r.per) }
  }
  private tell(n: number, r: Made | null) { const to = this.waiting.get(n); this.waiting.delete(n); to?.(r) }
  private dismiss() { this.over = true; this.worker?.terminate(); this.worker = null; for (const n of [...this.waiting.keys()]) this.tell(n, null) }
}
const aside = new Gathering()
/** The grid from the worker; where there is none it is made on the page in short pieces, as beams.ts does it. `over`: nobody wants it any more. */
export async function gridSliced(rest: () => Promise<unknown>, over: () => boolean, seen: () => boolean, ...of: Asked): Promise<Grid | null> {
  const made = await aside.make(...of); if (!made) return over() ? null : onPage(rest, over, seen, ...of)
  if (!over()) return made; made.vector.dispose(); made.colour.dispose(); return null
}

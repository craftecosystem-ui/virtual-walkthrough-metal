import * as THREE from 'three'

/** The points of a skin where it lies in its room, three numbers each. */
export interface Lies { at: Float32Array }
/** Where a room stands: its frame, from the world into the room. */
export interface Frame { value: THREE.Matrix4 }

/** The square of the way from an eye to the nearest of many points; 1e9 where there is none. */
export function nearest(at: Float32Array, x: number, y: number, z: number): number { let best = 1e9; for (let i = 0; i < at.length; i += 3) { const a = at[i] - x, b = at[i + 1] - y, c = at[i + 2] - z, d = a * a + b * b + c * c; if (d < best) best = d } return best }

/** Farther than this from where it was reckoned, a way is reckoned anew. */
const FAR = 1

/**
 * How far every skin of the museum is from the eye. How fine its pictures have to be goes by that, and is asked every few pictures. All of it in one picture, half a million points, made that one picture late on a tablet, six times a second.
 * So a share of it is reckoned in each picture. A way that is a few pictures old is taken shorter by what the eye has gone since: never too long, so nothing is ever asked for coarser or later than it was, and whoever stands still gets the very same.
 */
export class Ways {
  private known = new WeakMap<Lies, { x: number; y: number; z: number; d: number[]; stood: number[] }>()
  private list: { q: Lies; frames: readonly Frame[] }[] = []
  private next = 0
  private p = new THREE.Vector3()
  private reckon(q: Lies, frames: readonly Frame[], eye: THREE.Vector3) {
    const d: number[] = [], stood: number[] = []; for (const f of frames) { const { x, y, z } = this.p.copy(eye).applyMatrix4(f.value); d.push(nearest(q.at, x, y, z)); const e = f.value.elements; stood.push(e[12], e[13], e[14]) }
    const w = { x: eye.x, y: eye.y, z: eye.z, d, stood }; this.known.set(q, w); return w
  }
  /** The square of the way to the nearest point of `q` in any of the places `frames` of its room. */
  to(q: Lies, frames: readonly Frame[], eye: THREE.Vector3): number {
    let w = this.known.get(q); const gone = w ? Math.hypot(eye.x - w.x, eye.y - w.y, eye.z - w.z) : Infinity
    if (!w || gone > FAR || w.d.length !== frames.length || frames.some((f, i) => { const e = f.value.elements; return e[12] !== w!.stood[3 * i] || e[13] !== w!.stood[3 * i + 1] || e[14] !== w!.stood[3 * i + 2] })) { w = this.reckon(q, frames, eye); return Math.min(1e9, ...w.d) }
    const best = Math.min(1e9, ...w.d); return gone === 0 || best > 1e8 ? best : Math.max(0, Math.sqrt(best) - gone) ** 2
  }
  /** All that is asked for from now on, in the order in which it is gone round. */
  all(list: { q: Lies; frames: readonly Frame[] }[]) { this.list = list; if (this.next >= list.length) this.next = 0 }
  /** One share of the round, of `of`. */
  step(eye: THREE.Vector3, of: number) {
    let left = this.list.reduce((n, l) => n + l.q.at.length * l.frames.length, 0) / of
    for (let k = 0; k < this.list.length && left > 0; k++) { const { q, frames } = this.list[this.next]; this.next = (this.next + 1) % this.list.length; left -= q.at.length * frames.length; const w = this.known.get(q); if (w && w.x === eye.x && w.y === eye.y && w.z === eye.z) continue; this.reckon(q, frames, eye) }
  }
}

import * as THREE from 'three'

export interface Ring { at: [number, number, number]; axis: [number, number, number]; degrees: number; swing: [number, number]; start: number }
type Course = Pick<Ring, 'degrees' | 'swing' | 'start'>

const SINCE = Date.UTC(2026, 0, 1) / 1000, CATCH_UP = 2.5

export function courseAt(r: Course, seconds: number): number {
  const [low, high] = r.swing, mid = (low + high) / 2, half = (high - low) / 2; if (!(half > 0) || !(r.degrees > 0)) return r.start
  const first = Math.asin(Math.max(-1, Math.min(1, (r.start - mid) / half))), turn = 2 * Math.PI; return mid + half * Math.sin(first + (((r.degrees / half) * (seconds - SINCE)) % turn))
}

/** The hour does not change the course: the light of every hour was baked with the rings where they stand in the evening. */
export class Swing {
  at: number | null = null
  private off = 0
  private held = false
  constructor(readonly ring: Course) {}
  step(seconds: number, dt: number, still: boolean): number {
    const goal = courseAt(this.ring, seconds)
    if (this.at === null) { this.held = still; return (this.at = goal) }
    if (still) { this.held = true; this.off = 0; return this.at }
    if (this.held) { this.off = this.at - goal; this.held = false }
    if (this.off) { const by = Math.min(Math.abs(this.off) * (1 - Math.exp(-dt * 0.6)), CATCH_UP * dt); this.off -= Math.sign(this.off) * by; if (Math.abs(this.off) < 1e-3) this.off = 0 }
    return (this.at = goal + this.off)
  }
}

const swings = new WeakMap<Ring, Swing>()
/** One ring has one course, whichever of its forms is drawn: the light one and the true one that takes its place stand at the same angle, also for whoever has asked for no movement. */
export const swingOf = (ring: Ring) => { let s = swings.get(ring); if (!s) swings.set(ring, (s = new Swing(ring))); return s }

/** Points all along a ring. A visitor stands inside the box around a ring, so its box cannot tell how far away it is. */
export function alongOf(meshes: readonly THREE.Object3D[], into: THREE.Matrix4, most = 384): Float32Array {
  const all = meshes.filter((o): o is THREE.Mesh => !!(o as THREE.Mesh).isMesh), count = all.reduce((n, m) => n + m.geometry.getAttribute('position').count, 0), step = Math.max(1, Math.floor(count / most)), out: number[] = [], v = new THREE.Vector3(), way = new THREE.Matrix4()
  for (const m of all) { const at = m.geometry.getAttribute('position'); way.multiplyMatrices(into, m.matrixWorld); for (let i = 0; i < at.count; i += step) { v.fromBufferAttribute(at, i).applyMatrix4(way); out.push(v.x, v.y, v.z) } }
  return Float32Array.from(out)
}
export function nearestOf(along: Float32Array, p: { x: number; y: number; z: number }): number {
  let d = Infinity; for (let i = 0; i < along.length; i += 3) d = Math.min(d, (along[i] - p.x) ** 2 + (along[i + 1] - p.y) ** 2 + (along[i + 2] - p.z) ** 2); return Math.sqrt(d)
}

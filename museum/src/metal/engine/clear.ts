import * as THREE from 'three'

/** A work as a ray meets it: its box as the file has it, and the way back into that file. */
export interface Solid { inv: THREE.Matrix4; box: THREE.Box3 }
/** A stand, a post or a piece of furniture. */
export interface Round { x: number; z: number; r: number; y0: number; y1: number }
const V = THREE.Vector3, ray = new THREE.Ray(), hit = new V(), d = new V()

/** How far along a ray a work is met, metres; Infinity where it goes past. An eye within it meets it at once. */
export function meets(s: Solid, o: THREE.Vector3, to: THREE.Vector3): number {
  ray.origin.copy(o); ray.direction.copy(to).normalize(); ray.applyMatrix4(s.inv); if (s.box.containsPoint(ray.origin)) return 0
  return ray.intersectBox(s.box, hit) ? hit.applyMatrix4(back.copy(s.inv).invert()).distanceTo(o) : Infinity
}
const back = new THREE.Matrix4()
/** Points all over a work, from its corners about its middle inwards. */
export const spread = (mid: THREE.Vector3, corners: readonly THREE.Vector3[]) => corners.flatMap((p) => [0.25, 0.55, 0.85].map((f) => mid.clone().addScaledVector(p, f)))
/** Of so many looks at a work this share may be lost before what stands there counts as in the way: a corner that is only grazed, one look of the 24 at a box, does not. At a tenth an anvil hid the feet of a steam hammer. */
export const GRAZED = 0.06
/** What stands between the eye and a work: whatever takes two of the 24 looks at it, or has the eye in it. */
export function inTheWay<T>(eye: THREE.Vector3, points: readonly THREE.Vector3[], all: readonly { of: T; solid: Solid }[]): T[] {
  return all.filter(({ solid }) => { let n = 0; for (const p of points) { const t = meets(solid, eye, d.subVectors(p, eye)); if (t === 0) return true; if (t < eye.distanceTo(p) - 0.01) n++ } return n > points.length * GRAZED }).map((q) => q.of)
}
/** Whether a post stands on the straight line between two points. */
export function crosses(q: Round, a: THREE.Vector3, b: THREE.Vector3): boolean {
  const x = b.x - a.x, z = b.z - a.z, ox = a.x - q.x, oz = a.z - q.z, A = x * x + z * z, B = ox * x + oz * z, D = B * B - A * (ox * ox + oz * oz - q.r * q.r); if (A < 1e-9 || D <= 0) return false
  const s = Math.sqrt(D), t0 = Math.max(0, (-B - s) / A), t1 = Math.min(1, (-B + s) / A); if (t0 >= t1) return false
  const y0 = a.y + (b.y - a.y) * t0, y1 = a.y + (b.y - a.y) * t1; return Math.min(y0, y1) < q.y1 && Math.max(y0, y1) > q.y0
}

/** Places for the eye before an opened work: straight before it first, then farther and farther to either side, degrees; what is very long is seen whole only from its end. */
export const SIDES = [0, 20, -20, 40, -40, 60, -60, 75, -75, 90, -90]
export interface Place { yaw: number; dist: number }
/** From where a work is seen best. `ask` says of one place how much is lost there, from 0 (nothing) to 1: what a wall keeps out of the picture and what things that stand fast hide. Where next to nothing is lost straight before the work the eye stays there, exactly as asked for; a side has to be clearly better. */
export function best(places: readonly Place[], ask: (p: Place) => number): Place {
  const [first, ...more] = places, own = ask(first); if (own <= 0.08) return first
  let out = first, least = own - 0.1; for (const p of more) { const k = ask(p) + Math.abs(p.yaw - first.yaw) * 0.1; if (k < least) { least = k; out = p } } return out
}

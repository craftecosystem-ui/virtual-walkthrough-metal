import * as THREE from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { gather, sparksOf, type Beam } from '../../src/metal/engine/beams.ts'
import type { Sheet, Surface } from './calm.mjs'

type V3 = [number, number, number]
export type Clear = (from: V3, to: V3) => boolean
/** Whether anything of a room stands between two points. What lies within `end` metres of the second does not count: a lamp sits in its own holder. */
export function clearIn(solid: readonly Sheet[], without: readonly string[], end = 0.12): Clear {
  const l = solid.filter((s) => !without.includes(s.skin)), at = new Float32Array(l.reduce((n, s) => n + s.index.length * 3, 0)); let o = 0
  for (const s of l) for (let i = 0; i < s.index.length; i++) for (let k = 0; k < 3; k++) at[o++] = s.at[s.index[i] * 3 + k]
  if (!o) return () => true
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(at, 3)); const tree = new MeshBVH(g), ray = new THREE.Ray()
  return (from, to) => { ray.origin.set(...from); ray.direction.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]); const far = ray.direction.length() - end; if (far <= 0.02) return true; ray.direction.normalize(); return !tree.raycastFirst(ray, THREE.DoubleSide, 0.015, far) }
}
/** Which part of the lamps' light arrives at each point of the light picture, from 0 to 1, and how much that is. Lamps that give a point less than a fiftieth of it are left out. */
export function arriving(s: Surface, skins: readonly string[], beams: readonly Beam[], clear: Clear): { share: Float32Array; light: Float32Array } {
  const lamps = sparksOf(beams).map((l) => [l]), n = s.own.length, share = new Float32Array(n).fill(1), light = new Float32Array(n), on = s.names.map((k) => skins.includes(k)), e = new Float64Array(lamps.length)
  for (let j = 0; j < n; j++) { if (!s.own[j] || !on[s.skin[j]]) continue
    const f: V3 = [s.face[j * 3], s.face[j * 3 + 1], s.face[j * 3 + 2]], p: V3 = [s.at[j * 3] + f[0] * 0.01, s.at[j * 3 + 1] + f[1] * 0.01, s.at[j * 3 + 2] + f[2] * 0.01]; let all = 0
    for (let i = 0; i < lamps.length; i++) { const g = gather(lamps[i], ...p); e[i] = Math.max(0, g.v[0] * f[0] + g.v[1] * f[1] + g.v[2] * f[2]) / Math.PI; all += e[i] }
    if (!all) continue; let told = 0, seen = 0; for (let i = 0; i < lamps.length; i++) if (e[i] > all / 50) { told += e[i]; if (clear(p, lamps[i][0].p)) seen += e[i] }
    share[j] = told ? seen / told : 1; light[j] = seen
  }
  return { share, light }
}
/** How much of every wide lamp a point of the floor sees, on a square round the middle of the floor: `of` lamps, `n` × `n` points each, 255 where nothing stands in the way. */
export function panesSeen(lamps: readonly Beam[], [x, z, r]: readonly [number, number, number], y: number, clear: Clear, n = 128, parts = 8): Uint8Array {
  const o = new Uint8Array(n * n * lamps.length)
  lamps.forEach((b, k) => { const d = new THREE.Vector3(...b.to).sub(new THREE.Vector3(...b.at)).normalize(), u = b.axis ? new THREE.Vector3(...b.axis).normalize() : new THREE.Vector3().crossVectors(Math.abs(d.y) > 0.99 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), d).normalize()
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const p: V3 = [x + ((i + 0.5) / n * 2 - 1) * r, y + 0.01, z + ((j + 0.5) / n * 2 - 1) * r]; let s = 0; for (let q = 0; q < parts; q++) { const t = ((q + 0.5) / parts - 0.5) * b.size![0]; if (clear(p, [b.at[0] + u.x * t, b.at[1] + u.y * t, b.at[2] + u.z * t])) s++ } o[(k * n + j) * n + i] = Math.round((255 * s) / parts) }
  })
  return o
}

import * as THREE from 'three'
import { MeshBVH } from 'three-mesh-bvh'

/** The triangles of a drawn room that come within `reach` of a point, picked out of all of them once, so that the few that matter can be asked at every picture. */
export function pick(meshes: Iterable<THREE.Mesh>, at: THREE.Vector3, reach: number): number[] {
  const out: number[] = [], box = new THREE.Box3(), back = new THREE.Matrix4(), v = new THREE.Vector3()
  for (const m of meshes) {
    const p = m.geometry.attributes.position as THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined; if (!p) continue
    const own = p as THREE.InterleavedBufferAttribute, woven = !!own.isInterleavedBufferAttribute, a = p.array, wide = woven ? own.data.stride : 3, from = woven ? own.offset : 0, one = p.normalized ? THREE.MathUtils.denormalize(1, a as Float32Array) : 1, index = m.geometry.index?.array, n = index ? index.length : p.count
    m.updateWorldMatrix(true, false); box.setFromCenterAndSize(at, v.setScalar(reach * 2)).applyMatrix4(back.copy(m.matrixWorld).invert()); const x0 = box.min.x / one, x1 = box.max.x / one, y0 = box.min.y / one, y1 = box.max.y / one, z0 = box.min.z / one, z1 = box.max.z / one
    for (let k = 0; k + 2 < n; k += 3) {
      const i = (index ? index[k] : k) * wide + from, j = (index ? index[k + 1] : k + 1) * wide + from, l = (index ? index[k + 2] : k + 2) * wide + from
      if ((a[i] < x0 && a[j] < x0 && a[l] < x0) || (a[i] > x1 && a[j] > x1 && a[l] > x1) || (a[i + 1] < y0 && a[j + 1] < y0 && a[l + 1] < y0) || (a[i + 1] > y1 && a[j + 1] > y1 && a[l + 1] > y1) || (a[i + 2] < z0 && a[j + 2] < z0 && a[l + 2] < z0) || (a[i + 2] > z1 && a[j + 2] > z1 && a[l + 2] > z1)) continue
      for (const q of [i, j, l]) { v.set(a[q] * one, a[q + 1] * one, a[q + 2] * one).applyMatrix4(m.matrixWorld); out.push(v.x, v.y, v.z) }
    }
  }
  return out
}
/** The same as something that can be asked how near it is. */
export function shapeOf(places: number[]): MeshBVH | null { if (!places.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(places, 3)); return new MeshBVH(g) }

import * as THREE from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { type Beam, sparksOf } from '../../src/metal/engine/beams.ts'

/** Triangles of a room, nine numbers each. */
export type Walls = Float32Array
const FEW = 8, STEP = 0.2, OFF = 0.02, NEAR = 0.35
/** Whether anything in a cell of the lamps' grid sees a lamp: asked from points on the surfaces that lie in the cell, to the middle and the ends of the lamp. A cell without a surface sees every lamp, since a visitor or a work may stand there. */
export function sees(walls: Walls, beams: readonly Beam[], low: THREE.Vector3, size: THREE.Vector3, cells: readonly number[]) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(walls, 3)); const tree = new MeshBVH(g), ray = new THREE.Ray()
  const [X, Y, Z] = cells, points = new Map<number, number[]>(), count = new Map<number, number>(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), p = new THREE.Vector3(); let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, src = walls.slice()
  for (let i = 0; i < src.length; i += 9) {
    a.fromArray(src, i); b.fromArray(src, i + 3).sub(a); c.fromArray(src, i + 6).sub(a); n.crossVectors(b, c); const l = n.length(); if (l < 1e-9) continue; n.divideScalar(l)
    for (let k = 0, m = Math.max(1, Math.ceil(l / 2 / STEP ** 2)); k < m; k++) {
      let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v } p.copy(a).addScaledVector(b, u).addScaledVector(c, v)
      const q = [Math.floor(((p.x - low.x) / size.x) * X), Math.floor(((p.y - low.y) / size.y) * Y), Math.floor(((p.z - low.z) / size.z) * Z)]; if (q[0] < 0 || q[1] < 0 || q[2] < 0 || q[0] >= X || q[1] >= Y || q[2] >= Z) continue
      const cell = (q[2] * Y + q[1]) * X + q[0], had = (count.get(cell) ?? 0) + 1; count.set(cell, had); let list = points.get(cell); if (!list) points.set(cell, (list = []))
      const at = had <= FEW ? had - 1 : Math.floor(rnd() * had); if (at < FEW) list.splice(at * 6, 6, p.x, p.y, p.z, n.x, n.y, n.z)
    }
  }
  const lamps = beams.map((q) => { const s = sparksOf([q]); return { spot: s[0].spot, d: new THREE.Vector3(...s[0].d), cut: s[0].spot ? s[0].outer : 0, at: (s.length > 1 ? [s[0], s[Math.floor(s.length / 2)], s[s.length - 1]] : [s[0]]).map((x) => new THREE.Vector3(...x.p)) } }); let rays = 0
  const seen = (lamp: number, cell: number) => {
    const list = points.get(cell); if (!list) return true; const L = lamps[lamp]
    for (let i = 0; i < list.length; i += 6) for (const at of L.at) {
      n.fromArray(list, i + 3); ray.origin.fromArray(list, i); ray.direction.copy(at).sub(ray.origin); const far = ray.direction.length(); if (far < NEAR) return true; ray.direction.divideScalar(far); if (-ray.direction.dot(L.d) <= L.cut) continue
      ray.origin.addScaledVector(n, ray.direction.dot(n) < 0 ? -OFF : OFF); rays++; const hit = tree.raycastFirst(ray, THREE.DoubleSide); if (!hit || hit.distance > far - NEAR) return true
    }
    return false
  }
  return { seen, told: () => ({ rays, cells: points.size }) }
}

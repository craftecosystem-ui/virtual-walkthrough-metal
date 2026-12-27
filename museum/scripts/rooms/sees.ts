import * as THREE from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { type Beam, sparksOf } from '../../src/metal/engine/beams.ts'

/** Triangles of a room, nine numbers each. */
export type Walls = Float32Array
const FEW = 16, AIR = 32, STEP = 0.15, OFF = 0.02, NEAR = 0.35
/** Whether anything in a cell of the lamps' grid sees a lamp: asked from points on the surfaces that lie in the cell, more of them where there is more surface, to the middle and the ends of the lamp. `faces`: whether any surface there is turned to it and lies in its cone, even if something stands between; every triangle is cut at the walls of the cells, so that a cell knows the narrowest strip that reaches into it. In a cell without a surface, where a visitor or a work may stand, points in the air ask. */
export function sees(walls: Walls, beams: readonly Beam[], low: THREE.Vector3, size: THREE.Vector3, cells: readonly number[]) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(walls, 3)); const tree = new MeshBVH(g), ray = new THREE.Ray()
  const [X, Y, Z] = cells, points = new Map<number, number[][]>(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), p = new THREE.Vector3(); let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, src = walls.slice()
  const cut = (l: number[], k: number, at: number, side: number) => { const o: number[] = []; for (let i = 0; i < l.length; i += 3) { const j = (i + 3) % l.length, e = (l[i + k] - at) * side, f = (l[j + k] - at) * side; if (e >= 0) o.push(l[i], l[i + 1], l[i + 2]); if (e >= 0 !== f >= 0) { const t = e / (e - f); for (let q = 0; q < 3; q++) o.push(l[i + q] + (l[j + q] - l[i + q]) * t) } } return o }
  const from = low.toArray(), step = size.toArray().map((v, k) => v / cells[k])
  for (let i = 0; i < src.length; i += 9) {
    a.fromArray(src, i); n.crossVectors(b.fromArray(src, i + 3).sub(a), c.fromArray(src, i + 6).sub(a)); if (n.length() < 1e-9) continue; n.normalize()
    const [lo, hi] = [Math.min, Math.max].map((f) => [0, 1, 2].map((k) => Math.min(cells[k] - 1, Math.max(0, Math.floor((f(src[i + k], src[i + 3 + k], src[i + 6 + k]) - from[k]) / step[k])))))
    for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) {
      let l = [...src.subarray(i, i + 9)]; [x, y, z].forEach((v, k) => { if (lo[k] === hi[k]) return; l = cut(l, k, from[k] + v * step[k], 1); if (l.length) l = cut(l, k, from[k] + (v + 1) * step[k], -1) })
      const cell = (z * Y + y) * X + x; let list = points.get(cell); a.fromArray(l)
      for (let q = 3; q + 5 < l.length; q += 3) { b.fromArray(l, q).sub(a); c.fromArray(l, q + 3).sub(a); const area = p.crossVectors(b, c).length() / 2; if (area < 1e-7) continue; if (!list) points.set(cell, (list = [])); for (let r = 0, m = Math.max(1, Math.ceil(area / STEP ** 2)); r < m; r++) { let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v } p.copy(a).addScaledVector(b, u).addScaledVector(c, v); list.push([p.x, p.y, p.z, n.x, n.y, n.z, Math.log(rnd()) * (m / area)]) } }
    }
  }
  for (const l of points.values()) l.sort((e, f) => f[6] - e[6])
  const lamps = beams.map((q) => { const s = sparksOf([q]); return { spot: s[0].spot, d: new THREE.Vector3(...s[0].d), cut: s[0].spot ? s[0].outer : 0, rim: s[0].spot ? s[0].outer : s[0].gain > 0 ? 1 / Math.hypot(1, s[0].tan) : 0, at: (s.length > 1 ? [s[0], s[Math.floor(s.length / 2)], s[s.length - 1]] : [s[0]]).map((x) => new THREE.Vector3(...x.p)) } }); let rays = 0
  const seen = (lamp: number, cell: number, faces = false) => {
    let list = points.get(cell); if (!list) { const x = cell % X, y = Math.floor(cell / X) % Y, z = Math.floor(cell / X / Y); points.set(cell, (list = Array.from({ length: AIR }, () => [low.x + ((x + rnd()) / X) * size.x, low.y + ((y + rnd()) / Y) * size.y, low.z + ((z + rnd()) / Z) * size.z, 0, 0, 0]))) } const L = lamps[lamp]
    for (let i = 0, m = faces ? list.length : Math.min(list.length, FEW); i < m; i++) for (const at of L.at) {
      n.fromArray(list[i], 3); ray.origin.fromArray(list[i]); ray.direction.copy(at).sub(ray.origin); const far = ray.direction.length(); if (far < NEAR) return true; ray.direction.divideScalar(far); if (-ray.direction.dot(L.d) <= (faces ? L.rim : L.cut)) continue; if (n.lengthSq()) { if (n.dot(ray.direction) <= 0) continue; if (faces) return true }
      ray.origin.addScaledVector(n, OFF); rays++; const hit = tree.raycastFirst(ray, THREE.DoubleSide); if (!hit || hit.distance > far - NEAR) return true
    }
    return false
  }
  return { seen, told: () => ({ rays, cells: points.size }) }
}

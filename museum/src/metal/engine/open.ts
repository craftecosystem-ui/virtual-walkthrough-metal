import * as THREE from 'three'
import { MeshBVH } from 'three-mesh-bvh'

const trees = new WeakMap<THREE.BufferGeometry, MeshBVH>(), local = new THREE.Ray(), back = new THREE.Matrix4(), ball = new THREE.Sphere(), at = new THREE.Vector3()
/** Every mesh of what is given. */
export const meshesOf = (of: Iterable<THREE.Object3D>) => { const l: THREE.Mesh[] = []; for (const o of of) o.traverse((n) => { if ((n as THREE.Mesh).isMesh) l.push(n as THREE.Mesh) }); return l }
/** How far off the first of these meshes is met by a ray, or Infinity from `far` on. A mesh is sorted once, when a ray first comes near it, and its own index is left as it is. */
export function firstOf(meshes: Iterable<THREE.Mesh>, ray: THREE.Ray, far = Infinity): number {
  let best = far
  for (const m of meshes) {
    const g = m.geometry; if (!g.attributes.position) continue; if (!g.boundingSphere) g.computeBoundingSphere()
    ball.copy(g.boundingSphere!).applyMatrix4(m.matrixWorld); if (!ray.intersectsSphere(ball) || ball.distanceToPoint(ray.origin) > best) continue
    let t = trees.get(g); if (!t) trees.set(g, (t = new MeshBVH(g, { indirect: true })))
    const h = t.raycastFirst(local.copy(ray).applyMatrix4(back.copy(m.matrixWorld).invert()), THREE.DoubleSide); if (h) best = Math.min(best, at.copy(h.point).applyMatrix4(m.matrixWorld).distanceTo(ray.origin))
  }
  return best < far ? best : Infinity
}
/** Whether none of these meshes stands on a ray before `far`. The rough body of the museum closes some mouths that are drawn open: only there this is asked. */
export const clearedBy = (meshes: Iterable<THREE.Mesh>, ray: THREE.Ray, far: number) => firstOf(meshes, ray, far) === Infinity

const side = new THREE.Vector3(), up = new THREE.Vector3(), beside = new THREE.Ray()
/** The same for a thing in its light form, which is a hair thinner here and there than the one that is drawn near by: a ray that passes it by no more than `hair` meets it too. */
export function nearlyOf(meshes: THREE.Mesh[], ray: THREE.Ray, hair: number): number {
  const t = firstOf(meshes, ray); if (t < Infinity) return t
  side.set(-ray.direction.z, 0, ray.direction.x); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize(); up.crossVectors(side, ray.direction); let best = Infinity
  for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { beside.origin.copy(ray.origin).addScaledVector(side, a * hair).addScaledVector(up, b * hair); beside.direction.copy(ray.direction); best = Math.min(best, firstOf(meshes, beside)) }
  return best
}

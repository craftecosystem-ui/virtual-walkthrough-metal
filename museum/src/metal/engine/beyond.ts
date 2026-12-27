import * as THREE from 'three'

/** A lamplit hall behind each door of the core, for as long as the rooms that a visitor sees through it do not stand there: from the open air nobody looks through the post into the sky. `level`: how far above or below the ground an eye may be that can look into the core only through these doors. */
export const BEYOND = { wide: 2.5, high: 4.6, from: 25.7, to: 17.5, sides: [1, -1] as const, wall: 'outside-core', floor: 'outside-deck', until: ['mouth-south', 'mouth-north', 'round'], level: 4 }
type V3 = [number, number, number]
export interface Panel { skin: string; position: number[]; normal: number[]; uv: number[]; index: number[]; like: V3 }
export function panels(): Panel[] {
  const { wide: w, high: h, from, to, sides, wall, floor } = BEYOND, out: Panel[] = []
  for (const s of sides) {
    const quad = (skin: string, like: V3, c: V3[], n: V3) => {
      const e = c.map((p) => [p[0] * s, p[1], p[2] * s]), u = [0, 1, 2].map((k) => c[1][k] - c[0][k]), v = [0, 1, 2].map((k) => c[3][k] - c[0][k]), a = Math.hypot(...u), b = Math.hypot(...v)
      out.push({ skin, like: [like[0] * s, like[1], like[2] * s], position: e.flat(), normal: e.flatMap(() => [n[0] * s, n[1], n[2] * s]), uv: [0, 0, a, 0, a, b, 0, b], index: [0, 1, 2, 0, 2, 3] })
    }
    quad(wall, [3.2, 2.2, 25.7], [[-w, -0.01, to], [w, -0.01, to], [w, h, to], [-w, h, to]], [0, 0, 1])
    quad(wall, [4.6, 5.5, 25.5], [[-w, -0.01, from], [-w, -0.01, to], [-w, h, to], [-w, h, from]], [1, 0, 0])
    quad(wall, [-4.6, 5.5, 25.5], [[w, -0.01, to], [w, -0.01, from], [w, h, from], [w, h, to]], [-1, 0, 0])
    quad(wall, [6, 9, 25.2], [[-w, h, to], [w, h, to], [w, h, from], [-w, h, from]], [0, -1, 0])
    quad(floor, [0, 0, 29], [[-w, -0.01, from], [w, -0.01, from], [w, -0.01, to], [-w, -0.01, to]], [0, 1, 0])
  }
  return out
}
/** The middle of the lit face nearest to a point: from there a panel has its light. */
export const lightNear = (meshes: readonly THREE.Mesh[], at: V3, face: V3): [number, number] | null => faceNear(meshes, at, face)?.light ?? null
/** Hands on every triangle of the shapes where it stands. The three corners are used again for the next one. */
export const triangles = (meshes: readonly THREE.Mesh[]) => (take: (a: V3, b: V3, c: V3) => void) => {
  const v = new THREE.Vector3(), p: [V3, V3, V3] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
  for (const m of meshes) {
    const a = m.geometry.getAttribute('position'), ix = m.geometry.getIndex()
    for (let i = 0, count = ix ? ix.count : a.count; i < count; i += 3) { for (let j = 0; j < 3; j++) { v.fromBufferAttribute(a, ix ? ix.getX(i + j) : i + j).applyMatrix4(m.matrixWorld); p[j][0] = v.x; p[j][1] = v.y; p[j][2] = v.z } take(...p) }
  }
}
/** The same, and the mesh it belongs to. */
export function faceNear(meshes: readonly THREE.Mesh[], at: V3, face: V3): { mesh: THREE.Mesh; light: [number, number] } | null {
  let best = Infinity, got: { mesh: THREE.Mesh; light: [number, number] } | null = null; const p = [0, 1, 2].map(() => new THREE.Vector3()), n = new THREE.Vector3(), e = new THREE.Vector3(), want = new THREE.Vector3(...face), to = new THREE.Vector3(...at), mid = new THREE.Vector3()
  for (const m of meshes) {
    const a = m.geometry.getAttribute('position'), l = m.geometry.getAttribute('uv1'), ix = m.geometry.getIndex(); if (!l) continue
    for (let i = 0, count = ix ? ix.count : a.count; i < count; i += 3) {
      const k = [0, 1, 2].map((j) => (ix ? ix.getX(i + j) : i + j)); k.forEach((q, j) => p[j].fromBufferAttribute(a, q).applyMatrix4(m.matrixWorld)); mid.copy(p[0]).add(p[1]).add(p[2]).divideScalar(3)
      const d = mid.distanceToSquared(to); if (d >= best) continue; n.subVectors(p[1], p[0]).cross(e.subVectors(p[2], p[0])); if (n.lengthSq() < 1e-6 || n.normalize().dot(want) < 0.6) continue
      best = d; got = { mesh: m, light: [(l.getX(k[0]) + l.getX(k[1]) + l.getX(k[2])) / 3, (l.getY(k[0]) + l.getY(k[1]) + l.getY(k[2])) / 3] }
    }
  }
  return got
}

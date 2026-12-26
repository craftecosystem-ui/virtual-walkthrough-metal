import * as THREE from 'three'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

type Row = [error: number, faces: number, from: number, bytes: number]
export interface Steps { head: Partial<Record<'near' | 'full', [corners: number, faces: number, ...lists: Row[]][]>>; data: Uint8Array }

export function unpackSteps(b: ArrayBuffer): Steps {
  const n = new DataView(b).getUint32(0, true)
  return { head: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), data: new Uint8Array(b, 4 + n) }
}
export function thinned(m: THREE.Mesh, { head, data }: Steps, lod: 'near' | 'full') {
  const g = m.geometry, corners = g.getAttribute('position').count, faces = (g.index?.count ?? 0) / 3, part = head[lod]?.find((p) => p[0] === corners && p[1] === faces); if (!part) return false
  if (!g.boundingBox) g.computeBoundingBox(); if (!g.boundingSphere) g.computeBoundingSphere()
  m.userData.steps = [[0, g], ...(part.slice(2) as Row[]).map(([err, count, from, bytes]) => { const ix = new Uint8Array(count * 12), x = new THREE.BufferGeometry(); MeshoptDecoder.decodeGltfBuffer(ix, count * 3, 4, data.subarray(from, from + bytes), 'TRIANGLES'); for (const [k, a] of Object.entries(g.attributes)) x.setAttribute(k, a); x.setIndex(new THREE.BufferAttribute(new Uint32Array(ix.buffer), 1)); x.boundingBox = g.boundingBox; x.boundingSphere = g.boundingSphere; return [err, x] })]
  return true
}

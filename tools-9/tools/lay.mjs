import * as THREE from 'three'
import { Logger, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dequantize } from '@gltf-transform/functions'
import { MeshoptDecoder } from 'meshoptimizer'
import { MeshBVH } from 'three-mesh-bvh'
import draco3d from 'draco3d'
import { openSource } from './lib/source.mjs'

export const move = (info) => { const T = info?.getExtension('KHR_texture_transform'); if (!T) return null; const c = Math.cos(T.getRotation()), s = Math.sin(T.getRotation()), [a, b] = T.getScale(), [x, y] = T.getOffset(); return { set: T.getTexCoord(), at: (u, v) => [c * u * a + s * v * b + x, -s * u * a + c * v * b + y] } }

await MeshoptDecoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'draco3d.decoder': await draco3d.createDecoderModule() })
export const surface = async (file, turn = [], factor = 1) => {
  const doc = await openSource(io, file); doc.setLogger(new Logger(Logger.Verbosity.ERROR)); await doc.transform(dequantize())
  const rot = new THREE.Matrix4(), v = new THREE.Vector3(), e = [], P = [], I = [], U = [], parts = []; let n = 0, t = 0
  for (const [a, q] of turn) rot.premultiply(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(+(a === 'x'), +(a === 'y'), +(a === 'z')), (q * Math.PI) / 180))
  rot.premultiply(new THREE.Matrix4().makeScale(factor, factor, factor))
  for (const nd of doc.getRoot().listNodes()) if (nd.getMesh()) for (const p of nd.getMesh().listPrimitives()) {
    if (p.getMode() !== 4) continue
    const T = rot.clone().multiply(new THREE.Matrix4().fromArray(nd.getWorldMatrix())), a = p.getAttribute('POSITION'), c = a.getCount(), o = new Float32Array(c * 3), w = new Float32Array(c * 2), x = p.getIndices()?.getArray(), j = new Uint32Array(x?.length ?? c), m = p.getMaterial(), sg = m?.getExtension('KHR_materials_pbrSpecularGlossiness')
    const info = sg ? sg.getDiffuseTextureInfo() : m?.getBaseColorTexture() ? m.getBaseColorTextureInfo() : m?.getEmissiveTextureInfo(), mv = move(info), uv = p.getAttribute('TEXCOORD_' + (mv?.set ?? info?.getTexCoord() ?? 0)) ?? p.getAttribute('TEXCOORD_0')
    for (let i = 0; i < c; i++) { v.fromArray(a.getElement(i, e)).applyMatrix4(T).toArray(o, i * 3); if (uv) { uv.getElement(i, e); const [a1, b1] = mv ? mv.at(e[0], e[1]) : e; w[i * 2] = a1; w[i * 2 + 1] = b1 } }
    for (let i = 0; i < j.length; i++) j[i] = n + (x ? x[i] : i)
    P.push(o); I.push(j); U.push(w); n += c; t += j.length / 3; parts.push({ end: t, m, sg })
  }
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = new Uint32Array(t * 3); let k = 0
  for (const o of P) { pos.set(o, k); k += o.length } k = 0; for (const o of U) { uv.set(o, k); k += o.length } k = 0; for (const j of I) { idx.set(j, k); k += j.length }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingBox(); g.uvs = uv; g.parts = parts; return g
}
let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
export const spread = (g, count) => {
  const p = g.attributes.position.array, x = g.index.array, sums = new Float64Array(x.length / 3), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), out = new Float32Array(count * 3); let s = 0
  for (let t = 0; t < sums.length; t++) { a.fromArray(p, x[t * 3] * 3); b.fromArray(p, x[t * 3 + 1] * 3).sub(a); c.fromArray(p, x[t * 3 + 2] * 3).sub(a); s += b.cross(c).length(); sums[t] = s }
  let t = 0; for (let i = 0; i < count; i++) { const at = ((i + rnd()) / count) * s; while (t < sums.length - 1 && sums[t] < at) t++; let u = rnd(), w = rnd(); if (u + w > 1) { u = 1 - u; w = 1 - w } for (let q = 0; q < 3; q++) { const A = p[x[t * 3] * 3 + q]; out[i * 3 + q] = A + u * (p[x[t * 3 + 1] * 3 + q] - A) + w * (p[x[t * 3 + 2] * 3 + q] - A) } }
  return out
}

export const lay = (old, web) => {
  const bw = web.boundingBox, bo = old.boundingBox, long = Math.max(...bw.getSize(new THREE.Vector3()).toArray()), shift = bw.getCenter(new THREE.Vector3()).sub(bo.getCenter(new THREE.Vector3())); shift.y = bw.min.y - bo.min.y
  const tw = new MeshBVH(web, { maxLeafTris: 8 }), v = new THREE.Vector3(), hit = {}, few = spread(old, 20000), wp = web.attributes.position.array, wi = web.index.array
  const facing = (f) => { const [A, B, C] = [0, 1, 2].map((k) => new THREE.Vector3().fromArray(wp, wi[f * 3 + k] * 3)); return B.sub(A).cross(C.sub(A)).normalize() }
  for (let r = 0; r < 30; r++) {
    const L = []; for (let i = 0; i < few.length; i += 3) { v.fromArray(few, i).add(shift); const h = tw.closestPointToPoint(v, hit), n = facing(h.faceIndex); if (n.lengthSq() > 0.5) L.push([h.distance, n, n.x * (h.point.x - v.x) + n.y * (h.point.y - v.y) + n.z * (h.point.z - v.z)]) }
    L.sort((x, y) => x[0] - y[0]); L.length = Math.floor(L.length * 0.9); const S = [0, 0, 0, 0, 0, 0], q = new THREE.Vector3()
    for (const [, n, d] of L) { S[0] += n.x * n.x; S[1] += n.x * n.y; S[2] += n.x * n.z; S[3] += n.y * n.y; S[4] += n.y * n.z; S[5] += n.z * n.z; q.addScaledVector(n, d) }
    q.applyMatrix3(new THREE.Matrix3().set(S[0], S[1], S[2], S[1], S[3], S[4], S[2], S[4], S[5]).invert()); shift.add(q); if (q.length() < long * 1e-6) break
  }
  old.translate(shift.x, shift.y, shift.z); return { tw, to: new MeshBVH(old, { maxLeafTris: 8 }), long }
}

import fs from 'node:fs'
import path from 'node:path'
import * as THREE from 'three'
import { Logger, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dequantize } from '@gltf-transform/functions'
import { MeshoptDecoder } from 'meshoptimizer'
import draco3d from 'draco3d'
import sharp from 'sharp'
import { openSource } from './lib/source.mjs'
const S = 420
const FLAT = +(process.env.FLAT || 0)
export async function view(file, turn, out) {
  sharp.concurrency(1); sharp.cache(false); await MeshoptDecoder.ready
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'draco3d.decoder': await draco3d.createDecoderModule() })
  const doc = await openSource(io, file); doc.setLogger(new Logger(Logger.Verbosity.ERROR)); await doc.transform(dequantize())
  const rot = new THREE.Matrix4(); for (const [a, q] of turn ?? []) rot.premultiply(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(+(a === 'x'), +(a === 'y'), +(a === 'z')), (q * Math.PI) / 180))
  const parts = [], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], seen = new Map(), v = new THREE.Vector3(); let tris = 0
  const photo = async (t) => { if (!t) return null; if (!seen.has(t)) { const { data, info } = await sharp(Buffer.from(t.getImage()), { limitInputPixels: false }).resize(1024, 1024, { fit: 'fill' }).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true }); seen.set(t, { d: data, c: info.channels }) } return seen.get(t) }
  for (const n of doc.getRoot().listNodes()) if (n.getMesh()) for (const p of n.getMesh().listPrimitives()) {
    if (p.getMode() !== 4) continue
    const M = rot.clone().multiply(new THREE.Matrix4().fromArray(n.getWorldMatrix())), a = p.getAttribute('POSITION'), P = new Float32Array(a.getCount() * 3), nn = p.getAttribute('NORMAL'), N = nn && new Float32Array(a.getCount() * 3), Q = new THREE.Matrix3().getNormalMatrix(M), e = []
    if (N) for (let i = 0; i < a.getCount(); i++) v.fromArray(nn.getElement(i, e)).applyMatrix3(Q).normalize().toArray(N, i * 3)
    for (let i = 0; i < a.getCount(); i++) { v.fromArray(a.getElement(i, e)).applyMatrix4(M).toArray(P, i * 3); for (let k = 0; k < 3; k++) { if (P[i * 3 + k] < lo[k]) lo[k] = P[i * 3 + k]; if (P[i * 3 + k] > hi[k]) hi[k] = P[i * 3 + k] } }
    const m = p.getMaterial(), sg = m?.getExtension('KHR_materials_pbrSpecularGlossiness'), t = await photo(sg?.getDiffuseTexture() ?? m?.getBaseColorTexture() ?? m?.getEmissiveTexture()), idx = p.getIndices()?.getArray(); tris += (idx?.length ?? a.getCount()) / 3
    parts.push({ P, N, idx, n: idx?.length ?? a.getCount(), t, uv: p.getAttribute('TEXCOORD_0')?.getArray(), f: (sg?.getDiffuseFactor() ?? m?.getBaseColorFactor() ?? [0.7, 0.7, 0.7]).slice(0, 3), col: t ? null : p.getAttribute('COLOR_0'), name: m?.getName() })
  }
  const mid = lo.map((x, k) => (x + hi[k]) / 2), size = lo.map((x, k) => hi[k] - x), scale = (S * 0.92) / Math.hypot(...size), all = []
  for (const [name, r, u, b] of [['front +z', [1, 0, 0], [0, 1, 0], [0, 0, 1]], ['right +x', [0, 0, -1], [0, 1, 0], [1, 0, 0]], ['back -z', [-1, 0, 0], [0, 1, 0], [0, 0, -1]], ['above', [1, 0, 0], [0, 0, -1], [0, 1, 0]]]) {
    const pic = Buffer.alloc(S * S * 3, 70), Z = new Float32Array(S * S).fill(-1e9), dot = (P, i, q) => (P[i] - mid[0]) * q[0] + (P[i + 1] - mid[1]) * q[1] + (P[i + 2] - mid[2]) * q[2]
    for (const g of parts) for (let t = 0; t < g.n; t += 3) {
      const I = [0, 1, 2].map((k) => (g.idx ? g.idx[t + k] : t + k)), X = I.map((i) => S / 2 + dot(g.P, i * 3, r) * scale), Y = I.map((i) => S / 2 - dot(g.P, i * 3, u) * scale), D = I.map((i) => dot(g.P, i * 3, b) * scale), A = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0])
      const e1 = [X[1] - X[0], Y[1] - Y[0], D[1] - D[0]], e2 = [X[2] - X[0], Y[2] - Y[0], D[2] - D[0]], nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0], tone = (x, y, z) => 0.35 + 0.65 * (Math.abs(z) * 0.8 + Math.abs(x) * 0.2 + Math.abs(y) * 0.3) / (Math.hypot(x, y, z) || 1)
      const nd = g.N && I.map((i) => [r, u, b].map((q) => g.N[i * 3] * q[0] + g.N[i * 3 + 1] * q[1] + g.N[i * 3 + 2] * q[2])), flat = tone(nx, ny, nz), W2 = g.t && g.uv && I.map((i) => [g.uv[i * 2], g.uv[i * 2 + 1]])
      let c = g.f.map((q) => 255 * q ** 0.45)
      if (!W2 && g.col) { const e = g.col.getElement(I[0], []); c = e.slice(0, 3).map((q) => 255 * q) }
      const x0 = Math.max(0, Math.floor(Math.min(...X))), x1 = Math.min(S - 1, Math.ceil(Math.max(...X))), y0 = Math.max(0, Math.floor(Math.min(...Y))), y1 = Math.min(S - 1, Math.ceil(Math.max(...Y)))
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5, w0 = A ? ((X[1] - px) * (Y[2] - py) - (X[2] - px) * (Y[1] - py)) / A : 1, w1 = A ? ((X[2] - px) * (Y[0] - py) - (X[0] - px) * (Y[2] - py)) / A : 0, w2 = 1 - w0 - w1
        if (w0 < -0.001 || w1 < -0.001 || w2 < -0.001) continue
        const d = w0 * D[0] + w1 * D[1] + w2 * D[2], k = y * S + x; if (d <= Z[k]) continue
        Z[k] = d; const sh = nd ? tone(...[0, 1, 2].map((q) => w0 * nd[0][q] + w1 * nd[1][q] + w2 * nd[2][q])) : flat
        if (W2) { const U = w0 * W2[0][0] + w1 * W2[1][0] + w2 * W2[2][0], V = w0 * W2[0][1] + w1 * W2[1][1] + w2 * W2[2][1], j = (Math.min(1023, Math.floor((V - Math.floor(V)) * 1024)) * 1024 + Math.min(1023, Math.floor((U - Math.floor(U)) * 1024))) * g.t.c; c = [g.t.d[j], g.t.d[g.t.c > 1 ? j + 1 : j], g.t.d[g.t.c > 2 ? j + 2 : j]] }
        for (let q = 0; q < 3; q++) pic[k * 3 + q] = Math.min(255, c[q] * (FLAT || sh))
      }
    }
    all.push({ name, png: await sharp(pic, { raw: { width: S, height: S, channels: 3 } }).png().toBuffer() })
  }
  const words = `${path.basename(out, '.jpg')}   file box ${size.map((q) => +q.toPrecision(5)).join(' x ')}   ${tris} triangles   ${all.map((a) => a.name).join('  /  ')}`
  await sharp({ create: { width: S * 4, height: S + 24, channels: 3, background: '#101010' } }).composite([{ input: Buffer.from(`<svg width="${S * 4}" height="24"><text x="6" y="17" font-family="Arial" font-size="15" fill="#ffd060">${words}</text></svg>`), left: 0, top: 0 }, ...all.map((a, i) => ({ input: a.png, left: i * S, top: 24 }))]).jpeg({ quality: 85 }).toFile(out)
  return { size, tris, parts: parts.map((p) => p.name), textures: seen.size }
}

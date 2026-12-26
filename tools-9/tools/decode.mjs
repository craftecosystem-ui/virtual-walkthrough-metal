import fs from 'node:fs'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
await MeshoptDecoder.ready
const SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }, N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }, FULL = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }
const READ = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }
export function open(file) {
  const b = fs.readFileSync(file); if (b.toString('latin1', 0, 4) !== 'glTF' || b.readUInt32LE(8) !== b.length) throw Error('not a whole GLB')
  const n = b.readUInt32LE(12), g = JSON.parse(b.toString('utf8', 20, 20 + n)), bin = b.subarray(28 + n), views = new Map(), outside = [...(g.buffers ?? []), ...(g.images ?? [])].filter((x) => x.uri).map((x) => x.uri.slice(0, 60))
  const view = (k) => {
    if (views.has(k)) return views.get(k); const v = g.bufferViews[k], x = v.extensions?.EXT_meshopt_compression; let o
    if (x) { o = new Uint8Array(x.count * x.byteStride); MeshoptDecoder.decodeGltfBuffer(o, x.count, x.byteStride, bin.subarray(x.byteOffset ?? 0, (x.byteOffset ?? 0) + x.byteLength), x.mode, x.filter) } else o = bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength)
    views.set(k, o); return o
  }
  const at = (k, each) => { const a = g.accessors[k], o = view(a.bufferView), c = N[a.type], stride = g.bufferViews[a.bufferView].byteStride ?? g.bufferViews[a.bufferView].extensions?.EXT_meshopt_compression?.byteStride ?? c * SIZE[a.componentType], d = new DataView(o.buffer, o.byteOffset, o.byteLength), f = a.normalized ? FULL[a.componentType] : 1, q = Array(c); for (let i = 0; i < a.count; i++) { for (let j = 0; j < c; j++) q[j] = d[READ[a.componentType]]((a.byteOffset ?? 0) + i * stride + j * SIZE[a.componentType], true) / f; each(q, i) } return a.count }
  const spots = [], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; let triangles = 0
  const small = file.includes('.far.')
  const walk = (k, s, m) => {
    const d = g.nodes[k]; if (d.rotation || d.matrix) throw Error('turned node'); const s2 = s.map((v, a) => v * (d.scale?.[a] ?? 1)), m2 = m.map((v, a) => v + s[a] * (d.translation?.[a] ?? 0))
    if (d.mesh !== undefined) for (const p of g.meshes[d.mesh].primitives) { const count = at(p.attributes.POSITION, (q) => { for (let a = 0; a < 3; a++) { const v = m2[a] + s2[a] * q[a]; if (small) spots.push(v); if (v < lo[a]) lo[a] = v; if (v > hi[a]) hi[a] = v } }); let top = -1; const i = at(p.indices, ([q]) => { if (q > top) top = q }); if (top >= count) throw Error('index past the end'); triangles += i / 3 }
    for (const c of d.children ?? []) walk(c, s2, m2)
  }
  for (const k of g.scenes[g.scene ?? 0].nodes) walk(k, [1, 1, 1], [0, 0, 0])
  let long = 0, flat = [1e9, 0]; if (small) { const wide = (x, y, z) => { let a = 1e9, b = -1e9; for (let i = 0; i < spots.length; i += 3) { const d = x * spots[i] + y * spots[i + 1] + z * spots[i + 2]; if (d < a) a = d; if (d > b) b = d } return b - a }; for (let i = 0; i < 1500; i++) { const y = i / 1500, r = Math.sqrt(1 - y * y), t = i * 2.39996323; long = Math.max(long, wide(r * Math.cos(t), y, r * Math.sin(t))) } for (let d = 0; d < 90; d += 1) { const t = d * Math.PI / 180, a = wide(Math.cos(t), 0, Math.sin(t)), b = wide(-Math.sin(t), 0, Math.cos(t)); if (a * b < flat[0] * flat[1] || !flat[1]) flat = [Math.max(a, b), Math.min(a, b)] } }
  return { long, flat, lo, hi, triangles, outside, needs: g.extensionsRequired ?? [], images: (g.images ?? []).map((x) => ({ type: x.mimeType, offset: 28 + n + (g.bufferViews[x.bufferView].byteOffset ?? 0), length: g.bufferViews[x.bufferView].byteLength })), words: b.toString('utf8', 20, 20 + n) }
}
if (/decode\.mjs$/.test(process.argv[1]) && process.argv[2]) { const r = {}; for (const f of process.argv.slice(3)) { try { r[f] = open(f) } catch (e) { r[f] = { error: String(e) } } } fs.writeFileSync(process.argv[2], JSON.stringify(r)) }

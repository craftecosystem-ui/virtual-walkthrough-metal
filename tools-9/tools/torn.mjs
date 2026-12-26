import fs from 'node:fs'
import * as THREE from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { MeshoptDecoder as M } from 'meshoptimizer'
await M.ready
const CT = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, NC = { SCALAR: 1, VEC3: 3 }
function load(f) {
  const b = fs.readFileSync(f), L = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + L)), B = b.subarray(28 + L), seen = {}
  const view = (i) => seen[i] ??= (() => { const v = j.bufferViews[i], x = v.extensions?.EXT_meshopt_compression; if (!x) return Uint8Array.from(B.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength)); const o = new Uint8Array(x.count * x.byteStride); M.decodeGltfBuffer(o, x.count, x.byteStride, B.subarray(x.byteOffset ?? 0, (x.byteOffset ?? 0) + x.byteLength), x.mode, x.filter); return o })()
  const read = (k) => { const a = j.accessors[k], v = j.bufferViews[a.bufferView], T = CT[a.componentType], n = NC[a.type], s = v.extensions?.EXT_meshopt_compression?.byteStride ?? v.byteStride ?? T.BYTES_PER_ELEMENT * n, u = view(a.bufferView), d = new DataView(u.buffer), g = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType], m = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[a.componentType], o = new Float64Array(a.count * n)
    for (let i = 0; i < a.count; i++) for (let e = 0; e < n; e++) { let q = d[g]((a.byteOffset ?? 0) + i * s + e * T.BYTES_PER_ELEMENT, true); if (a.normalized) q = Math.max(-1, q / m); o[i * n + e] = q } return o }
  const P = [], I = [], W = new THREE.Matrix4(), v = new THREE.Vector3(); let glass = 0
  const go = (i, up) => { const n = j.nodes[i], m = up.clone(); m.multiply(n.matrix ? new THREE.Matrix4().fromArray(n.matrix) : new THREE.Matrix4().compose(new THREE.Vector3(...(n.translation ?? [0, 0, 0])), new THREE.Quaternion(...(n.rotation ?? [0, 0, 0, 1])), new THREE.Vector3(...(n.scale ?? [1, 1, 1]))))
    if (n.mesh !== undefined) for (const p of j.meshes[n.mesh].primitives) { if (p.material !== undefined && j.materials[p.material].name === 'glass') { glass++; continue } const pos = read(p.attributes.POSITION), at = P.length / 3; for (let k = 0; k < pos.length; k += 3) { v.set(pos[k], pos[k + 1], pos[k + 2]).applyMatrix4(m); P.push(v.x, v.y, v.z) } const idx = p.indices !== undefined ? read(p.indices) : Float64Array.from({ length: pos.length / 3 }, (_, k) => k); for (const k of idx) I.push(at + k) }
    for (const c of n.children ?? []) go(c, m) }
  for (const r of j.scenes[j.scene ?? 0].nodes) go(r, W)
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1)); g.computeBoundingBox(); return { bvh: new MeshBVH(g), box: g.boundingBox, tris: I.length / 3, glass }
}
const SIDES = { top: [0, 1, 0.001], above: [0.15, 1, 0.45], 'above 35': [0, 0.574, 0.819], 'above behind': [0, 0.7, -0.7], front: [0, 0.1, 1], back: [0, 0.1, -1], left: [-1, 0.1, 0], right: [1, 0.1, 0] }, S = 200, out = []
const from = process.argv[2].replace(/\/$/, ''), LIST = fs.statSync(from).isDirectory() ? fs.readdirSync(from).filter((f) => f.endsWith('.far.glb') && fs.existsSync(`${from}/${f.replace('.far.glb', '.glb')}`)).map((f) => [f.slice(0, -8), `${from}/${f.replace('.far.glb', '.glb')}`, `${from}/${f}`]) : JSON.parse(fs.readFileSync(from, 'utf8'))
if (!LIST.length) throw new Error('no pairs of <id>.glb and <id>.far.glb in ' + from)
for (const [name, near, far] of LIST) {
  try {
    const A = load(near), B = load(far), c = A.box.getCenter(new THREE.Vector3()), long = A.box.getSize(new THREE.Vector3()).length(), r = { name, long: +long.toFixed(4), tris: B.tris, sides: {} }; let worst = 0
    for (const [side, d] of Object.entries(SIDES)) {
      const v = new THREE.Vector3(...d).normalize(), x = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), v).normalize(), y = new THREE.Vector3().crossVectors(v, x), dir = v.clone().negate(), kind = new Uint8Array(S * S), solid = new Uint8Array(S * S), ray = new THREE.Ray(new THREE.Vector3(), dir)
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
        ray.origin.copy(c).addScaledVector(v, long).addScaledVector(x, ((i + 0.5) / S - 0.5) * long).addScaledVector(y, ((j + 0.5) / S - 0.5) * long)
        const a = A.bvh.raycastFirst(ray, THREE.DoubleSide); if (!a) continue; const k = j * S + i; solid[k] = 1; if (a.face.normal.dot(dir) > 0) continue
        const b = B.bvh.raycastFirst(ray, THREE.DoubleSide); kind[k] = !b ? 3 : b.face.normal.dot(dir) > 0 ? (b.distance - a.distance > long * 0.02 ? 2 : 1) : b.distance - a.distance > long * 0.05 ? 3 : 0 }
      let n = 0, holes = 0, all = 0
      for (let j = 2; j < S - 2; j++) for (let i = 2; i < S - 2; i++) { const k = j * S + i; if (!solid[k]) continue; all++; let inside = true; for (let q = -2; q <= 2 && inside; q++) if (!solid[k + q] || !solid[k + q * S]) inside = false; if (!inside || !kind[k]) continue; if (kind[k] === 1) n++; else holes++ }
      r.sides[side] = [n, holes, all]; worst = Math.max(worst, (n + holes) / Math.max(1, all)) }
    r.worst = +(worst * 100).toFixed(2); const most = Object.entries(r.sides).sort((p, q) => q[1][0] - p[1][0])[0]; r.look = most[1][0] >= 20 ? most[0] : null; out.push(r); console.log(r.look ? `LOOK (${r.look})` : 'ok', name, 'worst', r.worst + ' %', Object.entries(r.sides).filter(([, q]) => q[0] + q[1]).map(([s, q]) => `${s} ${q[0]}+${q[1]}/${q[2]}`).join(', '))
  } catch (x) { console.log(name, 'FAILED', String(x).slice(0, 200)); out.push({ name, failed: String(x) }) }
}
if (process.argv[3]) fs.writeFileSync(process.argv[3], JSON.stringify(out))
if (out.some((r) => r.failed)) process.exitCode = 1

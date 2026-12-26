import * as THREE from 'three'
import { MeshBVH } from 'three-mesh-bvh'
const unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l) }, KEY_DIR = unit([-0.72, 0.78, 0.62]), RIM_DIR = unit([0.8, 0.55, -0.62])
const G = Math.PI * (3 - Math.sqrt(5))

export function light(d, h, { ao = 56, key: KR = 12, rim: RR = 8, known, keep, clear } = {}) {

    const prims = d.getRoot().listMeshes().flatMap((m) => m.listPrimitives()), off = []; let nP = 0, nI = 0; for (const p of prims) { off.push(nP); nP += p.getAttribute('POSITION').getCount(); nI += p.getIndices().getCount() }
    const pos = new Float32Array(nP * 3), idx = new Uint32Array(nI); { let i3 = 0, k = 0; prims.forEach((p, q) => { const a = p.getAttribute('POSITION'), ix = p.getIndices().getArray(), e = []; for (let i = 0; i < a.getCount(); i++) { a.getElement(i, e); pos[i3++] = e[0]; pos[i3++] = e[1]; pos[i3++] = e[2] } for (let i = 0; i < ix.length; i++) idx[k++] = ix[i] + off[q] }) }
    const gridK = Math.max(5e3, 4e4 / h), N = new Float32Array(pos.length), gid = new Int32Array(pos.length / 3)
    { const n = gid.length, H = 1 << Math.ceil(Math.log2(n * 2)), head = new Int32Array(H).fill(-1), next = new Int32Array(n), Q = new Int32Array(n * 3); for (let i = 0; i < n; i++) { const x = Math.round(pos[i * 3] * gridK), y = Math.round(pos[i * 3 + 1] * gridK), z = Math.round(pos[i * 3 + 2] * gridK), k = ((Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 0) & (H - 1); let q = head[k]; while (q >= 0 && !(Q[q * 3] === x && Q[q * 3 + 1] === y && Q[q * 3 + 2] === z)) q = next[q]; if (q < 0) { q = i; Q[i * 3] = x; Q[i * 3 + 1] = y; Q[i * 3 + 2] = z; next[i] = head[k]; head[k] = i } gid[i] = q } }
    const a = new THREE.Vector3(), bb = new THREE.Vector3(), c = new THREE.Vector3()
    for (let t = 0; t < idx.length; t += 3) { a.fromArray(pos, idx[t] * 3); bb.fromArray(pos, idx[t + 1] * 3); c.fromArray(pos, idx[t + 2] * 3); bb.sub(a); c.sub(a); bb.cross(c); for (let q = 0; q < 3; q++) { const g = gid[idx[t + q]] * 3; N[g] += bb.x; N[g + 1] += bb.y; N[g + 2] += bb.z } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); { let solid = idx; if (clear) { const z = []; let k = 0; prims.forEach((p) => { const c = p.getIndices().getCount(); if (!clear(p)) z.push(idx.subarray(k, k + c)); k += c }); solid = new Uint32Array(z.reduce((q, x) => q + x.length, 0)); let o = 0; for (const x of z) { solid.set(x, o); o += x.length } } g.setIndex(new THREE.BufferAttribute(solid.slice(), 1)) }; let bvh; const got = [0, 0, 0], ray = new THREE.Ray(), n = new THREE.Vector3(), T = new THREE.Vector3(), B = new THREE.Vector3(), O = new THREE.Vector3(), eps = h * 0.004, col = new Float32Array(pos.length)
    const shadow = (dir, spread, rays) => { let k = 0; for (let r = 0; r < rays; r++) { const f = spread * Math.sqrt((r + 0.5) / rays), an = r * G; ray.origin.copy(O); ray.direction.set(dir[0] + Math.cos(an) * f, dir[1] + Math.sin(an) * f * 0.6, dir[2] + Math.sin(an) * f).normalize(); if (!bvh.raycastFirst(ray, THREE.DoubleSide)) k++ } return k / rays }
    for (let i = 0; i < gid.length; i++) {
      if (gid[i] !== i) continue
      n.set(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]).normalize(); N[i * 3] = n.x; N[i * 3 + 1] = n.y; N[i * 3 + 2] = n.z
      if (!ao) { col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 1; continue }
      if (known?.(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], got)) { col[i * 3] = got[0]; col[i * 3 + 1] = got[1]; col[i * 3 + 2] = got[2]; continue }
      bvh ??= new MeshBVH(g, { maxLeafTris: 6 })
      T.set(Math.abs(n.y) < 0.9 ? 0 : 1, Math.abs(n.y) < 0.9 ? 1 : 0, 0).cross(n).normalize(); B.crossVectors(n, T); O.fromArray(pos, i * 3).addScaledVector(n, eps)
      let oc = 0; const R = ao
      for (let r = 0; r < R; r++) { const u = (r + 0.5) / R, q = Math.sqrt(u), z = Math.sqrt(1 - u), an = r * G + i; ray.origin.copy(O); ray.direction.set(0, 0, 0).addScaledVector(T, Math.cos(an) * q).addScaledVector(B, Math.sin(an) * q).addScaledVector(n, z); if (ray.direction.y < 0 && O.y + ray.direction.y * h * 0.5 < 0) { oc += 0.45; continue } const hit = bvh.raycastFirst(ray, THREE.DoubleSide); if (hit) oc += 1 - Math.min(1, hit.distance / (h * 0.6)) * 0.7 }
      col[i * 3] = 1 - oc / R; col[i * 3 + 1] = n.dot(T.set(...KEY_DIR)) > -0.15 ? shadow(KEY_DIR, 0.09, KR) : 0; col[i * 3 + 2] = n.dot(T.set(...RIM_DIR)) > -0.15 ? shadow(RIM_DIR, 0.12, RR) : 0
    }
    const buf = d.getRoot().listBuffers()[0]
    prims.forEach((p, k) => { const cnt = p.getAttribute('POSITION').getCount(), nn = new Float32Array(cnt * 3), cc = new Uint8Array(cnt * 4); for (let i = 0; i < cnt; i++) { const q = gid[i + off[k]]; for (let e = 0; e < 3; e++) { nn[i * 3 + e] = N[q * 3 + e]; cc[i * 4 + e] = Math.round(col[q * 3 + e] * 255) } cc[i * 4 + 3] = 255 } if (!keep || !p.getAttribute('NORMAL')) p.setAttribute('NORMAL', d.createAccessor().setType('VEC3').setArray(nn).setBuffer(buf)); p.setAttribute('COLOR_0', d.createAccessor().setType('VEC4').setArray(cc).setNormalized(true).setBuffer(buf)) })
  }

export function lit(d) {
  const P = d.getRoot().listNodes().filter((n) => n.getMesh()).flatMap((n) => n.getMesh().listPrimitives().map((p) => [n.getWorldMatrix(), p])).filter(([, p]) => p.getAttribute('COLOR_0')), n = P.reduce((a, [, p]) => a + p.getAttribute('POSITION').getCount(), 0); if (!n) return null
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), v = new THREE.Vector3(), M = new THREE.Matrix4(), e = []; let i = 0
  for (const [m, p] of P) { M.fromArray(m); const a = p.getAttribute('POSITION'), c = p.getAttribute('COLOR_0'); for (let k = 0; k < a.getCount(); k++, i += 3) { a.getElement(k, e); v.fromArray(e).applyMatrix4(M).toArray(pos, i); c.getElement(k, e); col[i] = e[0]; col[i + 1] = e[1]; col[i + 2] = e[2] } }
  const b = new THREE.Box3().setFromArray(pos), s = b.getSize(v), size = Math.max(s.x, s.y, s.z), near = size / 2e4, cell = near * 2, H = 1 << Math.ceil(Math.log2(n * 2)), head = new Int32Array(H).fill(-1), next = new Int32Array(n), at = (x) => Math.floor(x / cell), hash = (x, y, z) => ((Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 0) & (H - 1)
  for (let k = 0; k < n; k++) { const q = hash(at(pos[k * 3]), at(pos[k * 3 + 1]), at(pos[k * 3 + 2])); next[k] = head[q]; head[q] = k }
  return Object.assign((x, y, z, out) => {
    let best = near * near, hit = -1; const X = at(x - near), Y = at(y - near), Z = at(z - near)
    for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) for (let f = 0; f < 2; f++) for (let k = head[hash(X + a, Y + c, Z + f)]; k >= 0; k = next[k]) { const l = (pos[k * 3] - x) ** 2 + (pos[k * 3 + 1] - y) ** 2 + (pos[k * 3 + 2] - z) ** 2; if (l < best) { best = l; hit = k } }
    if (hit < 0) return false
    out[0] = col[hit * 3]; out[1] = col[hit * 3 + 1]; out[2] = col[hit * 3 + 2]; return true
  }, { box: [...b.min.toArray(), ...b.max.toArray()] })
}

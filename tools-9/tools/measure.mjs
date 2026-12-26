import fs from 'node:fs'
import { createHash } from 'node:crypto'
import * as THREE from 'three'
import { lay, spread, surface } from './lay.mjs'

const [id, raw, near, made, out] = process.argv.slice(2), M = JSON.parse(fs.readFileSync(made, 'utf8')), COUNT = 150000
const web = await surface(near), old = await surface(raw, M.turn ?? [], M.factor ?? 1), { tw, to, long } = lay(old, web), v = new THREE.Vector3(), hit = {}
const far = (pts, tree) => { const d = new Float32Array(pts.length / 3); let at = 0; for (let i = 0; i < d.length; i++) { d[i] = tree.closestPointToPoint(v.fromArray(pts, i * 3), hit).distance; if (d[i] > d[at]) at = i } const worst = [...pts.slice(at * 3, at * 3 + 3)].map((x) => +x.toFixed(4)); d.sort(); const mm = (q) => +(d[Math.min(d.length - 1, Math.floor(q * d.length))] * 1000).toFixed(3); return { greatest: mm(1), most999: mm(0.999), most99: mm(0.99), middle: mm(0.5), worstAt: worst } }
const a = far(spread(old, COUNT), tw), b = far(spread(web, COUNT), to), limit = process.env.FAR ? (+process.env.FARMM || long * 10)  : Math.min(long * 4, long < 0.6 ? 0.5 : 1e9), worst = Math.max(a.greatest, b.greatest)
const r = { id, near: createHash('sha256').update(fs.readFileSync(near)).digest('hex'), triangles: web.index.count / 3, longMm: +(long * 1000).toFixed(1), limitMm: +limit.toFixed(3), worstMm: worst, good: worst <= limit, originalToWeb: a, webToOriginal: b }

const pieces = () => {
  const x = old.index.array, p = old.attributes.position.array, key = new Map(), up = [], root = (k) => { while (up[k] !== k) k = up[k] = up[up[k]]; return k }, node = (i) => { const k = `${Math.round(p[i * 3] * 1e6)},${Math.round(p[i * 3 + 1] * 1e6)},${Math.round(p[i * 3 + 2] * 1e6)}`; let n = key.get(k); if (n === undefined) { n = up.length; up.push(n); key.set(k, n) } return n }
  const T = x.length / 3, of = new Uint32Array(T), n = new Map(); for (let t = 0; t < T; t++) { const q = [0, 1, 2].map((k) => node(x[t * 3 + k])); up[root(q[0])] = root(q[1]); up[root(q[1])] = root(q[2]); of[t] = q[0] }
  for (let t = 0; t < T; t++) { const o = root(of[t]); of[t] = o; n.set(o, (n.get(o) ?? 0) + 1) } return { of, n }
}
if (!r.good) {
  const { of, n } = pieces(), h = to.closestPointToPoint(v.fromArray((a.greatest > b.greatest ? a : b).worstAt), hit); r.worstPiece = { triangles: n.get(of[h.faceIndex]), pieces: n.size, sizes: [...n.values()].sort((p, q) => p - q).slice(0, 40) }
  const least = +(process.env.CRUMBS || 0)
  if (least) {
    const x = old.index.array, keep = [], box = new Map(), p = old.attributes.position.array; for (let t = 0; t < of.length; t++) if (n.get(of[t]) >= least) keep.push(x[t * 3], x[t * 3 + 1], x[t * 3 + 2]); else { const c = box.get(of[t]) ?? new THREE.Box3(); for (let k = 0; k < 3; k++) c.expandByPoint(new THREE.Vector3().fromArray(p, x[t * 3 + k] * 3)); box.set(of[t], c) }
    old.setIndex(new THREE.BufferAttribute(new Uint32Array(keep), 1)); const c = far(spread(old, COUNT), tw), { MeshBVH } = await import('three-mesh-bvh'), d = far(spread(web, COUNT), new MeshBVH(old, { maxLeafTris: 8 })), w = Math.max(c.greatest, d.greatest)
    r.withoutCrumbs = { fewerTrianglesThan: least, crumbs: box.size, largestMm: +(Math.max(0, ...[...box.values()].map((q) => q.getSize(new THREE.Vector3()).length())) * 1000).toFixed(2), worstMm: w, originalToWeb: c, webToOriginal: d }; r.strict = false; r.good = w <= limit
    console.log(id, 'without', box.size, 'crumbs, the largest', r.withoutCrumbs.largestMm, 'mm:', w, 'mm', r.good ? 'good' : 'TOO FAR')
  }
}
fs.writeFileSync(out, JSON.stringify(r, null, 1)); console.log(id, `${worst} mm of ${r.limitMm}`, r.good ? 'good' : 'TOO FAR', `| 99.9 %: ${a.most999} and ${b.most999}, middle ${a.middle}`, `| ${r.triangles} triangles | at`, (a.greatest > b.greatest ? a : b).worstAt.join(' '), a.greatest > b.greatest ? 'missing in the web file' : 'not in the original', r.worstPiece ? JSON.stringify(r.worstPiece) : '')

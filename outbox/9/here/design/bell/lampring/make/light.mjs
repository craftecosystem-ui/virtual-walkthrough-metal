import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
const [mods, dir, what, part, parts] = process.argv.slice(2), at = (n) => import(pathToFileURL(path.join(mods, n))), THREE = await at('three/build/three.module.js'), BVH = await at('three-mesh-bvh/build/index.module.js')
const f32 = (n) => { const b = fs.readFileSync(path.join(dir, n)); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) }, i32 = (n) => new Int32Array(f32(n).buffer)
const tri = f32('tri.f32'), Q = f32('points.f32'), F = f32('flames.f32'), n = Q.length / 6, m = F.length / 4, face = i32('face.i32')
const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(tri, 3)); const t0 = Date.now(), tree = new BVH.MeshBVH(geo, { indirect: true, maxLeafTris: 6 }), ray = new THREE.Ray(), DS = THREE.DoubleSide
console.log('tree', ((Date.now() - t0) / 1e3).toFixed(1), 's')
let seed = 7 + +part * 977; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
const from = Math.floor((n * part) / parts), to = Math.floor((n * (+part + 1)) / parts), out = new Float32Array(to - from)
if (what === 'direct') {
  const w = new Float64Array(m), best = []
  for (let i = from; i < to; i++) {
    const o = i * 6, nx = Q[o + 3], ny = Q[o + 4], nz = Q[o + 5], x = Q[o] + nx * 0.006, y = Q[o + 1] + ny * 0.006, z = Q[o + 2] + nz * 0.006; let all = 0; best.length = 0
    for (let k = 0; k < m; k++) { const dx = F[k * 4] - x, h = F[k * 4 + 3], dy = F[k * 4 + 1] + h * 0.5 - y, dz = F[k * 4 + 2] - z, c = dx * nx + dy * ny + dz * nz; if (c <= 0) { w[k] = 0; continue } const d2 = dx * dx + dy * dy + dz * dz; w[k] = (3.915 * h * h * c) / Math.sqrt(d2) / (d2 + 0.004); all += w[k] }
    if (!all) continue
    let e = 0, rest = all
    const clear = (k) => { const h = F[k * 4 + 3], dx = F[k * 4] - x, dy = F[k * 4 + 1] + h * (0.35 + 0.5 * rnd()) - y, dz = F[k * 4 + 2] - z, d = Math.hypot(dx, dy, dz); ray.origin.set(x, y, z); ray.direction.set(dx / d, dy / d, dz / d); const hit = tree.raycastFirst(ray, DS, 0, d - 0.004); return !hit }
    for (let j = 0; j < 5; j++) { let b = -1, v = all * 0.02; for (let k = 0; k < m; k++) if (w[k] > v) { v = w[k]; b = k } if (b < 0) break; if (clear(b)) e += w[b]; rest -= w[b]; w[b] = 0 }
    if (rest > all * 0.01) { const S = 6; let k = 0, sum = 0, got = 0; for (let j = 0; j < S; j++) { const goal = ((j + rnd()) / S) * rest; while (k < m - 1 && sum + w[k] < goal) sum += w[k++]; if (w[k] && clear(k)) got++ } e += (rest * got) / S }
    out[i - from] = e
  }
} else {
  const E = f32('direct.f32'), white = f32('white.f32'), T = tri.length / 9, sum = new Float64Array(T), cnt = new Float64Array(T), last = fs.existsSync(path.join(dir, 'bounce.f32')) && process.argv[7] === 'again' ? f32('bounce.f32') : null
  for (let i = 0; i < n; i++) { sum[face[i]] += E[i] + (last ? last[i] : 0); cnt[face[i]]++ }
  const S = 12
  for (let i = from; i < to; i++) {
    const o = i * 6, nx = Q[o + 3], ny = Q[o + 4], nz = Q[o + 5], a = Math.abs(ny) > 0.9 ? [1, 0, 0] : [0, 1, 0]; let tx = a[1] * nz - a[2] * ny, ty = a[2] * nx - a[0] * nz, tz = a[0] * ny - a[1] * nx; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx; let e = 0
    for (let j = 0; j < S; j++) { const u = (j + rnd()) / S, g = rnd() * 6.2831853, r = Math.sqrt(u), c = Math.sqrt(1 - u), p = r * Math.cos(g), q = r * Math.sin(g); ray.origin.set(Q[o] + nx * 0.006, Q[o + 1] + ny * 0.006, Q[o + 2] + nz * 0.006); ray.direction.set(tx * p + bx * q + nx * c, ty * p + by * q + ny * c, tz * p + bz * q + nz * c); const h = tree.raycastFirst(ray, DS); if (h) { const f = h.faceIndex; e += Math.min((sum[f] / cnt[f]) * white[f], 1.5) } }
    out[i - from] = e / S
  }
}
fs.writeFileSync(path.join(dir, `${what}-${part}.f32`), Buffer.from(out.buffer)); console.log(what, part, to - from, 'points', ((Date.now() - t0) / 1e3).toFixed(1), 's')
if ([...Array(+parts).keys()].every((k) => fs.existsSync(path.join(dir, `${what}-${k}.f32`)))) { fs.writeFileSync(path.join(dir, `${what}.f32`), Buffer.concat([...Array(+parts).keys()].map((k) => fs.readFileSync(path.join(dir, `${what}-${k}.f32`))))); for (let k = 0; k < parts; k++) fs.unlinkSync(path.join(dir, `${what}-${k}.f32`)); console.log(`${what} whole`) }

import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
const [mods, dir, what, name] = process.argv.slice(2), at = (n) => import(pathToFileURL(path.join(mods, n))), THREE = await at('three/build/three.module.js'), BVH = await at('three-mesh-bvh/build/index.module.js')
const f32 = (n) => { const b = fs.readFileSync(path.join(dir, n)); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) }
const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(f32('tri.f32'), 3)); const tree = new BVH.MeshBVH(geo, { indirect: true, maxLeafTris: 6 }), ray = new THREE.Ray(), t0 = Date.now()
const give = (n, a) => fs.writeFileSync(path.join(dir, n), Buffer.from(a.buffer))
if (what === 'see') {
  const { eye, right, up, front, w, h, k } = JSON.parse(fs.readFileSync(path.join(dir, `${name}.json`))), out = new Float32Array(w * h * 5)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = (i + 0.5 - w / 2) / k, y = (h / 2 - j - 0.5) / k, l = Math.hypot(x, y, 1), o = (j * w + i) * 5
    ray.origin.set(...eye); ray.direction.set((front[0] + right[0] * x + up[0] * y) / l, (front[1] + right[1] * x + up[1] * y) / l, (front[2] + right[2] * x + up[2] * y) / l)
    const q = tree.raycastFirst(ray, THREE.FrontSide); if (!q) { out[o] = -1; continue }
    out[o] = q.faceIndex; out[o + 1] = q.point.x; out[o + 2] = q.point.y; out[o + 3] = q.point.z; out[o + 4] = q.distance / l
  }
  give(`${name}.hit`, out)
} else {
  const Q = f32(`${name}.ask`), n = Q.length / 13, F = f32('flames.f32'), m = F.length / 4, R = f32('radiance.f32'), out = new Float32Array(n * 4), w = new Float64Array(m); let seed = 11; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
  for (let i = 0; i < n; i++) {
    const o = i * 13, gx = Q[o + 3], gy = Q[o + 4], gz = Q[o + 5], nx = Q[o + 6], ny = Q[o + 7], nz = Q[o + 8], vx = Q[o + 9], vy = Q[o + 10], vz = Q[o + 11], a = Math.max(Q[o + 12] ** 2, 0.004), x = Q[o] + gx * 0.006, y = Q[o + 1] + gy * 0.006, z = Q[o + 2] + gz * 0.006
    let all = 0, high = 0
    for (let k = 0; k < m; k++) {
      const h = F[k * 4 + 3], dx = F[k * 4] - x, dy = F[k * 4 + 1] + h * 0.5 - y, dz = F[k * 4 + 2] - z, c = dx * gx + dy * gy + dz * gz; if (c <= 0) { w[k] = 0; continue }
      const d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2), E = (3.915 * h * h) / (d2 + 0.004), nl = Math.max(0, (dx * nx + dy * ny + dz * nz) / d); w[k] = E * nl; all += w[k]
      if (nl > 0) { let hx = dx / d + vx, hy = dy / d + vy, hz = dz / d + vz; const l = Math.hypot(hx, hy, hz), nh = (hx * nx + hy * ny + hz * nz) / l; if (nh > 0.5) { const al = Math.min(1, a + (h * 0.18) / d), a2 = al * al, q = nh * nh * (a2 - 1) + 1; high += (E * nl * a2) / (q * q) / 4 } }
    }
    let e = 0, rest = all
    const clear = (k) => { const h = F[k * 4 + 3], dx = F[k * 4] + h * 0.3 * (rnd() - 0.5) - x, dy = F[k * 4 + 1] + h * (0.2 + 0.7 * rnd()) - y, dz = F[k * 4 + 2] + h * 0.3 * (rnd() - 0.5) - z, d = Math.hypot(dx, dy, dz); ray.origin.set(x, y, z); ray.direction.set(dx / d, dy / d, dz / d); return !tree.raycastFirst(ray, THREE.DoubleSide, 0, d - 0.004) }
    if (all) {
      for (let j = 0; j < 4; j++) { let b = -1, v = all * 0.03; for (let k = 0; k < m; k++) if (w[k] > v) { v = w[k]; b = k } if (b < 0) break; const T = j ? 2 : 4; for (let q = 0; q < T; q++) if (clear(b)) e += w[b] / T; rest -= w[b]; w[b] = 0 }
      if (rest > all * 0.01) { const S = 8; let k = 0, sum = 0, got = 0; for (let j = 0; j < S; j++) { const goal = ((j + rnd()) / S) * rest; while (k < m - 1 && sum + w[k] < goal) sum += w[k++]; if (w[k] && clear(k)) got++ } e += (rest * got) / S }
    }
    out[i * 4] = all; out[i * 4 + 1] = high; out[i * 4 + 3] = all ? e / all : 0
    const S = a < 0.03 ? 1 : 4; let r = 0
    for (let j = 0; j < S; j++) {
      const u = (j + rnd()) / S, g = rnd() * 6.2832, c = Math.sqrt((1 - u) / (1 + (a * a - 1) * u)), s = Math.sqrt(1 - c * c), t = Math.abs(ny) > 0.9 ? [1, 0, 0] : [0, 1, 0]; let tx = t[1] * nz - t[2] * ny, ty = t[2] * nx - t[0] * nz, tz = t[0] * ny - t[1] * nx; const l = Math.hypot(tx, ty, tz); tx /= l; ty /= l; tz /= l
      const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx, p = s * Math.cos(g), q = s * Math.sin(g), hx = nx * c + tx * p + bx * q, hy = ny * c + ty * p + by * q, hz = nz * c + tz * p + bz * q, vh = vx * hx + vy * hy + vz * hz; let rx = 2 * vh * hx - vx, ry = 2 * vh * hy - vy, rz = 2 * vh * hz - vz; const lo = rx * gx + ry * gy + rz * gz; if (lo < 0.02) { rx += gx * (0.04 - lo); ry += gy * (0.04 - lo); rz += gz * (0.04 - lo) } const L = Math.hypot(rx, ry, rz)
      ray.origin.set(x, y, z); ray.direction.set(rx / L, ry / L, rz / L); const hit = tree.raycastFirst(ray, THREE.DoubleSide); if (hit) r += R[hit.faceIndex]
    }
    out[i * 4 + 2] = r / S
  }
  give(`${name}.shine`, out)
}
console.log(what, name, ((Date.now() - t0) / 1e3).toFixed(1), 's')

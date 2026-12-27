/**
 * How coarse the far file of a work really is, in millimetres, measured on its two files: how far its surface lies from the fine one wherever that can be seen, and how large a point of its picture is. The engine shows the far file only where that is less than half a point of the screen.
 *   node scripts/pieces/shift.mjs <folder with <id>.glb and <id>.far.glb> [ids] > measured.json      (all works whose far grain is still the assumed 3 mm)
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Logger, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'

const POINTS = 6000
/** The square of the distance from a point to a triangle, all nine numbers of it in `t` from `i` on. */
export function apart2(px, py, pz, t, i) {
  const ax = t[i], ay = t[i + 1], az = t[i + 2], ux = t[i + 3] - ax, uy = t[i + 4] - ay, uz = t[i + 5] - az, vx = t[i + 6] - ax, vy = t[i + 7] - ay, vz = t[i + 8] - az, wx = px - ax, wy = py - ay, wz = pz - az
  const uu = ux * ux + uy * uy + uz * uz, uv = ux * vx + uy * vy + uz * vz, vv = vx * vx + vy * vy + vz * vz, wu = wx * ux + wy * uy + wz * uz, wv = wx * vx + wy * vy + wz * vz, det = uu * vv - uv * uv
  const at = (s, q) => { const x = wx - s * ux - q * vx, y = wy - s * uy - q * vy, z = wz - s * uz - q * vz; return x * x + y * y + z * z }, in01 = (k) => Math.min(Math.max(k, 0), 1)
  if (det > 1e-24) { const s = (vv * wu - uv * wv) / det, q = (uu * wv - uv * wu) / det; if (s >= 0 && q >= 0 && s + q <= 1) return at(s, q) }
  const a = in01(uu ? wu / uu : 0), b = in01(vv ? wv / vv : 0), ee = uu - 2 * uv + vv, c = in01(ee ? (wv - wu - uv + uu) / ee : 0); return Math.min(at(a, 0), at(0, b), at(1 - c, c))
}
/** How far the farthest of the points lie from the triangles, but for one in two hundred: a loose crumb of a scan is no shape. */
export function shiftOf(points, tris) {
  const n = tris.length / 9, mid = new Float64Array(n * 4); for (let k = 0; k < n; k++) { const i = k * 9; for (let a = 0; a < 3; a++) mid[k * 4 + a] = (tris[i + a] + tris[i + 3 + a] + tris[i + 6 + a]) / 3; let r = 0; for (let c = 0; c < 3; c++) r = Math.max(r, Math.hypot(tris[i + c * 3] - mid[k * 4], tris[i + c * 3 + 1] - mid[k * 4 + 1], tris[i + c * 3 + 2] - mid[k * 4 + 2])); mid[k * 4 + 3] = r }
  const all = []; for (let p = 0; p < points.length; p += 3) { const x = points[p], y = points[p + 1], z = points[p + 2]; let best = Infinity, near = Infinity; for (let k = 0; k < n; k++) { const m = k * 4, dx = x - mid[m], dy = y - mid[m + 1], dz = z - mid[m + 2], d2 = dx * dx + dy * dy + dz * dz, reach = near + mid[m + 3]; if (d2 > reach * reach) continue; const d = apart2(x, y, z, tris, k * 9); if (d < best) { best = d; near = Math.sqrt(d) } } all.push(near) }
  all.sort((a, b) => a - b); return all[Math.floor((all.length - 1) * 0.995)] ?? 0
}
const SIDE = 384, TURNS = 12, RISES = [-15, 5, 25, 50, 85]
/** Which of the points can be seen by somebody who walks round a shape: a small picture of its depth is drawn from each of these directions. What a far file leaves out inside a closed case, such as the works of a clock, is no loss. */
export function seenOf(points, tris) {
  const n = points.length / 3, seen = new Uint8Array(n), low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < tris.length; i++) { const a = i % 3; low[a] = Math.min(low[a], tris[i]); high[a] = Math.max(high[a], tris[i]) }
  const mid = low.map((v, a) => (v + high[a]) / 2), r = Math.hypot(...high.map((v, a) => v - low[a])) / 2 || 1, near = r * 0.008, k = SIDE / 2 / r, deep = new Float32Array(SIDE * SIDE), P = new Float64Array(9)
  for (const rise of RISES) for (let turn = 0; turn < TURNS; turn++) {
    const e = (rise * Math.PI) / 180, a = (turn * 2 * Math.PI) / TURNS, to = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], right = [Math.cos(a), 0, -Math.sin(a)], up = [to[1] * right[2] - to[2] * right[1], to[2] * right[0] - to[0] * right[2], to[0] * right[1] - to[1] * right[0]]
    const at = (l, i, o, q) => { const x = l[i] - mid[0], y = l[i + 1] - mid[1], z = l[i + 2] - mid[2]; o[q] = (x * right[0] + y * right[1] + z * right[2]) * k + SIDE / 2; o[q + 1] = (x * up[0] + y * up[1] + z * up[2]) * k + SIDE / 2; o[q + 2] = x * to[0] + y * to[1] + z * to[2] }; deep.fill(-Infinity)
    for (let i = 0; i < tris.length; i += 9) {
      at(tris, i, P, 0); at(tris, i + 3, P, 3); at(tris, i + 6, P, 6); for (let c = 0; c < 9; c += 3) { const q = (P[c + 1] | 0) * SIDE + (P[c] | 0); if (P[c + 2] > deep[q]) deep[q] = P[c + 2] }
      const s = (P[3] - P[0]) * (P[7] - P[1]) - (P[4] - P[1]) * (P[6] - P[0]); if (Math.abs(s) < 1e-9) continue; const x0 = Math.max(0, Math.ceil(Math.min(P[0], P[3], P[6]) - 0.5)), x1 = Math.min(SIDE - 1, Math.floor(Math.max(P[0], P[3], P[6]) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(P[1], P[4], P[7]) - 0.5)), y1 = Math.min(SIDE - 1, Math.floor(Math.max(P[1], P[4], P[7]) - 0.5))
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const u = x + 0.5, v = y + 0.5, b = ((u - P[0]) * (P[7] - P[1]) - (v - P[1]) * (P[6] - P[0])) / s, c = ((P[3] - P[0]) * (v - P[1]) - (P[4] - P[1]) * (u - P[0])) / s; if (b < 0 || c < 0 || b + c > 1) continue; const z = P[2] + b * (P[5] - P[2]) + c * (P[8] - P[2]), q = y * SIDE + x; if (z > deep[q]) deep[q] = z }
    }
    for (let i = 0; i < n; i++) { if (seen[i]) continue; at(points, i * 3, P, 0); if (P[2] >= deep[(P[1] | 0) * SIDE + (P[0] | 0)] - near) seen[i] = 1 }
  }
  return seen
}
/** The far file's grain: twice its shift, as with the works whose maker told it, or the size of a point of its picture, whichever is more. `size`: the sides of the work in metres. */
export async function farGrain(near, far, size) {
  await MeshoptDecoder.ready; const io = new NodeIO().setLogger(new Logger(Logger.Verbosity.ERROR)).registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }), a = await io.readBinary(near), b = await io.readBinary(far)
  const each = (doc, f) => { for (const n of doc.getRoot().listNodes()) { const m = n.getMesh(); if (!m) continue; const w = n.getWorldMatrix(); for (const p of m.listPrimitives()) { const at = p.getAttribute('POSITION'), v = [0, 0, 0]; f((i) => { at.getElement(i, v); return [w[0] * v[0] + w[4] * v[1] + w[8] * v[2] + w[12], w[1] * v[0] + w[5] * v[1] + w[9] * v[2] + w[13], w[2] * v[0] + w[6] * v[1] + w[10] * v[2] + w[14]] }, at.getCount(), p.getIndices()?.getArray()) } } }
  let count = 0, low = Infinity, high = -Infinity; each(a, (at, n) => { count += n; for (let i = 0; i < n; i++) { const y = at(i)[1]; low = Math.min(low, y); high = Math.max(high, y) } })
  const every = [], tris = [], own = [], step = Math.max(1, Math.floor(count / POINTS)); each(a, (at, n) => { for (let i = 0; i < n; i += step) every.push(...at(i)) }); each(a, (at, n, ix) => { for (let i = 0, l = ix ? ix.length : n; i < l; i++) { const v = at(ix ? ix[i] : i); own.push(v[0], v[1], v[2]) } }); const seen = seenOf(every, Float64Array.from(own)), points = every.filter((_, i) => seen[(i / 3) | 0]); each(b, (at, n, ix) => { for (let i = 0, l = ix ? ix.length : n; i < l; i++) tris.push(...at(ix ? ix[i] : i)) })
  const px = Math.max(1, ...b.getRoot().listMaterials().map((m) => m.getBaseColorTexture()?.getSize()?.[0] ?? 0)), [w, h, d] = size, area = 2.6 * (w * h + w * d + h * d) * 1e6, shift = shiftOf(Float64Array.from(points), Float64Array.from(tris)) * (h / (high - low)) * 1000, point = Math.sqrt(area / (px * px * 0.6))
  return { grain: +Math.max(2 * shift, point).toFixed(2), shift: +shift.toFixed(3), point: +point.toFixed(2), triangles: tris.length / 9 }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2], dims = JSON.parse(fs.readFileSync(new URL('../../src/metal/content/dims.json', import.meta.url), 'utf8')), ids = process.argv[3]?.split(',') ?? Object.keys(dims).filter((id) => dims[id].fine?.[0] === 3), out = {}
  for (const id of ids) { const [a, b] = ['', '.far'].map((k) => path.join(dir, `${id}${k}.glb`)); if (!fs.existsSync(a) || !fs.existsSync(b)) { console.error(`${id}: its two files are not here`); continue } const r = await farGrain(new Uint8Array(fs.readFileSync(a)), new Uint8Array(fs.readFileSync(b)), [dims[id].w, dims[id].h, dims[id].d]); out[id] = r; console.error(id, JSON.stringify(r)) }
  console.log(JSON.stringify(out))
}

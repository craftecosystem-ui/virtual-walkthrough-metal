/**
 * How coarse the far file of a work really is, in millimetres, measured on its two files: how far its surface lies from the fine one, and how large a point of its picture is. The engine shows the far file only where that is less than half a point of the screen.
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
/** The far file's grain: twice its shift, as with the works whose maker told it, or the size of a point of its picture, whichever is more. `size`: the sides of the work in metres. */
export async function farGrain(near, far, size) {
  await MeshoptDecoder.ready; const io = new NodeIO().setLogger(new Logger(Logger.Verbosity.ERROR)).registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }), a = await io.readBinary(near), b = await io.readBinary(far)
  const each = (doc, f) => { for (const n of doc.getRoot().listNodes()) { const m = n.getMesh(); if (!m) continue; const w = n.getWorldMatrix(); for (const p of m.listPrimitives()) { const at = p.getAttribute('POSITION'), v = [0, 0, 0]; f((i) => { at.getElement(i, v); return [w[0] * v[0] + w[4] * v[1] + w[8] * v[2] + w[12], w[1] * v[0] + w[5] * v[1] + w[9] * v[2] + w[13], w[2] * v[0] + w[6] * v[1] + w[10] * v[2] + w[14]] }, at.getCount(), p.getIndices()?.getArray()) } } }
  let count = 0, low = Infinity, high = -Infinity; each(a, (at, n) => { count += n; for (let i = 0; i < n; i++) { const y = at(i)[1]; low = Math.min(low, y); high = Math.max(high, y) } })
  const points = [], tris = [], step = Math.max(1, Math.floor(count / POINTS)); each(a, (at, n) => { for (let i = 0; i < n; i += step) points.push(...at(i)) }); each(b, (at, n, ix) => { for (let i = 0, l = ix ? ix.length : n; i < l; i++) tris.push(...at(ix ? ix[i] : i)) })
  const px = Math.max(1, ...b.getRoot().listMaterials().map((m) => m.getBaseColorTexture()?.getSize()?.[0] ?? 0)), [w, h, d] = size, area = 2.6 * (w * h + w * d + h * d) * 1e6, shift = shiftOf(Float64Array.from(points), Float64Array.from(tris)) * (h / (high - low)) * 1000, point = Math.sqrt(area / (px * px * 0.6))
  return { grain: +Math.max(2 * shift, point).toFixed(2), shift: +shift.toFixed(3), point: +point.toFixed(2), triangles: tris.length / 9 }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2], dims = JSON.parse(fs.readFileSync(new URL('../../src/metal/content/dims.json', import.meta.url), 'utf8')), ids = process.argv[3]?.split(',') ?? Object.keys(dims).filter((id) => dims[id].fine?.[0] === 3), out = {}
  for (const id of ids) { const [a, b] = ['', '.far'].map((k) => path.join(dir, `${id}${k}.glb`)); if (!fs.existsSync(a) || !fs.existsSync(b)) { console.error(`${id}: its two files are not here`); continue } const r = await farGrain(new Uint8Array(fs.readFileSync(a)), new Uint8Array(fs.readFileSync(b)), [dims[id].w, dims[id].h, dims[id].d]); out[id] = r; console.error(id, JSON.stringify(r)) }
  console.log(JSON.stringify(out))
}

const METAL_ = process.env.METAL ??= decodeURIComponent(new URL('../', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1').replace(/\/$/, '')
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import * as THREE from 'three'
import { Document, Logger, NodeIO, getBounds } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions'
import { compactPrimitive, dequantize, flatten, join, meshopt, prune, transformMesh, unpartition, weld } from '@gltf-transform/functions'
import { MeshBVH } from 'three-mesh-bvh'
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import draco3d from 'draco3d'
import sharp from 'sharp'
import { light } from './lib/light.mjs'
import { carving, cover, fill, green, normalMap, raster, unwrap } from './lib/paint.mjs'
import { narrow } from './lib/patches.mjs'
import { openSource } from './lib/source.mjs'

const ROOT = `${METAL_}`
const OUT = process.env.OUT || ROOT + '/web/pieces'
const MADE = process.env.OUT ? process.env.OUT + '/made' : ROOT + '/web/made'
const TEMP = ROOT + '/web/temp'
const read = (f, d) => (fs.existsSync(`${ROOT}/${f}`) ? JSON.parse(fs.readFileSync(`${ROOT}/${f}`, 'utf8')) : d)
const WORKS = read('design/bell/works.json').works
const MORE = read('web/more.json', {})
const FACTOR = read('web/factor.json', {})
const FULL = { map: 4096, nrm: 4096, orm: 2048, q: 92 }
const NEAR = { tris: 34e3, map: 2048, nrm: 2048, orm: 1024, q: 90 }
const FAR = { tris: 2400, map: 512, nrm: 512, orm: 256, q: 86 }
const TEXEL = 0.0002
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const has = (k) => process.argv.includes(k)

for (const d of [OUT, MADE, TEMP]) fs.mkdirSync(d, { recursive: true })
sharp.concurrency(2)
sharp.cache(false)
await MeshoptDecoder.ready
await MeshoptEncoder.ready
await MeshoptSimplifier.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.decoder': MeshoptDecoder,
  'meshopt.encoder': MeshoptEncoder,
  'draco3d.decoder': await draco3d.createDecoderModule(),
})

const prims = (d) => d.getRoot().listMeshes().flatMap((m) => m.listPrimitives())
const count = (d) => prims(d).reduce((n, p) => n + p.getIndices().getCount() / 3, 0)
const floats = (a) => a && new Float32Array(a.getArray())
const arr = (p) => ({ pos: floats(p.getAttribute('POSITION')), N: floats(p.getAttribute('NORMAL')), uv: floats(p.getAttribute('TEXCOORD_0')), idx: new Uint32Array(p.getIndices().getArray()) })
const quiet = (d) => (d.setLogger(new Logger(Logger.Verbosity.ERROR)), d)
const nameOf = (p) => p.getMaterial().getName()

function area3(m) {
  let s = 0
  for (let t = 0; t < m.idx.length; t += 3) {
    const [i, j, k] = [m.idx[t] * 3, m.idx[t + 1] * 3, m.idx[t + 2] * 3]
    const a = m.pos[j] - m.pos[i], b = m.pos[j + 1] - m.pos[i + 1], c = m.pos[j + 2] - m.pos[i + 2]
    const d = m.pos[k] - m.pos[i], e = m.pos[k + 1] - m.pos[i + 1], f = m.pos[k + 2] - m.pos[i + 2]
    s += Math.hypot(b * f - c * e, c * d - a * f, a * e - b * d) / 2
  }
  return s
}
function area2(m) {
  let s = 0
  for (let t = 0; t < m.idx.length; t += 3) {
    const [i, j, k] = [m.idx[t] * 2, m.idx[t + 1] * 2, m.idx[t + 2] * 2]
    s += Math.abs((m.uv[j] - m.uv[i]) * (m.uv[k + 1] - m.uv[i + 1]) - (m.uv[k] - m.uv[i]) * (m.uv[j + 1] - m.uv[i + 1])) / 2
  }
  return s
}
function smooth(m) {
  const N = new Float32Array(m.pos.length)
  for (let t = 0; t < m.idx.length; t += 3) {
    const [i, j, k] = [m.idx[t] * 3, m.idx[t + 1] * 3, m.idx[t + 2] * 3]
    const a = m.pos[j] - m.pos[i], b = m.pos[j + 1] - m.pos[i + 1], c = m.pos[j + 2] - m.pos[i + 2]
    const d = m.pos[k] - m.pos[i], e = m.pos[k + 1] - m.pos[i + 1], f = m.pos[k + 2] - m.pos[i + 2]
    const x = b * f - c * e, y = c * d - a * f, z = a * e - b * d
    for (const q of [i, j, k]) { N[q] += x; N[q + 1] += y; N[q + 2] += z }
  }
  for (let i = 0; i < N.length; i += 3) {
    const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1
    N[i] /= l; N[i + 1] /= l; N[i + 2] /= l
  }
  return N
}

function upright(pos, idx, N) {
  let k = 0
  for (let t = 0; t < idx.length; t += 3) {
    const i = idx[t] * 3, j = idx[t + 1] * 3, q = idx[t + 2] * 3, a = pos[j] - pos[i], b = pos[j + 1] - pos[i + 1], c = pos[j + 2] - pos[i + 2], d = pos[q] - pos[i], e = pos[q + 1] - pos[i + 1], f = pos[q + 2] - pos[i + 2]
    const x = b * f - c * e, y = c * d - a * f, z = a * e - b * d, n = x * (N[i] + N[j] + N[q]) + y * (N[i + 1] + N[j + 1] + N[q + 1]) + z * (N[i + 2] + N[j + 2] + N[q + 2])
    if (n < -0.3 * Math.hypot(x, y, z)) { const s = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = s; k++ }
  }
  return k
}

const LIN = new Float32Array(256).map((_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 })
const SRGB = new Uint8Array(4097).map((_, i) => { const v = i / 4096; return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)) })
const enc = (v) => SRGB[Math.max(0, Math.min(4096, Math.round(v * 4096)))]
const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const raw = async (image, w, h, bands = 3) => {
  const s = sharp(Buffer.from(image), { limitInputPixels: false }).toColourspace('srgb')
  return (await (bands === 3 ? s.removeAlpha() : s.ensureAlpha()).resize(w, h, { fit: 'fill' }).raw().toBuffer({ resolveWithObject: true })).data
}
const asRaw = (d, w, h) => sharp(Buffer.from(d.buffer, d.byteOffset, d.byteLength), { raw: { width: w, height: h, channels: 3 } })
const webp = async (d, w, h, quality) => new Uint8Array(await asRaw(d, w, h).webp({ quality, smartSubsample: true, effort: 4 }).toBuffer())
const bumpFile = async (d, w, h, quality) => new Uint8Array(await asRaw(d, w, h).jpeg({ quality, chromaSubsampling: '4:4:4', mozjpeg: true }).toBuffer())
const put = (doc, m, slot, image, mime = 'image/webp') => {
  const t = doc.createTexture().setImage(image).setMimeType(mime)
  if (mime === 'image/webp') doc.createExtension(EXTTextureWebP).setRequired(true)
  m[`set${slot}Texture`](t)
  return t
}
function spread(d, e, n, mask) {
  let a = 0, q = 0, k = 0
  for (let i = 0; i < n; i += 7) if (!mask || mask[i]) { const v = d[i * 3 + e]; a += v; q += v * v; k++ }
  a /= k || 1
  return [a / 255, Math.sqrt(Math.max(0, q / (k || 1) - a * a)) / 255]
}

function share(set, budget, size, most = 4096) {
  const S = set.map((s) => size(s)), need = set.map((s, i) => (S[i] ? s.a3 / (Math.max(s.a2, 1e-4) * S[i][0] * S[i][1]) : 0)), all = set.reduce((n, s) => n + s.a3, 0)
  const main = need[set.reduce((b, s, i) => (S[i] && (!S[b] || s.a3 > set[b].a3) ? i : b), 0)], want = need.map((v, i) => (set[i].a3 < all * 0.1 ? Math.min(v, main) : v))
  const scale = (K) => set.map((s, i) => (S[i] ? Math.min(1, most / Math.max(...S[i]), Math.sqrt(K * want[i])) : 0)), sum = (f) => f.reduce((n, v, i) => n + (S[i] ? v * v * S[i][0] * S[i][1] : 0), 0)
  let lo = 0, hi = 1e14
  for (let q = 0; q < 400; q++) {
    const m = lo ? Math.sqrt(lo * hi) : hi / 1e3
    if (sum(scale(m)) > budget * budget) hi = m
    else { if (lo === m) break; lo = m; if (hi / lo < 1.0001) break }
    if (!lo && hi < 1e-9) break
  }
  const f = scale(lo || hi)
  if (set.length === 1 && S[0]) f[0] = Math.min(1, budget / Math.max(...S[0]), most / Math.max(...S[0]))
  return S.map((s, i) => s && s.map((v) => Math.max(8, Math.min(v, Math.round((v * f[i]) / 4) * 4))))
}

async function colours(x, w, h, look) {
  const n = w * h, map = new Uint8Array(n * 3), orm = new Uint8Array(n * 3), c = x.map ? await raw(x.map.image, w, h) : null, cf = x.cf
  if (x.sg) {
    const s = x.sg.image ? await raw(x.sg.image, w, h, 4) : null, [f0, f1, f2] = x.sf, every = look?.every
    for (let i = 0; i < n; i++) {
      const i3 = i * 3, i4 = i * 4, F0 = (s ? LIN[s[i4]] : 1) * f0, F1 = (s ? LIN[s[i4 + 1]] : 1) * f1, F2 = (s ? LIN[s[i4 + 2]] : 1) * f2, m = every ? 1 : step(0.035, 0.15, Math.max(F0, F1, F2))
      let r = (c ? LIN[c[i3]] : 1) * cf[0] + m * F0, g = (c ? LIN[c[i3 + 1]] : 1) * cf[1] + m * F1, b = (c ? LIN[c[i3 + 2]] : 1) * cf[2] + m * F2
      const top = Math.max(r, g, b)
      if (top > 0.96) { r *= 0.96 / top; g *= 0.96 / top; b *= 0.96 / top }
      map[i3] = enc(r); map[i3 + 1] = enc(g); map[i3 + 2] = enc(b)
      orm[i3] = 255; orm[i3 + 1] = 255 * (1 - (s ? s[i4 + 3] / 255 : 1) * x.gf); orm[i3 + 2] = 255 * m
    }
  } else {
    const mr = x.mr ? await raw(x.mr.image, w, h) : null
    if (!c) for (let i = 0; i < n * 3; i++) map[i] = enc(cf[i % 3])
    else if (cf[0] === 1 && cf[1] === 1 && cf[2] === 1) map.set(c)
    else for (let i = 0; i < n * 3; i++) map[i] = enc(LIN[c[i]] * cf[i % 3])
    for (let i = 0; i < n; i++) { orm[i * 3] = 255; orm[i * 3 + 1] = Math.min(255, (mr ? mr[i * 3 + 1] : 255) * x.rf); orm[i * 3 + 2] = Math.min(255, (mr ? mr[i * 3 + 2] : 255) * x.mf) }
  }
  if (x.rough) { const a = await raw(x.rough.image, w, h); for (let i = 0; i < n; i++) orm[i * 3 + 1] = a[i * 3] }
  if (x.metal) { const a = await raw(x.metal.image, w, h); for (let i = 0; i < n; i++) orm[i * 3 + 2] = a[i * 3] }
  if (x.ao) { const a = await raw(x.ao.image, w, h); for (let i = 0; i < n; i++) orm[i * 3] = 255 - (255 - a[i * 3]) * x.ao.strength }
  for (let i = 1; i < n * 3; i += 3) if (orm[i] < 15) orm[i] = 15
  if (look) guess(look, map, orm, n)
  return { map, orm }
}
function guess(L, map, orm, n) {
  const pick = []
  for (let i = 0; i < n; i += 97) { const l = LIN[map[i * 3]] * 0.2126 + LIN[map[i * 3 + 1]] * 0.7152 + LIN[map[i * 3 + 2]] * 0.0722; if (l > 0.002) pick.push(l) }
  pick.sort((a, b) => a - b)
  const mid = L.abs ? 1 : pick[pick.length >> 1] || 0.1
  for (let i = 0; i < n; i++) {
    const i3 = i * 3, R = LIN[map[i3]], G = LIN[map[i3 + 1]], B = LIN[map[i3 + 2]], l = R * 0.2126 + G * 0.7152 + B * 0.0722, top = Math.max(R, G, B), low = Math.min(R, G, B), sat = top ? (top - low) / top : 0
    let m = L.metal ?? orm[i3 + 2] / 255, r = L.rough ?? orm[i3 + 1] / 255
    if (L.gold) {
      const [from, to, colourful, bright = 0.02] = L.gold, hue = top === R && R > low ? ((G - B) / (top - low)) * 60 : -99
      const is = step(from - 6, from + 4, hue) * (1 - step(to - 4, to + 6, hue)) * step(colourful - 0.08, colourful + 0.08, sat) * step(bright * 0.6, bright * 1.4, l)
      m = is * (L.metal ?? 1); r = is * (L.rough ?? 0.32) + (1 - is) * (L.else ?? 0.28)
    }
    if (L.silver) { const is = step(L.silver[0] * mid, L.silver[1] * mid, l) * (1 - step(L.silver[2] - 0.1, L.silver[2] + 0.1, sat)); m = is * (L.metal ?? 1) + (1 - is) * (L.ground ?? 0.2); r = is * r + (1 - is) * (L.else ?? 0.55) }
    if (L.warm) { const is = step(L.warm[0], L.warm[1], (R - B) / (top || 1)); m = is * (L.metal ?? 1); r = is * r + (1 - is) * (L.else ?? 0.8) }
    if (L.dirt) { const k = (1 - step(0.15, 0.7, l / mid)) * L.dirt; r += (0.85 - r) * k; m *= 1 - 0.6 * k }
    if (L.green) { const k = step(0.02, 0.2, (G - R) / (top || 1)) * L.green; m *= 1 - k; r += (0.8 - r) * k }
    if (L.floor && r < L.floor) r = L.floor
    orm[i3 + 1] = 255 * r; orm[i3 + 2] = 255 * m
  }
  if (L.gain) for (let i = 0; i < n * 3; i++) map[i] = enc(LIN[map[i]] * (Array.isArray(L.gain) ? L.gain[i % 3] : L.gain))
}

function lighten(doc, tris, error) {
  const have = count(doc), P = prims(doc)
  let worst = 0
  if (have <= tris) return 0
  for (const p of P) {
    const m = arr(p), n = m.pos.length / 3, A = new Float32Array(n * 5)
    for (let i = 0; i < n; i++) {
      if (m.N) for (let e = 0; e < 3; e++) A[i * 5 + e] = m.N[i * 3 + e]
      if (m.uv) { A[i * 5 + 3] = m.uv[i * 2]; A[i * 5 + 4] = m.uv[i * 2 + 1] }
    }
    const want = Math.max(24, Math.floor((m.idx.length / 3) * (tris / have))) * 3
    const [o, e] = MeshoptSimplifier.simplifyWithAttributes(m.idx, m.pos, 3, A, 5, [0.08, 0.08, 0.08, 0.4, 0.4], null, want, error, P.length > 1 ? ['LockBorder'] : [])
    worst = Math.max(worst, e * MeshoptSimplifier.getScale(m.pos, 3))
    if (m.N) upright(m.pos, o, m.N)
    p.setIndices(doc.createAccessor().setType('SCALAR').setArray(o).setBuffer(doc.getRoot().listBuffers()[0]))
    compactPrimitive(p)
  }
  return worst
}

function whole(src) {
  const nv = src.reduce((a, x) => a + x.pos.length, 0), ni = src.reduce((a, x) => a + x.idx.length, 0), J = { pos: new Float32Array(nv), idx: new Uint32Array(ni), at: [] }
  let v = 0, q = 0
  for (const x of src) {
    J.pos.set(x.pos, v)
    for (let i = 0; i < x.idx.length; i++) J.idx[q + i] = x.idx[i] + v / 3
    J.at.push([q / 3, x]); v += x.pos.length; q += x.idx.length
  }
  return J
}
function shell(J) {
  const n = J.pos.length / 3, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]
  for (let i = 0; i < J.pos.length; i++) { const e = i % 3; if (J.pos[i] < lo[e]) lo[e] = J.pos[i]; if (J.pos[i] > hi[e]) hi[e] = J.pos[i] }
  const g = 1e6 / Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]), H = 1 << Math.ceil(Math.log2(n * 2)), head = new Int32Array(H).fill(-1), next = new Int32Array(n), Q = new Int32Array(n * 3), to = new Uint32Array(n), pos = new Float32Array(n * 3)
  let k = 0
  for (let i = 0; i < n; i++) {
    const x = Math.round((J.pos[i * 3] - lo[0]) * g), y = Math.round((J.pos[i * 3 + 1] - lo[1]) * g), z = Math.round((J.pos[i * 3 + 2] - lo[2]) * g), h = ((Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 0) & (H - 1)
    let q = head[h]
    while (q >= 0 && !(Q[q * 3] === x && Q[q * 3 + 1] === y && Q[q * 3 + 2] === z)) q = next[q]
    if (q < 0) { q = k++; Q[q * 3] = x; Q[q * 3 + 1] = y; Q[q * 3 + 2] = z; pos[q * 3] = J.pos[i * 3]; pos[q * 3 + 1] = J.pos[i * 3 + 1]; pos[q * 3 + 2] = J.pos[i * 3 + 2]; next[q] = head[h]; head[h] = q }
    to[i] = q
  }
  const idx = new Uint32Array(J.idx.length)
  let o = 0
  for (let t = 0; t < J.idx.length; t += 3) { const a = to[J.idx[t]], b = to[J.idx[t + 1]], c = to[J.idx[t + 2]]; if (a !== b && b !== c && a !== c) { idx[o++] = a; idx[o++] = b; idx[o++] = c } }
  return { pos: pos.slice(0, k * 3), idx: idx.slice(0, o), to }
}
function finder(J) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(J.pos, 3))
  g.setIndex(new THREE.BufferAttribute(J.idx.slice(), 1))
  const bvh = new MeshBVH(g, { maxLeafTris: 6, indirect: true }), ray = new THREE.Ray(), p = new THREE.Vector3(), r = {}, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), w = new THREE.Vector3()
  const at = (t, q) => {
    A.fromArray(J.pos, J.idx[t * 3] * 3); B.fromArray(J.pos, J.idx[t * 3 + 1] * 3); C.fromArray(J.pos, J.idx[t * 3 + 2] * 3)
    THREE.Triangle.getBarycoord(q, A, B, C, w) ?? w.set(1, 0, 0)
    return [t, w.x, w.y, w.z]
  }
  const find = (x, y, z, nx, ny, nz, reach) => {
    ray.origin.set(x + nx * reach, y + ny * reach, z + nz * reach)
    ray.direction.set(-nx, -ny, -nz)
    const hit = bvh.raycastFirst(ray, THREE.FrontSide, 0, reach * 2)
    if (hit) return at(hit.faceIndex, hit.point)
    p.set(x, y, z)
    bvh.closestPointToPoint(p, r)
    return at(r.faceIndex, r.point)
  }
  find.bvh = bvh
  return find
}
function apart(S, J, bvh, gap, long) {
  const n = S.pos.length / 3, N = smooth(S), ray = new THREE.Ray(), known = new Float32Array(n).fill(-1), RAYS = n > 3e5 ? 10 : 18, eps = long * 2e-4
  let d = new Float32Array(n), thin = 0
  const open = (i) => {
    if (known[i] >= 0) return known[i]
    const a = N[i * 3], b = N[i * 3 + 1], c = N[i * 3 + 2], s = c >= 0 ? 1 : -1, u = -1 / (s + c), v = a * b * u
    let k = 0
    for (let q = 0; q < RAYS; q++) {
      const w = (q + 0.5) / RAYS, r = Math.sqrt(w), f = q * 2.399963, x = r * Math.cos(f), y = r * Math.sin(f), z = Math.sqrt(1 - w)
      ray.direction.set(x * (1 + s * a * a * u) + y * v + z * a, x * s * v + y * (s + b * b * u) + z * b, -x * s * a - y * b + z * c)
      ray.origin.set(S.pos[i * 3] + a * eps, S.pos[i * 3 + 1] + b * eps, S.pos[i * 3 + 2] + c * eps)
      if (!bvh.raycastFirst(ray, THREE.DoubleSide, 0, long)) k++
    }
    return (known[i] = k / RAYS)
  }
  for (let i = 0; i < n; i++) {
    const a = N[i * 3], b = N[i * 3 + 1], c = N[i * 3 + 2]
    ray.origin.set(S.pos[i * 3], S.pos[i * 3 + 1], S.pos[i * 3 + 2]); ray.direction.set(-a, -b, -c)
    const hit = bvh.raycastFirst(ray, THREE.BackSide, 1e-7, gap)
    if (!hit || open(i) >= open(S.to[J.idx[hit.faceIndex * 3]]) - 0.08) continue
    ray.origin.set(S.pos[i * 3] + a * eps, S.pos[i * 3 + 1] + b * eps, S.pos[i * 3 + 2] + c * eps); ray.direction.set(a, b, c)
    const room = bvh.raycastFirst(ray, THREE.DoubleSide, 0, gap * 3)
    d[i] = Math.min(gap - hit.distance, room ? room.distance / 3 : gap); thin++
  }
  if (thin < 12) return 0
  for (let pass = 0; pass < 2; pass++) {
    const sum = d.slice(), k = new Float32Array(n).fill(1)
    for (let t = 0; t < S.idx.length; t += 3) for (const [p, q] of [[0, 1], [1, 2], [2, 0]]) { const i = S.idx[t + p], j = S.idx[t + q]; sum[i] += d[j]; sum[j] += d[i]; k[i]++; k[j]++ }
    for (let i = 0; i < n; i++) if (d[i]) d[i] = sum[i] / k[i]
  }
  for (let i = 0; i < n * 3; i++) S.pos[i] += N[i] * d[(i / 3) | 0]
  return thin / n
}
function mend(m) {
  const n = m.pos.length / 3, idx = m.idx.slice(), P = [], N = [], T = []
  for (let t = 0; t < idx.length; t += 3) {
    const i = idx[t] * 3, j = idx[t + 1] * 3, q = idx[t + 2] * 3, a = m.pos[j] - m.pos[i], b = m.pos[j + 1] - m.pos[i + 1], c = m.pos[j + 2] - m.pos[i + 2], d = m.pos[q] - m.pos[i], e = m.pos[q + 1] - m.pos[i + 1], f = m.pos[q + 2] - m.pos[i + 2]
    let x = b * f - c * e, y = c * d - a * f, z = a * e - b * d
    const l = Math.hypot(x, y, z)
    if (!l) continue
    x /= l; y /= l; z /= l
    for (let k = 0; k < 3; k++) {
      const v = m.idx[t + k], g = m.N[v * 3] * x + m.N[v * 3 + 1] * y + m.N[v * 3 + 2] * z
      if (g > 0.12) continue
      const h = [m.N[v * 3] + x * (0.6 - g), m.N[v * 3 + 1] + y * (0.6 - g), m.N[v * 3 + 2] + z * (0.6 - g)], r = Math.hypot(...h) || 1
      idx[t + k] = n + P.length / 3
      P.push(m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2]); N.push(h[0] / r, h[1] / r, h[2] / r); T.push(m.uv[v * 2], m.uv[v * 2 + 1])
    }
  }
  if (!P.length) return m
  const add = (a, b) => { const o = new Float32Array(a.length + b.length); o.set(a); o.set(b, a.length); return o }
  return { ...m, pos: add(m.pos, P), N: add(m.N, N), uv: add(m.uv, T), idx }
}
function sample(ph, u, v, c) {
  const U = u * ph.w - 0.5, V = v * ph.h - 0.5, X = Math.floor(U), Y = Math.floor(V), fx = U - X, fy = V - Y, x0 = ((X % ph.w) + ph.w) % ph.w, x1 = (x0 + 1) % ph.w, y0 = ((Y % ph.h) + ph.h) % ph.h, y1 = (y0 + 1) % ph.h
  const A = (y0 * ph.w + x0) * 3, B = (y0 * ph.w + x1) * 3, C = (y1 * ph.w + x0) * 3, E = (y1 * ph.w + x1) * 3
  for (let e = 0; e < 3; e++) c[e] = ph.d[A + e] * (1 - fx) * (1 - fy) + ph.d[B + e] * fx * (1 - fy) + ph.d[C + e] * (1 - fx) * fy + ph.d[E + e] * fx * fy
}

async function relay(src, L, error, look, long) {
  const J = whole(src), S = shell(J), far = L.tris < 1e4, near = finder(J), light = () => MeshoptSimplifier.simplify(S.idx, S.pos, 3, L.tris * 3, error, far ? ['Prune'] : [])
  let [idx, e] = light()
  const gap = Math.min(long * 0.02, 2.4 * e * MeshoptSimplifier.getScale(S.pos, 3)), thin = apart(S, J, near.bvh, gap, long)
  if (thin) [idx, e] = light()
  upright(S.pos, idx, smooth(S))
  const moved = e * MeshoptSimplifier.getScale(S.pos, 3), u = unwrap(S.pos, idx, L.map, far ? 3 : 4), n = u.from.length, N0 = smooth({ pos: S.pos, idx })
  let m = { pos: new Float32Array(n * 3), N: new Float32Array(n * 3), uv: u.uv, idx: u.idx }
  for (let i = 0; i < n; i++) for (let q = 0; q < 3; q++) { m.pos[i * 3 + q] = S.pos[u.from[i] * 3 + q]; m.N[i * 3 + q] = N0[u.from[i] * 3 + q] }
  m = mend(m)
  const sizes = share(src, far ? 1100 : 3600, (x) => x.pic.map?.size ?? x.pic.any ?? [8, 8])
  for (const [i, x] of src.entries()) { const [w, h] = sizes[i], c = await colours(x.pic, w, h, look); x.photo = { w, h, d: c.map }; x.shine = { w, h, d: c.orm } }
  const reach = Math.max(moved * 2.5, long * 0.004, thin ? gap * 1.3 : 0), M = L.map, k2 = far ? 2 : 1, W = M * k2, keep = new Float32Array(W * W * 3), part = new Int16Array(W * W).fill(-1), sum = new Float32Array(M * M * 6), hits = new Uint8Array(M * M), c = [0, 0, 0], p = [0, 0, 0], o = [0, 0, 0]
  raster(m.uv, m.idx, W, W, (i, a, b, d, t) => {
    const [i0, i1, i2] = [m.idx[t * 3] * 3, m.idx[t * 3 + 1] * 3, m.idx[t * 3 + 2] * 3]
    for (let q = 0; q < 3; q++) { p[q] = m.pos[i0 + q] * a + m.pos[i1 + q] * b + m.pos[i2 + q] * d; o[q] = m.N[i0 + q] * a + m.N[i1 + q] * b + m.N[i2 + q] * d }
    const l = Math.hypot(o[0], o[1], o[2]) || 1, [f, wa, wb, wc] = near(p[0], p[1], p[2], o[0] / l, o[1] / l, o[2] / l, reach)
    let k = J.at.length - 1
    while (J.at[k][0] > f) k--
    const [first, x] = J.at[k], [q0, q1, q2] = [0, 1, 2].map((q) => x.idx[(f - first) * 3 + q] * 2), U = x.uv[q0] * wa + x.uv[q1] * wb + x.uv[q2] * wc, V = x.uv[q0 + 1] * wa + x.uv[q1 + 1] * wb + x.uv[q2 + 1] * wc
    part[i] = k; keep[i * 3] = U; keep[i * 3 + 1] = V
    const at = ((Math.floor(i / W) / k2) | 0) * M + (((i % W) / k2) | 0)
    sample(x.photo, U, V, c); for (let q = 0; q < 3; q++) sum[at * 6 + q] += LIN[Math.round(c[q])]
    sample(x.shine, U, V, c); for (let q = 0; q < 3; q++) sum[at * 6 + 3 + q] += c[q]
    hits[at]++
  })
  const map = new Uint8Array(M * M * 3), orm = new Uint8Array(M * M * 3)
  for (let i = 0; i < M * M; i++) if (hits[i]) for (let q = 0; q < 3; q++) { map[i * 3 + q] = enc(sum[i * 6 + q] / hits[i]); orm[i * 3 + q] = sum[i * 6 + 3 + q] / hits[i] }
  const nw = L.nrm, R = W / (nw * 2), wrap = (v, w) => ((Math.floor(v * w) % w) + w) % w
  const nrm = await normalMap(m, nw, nw, (i, a, b, d, t, out) => {
    const g = Math.min(W - 1, Math.floor(((i % (nw * 2)) + 0.5) * R)) + Math.min(W - 1, Math.floor((Math.floor(i / (nw * 2)) + 0.5) * R)) * W
    if (part[g] < 0) return false
    const C = src[part[g]].carve, z = (wrap(keep[g * 3 + 1], C.h) * C.w + wrap(keep[g * 3], C.w)) * 3
    out[0] = C.d[z]; out[1] = C.d[z + 1]; out[2] = C.d[z + 2]
    return !!(out[0] || out[1] || out[2])
  }, 'raw')
  for (const x of src) x.photo = x.shine = null
  return { m, map, orm, nrm, hits, moved, charts: u.charts, used: u.used, thin }
}

function trim(doc, boxes) {
  const b = getBounds(doc.getRoot().listScenes()[0]), c = [(b.min[0] + b.max[0]) / 2, b.min[1], (b.min[2] + b.max[2]) / 2]
  let gone = 0
  for (const p of prims(doc)) {
    const m = arr(p), o = []
    for (let t = 0; t < m.idx.length; t += 3) {
      const q = [0, 1, 2].map((e) => (m.pos[m.idx[t] * 3 + e] + m.pos[m.idx[t + 1] * 3 + e] + m.pos[m.idx[t + 2] * 3 + e]) / 3 - c[e])
      if (boxes.some(([x0, y0, z0, x1, y1, z1]) => q[0] >= x0 && q[0] <= x1 && q[1] >= y0 && q[1] <= y1 && q[2] >= z0 && q[2] <= z1)) gone++
      else o.push(m.idx[t], m.idx[t + 1], m.idx[t + 2])
    }
    if (!o.length) { p.dispose(); continue }
    p.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(o)).setBuffer(doc.getRoot().listBuffers()[0]))
    compactPrimitive(p)
  }
  return gone
}
function crumbs(doc, least) {
  let gone = 0
  for (const p of prims(doc)) {
    const m = arr(p), n = m.pos.length / 3, up = new Int32Array(n).map((_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }, key = new Map()
    for (let i = 0; i < n; i++) { const k = `${Math.fround(m.pos[i * 3])},${Math.fround(m.pos[i * 3 + 1])},${Math.fround(m.pos[i * 3 + 2])}`, q = key.get(k); if (q === undefined) key.set(k, i); else up[top(i)] = top(q) }
    for (let t = 0; t < m.idx.length; t += 3) { const a = top(m.idx[t]); up[top(m.idx[t + 1])] = a; up[top(m.idx[t + 2])] = a }
    const size = new Map(), o = []
    for (let t = 0; t < m.idx.length; t += 3) { const a = top(m.idx[t]); size.set(a, (size.get(a) ?? 0) + 1) }
    for (let t = 0; t < m.idx.length; t += 3) if (size.get(top(m.idx[t])) >= least) o.push(m.idx[t], m.idx[t + 1], m.idx[t + 2])
    gone += (m.idx.length - o.length) / 3
    if (!o.length) { p.dispose(); continue }
    p.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(o)).setBuffer(doc.getRoot().listBuffers()[0]))
    compactPrimitive(p)
  }
  return gone
}

async function build(w) {
  const t0 = Date.now(), K = MORE[w.id] ?? {}, say = { id: w.id, notes: [] }
  let file = path.join(ROOT, K.source ?? w.source)
  if (/\.(obj|ply|stl)$/i.test(file)) {
    const g = `${TEMP}/${w.id}.glb`
    if (!fs.existsSync(g)) execFileSync('node', ['--max-old-space-size=9000', ROOT + '/tools/mesh_glb.mjs', file, g, K.up ?? 'yup'])
    file = g
  }
  const doc = quiet(await openSource(io, file)), root = doc.getRoot(), pics = new Map(), pick = (t) => t && { image: t.getImage(), size: t.getSize() }
  if (!root.listBuffers().length) doc.createBuffer()
  for (const m of root.listMaterials()) {
    const sg = m.getExtension('KHR_materials_pbrSpecularGlossiness'), based = m.getBaseColorTexture(), tex = sg?.getDiffuseTexture() ?? based ?? m.getEmissiveTexture(), info = sg ? sg.getDiffuseTextureInfo() : based ? m.getBaseColorTextureInfo() : m.getEmissiveTextureInfo(), T = info?.getExtension('KHR_texture_transform')
    const n = m.getNormalTexture(), a = m.getOcclusionTexture(), alpha = m.getBaseColorFactor()[3], name = `m${pics.size}`
    const x = {
      map: pick(tex), nrm: n && { ...pick(n), scale: m.getNormalScale() }, ao: a && { ...pick(a), strength: m.getOcclusionStrength() }, mr: sg ? null : pick(m.getMetallicRoughnessTexture()),
      cf: sg ? sg.getDiffuseFactor() : tex && !based ? [1, 1, 1, 1] : m.getBaseColorFactor(), mf: m.getMetallicFactor(), rf: m.getRoughnessFactor(),
      sg: sg && (pick(sg.getSpecularGlossinessTexture()) ?? {}), sf: sg?.getSpecularFactor(), gf: sg?.getGlossinessFactor(), alpha,
      glass: !K.solid && !sg && m.getAlphaMode() === 'BLEND' && alpha < 0.7, set: T?.getTexCoord() ?? info?.getTexCoord() ?? 0, move: T && { o: T.getOffset(), r: T.getRotation(), s: T.getScale() },
    }
    if (K.photo?.[name]) { const o = root.listMaterials()[+K.photo[name].slice(1)]; x.map = pick(o.getEmissiveTexture() ?? o.getBaseColorTexture()); x.glass = false }
    if (K.hall) {
      const at = (f) => `${ROOT}/design/hall/kit/${K.hall}/${pics.size}_${f}.png`, load = async (f) => fs.existsSync(at(f)) && { image: fs.readFileSync(at(f)), size: await sharp(at(f), { limitInputPixels: false }).metadata().then((d) => [d.width, d.height]) }
      const even = await load('even'), shine = await load('shine'), skin = await load('skin')
      if (even) { x.map = even; x.cf = [1, 1, 1, 1]; x.sg = null; x.sf = x.gf = undefined; if (sg) { x.mf = 1; x.rf = 1 } }
      if (shine) x.rough = shine
      if (skin) x.metal = skin
    }
    x.any = x.map?.size ?? x.nrm?.size ?? x.mr?.size ?? x.ao?.size
    pics.set(name, x)
    m.setName(name)
  }
  if (!pics.size) { const m = doc.createMaterial('m0'); pics.set('m0', { cf: [1, 1, 1, 1], mf: 1, rf: 1, set: 0 }); for (const p of prims(doc)) p.setMaterial(m) }
  const buf0 = root.listBuffers()[0], acc = (d, type, array, buf) => d.createAccessor().setType(type).setArray(array).setBuffer(buf)
  for (const p of prims(doc)) {
    if (p.getMode() !== 4 || (K.drop && p.getMaterial() && K.drop.includes(nameOf(p)))) { p.dispose(); continue }
    if (!p.getMaterial()) p.setMaterial(root.listMaterials()[0])
    const x = pics.get(nameOf(p))
    let uv = p.getAttribute('TEXCOORD_' + x.set) ?? p.getAttribute('TEXCOORD_0')
    for (const s of p.listSemantics()) if (s !== 'POSITION' && s !== 'NORMAL') p.setAttribute(s, null)
    if (uv && x.move) {
      const n = uv.getCount(), o = new Float32Array(n * 2), e = [], c = Math.cos(x.move.r), s = Math.sin(x.move.r)
      for (let i = 0; i < n; i++) { uv.getElement(i, e); const X = e[0] * x.move.s[0], Y = e[1] * x.move.s[1]; o[i * 2] = c * X + s * Y + x.move.o[0]; o[i * 2 + 1] = -s * X + c * Y + x.move.o[1] }
      uv = acc(doc, 'VEC2', o, buf0)
    }
    p.setAttribute('TEXCOORD_0', uv ?? acc(doc, 'VEC2', new Float32Array(p.getAttribute('POSITION').getCount() * 2), buf0))
    if (!p.getIndices()) p.setIndices(acc(doc, 'SCALAR', Uint32Array.from({ length: p.getAttribute('POSITION').getCount() }, (_, i) => i), buf0))
  }
  for (const m of root.listMaterials()) {
    for (const x of m.listExtensions()) m.setExtension(x.extensionName, null)
    m.setBaseColorTexture(null).setNormalTexture(null).setOcclusionTexture(null).setEmissiveTexture(null).setMetallicRoughnessTexture(null).setEmissiveFactor([0, 0, 0]).setMetallicFactor(1).setRoughnessFactor(1).setBaseColorFactor([1, 1, 1, 1]).setAlphaMode('OPAQUE').setDoubleSided(true).setNormalScale(1).setOcclusionStrength(1)
  }
  for (const x of root.listExtensionsUsed()) x.dispose()
  for (const t of root.listTextures()) t.dispose()
  for (const a of root.listAnimations()) a.dispose()
  for (const s of root.listSkins()) s.dispose()
  if (prims(doc).some((p) => !p.getAttribute('NORMAL'))) for (const p of prims(doc)) p.setAttribute('NORMAL', null)
  await doc.transform(dequantize(), flatten(), join({ keepNamed: false }), weld())
  const corners = () => prims(doc).reduce((n, p) => n + p.getAttribute('POSITION').getCount(), 0) / count(doc)
  const own = !K.newNormals && prims(doc).every((p) => p.getAttribute('NORMAL')) && corners() < 0.95
  if (!own && prims(doc).some((p) => p.getAttribute('NORMAL'))) { for (const p of prims(doc)) p.setAttribute('NORMAL', null); await doc.transform(weld()) }
  for (const nd of root.listNodes()) { const m = nd.getMesh(); if (m) { transformMesh(m, nd.getWorldMatrix()); nd.setMatrix([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]) } }
  const rot = new THREE.Matrix4(), scene = root.listScenes()[0]
  let f = K.factor ?? FACTOR[w.id]
  for (const [a, q] of K.turn ?? []) rot.premultiply(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(+(a === 'x'), +(a === 'y'), +(a === 'z')), (q * Math.PI) / 180))
  if (K.fit) {
    for (const m of root.listMeshes()) transformMesh(m, rot.elements)
    rot.identity()
    const b = getBounds(scene), s = [0, 1, 2].map((e) => b.max[e] - b.min[e]), long = K.fit[0] === 'max' ? Math.max(...s) : s['xyz'.indexOf(K.fit[0])]
    f = K.fit[1] / long
    say.notes.push(`file box after the turn ${s.map((v) => +v.toPrecision(5)).join(' x ')}`)
  }
  if (!f) throw new Error('its size is not known')
  for (const m of root.listMeshes()) transformMesh(m, new THREE.Matrix4().makeScale(f, f, f).premultiply(rot).elements)
  say.source = count(doc)
  if (K.shift) for (const p of prims(doc)) { const s = K.shift[nameOf(p)]; if (s) { const a = p.getAttribute('POSITION'), v = new Float32Array(a.getArray()); for (let i = 0; i < v.length; i++) v[i] += s[i % 3]; p.setAttribute('POSITION', acc(doc, 'VEC3', v, buf0)) } }
  if (K.cut) say.notes.push(`${trim(doc, K.cut)} triangles cut away`)
  if (K.crumbs) say.notes.push(`${crumbs(doc, K.crumbs)} triangles of loose crumbs left out`)
  const b = getBounds(scene), move = new THREE.Matrix4().makeTranslation(-(b.min[0] + b.max[0]) / 2, -b.min[1] - (K.sink ?? 0), -(b.min[2] + b.max[2]) / 2)
  for (const m of root.listMeshes()) transformMesh(m, move.elements)
  say.size = [0, 1, 2].map((e) => +(b.max[e] - b.min[e]).toFixed(4))
  say.kept = count(doc)
  if (K.sink) { say.sink = K.sink; say.notes.push(`the lowest ${(K.sink * 100).toFixed(1)} cm, a pin or tang, lies below height 0, inside the stand`) }
  if (prims(doc).length > 1) say.parts = prims(doc).map((p) => { const lo = p.getAttribute('POSITION').getMin([]), hi = p.getAttribute('POSITION').getMax([]); return [nameOf(p), ...lo.map((v) => +v.toFixed(4)), ...hi.map((v) => +v.toFixed(4))] })
  const long = Math.max(...say.size), wantFull = !has('--far') && !has('--near') && !has('--light'), big = say.kept > 9e5
  light(doc, long, wantFull ? { ao: big ? 24 : 32, key: big ? 5 : 8, rim: big ? 4 : 6, keep: own } : { ao: 0, key: 0, rim: 0, keep: own })
  const isGlass = (p) => pics.get(nameOf(p))?.glass, solid = (d) => prims(d).filter((p) => !isGlass(p))
  const src = solid(doc).map((p) => { const m = arr(p); return { ...m, name: nameOf(p), pic: pics.get(nameOf(p)), a3: area3(m), a2: area2(m) } }), panes = prims(doc).filter(isGlass).map((p) => ({ ...arr(p), x: pics.get(nameOf(p)) }))
  const A3 = src.reduce((a, x) => a + x.a3, 0), need = Math.sqrt(src.reduce((a, x) => a + x.a3 / Math.max(0.05, Math.min(1, x.a2)), 0)) / TEXEL, look = K.look
  say.area = +A3.toFixed(4); say.need = Math.round(need); say.greens = []
  for (const x of src) if (x.pic.nrm && x.up === undefined) {
    const [W, H] = x.pic.nrm.size.map((v) => Math.min(v, 2048)), g = green(await raw(x.pic.nrm.image, W, H), W, H)
    x.up = K.green ? K.green === 'up' : g > -0.04
    say.greens.push(+g.toFixed(2))
  }
  const bump = async (x, W, H) => {
    const d = await raw(x.pic.nrm.image, W, H), s = x.pic.nrm.scale ?? 1
    for (let k = 0; k < d.length; k += 3) {
      const a = (d[k] / 127.5 - 1) * s, q = (d[k + 1] / 127.5 - 1) * s * (x.up ? -1 : 1), c = Math.max(0.05, d[k + 2] / 127.5 - 1), l = Math.hypot(a, q, c) || 1
      d[k] = Math.round((a / l) * 127.5 + 127.5); d[k + 1] = Math.round((q / l) * 127.5 + 127.5); d[k + 2] = Math.round((c / l) * 127.5 + 127.5)
    }
    return d
  }
  const bumpSize = (x) => x.pic.nrm?.size ?? x.pic.any ?? [1024, 1024]
  if (!wantFull || !has('--full')) for (const [i, [W, H]] of share(src, 4096, bumpSize).entries()) { const x = src[i]; x.carve = { w: W, h: H, d: carving(x, W, H, x.pic.nrm && (await bump(x, W, H))) } }

  const finish = async (name, d, more) => {
    for (const m of d.getRoot().listMaterials()) if (!prims(d).some((p) => p.getMaterial() === m)) m.dispose()
    const out = path.join(OUT, `${w.id}${name === 'near' ? '' : '.' + name}.glb`), tris = count(d), gpu = d.getRoot().listTextures().reduce((n, t) => { const z = t.getSize(); return n + (z[0] * z[1] * 16) / 3 }, 0) / 1048576
    const q = name === 'full' ? { quantizePosition: 16, quantizeNormal: 12, quantizeTexcoord: 16 } : { quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 14 }
    await d.transform(prune({ keepAttributes: true }), unpartition(), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizeColor: 8, ...q }))
    await io.write(out + '.part.glb', d)
    fs.renameSync(out + '.part.glb', out)
    say.levels[name] = { triangles: tris, bytes: fs.statSync(out).size, gpu: +gpu.toFixed(1), ...more }
  }
  const fresh = () => {
    const d = quiet(new Document()), buf = d.createBuffer(), mesh = d.createMesh('work')
    d.createScene('work').addChild(d.createNode('work').setMesh(mesh))
    const add = (g, m) => {
      const p = d.createPrimitive().setMaterial(m).setIndices(acc(d, 'SCALAR', g.idx.slice(), buf))
      for (const [k, t, a] of [['POSITION', 'VEC3', g.pos], ['NORMAL', 'VEC3', g.N], ['TEXCOORD_0', 'VEC2', g.uv], ['COLOR_0', 'VEC4', g.col]]) if (a) p.setAttribute(k, acc(d, t, a.slice(), buf))
      mesh.addPrimitive(p)
      return p
    }
    return { d, add, stuff: (name) => d.createMaterial(name).setDoubleSided(true).setMetallicFactor(1).setRoughnessFactor(1).setExtras({ green: 'down' }) }
  }
  const glaze = (F) => { for (const g of panes) F.add({ ...g, uv: null }, F.stuff('glass').setAlphaMode('BLEND').setBaseColorFactor([g.x.cf[0], g.x.cf[1], g.x.cf[2], Math.min(0.22, g.x.alpha)]).setMetallicFactor(0).setRoughnessFactor(0.04)) }
  const dress = async (d, m, g, x, L, size, name, T) => {
    const [cw, ch] = size.map ?? [16, 16], c = await colours(x.pic, cw, ch, look), mask = cover(g.uv, g.idx, cw, ch), n = cw * ch
    if (x.pic.any) {
      const same = name === 'full' && x.pic.map && cw === x.pic.map.size[0] && !x.pic.sg && !look?.gain && x.pic.cf.slice(0, 3).every((v) => v === 1) && x.pic.map.image[0] === 0xff && x.pic.map.image[1] === 0xd8
      if (same) put(d, m, 'BaseColor', x.pic.map.image, 'image/jpeg')
      else { const o = c.map.slice(); fill(o, cw, ch, mask); put(d, m, 'BaseColor', await webp(o, cw, ch, L.q)) }
      ;(T.map ??= []).push(`${cw}x${ch}${same ? ' as it was' : ''}`)
    } else m.setBaseColorFactor([...x.pic.cf.slice(0, 3), 1])
    const [ow, oh] = size.orm ?? [16, 16], [am, as] = spread(c.orm, 0, n, mask), [rm, rs] = spread(c.orm, 1, n, mask), [mm, ms] = spread(c.orm, 2, n, mask)
    ;(T.rough ??= []).push(+rm.toFixed(2)); (T.metal ??= []).push(+mm.toFixed(2))
    if (!x.pic.any || (as < 0.01 && rs < 0.012 && ms < 0.012)) { m.setMetallicFactor(+mm.toFixed(3)).setRoughnessFactor(+rm.toFixed(3)); return }
    fill(c.orm, cw, ch, mask)
    const o = cw === ow && ch === oh ? c.orm : await asRaw(c.orm, cw, ch).resize(ow, oh, { fit: 'fill' }).raw().toBuffer(), t = put(d, m, 'MetallicRoughness', await webp(o, ow, oh, 90))
    if (as >= 0.01) m.setOcclusionTexture(t)
    ;(T.orm ??= []).push(`${ow}x${oh}`)
  }
  const sized = (L, budget) => { const a = share(src, budget, (x) => x.pic.any), r = Math.min(1, L.orm / budget), n = share(src, Math.max(L.nrm, budget), bumpSize); return src.map((_, i) => ({ map: a[i], orm: a[i]?.map((v) => Math.max(8, Math.round((v * r) / 4) * 4)), nrm: n[i] })) }
  const cols = new Map(prims(doc).map((p) => [nameOf(p), p.getAttribute('COLOR_0') && new Uint8Array(p.getAttribute('COLOR_0').getArray())]))

  if (wantFull) {
    const budget = Math.min(8192, Math.max(FULL.map, Math.ceil(need / 1024) * 1024)), L = { ...FULL, orm: w.room === 'bidri' || K.fineShine ? 4096 : FULL.orm }, T = {}, size = sized(L, budget), F = fresh()
    T.mmPerTexel = +((1e3 * Math.sqrt(src[0].a3 / Math.max(1e-6, src[0].a2))) / (size[0].map?.[0] ?? 1)).toFixed(3)
    for (const [i, x] of src.entries()) {
      const m = F.stuff('work'), p = F.add(x, m), c = cols.get(x.name)
      if (c) p.setAttribute('COLOR_0', F.d.createAccessor().setType('VEC4').setArray(c).setNormalized(true).setBuffer(F.d.getRoot().listBuffers()[0]))
      await dress(F.d, m, x, x, L, size[i], 'full', T)
      if (x.pic.nrm) { const [nw, nh] = size[i].nrm, n = await bump(x, nw, nh); fill(n, nw, nh, cover(x.uv, x.idx, nw, nh)); put(F.d, m, 'Normal', await bumpFile(n, nw, nh, 93), 'image/jpeg'); (T.nrm ??= []).push(`${nw}x${nh}`) }
    }
    glaze(F)
    T.narrow = +(src.reduce((a, x, i) => a + (x.pic.any ? narrow(x, ...size[i].map)[1] * x.a3 : 0), 0) / A3).toFixed(3)
    say.levels ??= {}
    await finish('full', F.d, T)
  }
  say.levels ??= {}
  const laid = async (name, L, error) => {
    const r = await relay(src, L, error, look, long), F = fresh(), m = F.stuff('work'), M = L.map
    F.add(r.m, m)
    light(F.d, long, name === 'far' ? { ao: 64, key: 12, rim: 8, keep: true } : { ao: 48, key: 10, rim: 8, keep: true })
    fill(r.map, M, M, r.hits); put(F.d, m, 'BaseColor', await webp(r.map, M, M, L.q))
    const shade = spread(r.orm, 0, M * M, r.hits)[1]; fill(r.orm, M, M, r.hits)
    const t = put(F.d, m, 'MetallicRoughness', await webp(await asRaw(r.orm, M, M).resize(L.orm, L.orm).raw().toBuffer(), L.orm, L.orm, 88)); if (shade > 0.01) m.setOcclusionTexture(t)
    put(F.d, m, 'Normal', await bumpFile(r.nrm, L.nrm, L.nrm, name === 'far' ? 88 : 92), 'image/jpeg')
    if (name === 'near') glaze(F)
    await finish(name, F.d, { movedMm: +(r.moved * 1e3).toFixed(2), layout: 'new', charts: r.charts, used: +r.used.toFixed(2), thin: +r.thin.toFixed(2), map: [`${M}x${M}`], nrm: [`${L.nrm}x${L.nrm}`], orm: [`${L.orm}x${L.orm}`] })
  }
  if (!has('--far') && !has('--full')) {
    const L = { ...NEAR, ...K.near }, F = fresh(), allowed = Math.min(long * 0.004, long < 0.6 ? 0.0005 : 1e9), error = K.hall ? K.nearError ?? 0.012 : Math.min(K.nearError ?? 1, (allowed * 0.5) / long)
    const J = whole(src), S = shell(J), gap = count(doc) > L.tris ? Math.min(long * 0.006, 2.4 * MeshoptSimplifier.simplify(S.idx, S.pos, 3, L.tris * 3, error)[1] * MeshoptSimplifier.getScale(S.pos, 3)) : 0, thin = gap > 2e-5 ? apart(S, J, finder(J).bvh, gap, long) : 0
    let v = 0
    for (const x of src) {
      const n = x.pos.length / 3, pos = thin ? new Float32Array(n * 3) : x.pos
      if (thin) for (let i = 0; i < n; i++) { const q = S.to[v + i] * 3; pos[i * 3] = S.pos[q]; pos[i * 3 + 1] = S.pos[q + 1]; pos[i * 3 + 2] = S.pos[q + 2] }
      v += n
      F.add({ ...x, pos }, F.stuff(x.name))
    }
    const moved = lighten(F.d, L.tris, error), got = count(F.d)
    if (!K.hall && got > L.tris * 1.02) say.notes.push(`near: ${L.tris} triangles are too few to keep within ${(allowed * 1e3).toFixed(2)} mm of the original in its own layout, it needs ${got}`)
    if (!K.keepLayout && (K.relay || got > Math.max(L.tris * 1.6, 5e4))) { say.notes.push(`near: with its own layout ${got} triangles`); await laid('near', L, error) }
    else {
      const T = { movedMm: +(moved * 1e3).toFixed(2), layout: 'own', thin: +thin.toFixed(2) }, size = sized(L, L.map)
      light(F.d, long, { ao: 48, key: 10, rim: 8, keep: false })
      for (const p of prims(F.d)) {
        const i = src.findIndex((x) => x.name === nameOf(p)), x = src[i], m = p.getMaterial(), g = arr(p), [nw, nh] = size[i].nrm, C = x.carve
        await dress(F.d, m, g, x, L, size[i], 'near', T)
        const n = await normalMap(g, nw, nh, (k, a, b2, c2, t, o) => {
          const z = (Math.min(C.h - 1, Math.floor((Math.floor(k / (nw * 2)) + 0.5) * (C.h / (nh * 2)))) * C.w + Math.min(C.w - 1, Math.floor(((k % (nw * 2)) + 0.5) * (C.w / (nw * 2))))) * 3
          o[0] = C.d[z]; o[1] = C.d[z + 1]; o[2] = C.d[z + 2]
          return !!(o[0] || o[1] || o[2])
        }, 'raw')
        put(F.d, m, 'Normal', await bumpFile(n, nw, nh, 92), 'image/jpeg'); (T.nrm ??= []).push(`${nw}x${nh}`)
        m.setName('work')
      }
      glaze(F)
      await finish('near', F.d, T)
    }
  }
  if (!has('--near') && !has('--full')) await laid('far', { ...FAR, ...K.far }, K.farError ?? 0.012)
  say.turn = K.turn ?? []; say.factor = f; say.look = !look ? undefined : [Object.keys(look).some((k) => !['floor', 'gain', 'every'].includes(k)) && 'metalness and roughness are our estimate from the photograph', look.gain && `the photograph made ${Array.isArray(look.gain) ? look.gain.join(' / ') : look.gain} times as bright`, look.floor && `no spot smoother than roughness ${look.floor}`].filter(Boolean).join('; ') || undefined; say.ownNormals = own; say.seconds = Math.round((Date.now() - t0) / 1e3)
  say.peakGB = +(process.resourceUsage().maxRSS / 1048576).toFixed(2)
  const at = `${MADE}/${w.id}.json`, old = fs.existsSync(at) ? JSON.parse(fs.readFileSync(at, 'utf8')) : {}
  say.levels = { ...old.levels, ...say.levels }
  fs.writeFileSync(at, JSON.stringify(say, null, 1))
  return say
}

for (const id of only) {
  const w = WORKS.find((x) => x.id === id)
  if (!w) { console.log(id, 'not in the list'); continue }
  try {
    const s = await build(w), L = s.levels
    console.log(id, s.size.join(' x '), s.seconds + ' s', 'peak ' + s.peakGB + ' GB', Object.entries(L).map(([k, v]) => `${k} ${v.triangles} ${(v.bytes / 1e6).toFixed(2)} MB${v.movedMm !== undefined ? ' moved ' + v.movedMm : ''}${v.layout ? ' ' + v.layout : ''}`).join(' | '), 'need', s.need, 'mm/px', L.full?.mmPerTexel, 'metal', L.full?.metal?.join(), 'rough', L.full?.rough?.join(), 'narrow', L.full?.narrow, 'green', s.greens?.join(), s.ownNormals ? 'own normals' : 'new normals', s.notes.join('; '))
  } catch (e) { console.log(id, 'FAILED', e.stack?.slice(0, 600)) }
}

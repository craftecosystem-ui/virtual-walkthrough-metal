import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
const need = createRequire(path.join(process.cwd(), 'package.json')), load = (n) => import(pathToFileURL(need.resolve(n))), file = (n) => import(pathToFileURL(path.join(process.cwd(), 'node_modules', n)))
const [{ NodeIO }, THREE, BVH, { default: sharp }] = await Promise.all([load('@gltf-transform/core'), file('three/build/three.module.js'), file('three-mesh-bvh/build/index.module.js'), load('sharp')])
sharp.concurrency(1)
const here = path.dirname(fileURLToPath(import.meta.url)), [me, names, wide_ = '176', rays_ = '40'] = process.argv.slice(2), W = +wide_, H = Math.round(W * 9 / 16), RAYS = +rays_, dir = path.join(here, '../trial/rooms', me), out = path.join(here, '../shapes/trace')
fs.mkdirSync(out, { recursive: true })
let seed = 7; const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), skins = {}
const skin = async (n) => {
  if (skins[n]) return skins[n]
  const d = path.join(here, '../trial/skins', n), q = JSON.parse(fs.readFileSync(path.join(d, 'skin.json'), 'utf8')), S = 512
  const pic = async (f, linear) => { const { data } = await sharp(path.join(d, f)).resize(S, S, { fit: 'fill', kernel: linear ? 'nearest' : 'cubic' }).toColourspace('srgb').removeAlpha().raw().toBuffer({ resolveWithObject: true }); return data }
  const c = await pic(q.colour), r = typeof q.rough === 'string' ? await pic(q.rough) : null, m = typeof q.metal === 'string' ? await pic(q.metal) : null, nn = typeof q.normal === 'string' ? await pic(q.normal, true) : null, g = typeof q.glow === 'string' ? await pic(q.glow) : null
  return (skins[n] = { S, q, c, r, m, n: nn, g, ghost: n === 'stair-pane' })
}
const doc = await new NodeIO().read(path.join(dir, 'room.glb')), room = JSON.parse(fs.readFileSync(path.join(dir, 'room.json'), 'utf8')), P = [], N = [], U = [], K = [], list = []
for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) {
  const s = await skin(p.getMaterial().getName()), k = list.push(s) - 1, a = p.getAttribute('POSITION').getArray(), b = p.getAttribute('NORMAL'), u = p.getAttribute('TEXCOORD_0').getArray(), e = []
  for (const i of p.getIndices().getArray()) { P.push(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]); b.getElement(i, e); N.push(e[0], e[1], e[2]); U.push(u[i * 2], u[i * 2 + 1]) } for (let i = 0; i < p.getIndices().getCount() / 3; i++) K.push(k)
}
const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); const tree = new BVH.MeshBVH(geo, { indirect: true }), ray = new THREE.Ray()
const hit = (o, d, far) => { ray.origin.set(o[0], o[1], o[2]); ray.direction.set(d[0], d[1], d[2]); return tree.raycastFirst(ray, THREE.DoubleSide, 0, far) }
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }, on = (a, d, t) => [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const lamps = room.beams.map((b) => { const d = unit(sub(b.to, b.at)), x = unit(cross(Math.abs(d[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], d)), y = cross(d, x), half = b.cone ? (b.cone * Math.PI) / 360 : 0; return { ...b, d, x, y, cos: Math.cos(half), half } })
const reach = (l, p) => {
  const at = l.cone ? on(l.at, unit([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]), 0.03 * rnd()) : on(on(l.at, l.x, (rnd() - 0.5) * l.size[0]), l.y, (rnd() - 0.5) * l.size[1]), v = sub(at, p), r2 = Math.max(1e-4, dot(v, v)), r = Math.sqrt(r2), w = [v[0] / r, v[1] / r, v[2] / r], c = -dot(w, l.d)
  let f; if (l.cone) { if (c <= l.cos) return null; const t = Math.min(1, (c - l.cos) / Math.max(1e-4, (1 - l.cos) * l.blend)); f = (t * t * (3 - 2 * t)) / (4 * Math.PI) } else { if (c <= 0) return null; const lim = Math.cos((l.spread * Math.PI) / 360); if (c < lim) return null; f = c / 4 }
  return { w, r, e: f / r2 } }
const fetch_ = (s, u, v) => { const S = s.S, x = Math.min(S - 1, Math.floor((u / s.q.metres[0] - Math.floor(u / s.q.metres[0])) * S)), y = Math.min(S - 1, Math.floor((1 - (v / s.q.metres[1] - Math.floor(v / s.q.metres[1]))) * S)); return (y * S + x) * 3 }
const surf = (h, d) => {
  const i = h.faceIndex, s = list[K[i]], j = i * 9, a = [P[j], P[j + 1], P[j + 2]], e1 = sub([P[j + 3], P[j + 4], P[j + 5]], a), e2 = sub([P[j + 6], P[j + 7], P[j + 8]], a), p = [h.point.x, h.point.y, h.point.z], q = sub(p, a), d00 = dot(e1, e1), d01 = dot(e1, e2), d11 = dot(e2, e2), d20 = dot(q, e1), d21 = dot(q, e2), z = d00 * d11 - d01 * d01 || 1e-20, b = (d11 * d20 - d01 * d21) / z, c = (d00 * d21 - d01 * d20) / z, o = 1 - b - c, k = i * 6, u = U[k] * o + U[k + 2] * b + U[k + 4] * c, v = U[k + 1] * o + U[k + 3] * b + U[k + 5] * c, t = fetch_(s, u, v)
  let n = unit([0, 1, 2].map((m) => N[j + m] * o + N[j + 3 + m] * b + N[j + 6 + m] * c)); const flat = unit(cross(e1, e2)); if (dot(flat, d) > 0) return { p, black: true }
  if (s.n) { const u1 = U[k + 2] - U[k], v1 = U[k + 3] - U[k + 1], u2 = U[k + 4] - U[k], v2 = U[k + 5] - U[k + 1], det = u1 * v2 - u2 * v1 || 1e-12, T = unit([0, 1, 2].map((m) => (e1[m] * v2 - e2[m] * v1) / det)), B = unit([0, 1, 2].map((m) => (e2[m] * u1 - e1[m] * u2) / det)), x = (s.n[t] / 127.5 - 1) * s.q.normalScale, y = (s.n[t + 1] / 127.5 - 1) * s.q.normalScale, w = Math.max(0.05, s.n[t + 2] / 127.5 - 1); const m = unit([0, 1, 2].map((r) => T[r] * x + B[r] * y + n[r] * w)); if (dot(m, d) < -0.02) n = m }
  const col = [lin(s.c[t] / 255), lin(s.c[t + 1] / 255), lin(s.c[t + 2] / 255)], glow = Array.isArray(s.q.glow) ? s.q.glow : s.g ? s.q.glowColour.map((x, r) => x * lin(s.g[t + r] / 255)) : null
  return { p, n, flat, col, glow, rough: Math.max(0.06, s.r ? s.r[t] / 255 : s.q.rough ?? 0.5), metal: s.m ? s.m[t] / 255 : s.q.metal ?? 0 } }
const brdf = (s, V, L) => { const nl = dot(s.n, L), nv = Math.max(0.02, dot(s.n, V)); if (nl <= 0) return null; const h = unit([V[0] + L[0], V[1] + L[1], V[2] + L[2]]), nh = Math.max(0, dot(s.n, h)), vh = Math.max(0, dot(V, h)), a = s.rough * s.rough, a2 = a * a, D = a2 / (Math.PI * (nh * nh * (a2 - 1) + 1) ** 2), g = (x) => 2 * x / (x + Math.sqrt(a2 + (1 - a2) * x * x)), sp = (D * g(nl) * g(nv)) / (4 * nl * nv), fr = (1 - vh) ** 5; return s.col.map((c) => { const f0 = 0.04 * (1 - s.metal) + c * s.metal, F = f0 + (1 - f0) * fr; return (sp * F + ((1 - F) * (1 - s.metal) * c) / Math.PI) * nl }) }
const free = (p, w, r) => { let o = p, left = r; for (let k = 0; k < 4; k++) { const h = hit(o, w, left - 2e-3); if (!h) return true; if (!list[K[h.faceIndex]].ghost) return false; o = on(o, w, h.distance + 1e-3); left -= h.distance + 1e-3 } return true }
const follow = (o, d) => {
  const L = [0, 0, 0]; let T = [1, 1, 1]
  for (let depth = 0; depth < 6; depth++) {
    const h = hit(o, d, Infinity); if (!h) break; const s = surf(h, d); if (s.black) break; const lim = depth ? 6 : 1e9
    if (s.glow) for (let c = 0; c < 3; c++) L[c] += Math.min(lim, T[c] * s.glow[c])
    const V = [-d[0], -d[1], -d[2]], p = on(s.p, s.flat, 1e-3); let sum = 0, pick = null
    for (const l of lamps) { const v = sub(l.at, p), r2 = dot(v, v); if (r2 > 196) continue; const w = Math.max(...l.power) * (l.cone ? 1 / Math.max(0.02, 1 - l.cos) : 2) / Math.max(0.02, r2) * (l.cone && -dot(v, l.d) < l.cos * Math.sqrt(r2) ? 0 : 1) * (dot(v, s.flat) > 0 ? 1 : 0); if (!w) continue; sum += w; if (rnd() * sum < w) pick = [l, w] }
    if (pick) { const [l, w] = pick, q = reach(l, p); if (q) { const f = brdf(s, V, q.w); if (f && dot(s.flat, q.w) > 0 && free(p, q.w, q.r)) for (let c = 0; c < 3; c++) L[c] += Math.min(lim, T[c] * f[c] * l.power[c] * q.e * (sum / w)) } }
    const spec = 0.5 + 0.5 * s.metal; let g
    if (rnd() < spec) { const a = s.rough * s.rough, u = rnd(), ph = 2 * Math.PI * rnd(), ct = Math.sqrt((1 - u) / (1 + (a * a - 1) * u)), st = Math.sqrt(1 - ct * ct), x = unit(cross(Math.abs(s.n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], s.n)), y = cross(s.n, x), m = unit([0, 1, 2].map((r) => x[r] * st * Math.cos(ph) + y[r] * st * Math.sin(ph) + s.n[r] * ct)), vm = dot(V, m); if (vm <= 0) break; g = [0, 1, 2].map((r) => 2 * vm * m[r] - V[r]) }
    else { const r = Math.sqrt(rnd()), ph = 2 * Math.PI * rnd(), x = unit(cross(Math.abs(s.n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], s.n)), y = cross(s.n, x), z = Math.sqrt(1 - r * r); g = [0, 1, 2].map((k) => x[k] * r * Math.cos(ph) + y[k] * r * Math.sin(ph) + s.n[k] * z) }
    if (dot(g, s.flat) <= 0) break; const f = brdf(s, V, g); if (!f) break; const hh = unit([V[0] + g[0], V[1] + g[1], V[2] + g[2]]), nh = dot(s.n, hh), a2 = s.rough ** 4, D = a2 / (Math.PI * (nh * nh * (a2 - 1) + 1) ** 2), pdf = (spec * D * nh) / Math.max(1e-6, 4 * dot(V, hh)) + ((1 - spec) * Math.max(0, dot(s.n, g))) / Math.PI
    T = T.map((t, c) => Math.min(20, (t * f[c]) / Math.max(1e-9, pdf))); const live = Math.min(0.95, Math.max(...T)); if (depth > 1) { if (rnd() > live) break; T = T.map((t) => t / live) } o = p; d = unit(g)
  }
  return L }
const shots = JSON.parse(fs.readFileSync(path.join(here, '../jobs', `look-${me}.json`), 'utf8')).shots
for (const n of names.split(',')) {
  const q = shots.find((s) => s.name === `${me}-${n}`), f = unit(sub(q.at, q.eye)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f), k = Math.tan((q.fov * Math.PI) / 360), pic = new Float32Array(W * H * 3), t0 = Date.now()
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 3; for (let i = 0; i < RAYS; i++) { const a = ((x + rnd()) / W * 2 - 1) * k, b = (1 - (y + rnd()) / H * 2) * k * H / W, L = follow(q.eye, unit([0, 1, 2].map((c) => f[c] + r[c] * a + u[c] * b))); for (let c = 0; c < 3; c++) pic[o + c] += Math.min(30, L[c]) / RAYS } }
  fs.writeFileSync(path.join(out, `${me}-${n}.f32`), Buffer.from(pic.buffer)); fs.writeFileSync(path.join(out, `${me}-${n}.json`), JSON.stringify([W, H])); console.log(`${me}-${n}: ${((Date.now() - t0) / 1000).toFixed(0)} s, ${lamps.length} lamps`)
}

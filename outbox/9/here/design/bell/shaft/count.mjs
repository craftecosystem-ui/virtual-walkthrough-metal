import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url)), top = path.join(here, '../../..'), mods = path.join(top, 'virtual-walkthrough-metal/node_modules')
const file = (n) => import(pathToFileURL(path.join(mods, n)))
const THREE = await file('three/build/three.module.js'), BVH = await file('three-mesh-bvh/build/index.module.js')
const plan = JSON.parse(fs.readFileSync(path.join(here, '../plan.json'), 'utf8')), F = plan.floors, EYE = plan.eye
export const ORDER = ['mouth', 'house', 'market', 'field', 'voice', 'body', 'sky', 'lamp'], NEXT = { mouth: 'house', house: 'market', market: 'field', field: 'voice', voice: 'body', body: 'sky', sky: 'lamp', lamp: 'crown' }

export function load(id, name = 'room.glb') {
  const f = fs.readFileSync(path.join(top, 'web/rooms', id, name)), n = f.readUInt32LE(12), j = JSON.parse(f.subarray(20, 20 + n)), b = f.subarray(28 + n), kinds = { 5126: [Float32Array, 4], 5125: [Uint32Array, 4], 5123: [Uint16Array, 2] }, wide = { SCALAR: 1, VEC2: 2, VEC3: 3 }
  const get = (i) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], [K, s] = kinds[a.componentType], w = wide[a.type], at = (v.byteOffset ?? 0) + (a.byteOffset ?? 0); return new K(b.buffer.slice(b.byteOffset + at, b.byteOffset + at + a.count * w * s)) }
  return j.meshes.flatMap((m) => m.primitives.map((p) => ({ name: m.name, skin: j.materials[p.material].name, pos: get(p.attributes.POSITION), nor: get(p.attributes.NORMAL), index: Uint32Array.from(get(p.indices)) })))
}

export function soup(parts, dy = 0) {
  const n = parts.reduce((s, p) => s + p.index.length, 0), P = new Float32Array(n * 3), of = new Uint16Array(n / 3), names = []
  let o = 0
  for (const p of parts) { let k = names.indexOf(p.name); if (k < 0) k = names.push(p.name) - 1; for (let i = 0; i < p.index.length; i++) { const q = p.index[i] * 3; P[o * 3] = p.pos[q]; P[o * 3 + 1] = p.pos[q + 1] + dy; P[o * 3 + 2] = p.pos[q + 2]; if (i % 3 === 0) of[o / 3] = k; o++ } }
  return { P, of, names }
}

const sub = (P, a, b) => [P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(...a)
const add = (o, k, v = 1) => { o[k] = (o[k] ?? 0) + v }

export function shapes({ P, of, names }) {
  const out = { triangles: of.length, needles: 0, needleArea: 0, area: 0, in: {} , least: 1 }
  for (let t = 0; t < of.length; t++) {
    const i = t * 9, e = [sub(P, i + 3, i), sub(P, i + 6, i + 3), sub(P, i, i + 6)], A = len(cross(e[0], e[1])) / 2, L = Math.max(...e.map(len)), h = 2 * A / L
    out.area += A
    if (h < .0015 && L > .02 && L / h > 20) { out.needles++; out.spot ??= [P[i], P[i + 1], P[i + 2], L, h].map((x) => x.toFixed(4)).join(' '); out.needleArea += A; add(out.in, names[of[t]]) }
    if (L > .02) out.least = Math.min(out.least, h)
  }
  return out
}

export function joints({ P, of, names }) {
  const ids = new Map(), at = [], id = new Uint32Array(P.length / 3)
  const key = (x, y, z) => (x + 400000) * 1e12 + (y + 400000) * 1e6 + (z + 400000)
  const Q = 1e4 / 2
  for (let i = 0; i < id.length; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], a = Math.round(x * Q), b = Math.round(y * Q), c = Math.round(z * Q)
    let got = -1
    for (let u = -1; u < 2 && got < 0; u++) for (let v = -1; v < 2 && got < 0; v++) for (let w = -1; w < 2; w++) { const k = ids.get(`${a + u},${b + v},${c + w}`); if (k !== undefined && Math.hypot(at[k][0] - x, at[k][1] - y, at[k][2] - z) < 1.5e-4) { got = k; break } }
    if (got < 0) { got = at.length; at.push([x, y, z]); ids.set(`${a},${b},${c}`, got) }
    id[i] = got
  }
  const edges = new Map()
  for (let t = 0; t < of.length; t++) for (let k = 0; k < 3; k++) { const a = id[t * 3 + k], b = id[t * 3 + (k + 1) % 3]; if (a === b) continue; const q = a < b ? a * 2 ** 24 + b : b * 2 ** 24 + a, e = edges.get(q); if (e) e.n++; else edges.set(q, { a, b, n: 1, t }) }
  const open = [...edges.values()].filter((e) => e.n === 1), cell = .1, grid = new Map(), hash = (x, y, z) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`
  const used = new Set(open.flatMap((e) => [e.a, e.b])), ownerOf = new Map()
  for (const e of open) for (const v of [e.a, e.b]) { if (!ownerOf.has(v)) ownerOf.set(v, new Set()); ownerOf.get(v).add(names[of[e.t]]) }
  for (const v of used) { const k = hash(...at[v]); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(v) }
  const bad = [], got = { on: 0, near: 0 }, by = {}
  for (const e of open) {
    const a = at[e.a], b = at[e.b], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = len(d), n = Math.max(1, Math.ceil(L / cell * 2)), seen = new Set()
    let hit = 0
    for (let i = 0; i <= n; i++) { const c = [0, 1, 2].map((k) => Math.floor((a[k] + d[k] * i / n) / cell)); for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) for (let w = -1; w < 2; w++) { const k = `${c[0] + u},${c[1] + v},${c[2] + w}`; if (seen.has(k)) continue; seen.add(k); for (const p of grid.get(k) ?? []) { if (p === e.a || p === e.b) continue; const q = [0, 1, 2].map((k) => at[p][k] - a[k]), t = dot(q, d) / L; if (t < .002 || t > L - .002) continue; const h = len(q.map((x, k) => x - d[k] * t / L)); if (h < .0002) { hit |= 1; add(by, `${names[of[e.t]]} < ${[...ownerOf.get(p)].join('+')}`) } else if (h < .005) hit |= 2 } } }
    if (hit) { bad.push([e, hit]); if (hit & 1) got.on++; else got.near++ }
  }
  return { open: open.length, corners: got.on, close: got.near, by, at, edges: open }
}

export function planes({ P, of, names }, step = .05) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3))
  const tree = new BVH.MeshBVH(g, { indirect: true }), ray = new THREE.Ray(), by = {}, N = new Float32Array(of.length * 3), deep = {}
  for (let t = 0; t < of.length; t++) { const n = cross(sub(P, t * 9 + 3, t * 9), sub(P, t * 9 + 6, t * 9)), l = len(n) || 1; N.set(n.map((x) => x / l), t * 3) }
  let area = 0, twice = 0, s = 7
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let t = 0; t < of.length; t++) {
    const i = t * 9, A = len(cross(sub(P, i + 3, i), sub(P, i + 6, i))) / 2, k = Math.min(400, Math.max(1, Math.round(A / step / step))), n = [N[t * 3], N[t * 3 + 1], N[t * 3 + 2]]
    area += A
    if (A < 1e-7) continue
    for (let q = 0; q < k; q++) {
      const u = Math.sqrt(rnd()), v = rnd(), a = 1 - u, b = u * (1 - v), c = u * v
      ray.origin.set(...[0, 1, 2].map((m) => P[i + m] * a + P[i + 3 + m] * b + P[i + 6 + m] * c - n[m] * .004)); ray.direction.set(...n)
      for (const h of tree.raycast(ray, THREE.DoubleSide, 0, .008)) { const o = h.faceIndex; if (o === t) continue; const c = N[o * 3] * n[0] + N[o * 3 + 1] * n[1] + N[o * 3 + 2] * n[2]; if (c < .985) continue; twice += A / k; const w = [names[of[t]], names[of[o]]].sort().join(' + '); add(by, w, A / k); add(deep, w, Math.abs(h.distance - .004) * A / k); (planes.spot ??= {})[w] ??= [ray.origin.toArray().map((x) => x.toFixed(3)).join(' ')]; break }
    }
  }
  return { area, twice, by, deep, tree, spot: planes.spot }
}

export function camera(eye, az, up, fov = 60, W = 1920, H = 1080) {
  const a = az * Math.PI / 180, e = up * Math.PI / 180, f = [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)], r = [Math.cos(a), 0, Math.sin(a)], u = cross(r, f), k = H / 2 / Math.tan(fov * Math.PI / 360)
  return { eye, f, r, u, k, W, H }
}

export function raster(sets, c) {
  const { W, H, k } = c, Z = new Float32Array(W * H).fill(Infinity), B = new Int32Array(W * H).fill(-1), tri = []
  let total = 0
  const each = (fn) => { let base = 0; for (const { P, of } of sets) { for (let t = 0; t < of.length; t++) {
    const q = []; let near = 1e9
    for (let i = 0; i < 3; i++) { const o = t * 9 + i * 3, d = [P[o] - c.eye[0], P[o + 1] - c.eye[1], P[o + 2] - c.eye[2]]; q.push([dot(d, c.r), dot(d, c.u), dot(d, c.f)]); near = Math.min(near, q[i][2]) }
    let poly = q
    if (near < .1) { if (q.every((p) => p[2] < .1)) continue; poly = []; for (let i = 0; i < 3; i++) { const a = q[i], b = q[(i + 1) % 3]; if (a[2] >= .1) poly.push(a); if ((a[2] >= .1) !== (b[2] >= .1)) { const s = (.1 - a[2]) / (b[2] - a[2]); poly.push([a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, .1]) } } }
    const s = poly.map((p) => [W / 2 + p[0] / p[2] * k, H / 2 - p[1] / p[2] * k, 1 / p[2]])
    for (let i = 1; i + 1 < s.length; i++) fn(base + t, s[0], s[i], s[i + 1])
  } base += of.length } }
  const fill = (id, a, b, d, fn) => {
    const A = (b[0] - a[0]) * (d[1] - a[1]) - (d[0] - a[0]) * (b[1] - a[1]); if (A >= 0) return false
    const x0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], d[0]) - .5)), x1 = Math.min(W - 1, Math.floor(Math.max(a[0], b[0], d[0]) - .5)), y0 = Math.max(0, Math.ceil(Math.min(a[1], b[1], d[1]) - .5)), y1 = Math.min(H - 1, Math.floor(Math.max(a[1], b[1], d[1]) - .5))
    if (x0 > x1 || y0 > y1) return Math.max(a[0], b[0], d[0]) > 0 && Math.min(a[0], b[0], d[0]) < W && Math.max(a[1], b[1], d[1]) > 0 && Math.min(a[1], b[1], d[1]) < H
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + .5, py = y + .5, u = ((b[0] - px) * (d[1] - py) - (d[0] - px) * (b[1] - py)) / A, v = ((d[0] - px) * (a[1] - py) - (a[0] - px) * (d[1] - py)) / A, w = 1 - u - v; if (u < 0 || v < 0 || w < 0) continue; fn(id, y * W + x, u * a[2] + v * b[2] + w * d[2]) }
    return true
  }
  let drawn = 0
  each((id, a, b, d) => { if (fill(id, a, b, d, (id, p, z) => { const q = 1 / z; if (q < Z[p]) { Z[p] = q; B[p] = id } })) drawn++ })
  const quads = new Set(), size = new Map(); let points = 0
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const id = B[y * W + x]; if (id < 0) continue; points++; quads.add(((y >> 1) * W + (x >> 1)) * 2 ** 21 + id); size.set(id, (size.get(id) ?? 0) + 1) }
  let small = 0, smallPoints = 0
  for (const n of size.values()) if (n < 16) { small++; smallPoints += n }
  return { drawn, seen: size.size, runs: quads.size * 4 / Math.max(1, points), covered: points / W / H, small, smallShare: smallPoints / Math.max(1, points), B, Z }
}

const M = Math, ringEye = (r, az, y) => [r * M.sin(az * M.PI / 180), y, -r * M.cos(az * M.PI / 180)]
export function overlaps(sets, eyes, wanted, reach = [.004, .01, .02, .03, .04, .05]) {
  const P = new Float32Array(sets.reduce((s, [, q]) => s + q.P.length, 0)), who = [], of = new Uint32Array(P.length / 9)
  let o = 0
  for (const [k, q] of sets) { P.set(q.P, o); o += q.P.length; for (const i of q.of) who.push(`${k}/${q.names[i]}`) }
  const names = [...new Set(who)], no = new Map(names.map((n, i) => [n, i])); who.forEach((n, i) => { of[i] = no.get(n) })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3))
  const tree = new BVH.MeshBVH(g, { indirect: true }), ray = new THREE.Ray(), { at, edges } = joints({ P, of, names }), got = {}
  for (const e of edges) {
    const a = at[e.a], b = at[e.b], m = a.map((x, i) => (x + b[i]) / 2), d = b.map((x, i) => x - a[i]), L = len(d), t = e.t * 9
    if (L < .01) continue
    const N = cross(sub(P, t + 3, t), sub(P, t + 6, t)), nl = len(N) || 1, mid = [0, 1, 2].map((i) => (P[t + i] + P[t + 3 + i] + P[t + 6 + i]) / 3)
    let s = cross(N, d); const sl = len(s) || 1; s = s.map((x) => x / sl); if (dot(s, m.map((x, i) => mid[i] - x)) > 0) s = s.map((x) => -x)
    const me = names[of[e.t]]
    let worst = null
    for (const eye of eyes) {
      const look = (off) => { const p = m.map((x, i) => x + s[i] * off), w = p.map((x, i) => x - eye[i]), l = len(w); ray.origin.set(...eye); ray.direction.set(...w.map((x) => x / l)); return [l, w] }
      const [l, w] = look(.0012)
      if (dot(N, w) / nl / l > -.02) continue
      const h = tree.raycastFirst(ray, THREE.DoubleSide)
      if (!h || h.distance < l - .0015 || h.distance > l + .5) continue
      const other = names[of[h.faceIndex]]
      if (!wanted(me, other, m)) continue
      let good = 0
      for (const r of reach) { const [q] = look(-r), all = tree.raycast(ray, THREE.DoubleSide); if (!all.some((x) => of[x.faceIndex] === of[e.t] && Math.abs(x.distance - q) < .03)) { good = .05; break } if (all.some((x) => Math.abs(x.distance - q) < .6 && of[x.faceIndex] !== of[e.t])) good = r; else break }
      if (!worst || good < worst[0]) worst = [good, other, eye]
    }
    if (!worst) continue
    const k = `${me} > ${worst[1]}`, r = got[k] ??= { length: 0, short: 0, least: 9, spot: null }
    r.length += L; if (worst[0] < .05) r.short += L
    if (worst[0] < r.least) { r.least = worst[0]; r.spot = [...m, ...worst[2]].map((x) => x.toFixed(2)).join(' ') }
  }
  return got
}

export function gaps(ids, eyes, extra = []) {
  const sets = [...ids.map((k) => [k, soup(load(k))]), ...extra], n = sets.reduce((s, [, q]) => s + q.P.length, 0), P = new Float32Array(n), who = []
  let o = 0
  for (const [k, q] of sets) { P.set(q.P, o); o += q.P.length; for (const i of q.of) who.push(`${k}/${q.names[i]}`) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3))
  const tree = new BVH.MeshBVH(g, { indirect: true }), ray = new THREE.Ray(), v = new THREE.Vector3(), by = {}, spots = {}
  let shot = 0, out = 0, back = 0
  for (const [k, q] of sets) {
    const { at, edges } = joints(q)
    for (const e of edges) {
      const a = at[e.a], b = at[e.b], m = a.map((x, i) => (x + b[i]) / 2), d = b.map((x, i) => x - a[i]), L = len(d)
      if (L < .004) continue
      const t = e.t * 9, N = cross(sub(q.P, t + 3, t), sub(q.P, t + 6, t)), nl = len(N) || 1, mid = [0, 1, 2].map((i) => (q.P[t + i] + q.P[t + 3 + i] + q.P[t + 6 + i]) / 3)
      let s = cross(N, d); const sl = len(s) || 1; s = s.map((x) => x / sl); if (dot(s, m.map((x, i) => mid[i] - x)) > 0) s = s.map((x) => -x)
      for (const eye of eyes) {
        if (Math.abs(eye[1] - m[1]) > 60) continue
        const p = m.map((x, i) => x + s[i] * .0012), w = p.map((x, i) => x - eye[i]), l = len(w)
        if (dot(N, w) / nl / l > -.02) continue
        ray.origin.set(...eye); ray.direction.set(...w.map((x) => x / l))
        const h = tree.raycastFirst(ray, THREE.DoubleSide); shot++
        if (h && h.distance < l - .004) continue
        const name = `${k}/${q.names[q.of[e.t]]}`
        if (!h) { out++; add(by, `open: ${name}`); spots[`open: ${name}`] ??= [m, eye] }
        else { const f = h.faceIndex * 9, n = cross(sub(P, f + 3, f), sub(P, f + 6, f)); if (dot(n, w) > 0) { back++; const z = `behind: ${name} > ${who[h.faceIndex]}`; add(by, z); spots[z] ??= [m, eye] } }
      }
    }
  }
  return { shot, out, back, by, spots }
}

export const VIEWS = [['across', 8.6, 200, 20, 2], ['up', 8.6, 200, 20, 48], ['wall', 9.4, 60, 78, 6], ['down the side', 9.5, 100, 118, -35]]

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [what, ...ids] = process.argv.slice(2), all = ids.length ? ids : ['gong', ...ORDER]
  if (what === 'shape') for (const id of all) {
    const s = soup(load(id === 'gong' ? 'gong' : `shaft-${id}`)), a = shapes(s), b = joints(s), c = planes(s)
    const list = (o, n = 6) => Object.entries(o).sort((x, y) => y[1] - x[1]).slice(0, n).map(([k, v]) => `${k} ${Number.isInteger(v) ? v : v.toFixed(3)}`).join('; ')
    console.log(`${id}: ${a.triangles} faces, needles ${a.needles} (${list(a.in)}), ${a.spot ?? ''} least height ${(a.least * 1000).toFixed(2)} mm\n  open edges ${b.open}, with a corner on them ${b.corners}, with one within 5 mm ${b.close}\n   ${list(b.by, 9)}\n  same plane within 4 mm: ${c.twice.toFixed(3)} of ${c.area.toFixed(0)} m2 (${list(c.by, 9)}) ${JSON.stringify(c.spot ?? {})}`)
  }
  if (what === 'gaps') for (const id of all.filter((k) => k !== 'gong' && k !== 'mouth')) {
    const y = F[id], eyes = [[4.7, 0], [9.5, 45], [9.5, 135], [9.5, 225], [9.5, 315], [7, 90], [7, 181], [9.5, 4], [9.5, 184], [9.5, 90]].map(([r, az]) => ringEye(r, az, y + EYE)), near = ORDER.filter((k) => F[k] >= F[id] || NEXT[k] === id).map((k) => `shaft-${k}`)
    const q = gaps(near, eyes, [['gong', soup(load('gong'), y)], ...(id === 'lamp' ? [['crown', soup(load('crown'))]] : [])])
    console.log(`${id}: ${q.shot} looks along open edges, ${q.out} into the open, ${q.back} at a face from behind`)
    for (const [k, n] of Object.entries(q.by).sort((a, b) => b[1] - a[1]).slice(0, 14)) console.log(`   ${n} ${k}, at ${q.spots[k][0].map((x) => x.toFixed(3)).join(', ')} from ${q.spots[k][1].map((x) => x.toFixed(1)).join(', ')}`)
  }
  if (what === 'overlap') for (const id of all.filter((k) => k !== 'mouth')) {
    const seam = (a, b) => a.split('/')[0] !== b.split('/')[0], door = (m) => { const z = Math.abs(Math.atan2(m[0], Math.abs(m[2]))) * 180 / Math.PI; return z < 13.4 && Math.hypot(m[0], m[2]) > 10 }
    const next = NEXT[id], y = F[id], sets = id === 'gong' ? [['gong', soup(load('gong'))]] : [[id, soup(load(`shaft-${id}`))], [next, soup(load(next === 'crown' ? 'crown' : `shaft-${next}`))]]
    const eyes = (id === 'gong' ? [0] : [y, ...(next === 'crown' ? [] : [F[next]])]).flatMap((v) => [[4.7, 0], [9.5, 45], [9.5, 0], [7, 90], [9.5, 135], [4.7, 180], [9.5, 180], [9.5, 225], [7, 270], [9.5, 315]].map(([r, a]) => ringEye(r, a, v + EYE)))
    const got = overlaps(sets, eyes, (a, b, m) => id === 'gong' || seam(a, b) || door(m)), rows = Object.entries(got).sort((a, b) => b[1].short - a[1].short)
    console.log(`${id}: ${rows.reduce((s, [, r]) => s + r.length, 0).toFixed(0)} m of joints looked at, ${rows.reduce((s, [, r]) => s + r.short, 0).toFixed(1)} m overlap by less than 5 cm`)
    for (const [k, r] of rows) if (r.short > .02) console.log(`   ${r.short.toFixed(2)} of ${r.length.toFixed(2)} m: ${k}, least ${(r.least * 1000).toFixed(0)} mm at ${r.spot}`)
  }
  if (what === 'behind') for (const id of all.filter((k) => k !== 'gong' && k !== 'mouth')) {
    const y = F[id], sets = [['gong', soup(load('gong'), y)], ...ORDER.filter((k) => F[k] >= y || NEXT[k] === id).map((k) => [k, soup(load(`shaft-${k}`))])], P = new Float32Array(sets.reduce((s, [, q]) => s + q.P.length, 0)), who = []
    let o = 0; for (const [k, q] of sets) { P.set(q.P, o); o += q.P.length; for (const i of q.of) who.push(`${k}/${q.names[i]}`) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); const t = new BVH.MeshBVH(g, { indirect: true }), ray = new THREE.Ray(), by = {}; let shot = 0, out = 0, back = 0
    for (const r of [4.7, 6.5, 8, 9.5]) for (let az = 0; az < 360; az += 22.5) { const e = ringEye(r, az, y + EYE); for (let i = 0; i < 2000; i++) { const u = 1 - (2 * i + 1) / 2000, w = Math.sqrt(1 - u * u), a = i * 2.399963, d = [w * Math.cos(a), u, w * Math.sin(a)]; ray.origin.set(...e); ray.direction.set(...d); const h = t.raycastFirst(ray, THREE.DoubleSide); shot++; if (!h) { out++; continue } const f = h.faceIndex * 9; if (dot(cross(sub(P, f + 3, f), sub(P, f + 6, f)), d) > 0 && who[h.faceIndex] !== 'gong/bars') { back++; add(by, who[h.faceIndex]) } } }
    console.log(`${id}: ${shot} looks from 64 places, ${back} at a face from behind ${JSON.stringify(by)}, ${(out / shot * 100).toFixed(1)} % out through the top or the open gates`)
  }
  if (what === 'lists') for (const id of all.filter((k) => k !== 'gong')) {
    const near = soup(load(`shaft-${id}`)), tree = (s) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(s.P, 3)); return new BVH.MeshBVH(g, { indirect: true }) }, v = new THREE.Vector3(), hit = {}
    let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const apart = (a, t) => { const out = []; for (let i = 0; i < a.P.length; i += 9) { let u = rnd(), w = rnd(); if (u + w > 1) { u = 1 - u; w = 1 - w } for (const [p, q] of [[u, w], [0, 0]]) { v.set(...[0, 1, 2].map((m) => a.P[i + m] * (1 - p - q) + a.P[i + 3 + m] * p + a.P[i + 6 + m] * q)); out.push([t.closestPointToPoint(v, hit).distance, a.names[a.of[i / 9]]]) } } return out.sort((x, y) => x[0] - y[0]) }
    const tn = tree(near)
    for (const [f, from] of [['distant.glb', 16]]) { const s = soup(load(`shaft-${id}`, f)), t = tree(s), d = [...apart(near, t), ...apart(s, tn)].sort((x, y) => x[0] - y[0]), px = 1080 / 2 / Math.tan(Math.PI / 6) / from, at = (q) => d[Math.min(d.length - 1, Math.floor(d.length * q))], over = d.filter((x) => x[0] * px > .5), by = {}; for (const [, n] of over) add(by, n)
      console.log(`${id} ${f}: ${s.of.length} faces of ${near.of.length}; apart ${(at(.5)[0] * 1000).toFixed(1)} mm in the middle, ${(at(.99)[0] * 1000).toFixed(1)} for 99 of 100, ${(at(1)[0] * 1000).toFixed(1)} at most; from ${from} m on ${(at(.99)[0] * px).toFixed(2)} and ${(at(1)[0] * px).toFixed(2)} points; over half a point ${(over.length / d.length * 100).toFixed(1)} % ${JSON.stringify(by)}`) }
  }
  if (what === 'test') {
    const tri = (...p) => ({ P: new Float32Array(p.flat()), of: new Uint16Array(p.length / 3), names: ['x'] }), A = [0, 0, 0], B = [1, 0, 0], C = [1, 1, 0], D = [0, 1, 0], M_ = [.5, 0, 0], X = [0, -1, 0], Y = [1, -1, 0]
    const good = tri(A, B, C, A, C, D), corner = tri(A, B, C, A, C, D, X, Y, M_, X, M_, A, Y, B, M_), needle = tri(A, B, [.5, .001, 0]), twice = tri(A, B, C, A, C, D, [.2, .2, .003], [.8, .2, .003], [.8, .8, .003])
    const lines = [['whole square', joints(good).corners === 0 && shapes(good).needles === 0 && planes(good).twice === 0], ['corner in an edge is found', joints(corner).corners > 0], ['needle is found', shapes(needle).needles === 1], ['two faces in one plane are found', planes(twice).twice > .1]]
    const c = camera([.5, .5, 2], 0, 0), q = raster([good], c), e = raster([tri(A, C, B, A, D, C)], c)
    lines.push(['the square is drawn from the front', q.seen === 2 && q.covered > .1], ['and empty from behind', e.seen === 0])
    const slit = (w) => gaps([], [[.3, .5, 2]], [['a', tri(A, B, C, A, C, D)], ['b', tri([1 + w, 0, 0], [2, 0, 0], [2, 1, 0], [1 + w, 0, 0], [2, 1, 0], [1 + w, 1, 0])]]), open = slit(.003).out, shut = slit(0).out
    lines.push(['a slit of 3 mm is found', open > shut], ['the closed joint shows fewer', shut < open && shut > 0])
    const under_ = (w) => overlaps([['a', tri(A, B, C, A, C, D)], ['b', tri([1 - w, 0, -.02], [2, 0, -.02], [2, 1, -.02], [1 - w, 0, -.02], [2, 1, -.02], [1 - w, 1, -.02])]], [[.5, .5, 2]], (a, b) => a !== b), least = (q) => Object.values(q).reduce((s, r) => Math.min(s, r.least), 9)
    lines.push(['an overlap of 2 cm is too short', least(under_(.0205)) < .03], ['an overlap of 8 cm is enough', least(under_(.08)) === .05])
    for (const [n, k] of lines) console.log(k ? 'right' : 'WRONG', n)
    process.exit(lines.every((l) => l[1]) ? 0 : 1)
  }
  if (what === 'view') for (const id of all.filter((k) => k !== 'gong' && k !== 'mouth')) {
    const y = F[id], list = (k) => { if (process.env.NEAR) return 'room.glb'; const e = y + EYE, d = Math.max(0, F[k] - .62 - e, e - (F[NEXT[k]] + .3)); return d < 16 ? 'room.glb' : 'distant.glb' }, sets = [soup(load('gong'), y), ...ORDER.slice(1).filter((k) => F[k] >= y || NEXT[k] === id).map((k) => soup(load(`shaft-${k}`, list(k))))]
    for (const [name, r, az, look, up] of VIEWS) { const q = raster(sets, camera(ringEye(r, az, y + EYE), look, up)); console.log(`${id} ${name}: ${sets.reduce((s, q) => s + q.of.length, 0)} faces sent, ${q.drawn} in the picture, ${q.seen} seen, ${q.small} smaller than 16 points on ${(q.smallShare * 100).toFixed(0)} % of the picture, runs a point ${q.runs.toFixed(2)}, open ${((1 - q.covered) * 100).toFixed(1)} %`) }
  }
}

import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url)), top = path.join(here, '../../..'), web = path.join(top, 'web')
const sharp = createRequire(path.join(top, 'virtual-walkthrough-metal/package.json'))('sharp')
sharp.concurrency(1); sharp.cache(false)
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8')), floors = read(path.join(here, '../plan.json')).floors
const ORDER = ['mouth', 'house', 'market', 'field', 'voice', 'body', 'sky', 'lamp'], LOOKS = ['in', 'out', 'shut']
const [id, look, wide = '1280'] = process.argv.slice(2), at = ORDER.indexOf(id), W = Number(wide), H = Math.round(W * 9 / 16)
if (at < 1 || id === 'lamp' || !LOOKS.includes(look) || !(W >= 64)) { console.error('node gate-look.mjs <house|market|field|voice|body|sky> <in|out|shut> [width]'); process.exit(2) }
const y = floors[id], EYES = { in: { eye: [0.7, y + 1.62, -5.6], to: [0, y + 1.5, -11.2], fov: 78 }, out: { eye: [0.7, y + 1.62, -15.6], to: [0, y + 1.5, -10.8], fov: 78 } }
const { eye: e, to, fov } = EYES[look === 'out' ? 'out' : 'in']

const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l) }
const f = unit(sub(to, e)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f), foc = W / 2 / Math.tan(fov * Math.PI / 360), NEAR = 0.05

function room(name) {
  const dir = path.join(web, 'rooms', name), b = fs.readFileSync(path.join(dir, 'room.glb')), n = b.readUInt32LE(12), j = JSON.parse(b.toString('utf8', 20, 20 + n)), info = read(path.join(dir, 'room.json'))
  const get = (i) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], [K, s] = { 5126: [Float32Array, 4], 5125: [Uint32Array, 4], 5123: [Uint16Array, 2] }[a.componentType], w = { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type], o = b.byteOffset + 28 + n + (v.byteOffset ?? 0) + (a.byteOffset ?? 0); return new K(b.buffer.slice(o, o + a.count * w * s)) }
  const parts = j.nodes.filter((q) => q.mesh !== undefined).flatMap((q) => j.meshes[q.mesh].primitives.map((p) => ({ name: q.name, skin: j.materials[p.material].name, P: get(p.attributes.POSITION), N: get(p.attributes.NORMAL), T: get(p.attributes.TEXCOORD_0), I: get(p.indices) })))
  return { dir, info, parts }
}
function skin(q, name) {
  const own = q.info.skins?.[name], dir = own && Object.keys(own).length ? q.dir : path.join(web, 'skins', name), file = path.join(dir, 'skin.json')
  const t = dir === q.dir ? own : fs.existsSync(file) ? read(file) : { metres: [1, 1], colour: 'colour.png', normal: 'normal.png', rough: 'rough.png', metal: 'metal.png' }
  return { name, dir, t, m: [t.metres].flat().length > 1 ? t.metres : [[t.metres ?? 1].flat()[0], [t.metres ?? 1].flat()[0]] }
}
async function picture(s, key, most = 2048) {
  const v = s.t[key]; if (typeof v !== 'string') return v ?? null
  const { data, info } = await sharp(path.join(s.dir, v)).resize({ width: most, height: most, fit: 'inside', withoutEnlargement: true }).toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  return { data, w: info.width, h: info.height }
}
const spot = (p, a, b) => (Math.min(p.h - 1, Math.floor((1 - (b - Math.floor(b))) * p.h)) * p.w + Math.min(p.w - 1, Math.floor((a - Math.floor(a)) * p.w))) * 4

const main = room(`shaft-${id}`), shut = Object.values(main.info.moves ?? {}).filter((h) => h === `shut:${id}`).length
if (shut !== 6) { console.error(`shaft-${id} has ${shut} closing pieces, not 6: export it first`); process.exit(1) }
const Z = new Float32Array(W * H).fill(1e9), G = new Float32Array(W * H * 5), S = new Int16Array(W * H).fill(-1), skins = []
let faces = 0
for (const [q, dy, own] of [[main, 0, true], ...[ORDER[at - 1], ORDER[at + 1]].map((k) => [room(`shaft-${k}`), 0, false]), [room('gong'), y, true]]) for (const p of q.parts) {
  const how = q.info.moves?.[p.name]
  if (own && typeof how === 'string' && (how.startsWith('gate:') || how === 'gong-gate' || (how.startsWith('shut:') && look !== 'shut'))) continue
  const s = skin(q, p.skin), k = skins.push(s) - 1, cut = s.t.cut !== undefined ? await picture(s, 'colour', 1024) : null
  for (let i = 0; i < p.I.length; i += 3) {
    const w = [0, 1, 2].map((c) => { const o = p.I[i + c]; return [p.P[o * 3] - e[0], p.P[o * 3 + 1] + dy - e[1], p.P[o * 3 + 2] - e[2]] })
    if (dot(cross(sub(w[1], w[0]), sub(w[2], w[0])), w[0]) >= 0) continue
    let v = w.map((d, c) => { const o = p.I[i + c]; return [dot(d, r), dot(d, u), dot(d, f), p.N[o * 3], p.N[o * 3 + 1], p.N[o * 3 + 2], p.T[o * 2], p.T[o * 2 + 1]] })
    if (v.every((c) => c[2] < NEAR)) continue
    if (v.some((c) => c[2] < NEAR)) { const o = []; v.forEach((A, a) => { const B = v[(a + 1) % 3]; if (A[2] >= NEAR) o.push(A); if ((A[2] < NEAR) !== (B[2] < NEAR)) { const t = (NEAR - A[2]) / (B[2] - A[2]); o.push(A.map((c, m) => c + (B[m] - c) * t)) } }); v = o }
    for (let a = 1; a + 1 < v.length; a++) {
      const t = [v[0], v[a], v[a + 1]], x = t.map((c) => W / 2 + c[0] / c[2] * foc), h = t.map((c) => H / 2 - c[1] / c[2] * foc), z = t.map((c) => 1 / c[2]), area = (x[1] - x[0]) * (h[2] - h[0]) - (x[2] - x[0]) * (h[1] - h[0])
      if (Math.abs(area) < 1e-9) continue
      const x0 = Math.max(0, Math.ceil(Math.min(...x) - .5)), x1 = Math.min(W - 1, Math.floor(Math.max(...x) - .5)), h0 = Math.max(0, Math.ceil(Math.min(...h) - .5)), h1 = Math.min(H - 1, Math.floor(Math.max(...h) - .5)); faces++
      for (let j = h0; j <= h1; j++) for (let c = x0; c <= x1; c++) {
        const b1 = ((c + .5 - x[0]) * (h[2] - h[0]) - (x[2] - x[0]) * (j + .5 - h[0])) / area, b2 = ((x[1] - x[0]) * (j + .5 - h[0]) - (c + .5 - x[0]) * (h[1] - h[0])) / area, b0 = 1 - b1 - b2
        if (b0 < -1e-6 || b1 < -1e-6 || b2 < -1e-6) continue
        const d = 1 / (b0 * z[0] + b1 * z[1] + b2 * z[2]), o = j * W + c; if (d >= Z[o]) continue
        const w0 = b0 * z[0] * d, w1 = b1 * z[1] * d, w2 = b2 * z[2] * d, mix = (m) => t[0][m] * w0 + t[1][m] * w1 + t[2][m] * w2, tu = mix(6), tv = mix(7)
        if (cut?.data && cut.data[spot(cut, tu / s.m[0], tv / s.m[1]) + 3] < s.t.cut * 255) continue
        Z[o] = d; S[o] = k; G[o * 5] = mix(3); G[o * 5 + 1] = mix(4); G[o * 5 + 2] = mix(5); G[o * 5 + 3] = tu; G[o * 5 + 4] = tv
      }
    }
  }
}

const raw = fs.readFileSync(path.join(main.dir, main.info.flames ?? 'flames.npy')), long = raw[6] > 1, start = (long ? 12 : 10) + (long ? raw.readUInt32LE(8) : raw.readUInt16LE(8)), head = raw.toString('latin1', 10, start), eight = head.includes("'<f8'"), size = eight ? 8 : 4, across = Number(/\(\d+, (\d+)\)/.exec(head)[1])
const lamps = []; for (let o = start; o + across * size <= raw.length; o += across * size) lamps.push([0, 1, 2].map((c) => (eight ? raw.readDoubleLE(o + c * 8) : raw.readFloatLE(o + c * 4))))
const out = new Float32Array(W * H * 3), LIGHT = [1, .62, .32], lin = (v) => (v / 255) ** 2.2, order = [...skins.keys()].filter((k) => S.includes(k))
for (const k of order) {
  const s = skins[k], colour = await picture(s, 'colour'), rough = await picture(s, 'rough'), metal = await picture(s, 'metal'), normal = await picture(s, 'normal'), glow = await picture(s, 'glow')
  const one = (p, a, b, none) => (p?.data ? p.data[spot(p, a, b)] / 255 : typeof p === 'number' ? p : none)
  for (let o = 0; o < S.length; o++) if (S[o] === k) {
    const c = o % W, j = Math.floor(o / W), a = G[o * 5 + 3] / s.m[0], b = G[o * 5 + 4] / s.m[1], ray = [0, 1, 2].map((m) => ((c + .5 - W / 2) / foc) * r[m] + ((H / 2 - j - .5) / foc) * u[m] + f[m]), p = ray.map((v, m) => v * Z[o] + e[m]), V = unit(ray.map((v) => -v))
    let n = unit([G[o * 5], G[o * 5 + 1], G[o * 5 + 2]])
    if (normal?.data) { const q = spot(normal, a, b), g = [0, 1, 2].map((m) => normal.data[q + m] / 127.5 - 1), up = Math.max(g[2], .05), scale = s.t.normalScale ?? 1, side = cross([0, 1, 0], n), t = Math.hypot(...side) > .12 ? unit(side) : unit([-p[2], 0, p[0]]), l = cross(n, t); n = unit(n.map((v, m) => v + (t[m] * g[0] + l[m] * g[1]) * scale / up)) }
    const base = colour?.data ? [0, 1, 2].map((m) => lin(colour.data[spot(colour, a, b) + m])) : [.4, .3, .2], ro = Math.max(.12, one(rough, a, b, .5)), me = one(metal, a, b, 1), a2 = ro ** 4, nv = Math.max(.05, dot(n, V)), F = base.map((v) => .04 * (1 - me) + v * me), kk = (ro + 1) ** 2 / 8
    let dull = 0, shine = 0
    for (const q of lamps) { const l = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], d2 = l[0] * l[0] + l[1] * l[1] + l[2] * l[2]; if (d2 > 144) continue; const d = Math.sqrt(d2), nl = (l[0] * n[0] + l[1] * n[1] + l[2] * n[2]) / d; if (nl <= 0) continue; const hx = l[0] / d + V[0], hy = l[1] / d + V[1], hz = l[2] / d + V[2], nh = (hx * n[0] + hy * n[1] + hz * n[2]) / Math.hypot(hx, hy, hz), E = nl / Math.max(d2, .02), D = a2 / (Math.PI * (nh * nh * (a2 - 1) + 1) ** 2); dull += E; shine += E * Math.min(40, D / (4 * (nl * (1 - kk) + kk) * (nv * (1 - kk) + kk))) }
    const sky = .5 + .5 * (2 * nv * n[1] - V[1])
    for (let m = 0; m < 3; m++) out[o * 3 + m] = LIGHT[m] * (base[m] * (1 - me) / Math.PI * dull + F[m] * shine) + [.5, .42, .34][m] * (.25 + .75 * sky) * (base[m] * (1 - me) + F[m]) + one(glow, a, b, 0) * (s.t.glowColour?.[m] ?? 1)
  }
}
const lum = (o) => .2126 * out[o * 3] + .7152 * out[o * 3 + 1] + .0722 * out[o * 3 + 2]
let sum = 0, seen = 0; for (let o = 0; o < S.length; o++) if (S[o] >= 0) { sum += Math.log(Math.max(1e-4, lum(o))); seen++ }
const gain = .13 / Math.exp(sum / Math.max(1, seen)), px = Buffer.alloc(W * H * 3), tone = (x) => Math.min(1, Math.max(0, (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14)))
for (let o = 0; o < S.length; o++) for (let m = 0; m < 3; m++) px[o * 3 + m] = S[o] < 0 ? [255, 0, 230][m] : Math.round(255 * tone(out[o * 3 + m] * gain) ** (1 / 2.2))
const file = path.join(here, 'renders', `gate-${id}-${look}.png`)
await sharp(px, { raw: { width: W, height: H, channels: 3 } }).png().toFile(file)
console.log(`${path.basename(file)}: ${faces} faces, ${lamps.length} lamps, open (pink) ${(100 - seen / S.length * 100).toFixed(1)} %, brightness set by ${gain.toFixed(3)}; no shadows, no proof of light`)

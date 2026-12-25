import { readFileSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
const here = new URL('.', import.meta.url), museum = new URL('../../../virtual-walkthrough-metal/', here)
const sharp = createRequire(new URL('package.json', museum))('sharp')
sharp.concurrency(1)
const jobs = JSON.parse(readFileSync(new URL('jobs/glance.json', here)))
const [file = 'room', ...only] = process.argv.slice(2)
const b = readFileSync(new URL(`../../../web/rooms/outside/${file}.glb`, here)), jl = b.readUInt32LE(12)
const g = JSON.parse(b.toString('utf8', 20, 20 + jl)), base = 20 + jl + 8
const get = i => { const a = g.accessors[i], v = g.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type] * a.count, T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType], o = b.byteOffset + base + v.byteOffset; return new T(b.buffer.slice(o, o + n * T.BYTES_PER_ELEMENT)) }
const cols = { bronze: [.72, .47, .25], gilt: [.93, .67, .33], beam: [.80, .47, .15], argent: [.94, .92, .88], frame: [.55, .36, .14], gold: [1, .74, .32], leaf: [1, .74, .32], brass: [.95, .77, .33], bell: [.83, .7, .62], deck: [.42, .33, .27], chain: [.45, .44, .45], globe: [3, 2.4, 1.6], lamplight: [2.6, 1.7, .8], pane: [2, 1.2, .5], ember: [2.4, .8, .2], amber: [1.6, .9, .3], west: [.08, .16, .42], east: [.9, .86, .76], land: [1, .72, .3], stone: [.7, .05, .08], cloth: [.55, .1, .08], inner: [.6, .42, .26] }
const pics = {}
for (const m of g.materials) {
  const n = m.name, f = new URL(`../../../web/skins/${n}/colour.png`, here)
  if (process.env.PLAIN !== '1' && existsSync(f)) {
    const q = JSON.parse(readFileSync(new URL('skin.json', f))), wide = Math.min(1024, 4096), { data, info } = await sharp(fileURLToPath(f)).resize({ width: wide }).removeAlpha().raw().toBuffer({ resolveWithObject: true })
    pics[n] = { data, w: info.width, h: info.height, m: [].concat(q.metres), glow: q.glow }
  }
}
for (const [name, j] of Object.entries(jobs)) {
  if (only.length && !only.includes(name)) continue
  const W = j.size?.[0] ?? 1280, H = j.size?.[1] ?? 720, z = new Float32Array(W * H).fill(1e9), out = new Float32Array(W * H * 3), who = new Int32Array(W * H).fill(-1), e = j.eye, t = j.at
  let f = t.map((v, i) => v - e[i]), l = Math.hypot(...f); f = f.map(v => v / l)
  let r = [-f[2], 0, f[0]]; l = Math.hypot(...r); r = r.map(v => v / l)
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], foc = W / 2 / Math.tan(j.fov * Math.PI / 360), near = .1
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = (y * W + x) * 3, s = y / H; out[k] = .10 + .30 * s; out[k + 1] = .13 + .20 * s; out[k + 2] = .28 + .16 * s }
  let drawn = 0
  const sun = [-.45, .55, .70]
  for (const node of g.nodes) for (const p of g.meshes[node.mesh].primitives) {
    const P = get(p.attributes.POSITION), N = get(p.attributes.NORMAL), T = get(p.attributes.TEXCOORD_0), I = get(p.indices), mat = g.materials[p.material].name, k = mat.slice(8), pic = pics[mat]
    const c0 = cols[k] ?? (k.startsWith('petal') ? [.95, .66, .34] : k.startsWith('wall') || k === 'walk' ? [.78, .5, .27] : k.startsWith('ring') ? [.75, .6, .42] : [.8, .6, .4])
    const self = ['globe', 'lamplight', 'pane', 'ember', 'amber'].includes(k)
    for (let i = 0; i < I.length; i += 3) {
      let v = [0, 1, 2].map(q => { const o = I[i + q], x = P[o * 3] - e[0], y = P[o * 3 + 1] - e[1], w = P[o * 3 + 2] - e[2]; return [x * r[0] + y * r[1] + w * r[2], x * u[0] + y * u[1] + w * u[2], x * f[0] + y * f[1] + w * f[2], N[o * 3], N[o * 3 + 1], N[o * 3 + 2], T[o * 2], T[o * 2 + 1], x, y, w] })
      if (v.every(q => q[2] < near)) continue
      if (v.some(q => q[2] < near)) { const o = []; for (let a = 0; a < 3; a++) { const A = v[a], B = v[(a + 1) % 3]; if (A[2] >= near) o.push(A); if ((A[2] < near) !== (B[2] < near)) { const s = (near - A[2]) / (B[2] - A[2]); o.push(A.map((q, m) => q + (B[m] - q) * s)) } } v = o }
      for (let a = 1; a + 1 < v.length; a++) {
        const q = [v[0], v[a], v[a + 1]], s = q.map(m => [W / 2 + m[0] / m[2] * foc, H / 2 - m[1] / m[2] * foc, 1 / m[2]])
        const area = (s[1][0] - s[0][0]) * (s[2][1] - s[0][1]) - (s[2][0] - s[0][0]) * (s[1][1] - s[0][1])
        if (!area) continue
        const x0 = Math.max(0, Math.ceil(Math.min(s[0][0], s[1][0], s[2][0]) - .5)), x1 = Math.min(W - 1, Math.floor(Math.max(s[0][0], s[1][0], s[2][0]) - .5)), y0 = Math.max(0, Math.ceil(Math.min(s[0][1], s[1][1], s[2][1]) - .5)), y1 = Math.min(H - 1, Math.floor(Math.max(s[0][1], s[1][1], s[2][1]) - .5))
        const wrong = area > 0
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const px = x + .5, py = y + .5
          const b1 = ((px - s[0][0]) * (s[2][1] - s[0][1]) - (s[2][0] - s[0][0]) * (py - s[0][1])) / area, b2 = ((s[1][0] - s[0][0]) * (py - s[0][1]) - (px - s[0][0]) * (s[1][1] - s[0][1])) / area, b0 = 1 - b1 - b2
          if (b0 < 0 || b1 < 0 || b2 < 0) continue
          const iz = b0 * s[0][2] + b1 * s[1][2] + b2 * s[2][2], d = 1 / iz, o = y * W + x
          if (d >= z[o]) continue
          z[o] = d
          who[o] = g.nodes.indexOf(node) * 2 + (wrong ? 1 : 0)
          const w0 = b0 * s[0][2] * d, w1 = b1 * s[1][2] * d, w2 = b2 * s[2][2] * d, at = m => q[0][m] * w0 + q[1][m] * w1 + q[2][m] * w2
          let n = [at(3), at(4), at(5)], nl = Math.hypot(...n) || 1; n = n.map(m => m / nl)
          let c = c0
          if (pic) { const uu = at(6) / pic.m[0], vv = at(7) / (pic.m[1] ?? pic.m[0]), ix = Math.floor((uu - Math.floor(uu)) * pic.w) % pic.w, iy = Math.floor((1 - (vv - Math.floor(vv))) * pic.h) % pic.h, h = (iy * pic.w + ix) * 3; c = [0, 1, 2].map(m => (pic.data[h + m] / 255) ** 2.2 * (self ? 3 : 1.25)) }
          const V = [at(8), at(9), at(10)], vl = Math.hypot(...V), vn = (V[0] * n[0] + V[1] * n[1] + V[2] * n[2]) / vl, sd = Math.max(0, n[0] * sun[0] + n[1] * sun[1] + n[2] * sun[2]), R = V.map((m, h) => m / vl - 2 * vn * n[h]), sp = Math.max(0, R[0] * sun[0] + R[1] * sun[1] + R[2] * sun[2]) ** 24
          const lum = self ? 1 : .16 + .12 * n[1] + .55 * sd + 1.1 * sp + .22 * (1 + vn) ** 2, h = o * 3
          if (wrong && process.env.BACK === '1') { out[h] = 2; out[h + 1] = 0; out[h + 2] = 2 } else for (let m = 0; m < 3; m++) out[h + m] = c[m] * lum
        }
        drawn++
      }
    }
  }
  const px = Buffer.alloc(W * H * 3); for (let i = 0; i < px.length; i++) px[i] = Math.min(255, 255 * (1 - Math.exp(-1.5 * out[i])) ** .4545)
  await sharp(px, { raw: { width: W, height: H, channels: 3 } }).jpeg({ quality: 90 }).toFile(fileURLToPath(new URL(`try/${file}-${name}.jpg`, here)))
  const back_ = {}; let bk = 0; for (const v of who) if (v >= 0 && v % 2) { bk++; const m = g.nodes[v >> 1].name; back_[m] = (back_[m] ?? 0) + 1 }
  console.log(name, 'faces', drawn, 'from behind', (bk / W / H * 100).toFixed(2) + ' %', Object.entries(back_).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, v]) => `${k} ${(v / W / H * 100).toFixed(2)}`).join(', '))
}

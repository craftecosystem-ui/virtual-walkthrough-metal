import fs from 'node:fs'
import sharp from 'sharp'
import { surface } from './lay.mjs'
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), LIM = 1440 / (2 * 0.3 * Math.tan(Math.PI / 6)), O = process.env.OUT + '/'
const mid = (A) => { A.sort((a, b) => a[0] - b[0]); const s = A.reduce((n, a) => n + a[1], 0); let k = 0; for (const [v, w] of A) if ((k += w) >= s / 2) return v }
for (const id of process.argv.slice(2)) { const r = { id }
  for (const [name, k] of [['near', ''], ['full', '.full']]) {
    const g = await surface(`${O}${id}${k}.glb`), P = g.attributes.position.array, X = g.index.array, U = g.uvs, C = [[], [], []], D = [], N = []; let part = 0, t0 = 0
    for (const p of g.parts) { const t = p.m?.getBaseColorTexture(); p.f = p.m?.getBaseColorFactor() ?? [1, 1, 1]; if (t) { const q = await sharp(Buffer.from(t.getImage()), { limitInputPixels: false }).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true }); p.px = q.data; p.w = q.info.width; p.h = q.info.height } const n = p.m?.getNormalTexture(); if (n) p.nw = (await sharp(Buffer.from(n.getImage())).metadata()).width }
    for (let t = 0; t < X.length / 3; t++) { while (t >= g.parts[part].end) part++; const p = g.parts[part], [a, b, c] = [X[t * 3], X[t * 3 + 1], X[t * 3 + 2]], e = (i, j, q) => P[i * 3 + q] - P[j * 3 + q], u = [0, 1, 2].map((q) => e(b, a, q)), v = [0, 1, 2].map((q) => e(c, a, q)), A = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; if (!(A > 0)) continue
      N.push([Math.sqrt(1 / (2 * A)), A]); if (!p.px) { for (const q of [0, 1, 2]) C[q].push([p.f[q], A]); continue }
      const B = Math.abs((U[b * 2] - U[a * 2]) * (U[c * 2 + 1] - U[a * 2 + 1]) - (U[c * 2] - U[a * 2]) * (U[b * 2 + 1] - U[a * 2 + 1])) / 2; D.push([Math.sqrt(B * p.w * p.h / A), A])
      const s = [0, 1].map((q) => { const m = (U[a * 2 + q] + U[b * 2 + q] + U[c * 2 + q]) / 3; return m - Math.floor(m) }), at = (Math.min(p.h - 1, Math.floor(s[1] * p.h)) * p.w + Math.min(p.w - 1, Math.floor(s[0] * p.w))) * 3; for (const q of [0, 1, 2]) C[q].push([lin(p.px[at + q] / 255) * p.f[q], A]) }
    const d = D.length ? mid(D) : null, n = mid(N); r[name] = { colour: C.map((c) => +mid(c).toFixed(4)), picture: g.parts[0].w ?? null, relief_picture: g.parts[0].nw ?? null, points_per_m: d && Math.round(d), triangles: X.length / 3, net_per_m: Math.round(n), colour_sharp_to: d && { at_0_3: +(d / LIM).toFixed(2), at_0_6: +(2 * d / LIM).toFixed(2) }, relief_sharp_to: (() => { const w = g.parts[0].nw, e = d && w ? Math.max(n, d * w / g.parts[0].w) : n; return { at_0_3: +(e / LIM).toFixed(2), at_0_6: +(2 * e / LIM).toFixed(2) } })(), net_to: { at_0_3: +(n / LIM).toFixed(2), at_0_6: +(2 * n / LIM).toFixed(2) } } }
  console.log(JSON.stringify(r)); fs.writeFileSync(`${O}made/${id}.facts.json`, JSON.stringify(r)) }

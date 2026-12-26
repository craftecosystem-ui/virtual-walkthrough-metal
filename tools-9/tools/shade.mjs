import fs from 'node:fs'
import * as THREE from 'three'
import { Logger, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dequantize } from '@gltf-transform/functions'
import { MeshoptDecoder } from 'meshoptimizer'
import draco3d from 'draco3d'
import sharp from 'sharp'
import { openSource } from './lib/source.mjs'
import { move } from './lay.mjs'
import { broken, trueNormals } from './truenormals.mjs'

const [mode, ...A] = process.argv.slice(2), S = 640
sharp.concurrency(1); sharp.cache(false); await MeshoptDecoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'draco3d.decoder': await draco3d.createDecoderModule() })

const bare = (d) => (d.getRoot().listMeshes().some((m) => m.listPrimitives().some((p) => !p.getAttribute('NORMAL'))) ? trueNormals(d) : d)
const load = async (f) => { const d = await openSource(io, f); d.setLogger(new Logger(Logger.Verbosity.ERROR)); await d.transform(dequantize()); return d }
if (mode === 'normals') {
  const [out, ...files] = A, R = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out)) : {}
  for (const f of files) {
    if (R[f]) continue
    const d = await load(f); let n = 0, same = 0, without = 0, angle = 0, wrong = 0; const e = [[], [], []], q = [[], [], []]
    for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
      const N = p.getAttribute('NORMAL'), P = p.getAttribute('POSITION'), I = p.getIndices(); if (!N) { without++; continue }
      for (let t = 0; t < I.getCount(); t += 3) {
        for (let k = 0; k < 3; k++) { N.getElement(I.getScalar(t + k), e[k]); P.getElement(I.getScalar(t + k), q[k]) }
        const a = q[1].map((v, i) => v - q[0][i]), b = q[2].map((v, i) => v - q[0][i]), c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...c); if (!l) continue
        n++; const dots = e.map((v) => (v[0] * c[0] + v[1] * c[1] + v[2] * c[2]) / l / Math.hypot(...v)); angle += dots.reduce((s, v) => s + Math.acos(Math.max(-1, Math.min(1, v))), 0) / 3; if (Math.min(...dots) < 0) wrong++
        if (Math.hypot(...e[0].map((v, i) => v - e[1][i])) < 0.004 && Math.hypot(...e[0].map((v, i) => v - e[2][i])) < 0.004) same++
      }
    }
    R[f] = { triangles: n, partsWithoutNormals: without, oneNormal: +(same / n).toFixed(3), meanAngleToFace: +((angle / n) * 57.2958).toFixed(1), cornerLooksAway: +(wrong / n).toFixed(4), maps: d.getRoot().listMaterials().filter((m) => m.getNormalTexture()).length + '/' + d.getRoot().listMaterials().length }
    fs.writeFileSync(out, JSON.stringify(R, null, 1))
  }
  process.exit(0)
}
const [id, raw, near, out, turn] = A, V = new THREE.Vector3(), rows = []
const L = (process.env.RAKE ? [[0, 0.97, 0.25, 2.2], [0.6, 0.6, 0.5, 0.2]] : [[-0.5, 0.65, 0.57, 2.2], [0.7, 0.25, 0.4, 0.7]]).map(([x, y, z, s]) => ({ v: new THREE.Vector3(x, y, z).normalize(), s }))

const said = JSON.parse(fs.readFileSync(new URL('./greens.json', import.meta.url)))[id], made = [`${process.env.OUT}/made/${id}.json`].find((x) => fs.existsSync(x)), rawDown = said ? said === 'down' : made ? (JSON.parse(fs.readFileSync(made)).greens ?? [0])[0] <= -0.04 : false
const TRY = Object.fromEntries((process.env.TRY ?? '').split(',').filter(Boolean).map((x) => x.split('='))), means = []
for (const [f, T] of [[raw, JSON.parse(turn ?? '[]')], [near, []]]) {
  const own = f === near ? TRY : {}
  const doc = f === raw && broken(id) ? trueNormals(await load(f)) : bare(await load(f)), rot = new THREE.Matrix4(), parts = [], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], seen = new Map()
  for (const [a, q] of T) rot.premultiply(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(+(a === 'x'), +(a === 'y'), +(a === 'z')), (q * Math.PI) / 180))
  const photo = async (t) => { if (!t) return null; if (!seen.has(t)) seen.set(t, await sharp(Buffer.from(t.getImage()), { limitInputPixels: false }).resize(2048, 2048, { fit: 'fill' }).removeAlpha().toColourspace('srgb').raw().toBuffer()); return seen.get(t) }
  const four = async (t) => t && await sharp(Buffer.from(t.getImage()), { limitInputPixels: false }).ensureAlpha().toColourspace('srgb').resize(2048, 2048, { fit: 'fill' }).raw().toBuffer()
  const strong = async (t) => { if (!t) return null; const i = sharp(Buffer.from(t.getImage()), { limitInputPixels: false }); return (await i.ensureAlpha().extractChannel(3).resize(2048, 2048, { fit: 'fill' }).toColourspace('b-w').raw().toBuffer()) }
  let tris = 0
  for (const n of doc.getRoot().listNodes()) if (n.getMesh()) for (const p of n.getMesh().listPrimitives()) {
    const M = rot.clone().multiply(new THREE.Matrix4().fromArray(n.getWorldMatrix())), Q = new THREE.Matrix3().getNormalMatrix(M), a = p.getAttribute('POSITION'), b = p.getAttribute('NORMAL'), c = a.getCount(), P = new Float32Array(c * 3), N = new Float32Array(c * 3), e = []
    for (let i = 0; i < c; i++) { V.fromArray(a.getElement(i, e)).applyMatrix4(M).toArray(P, i * 3); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[i * 3 + k]); hi[k] = Math.max(hi[k], P[i * 3 + k]) } if (b) V.fromArray(b.getElement(i, e)).applyMatrix3(Q).normalize().toArray(N, i * 3) }
    const m = p.getMaterial(), sg = m.getExtension('KHR_materials_pbrSpecularGlossiness'), info = sg ? sg.getDiffuseTextureInfo() : m.getBaseColorTexture() ? m.getBaseColorTextureInfo() : m.getEmissiveTextureInfo(), mv = move(info), at = p.getAttribute('TEXCOORD_' + (mv?.set ?? info?.getTexCoord() ?? 0)) ?? p.getAttribute('TEXCOORD_0'), uv = at && new Float32Array(c * 2); if (at) for (let i = 0; i < c; i++) { at.getElement(i, e); const [x, y] = mv ? mv.at(e[0], e[1]) : e; uv[i * 2] = x; uv[i * 2 + 1] = y }
    const idx = p.getIndices().getArray(); tris += idx.length / 3
    const ks = m.getExtension('KHR_materials_specular') ; parts.push({ P, N, idx, uv, ks: !!ks, sk: ks ? ks.getSpecularColorFactor().map((v) => v * ks.getSpecularFactor()) : [1, 1, 1], sa: ks && !process.env.NOSHINE ? await strong(ks.getSpecularTexture()) : null, sc: ks && !process.env.NOSHINE ? await four(ks.getSpecularColorTexture()) : null , map: await photo(m.getExtension('KHR_materials_pbrSpecularGlossiness')?.getDiffuseTexture() ?? m.getBaseColorTexture() ?? m.getEmissiveTexture()), nrm: own.normal === '0' ? null : await photo(m.getNormalTexture()), mr: own.metal !== undefined ? null : await photo(m.getMetallicRoughnessTexture()), cf: sg ? sg.getDiffuseFactor() : m.getBaseColorFactor(), sg: sg && { map: await four(sg.getSpecularGlossinessTexture()), f: sg.getSpecularFactor(), g: sg.getGlossinessFactor() }, glass: m.getAlphaMode() === 'BLEND', mf: own.metal !== undefined ? +own.metal : m.getExtension('KHR_materials_pbrSpecularGlossiness') ? 0 : m.getMetallicFactor(), rf: own.rough !== undefined ? +own.rough : m.getRoughnessFactor(), ns: m.getNormalScale(), down: m.getExtras().green === 'down' || f !== near && rawDown ? -1 : 1 })
  }
  const size = hi.map((v, k) => v - lo[k]), close = (process.env.CLOSE ?? '0.5,0.5,0.5,1').split(',').map(Number), mid = hi.map((v, k) => lo[k] + (v - lo[k]) * close[k]), scale = (S * 0.94) / Math.hypot(...size) / close[3], tiles = []
  const up = new THREE.Vector3(0, 1, 0), cams = (process.env.EYE ? [[0, 0, 1], [0.8, 0.12, 1]] : [[0, 0.25, 1], [0.15, 1, 0.45]]).map((d) => { const b = new THREE.Vector3(...d).normalize(), r = up.clone().cross(b).normalize(); return { b, r, u: b.clone().cross(r) } })
  for (const plain of process.env.EYE ? [0] : [0, 1]) for (const { r, u, b } of cams) {
    const pic = Buffer.alloc(S * S * 3, 70), Z = new Float32Array(S * S).fill(-1e9), light = L.map((l) => ({ v: r.clone().multiplyScalar(l.v.x).addScaledVector(u, l.v.y).addScaledVector(b, l.v.z), s: l.s })), n = new THREE.Vector3(), g3 = new THREE.Vector3(), t3 = new THREE.Vector3(), b3 = new THREE.Vector3(), h = new THREE.Vector3()
    for (const g of parts) if (!(process.env.NOGLASS && g.glass)) for (let t = 0; t < g.idx.length; t += 3) {
      const I = [g.idx[t], g.idx[t + 1], g.idx[t + 2]], C = I.map((i) => [g.P[i * 3] - mid[0], g.P[i * 3 + 1] - mid[1], g.P[i * 3 + 2] - mid[2]]), dot = (c, q) => c[0] * q.x + c[1] * q.y + c[2] * q.z
      const X = C.map((c) => S / 2 + dot(c, r) * scale), Y = C.map((c) => S / 2 - dot(c, u) * scale), D = C.map((c) => dot(c, b)), a = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0]); if (!a) continue
      const x0 = Math.max(0, Math.floor(Math.min(...X) - 0.5)), x1 = Math.min(S - 1, Math.ceil(Math.max(...X))), y0 = Math.max(0, Math.floor(Math.min(...Y) - 0.5)), y1 = Math.min(S - 1, Math.ceil(Math.max(...Y)))
      const w = g.uv, U = w && I.map((i) => [w[i * 2], w[i * 2 + 1]]); let ready = false
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5, w0 = ((X[1] - px) * (Y[2] - py) - (X[2] - px) * (Y[1] - py)) / a, w1 = ((X[2] - px) * (Y[0] - py) - (X[0] - px) * (Y[2] - py)) / a, w2 = 1 - w0 - w1; if (w0 < 0 || w1 < 0 || w2 < 0) continue
        const d = w0 * D[0] + w1 * D[1] + w2 * D[2], k = y * S + x; if (d <= Z[k]) continue; Z[k] = d
        n.set(0, 0, 0); I.forEach((i, q) => { const s = [w0, w1, w2][q]; n.x += g.N[i * 3] * s; n.y += g.N[i * 3 + 1] * s; n.z += g.N[i * 3 + 2] * s }); n.normalize()
        let at = -1; if (U) { const s = w0 * U[0][0] + w1 * U[1][0] + w2 * U[2][0], v = w0 * U[0][1] + w1 * U[1][1] + w2 * U[2][1]; at = (Math.min(2047, Math.floor((v - Math.floor(v)) * 2048)) * 2048 + Math.min(2047, Math.floor((s - Math.floor(s)) * 2048))) * 3 }
        if (g.nrm && at >= 0) {
          if (!ready) { const e1 = C[1].map((v, q) => v - C[0][q]), e2 = C[2].map((v, q) => v - C[0][q]), du1 = U[1][0] - U[0][0], dv1 = U[1][1] - U[0][1], du2 = U[2][0] - U[0][0], dv2 = U[2][1] - U[0][1], z = Math.sign(du1 * dv2 - du2 * dv1) || 1; t3.set(...e1.map((v, q) => (v * dv2 - e2[q] * dv1) * z)).normalize(); b3.set(...e2.map((v, q) => -(v * du1 - e1[q] * du2) * z)).normalize(); ready = true }
          const nx = (g.nrm[at] / 127.5 - 1) * g.ns * (own.red === '-1' ? -1 : 1), ny = (g.nrm[at + 1] / 127.5 - 1) * g.ns * g.down * (own.green === '-1' ? -1 : 1), nz = g.nrm[at + 2] / 127.5 - 1; g3.copy(n).multiplyScalar(nz).addScaledVector(t3, nx).addScaledVector(b3, ny); if (g3.lengthSq() > 0) n.copy(g3.normalize())
        }
        if (n.dot(b) < 0) n.negate()
        const metal = plain ? 0 : g.mf * (g.mr && at >= 0 ? g.mr[at + 2] / 255 : 1), sf = !plain && g.sg  && { c: [0, 1, 2].map((q) => (g.sg.map && at >= 0 ? (g.sg.map[(at / 3) * 4 + q] / 255) ** 2.2 : 1) * g.sg.f[q]), g: (g.sg.map && at >= 0 ? g.sg.map[(at / 3) * 4 + 3] / 255 : 1) * g.sg.g }, rough = plain ? 0.7 : sf ? Math.max(0.25, 1 - sf.g) : Math.max(0.25, g.rf * (g.mr && at >= 0 ? g.mr[at + 1] / 255 : 1)), col = [0, 1, 2].map((q) => (plain ? 0.35 : (g.map && at >= 0 ? (g.map[at + q] / 255) ** 2.2 : 1) * g.cf[q])), pow = 2 / rough ** 4
        const sky = 0.35 + 0.3 * n.dot(u); let dif = sky, spec = 0; for (const l of light) { dif += Math.max(0, n.dot(l.v)) * l.s * 0.6; h.copy(l.v).add(b).normalize(); spec += (Math.max(0, n.dot(h)) ** pow) * l.s * (pow + 2) * 0.06 }
        const ry = 2 * n.dot(b) * n.dot(u) - u.dot(b), env = 0.35 + 0.45 * Math.max(-0.6, ry)
        const sa = !plain && g.sa && at >= 0 ? g.sa[at / 3] / 255 : 1, tint = [0, 1, 2].map((q) => Math.min(1, 0.04 * g.sk[q] * (!plain && g.sc && at >= 0 ? (g.sc[(at / 3) * 4 + q] / 255) ** 2.2 : 1)) * sa), strength = Math.min(1, Math.max(...tint) / 0.04), edge = process.env.EDGE ? (1 - Math.max(0, n.dot(b))) ** 5 : 0; for (let q = 0; q < 3; q++) { const f1 = sf ? sf.c[q] : tint[q] * (1 - metal) + col[q] * metal, f0 = f1 + Math.max(0, (1 - rough) * (metal + (1 - metal) * strength) - f1) * edge ; pic[k * 3 + q] = Math.min(255, 255 * Math.min(1, col[q] * (sf ? 1 - Math.max(...sf.c) : (1 - metal) * (g.ks ? 1 - Math.max(...tint) : 1)) * dif + f0 * (env + spec)) ** (1 / 2.2)) }
      }
    }
    if (!plain) { const q = [0, 0, 0]; let c = 0; for (let k = 0; k < S * S; k++) if (Z[k] > -1e9) { c++; for (let e = 0; e < 3; e++) q[e] += (pic[k * 3 + e] / 255) ** 2.2 } means.push(q.map((v) => v / c)) }
    tiles.push(await sharp(pic, { raw: { width: S, height: S, channels: 3 } }).png().toBuffer())
  }
  rows.push({ tiles, words: `${rows.length ? 'web file, near' : 'original'}   ${id}   ${tris} triangles   ${size.map((v) => +(v * 100).toPrecision(4)).join(' x ')}` })
}
const H = S + 26
if (process.env.EYE) { await sharp({ create: { width: S * 4, height: S, channels: 3, background: '#464646' } }).composite(rows.flatMap((r, j) => r.tiles.map((input, i) => ({ input, left: (j * 2 + i) * S, top: 0 })))).png().toFile(out); process.exit(0) }
await sharp({ create: { width: S * 4, height: H * 2, channels: 3, background: '#101010' } }).composite(rows.flatMap((r, j) => [{ input: Buffer.from(`<svg width="${S * 4}" height="26"><text x="6" y="18" font-family="Arial" font-size="16" fill="#ffd060">${r.words}</text></svg>`), left: 0, top: j * H }, ...r.tiles.map((t, i) => ({ input: t, left: i * S, top: j * H + 26 }))])).png().toBuffer().then((b) => sharp(b).resize(1800).jpeg({ quality: 88 }).toFile(out))
const lum = (c) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722, off = (a, b) => Math.max(...[0, 1, 2].map((k) => Math.abs(b[k] - a[k]))) / lum(a), R = { id, near: (await import('node:crypto')).createHash('sha256').update(fs.readFileSync(near)).digest('hex'), try: TRY, original: means.slice(0, 2), web: means.slice(2), light: [0, 1].map((k) => +(lum(means[k + 2]) / lum(means[k])).toFixed(3)), farthestChannel: [0, 1].map((k) => +off(means[k], means[k + 2]).toFixed(3)) }
fs.writeFileSync(out.replace(/\.jpg$/, '.drawn.json'), JSON.stringify(R, null, 1)); console.log(id, JSON.stringify(TRY), 'drawn light, front and from above', R.light.join(' '), '| farthest channel', R.farthestChannel.join(' '))

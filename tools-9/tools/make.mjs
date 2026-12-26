import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { Worker } from 'node:worker_threads'
import { pathToFileURL } from 'node:url'
const ROOT = process.env.ROOT, HERE = import.meta.dirname, OUT = process.env.OUT, WORK = OUT + '/.work', [step, id] = process.argv.slice(2), LIMIT = +(process.env.GB || 1.5) * 1024 ** 3
for (const d of [OUT, OUT + '/made', WORK, OUT + '/seen']) fs.mkdirSync(d, { recursive: true })
const ALL = JSON.parse(fs.readFileSync(process.env.WORKS, 'utf8')), W = ALL.works[id], print = (x) => createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16), stamp = `${OUT}/made/${id}.done.json`, say = (o) => fs.writeFileSync(stamp, JSON.stringify({ id, step, at: new Date().toISOString(), of: print(W), ...o }, null, 1))
if (!W) { console.log(id, 'is not in the works file'); process.exit(1) }
new Worker(`const fs=require('node:fs'),{workerData:d}=require('node:worker_threads');setInterval(()=>{const m=process.memoryUsage.rss();if(m>d.limit){fs.writeFileSync(d.note,JSON.stringify({id:d.id,step:d.step,of:d.of,at:new Date().toISOString(),heavy:+(m/2**30).toFixed(2)},null,1));process.kill(d.pid,'SIGKILL')}},150)`, { eval: true, workerData: { limit: LIMIT, id, step, of: print(W), pid: process.pid, note: `${OUT}/made/${id}.${step}.heavy.json` } }).unref()
const fits = async () => {
  const { open } = await import('./decode.mjs'), o = {}
  for (const [k, e] of [['near', ''], ['full', '.full'], ['far', '.far']]) { const f = `${OUT}/${id}${e}.glb`; if (!fs.existsSync(f)) { o[k] = null; continue } const g = open(f); o[k] = { box: g.hi.map((v, i) => +(v - g.lo[i]).toFixed(6)), triangles: g.triangles, outside: g.outside.length } }
  o.off = (k) => (o[k] && o.near ? Math.max(...o[k].box.map((v, i) => Math.abs(v - o.near.box[i]) / o.near.box[i])) : 9)
  return o
}
const MESH = /\.(obj|ply|stl)$/i.test(W.source) && `${WORK}/${id}.glb`
if (step === 'mesh') { if (!MESH || fs.existsSync(MESH)) process.exit(0); process.argv = [process.argv[0], HERE + '/mesh_glb.mjs', `${ROOT}/${W.source}`, MESH + '.part', W.up ?? 'yup']; await import('./mesh_glb.mjs'); if (W.plain) {  const b = fs.readFileSync(MESH + '.part'), n = b.readUInt32LE(12), g = JSON.parse(b.subarray(20, 20 + n)); g.materials[0].pbrMetallicRoughness.baseColorFactor = [...W.plain, 1]; let s = Buffer.from(JSON.stringify(g)); s = Buffer.concat([s, Buffer.alloc((4 - (s.length % 4)) % 4, 32)]); const h = Buffer.from(b.subarray(0, 20)); h.writeUInt32LE(b.length - n + s.length, 8); h.writeUInt32LE(s.length, 12); fs.writeFileSync(MESH + '.part', Buffer.concat([h, s, b.subarray(20 + n)])) } fs.renameSync(MESH + '.part', MESH); process.exit(0) }
if (step === 'view') {
  const { view } = await import('./view.mjs'), r = await view(MESH || `${ROOT}/${W.source}`, W.turn, `${OUT}/seen/${id}.raw.jpg`)
  fs.writeFileSync(`${OUT}/seen/${id}.raw.json`, JSON.stringify({ of: print([W.source, W.turn]), ...r }, null, 1)); console.log(id, r.size.map((v) => +v.toPrecision(5)).join(' x '), r.tris, 'triangles', r.textures, 'pictures'); process.exit(0)
}
if (!W.turn) { console.log(id, 'its front is not set yet: look at the view first'); process.exit(2) }
if (step === 'build' || step === 'far') {
  let t = fs.readFileSync(HERE + '/build.mjs', 'utf8').replaceAll('\r\n', '\n')
  const swap = (a, b) => { if (t.split(a).length !== 2) throw Error('build.mjs has changed: ' + a); t = t.replace(a, () => b) }
  swap("const WORKS = read('works.json').works", `const NEW = JSON.parse(fs.readFileSync(process.env.WORKS, 'utf8')).works, WORKS = Object.entries(NEW).map(([id, w]) => ({ id, ...w }))`)
  swap("const MORE = read('more.json', {})", `const TRIS = +(process.env.FAR_TRIS || 0), MORE = Object.fromEntries(Object.entries(NEW).map(([id, w]) => [id, { source: w.source, up: w.up, fit: w.fit, factor: w.factor, turn: w.turn, look: w.look, sink: w.sink, drop: w.drop, ...w.more, hold: w.hold, ...(TRIS ? { far: { tris: TRIS }, farError: 0.004 } : {}), ...(process.env.NEAR_TRIS ? { near: { tris: +process.env.NEAR_TRIS }, nearError: 0.0012, relay: true } : {}) }]))`)
  swap("const FACTOR = read('factor.json', {})", 'const FACTOR = {}')
  swap("const TEMP = ROOT + '/temp'", `const TEMP = '${WORK}'`)
  swap('sharp.concurrency(2)', 'sharp.concurrency(1)')
  { const m = JSON.parse(fs.readFileSync(process.env.WORKS)).works[id]?.fullMap; if (m) {  swap("Math.max(FULL.map, Math.ceil(need / 1024) * 1024))", `Math.max(FULL.map, ${m}, Math.ceil(need / 1024) * 1024))`); swap("orm: w.room === 'bidri' || K.fineShine ? 4096 : FULL.orm }", 'orm: budget }'); if (m > 4096) swap('function share(set, budget, size, most = 4096)', `function share(set, budget, size, most = ${m})`) } }

  swap("m = every ? 1 : step(0.035, 0.15, Math.max(F0, F1, F2))", `D = [0, 1, 2].map((q) => (c ? LIN[c[i3 + q]] : 1) * cf[q]), F = [F0, F1, F2], one = 1 - Math.max(F0, F1, F2), br = (v) => Math.sqrt(0.299 * v[0] ** 2 + 0.587 * v[1] ** 2 + 0.114 * v[2] ** 2), sb = br(F), qb = (br(D) * one) / 0.96 + sb - 0.08, m = every ? 1 : sb < 0.04 ? 0 : Math.max(0, Math.min(1, (-qb + Math.sqrt(Math.max(0, qb * qb - 0.16 * (0.04 - sb)))) / 0.08)), mix = (q) => (every ? D[q] + F[q] : (D[q] * one / 0.96 / Math.max(1 - m, 1e-4)) * (1 - m * m) + ((F[q] - 0.04 * (1 - m)) / Math.max(m, 1e-4)) * m * m)`)
  swap("let r = (c ? LIN[c[i3]] : 1) * cf[0] + m * F0, g = (c ? LIN[c[i3 + 1]] : 1) * cf[1] + m * F1, b = (c ? LIN[c[i3 + 2]] : 1) * cf[2] + m * F2", 'let r = Math.max(0, mix(0)), g = Math.max(0, mix(1)), b = Math.max(0, mix(2))')

  swap('orm[i3] = 255; orm[i3 + 1] = 255 * (1 - (s', 'orm[i3] = m > 0 ? 255 : 255 * Math.min(1, (0.2126 * F0 + 0.7152 * F1 + 0.0722 * F2) / 0.04); orm[i3 + 1] = 255 * (1 - (s')
  swap('if (x.ao) { const a', "if (x.ao && x.sg) throw Error('soft shade and specular/gloss together: not provided for'); if (x.ao) { const a")
  swap("if (!x.pic.any || (as < 0.01", "if (x.pic.sg && (as >= 0.01 || am < 0.98)) m.setExtras({ ...m.getExtras(), weak: +am.toFixed(4) }); if (!x.pic.any || (as < 0.01")
  swap("if (shade > 0.01) m.setOcclusionTexture(t)", "if (shade > 0.01) m.setOcclusionTexture(t); if (src.some((x) => x.pic.sg)) { if (!src.every((x) => x.pic.sg)) throw Error('specular/gloss beside another kind: not provided for'); m.setExtras({ ...m.getExtras(), weak: +spread(r.orm, 0, M * M, r.hits)[0].toFixed(4) }) }")
  t = t
  const extra = []
  if (W.folds) {
    let q = fs.readFileSync(HERE + '/lib/paint.mjs', 'utf8').replaceAll('\r\n', '\n'), a = '    const tt = T[0] ** 2 + T[1] ** 2 + T[2] ** 2'; if (q.split(a).length !== 2) throw Error('paint.mjs has changed')
    q = q.replace(a, () => `    if (o[0] * n[0] + o[1] * n[1] + o[2] * n[2] < ${W.folds}) return\n` + a).replaceAll("from './", "from './lib/")
    const g = `${HERE}/.paint-${process.pid}.mjs`; fs.writeFileSync(g, q); extra.push(g); if (t.split("'./lib/paint.mjs'").length !== 2) throw Error('build.mjs has changed: paint'); t = t.replace("'./lib/paint.mjs'", `'${pathToFileURL(g)}'`)
  }
  if (W.fineRelief)
    swap("const bumpSize = (x) => x.pic.nrm?.size ?? x.pic.any ?? [1024, 1024]", `const bumpSize = (x) => x.pic.nrm?.size ?? (x.pic.any ?? [1024, 1024]).map((v) => Math.max(v, ${W.fineRelief}))`)

  swap('Math.min(0.22, g.x.alpha)]).setMetallicFactor(0).setRoughnessFactor(0.04)', 'Math.min(0.22, g.x.alpha)]).setMetallicFactor(g.metal ?? 0).setRoughnessFactor(g.rough ?? 0.04)')
  swap('setBaseColorFactor([g.x.cf[0], g.x.cf[1], g.x.cf[2], Math.min(0.22, g.x.alpha)])', 'setBaseColorFactor(g.tint ?? [g.x.cf[0], g.x.cf[1], g.x.cf[2], Math.min(0.22, g.x.alpha)])')
  swap("for (const g of panes) F.add({ ...g, uv: null }, F.stuff('glass')", "for (const g of panes) F.add({ ...g, uv: g.own?.uv ?? null }, withPicture(F, g, F.stuff('glass'))")
  swap('  const glaze = (F) =>', `  const TINT = ${JSON.stringify(W.glassColour ?? {})}\n  for (const g of panes) { const [k] = [...pics].find(([, v]) => v === g.x); if (TINT[k]) g.tint = TINT[k]; else if (g.x.map) { const c = await over(g, g.x.map, LIN), s = g.x.mr ? await over(g, g.x.mr) : [0, 1, 1], r = (v, d) => +v.toFixed(d); if (!c || !s || ![...c, ...s].every(Number.isFinite)) throw Error('the clear part ' + k + ' has a colour picture, but its colour could not be read'); g.tint = [...c.map((v, q) => r(v * g.x.cf[q], 4)), g.x.alpha > 0.25 ? r(g.x.alpha, 3) : Math.min(0.22, g.x.alpha)]; g.metal = r(s[2] * g.x.mf, 3); g.rough = r(Math.max(0.04, s[1] * g.x.rf), 3); g.own = await cutout(g, ${W.glassPicture ?? 256}, ${W.glassRelief ?? 1024}, bump); console.log('clear part', k, g.own ? 'carries in near and full ' + g.own.what + ', mean' : 'colour from its picture', g.tint.join(' '), 'metal', g.metal, 'rough', g.rough) } else if (g.x.alpha > 0.25) g.tint = [...g.x.cf.slice(0, 3), +g.x.alpha.toFixed(3)] }\n  const glaze = (F) =>`)
  t += `
async function over(g, pic, table) { const [a, b] = pic.size, w = Math.min(1024, a), h = Math.min(1024, b), c = await raw(pic.image, w, h), T = g.idx.length / 3, area = new Float64Array(T), P = g.pos, sum = [0, 0, 0]; let all = 0
  for (let t = 0; t < T; t++) { const [i, j, k] = [0, 1, 2].map((q) => g.idx[t * 3 + q] * 3), u = [0, 1, 2].map((q) => P[j + q] - P[i + q]), v = [0, 1, 2].map((q) => P[k + q] - P[i + q]); area[t] = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]); all += area[t] }
  if (!(all > 0) || !g.uv || !c) return null
  for (let t = 0; t < T; t++) { const n = Math.max(4, Math.min(20000, Math.round((40000 * area[t]) / all))), I = [0, 1, 2].map((q) => g.idx[t * 3 + q] * 2); for (let s = 0; s < n; s++) { let x = (0.5 + (s + 1) * 0.7548776662466927) % 1, y = (0.5 + (s + 1) * 0.5698402909980532) % 1; if (x + y > 1) { x = 1 - x; y = 1 - y } const U = g.uv[I[0]] * (1 - x - y) + g.uv[I[1]] * x + g.uv[I[2]] * y, V = g.uv[I[0] + 1] * (1 - x - y) + g.uv[I[1] + 1] * x + g.uv[I[2] + 1] * y, at = (Math.min(h - 1, Math.floor((V - Math.floor(V)) * h)) * w + Math.min(w - 1, Math.floor((U - Math.floor(U)) * w))) * 3; for (let q = 0; q < 3; q++) sum[q] += ((table ? table[c[at + q]] : c[at + q] / 255) * area[t]) / n } }
  return sum.map((v) => v / all) }
async function cutout(g, most, fine, bump) { const lo = [1e9, 1e9], hi = [-1e9, -1e9]; for (let i = 0; i < g.uv.length; i++) { lo[i % 2] = Math.min(lo[i % 2], g.uv[i]); hi[i % 2] = Math.max(hi[i % 2], g.uv[i]) }
  if (!most && !fine) return null
  const f = lo.map((v) => Math.floor(v + 1e-6)); if (hi.some((v, q) => v - f[q] > 1 + 1e-6)) { console.log('its picture repeats over the part: the mean colour stays'); return null }
  const [W0, H0] = g.x.map.size, box = [Math.max(0, lo[0] - f[0] - 2 / W0), Math.max(0, lo[1] - f[1] - 2 / H0), Math.min(1, hi[0] - f[0] + 2 / W0), Math.min(1, hi[1] - f[1] + 2 / H0)]
  const piece = async (pic, px) => { const [W, H] = pic.size, x0 = Math.floor(box[0] * W), y0 = Math.floor(box[1] * H), a = Math.max(1, Math.ceil(box[2] * W) - x0), b = Math.max(1, Math.ceil(box[3] * H) - y0), k = Math.min(1, px / Math.max(a, b)), w = Math.max(4, Math.round(a * k)), h = Math.max(4, Math.round(b * k)); return { w, h, at: [x0 / W, y0 / H, (x0 + a) / W, (y0 + b) / H], cut: await sharp(Buffer.from(pic.image), { limitInputPixels: false }).toColourspace('srgb').removeAlpha().extract({ left: x0, top: y0, width: a, height: b }).png().toBuffer() } }
  const own = { what: [] }, even = async (cut) => Math.max(...(await sharp(cut).stats()).channels.slice(0, 3).map((c) => c.stdev)) < 2
  if (most) { const q = await piece(g.x.map, most); if (!(await even(q.cut))) { own.at = q.at; own.image = new Uint8Array(await sharp(q.cut).resize(q.w, q.h, { fit: 'fill' }).webp({ quality: 92, smartSubsample: true, effort: 5 }).toBuffer()); own.what.push('its picture ' + q.w + ' x ' + q.h) } }
  if (fine && g.x.nrm) { const q = await piece(g.x.nrm, fine); if (!(await even(q.cut))) { const [a, b] = g.x.nrm.size.map((v) => Math.min(v, 2048)), up = green(await raw(g.x.nrm.image, a, b), a, b) > -0.04; own.at ??= q.at; own.same = own.at.every((v, i) => Math.abs(v - q.at[i]) < 1e-3); if (!own.same) throw Error('the relief and the colour of a clear part do not lie alike'); own.relief = await bumpFile(await bump({ pic: { nrm: { image: q.cut, scale: g.x.nrm.scale } }, up }, q.w, q.h), q.w, q.h, 92); own.what.push('its relief ' + q.w + ' x ' + q.h) } }
  if (!own.at) return null
  own.what = own.what.join(' and '); const [x0, y0, x1, y1] = own.at; own.uv = new Float32Array(g.uv.length)
  for (let i = 0; i < own.uv.length; i += 2) { own.uv[i] = (g.uv[i] - f[0] - x0) / (x1 - x0); own.uv[i + 1] = (g.uv[i + 1] - f[1] - y0) / (y1 - y0) } return own }
function withPicture(F, g, m) { if (!g.own) return m; if (g.own.image) { put(F.d, m, 'BaseColor', g.own.image); m.getBaseColorTextureInfo().setWrapS(33071).setWrapT(33071); const c = m.setBaseColorFactor.bind(m); m.setBaseColorFactor = (v) => c([g.x.cf[0], g.x.cf[1], g.x.cf[2], v[3]]) } if (g.own.relief) { put(F.d, m, 'Normal', g.own.relief, 'image/jpeg'); m.getNormalTextureInfo().setWrapS(33071).setWrapT(33071) } return m }
`
  if (W.clearShade) {
    swap("import { light } from './lib/light.mjs'", "import { light } from './lib/clearlight.mjs'")
    swap("light(doc, long, wantFull ? {", "light(doc, long, wantFull ? { clear: (p) => pics.get(nameOf(p))?.glass,")
  }
  if (W.farGlass)
    swap("if (name === 'near') glaze(F)", `if (name === 'near') glaze(F); else for (const g of panes) { const [i] = MeshoptSimplifier.simplify(new Uint32Array(g.idx), g.pos, 3, Math.min(g.idx.length, ${W.farGlass.tris * 3}), 0.004); F.add({ ...g, idx: i, uv: null, col: null }, F.stuff('glass').setAlphaMode('BLEND').setBaseColorFactor(g.tint ?? ${JSON.stringify(W.farGlass.colour)}).setMetallicFactor(g.metal ?? 0).setRoughnessFactor(g.rough ?? 0.04)) }`)
  if (W.farGap)
    swap('const gap = Math.min(long * 0.02, 2.4 * e', `const gap = Math.min(long * 0.02, far ? ${W.farGap / 1000} : 9, 2.4 * e`)
  if (W.farLost) {
    swap("let [idx, e] = light()", "let [idx, e] = light(); if (far) idx = rescue(S, idx)"); swap("if (thin) [idx, e] = light()", "if (thin) { [idx, e] = light(); if (far) idx = rescue(S, idx) }")
    t += `
function rescue(S, F) { const kept = ${W.farHold ? `hold(S.pos, ${JSON.stringify(W.farHold)}${W.farFace ? ', S.idx' : ''})` : 'null'}; const I = S.idx, P = S.pos, n = P.length / 3, up = Uint32Array.from({ length: n }, (_, i) => i), root = (k) => { while (up[k] !== k) k = up[k] = up[up[k]]; return k }, scale = MeshoptSimplifier.getScale(P, 3), far = ${W.farLost / 1000}
  for (let i = 0; i < I.length; i += 3) { up[root(I[i])] = root(I[i + 1]); up[root(I[i + 1])] = root(I[i + 2]) }
  const parts = new Map(), part = (k) => { let q = parts.get(k); if (!q) parts.set(k, q = { was: [], now: [] }); return q }, box = (L) => { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const i of L) for (let e = 0; e < 3; e++) { b[e] = Math.min(b[e], P[i * 3 + e]); b[e + 3] = Math.max(b[e + 3], P[i * 3 + e]) } return b }
  for (let i = 0; i < I.length; i += 3) part(root(I[i])).was.push(I[i], I[i + 1], I[i + 2]); for (let i = 0; i < F.length; i += 3) part(root(F[i])).now.push(F[i], F[i + 1], F[i + 2])
  const gone = (was, now) => { if (!now.length) return 1; const s = Math.max(3, Math.floor(was.length / 700) | 1); let worst = 0
    for (let i = 0; i < was.length; i += s) { const j = was[i] * 3, x = P[j], y = P[j + 1], z = P[j + 2]; let d = 1; for (let q = 0; q < now.length && d > worst; q += 3) d = Math.min(d, reach3(x, y, z, now[q] * 3, now[q + 1] * 3, now[q + 2] * 3)); if (d > worst) worst = d }
    return Math.sqrt(worst) }
  const O = []; let k = 0, made = 0, small = 0
  for (const q of parts.values()) { if (q.was.length < 3) { small++; continue } let best = q.now
    if (q.was.length < I.length * 0.3 && gone(q.was, best) > far) { let tol = 0.002; for (let r = 0; r < 6; r++, tol /= 2) { best = kept ? MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(q.was), P, 3, new Float32Array(P.length / 3), 1, [0], kept, 3, tol / scale, [])[0] : MeshoptSimplifier.simplify(new Uint32Array(q.was), P, 3, 3, tol / scale, [])[0]; if (gone(q.was, best) <= far) break } if (gone(q.was, best) > far && q.was.length <= 1200) best = q.was; k++; made += best.length / 3; console.log('part of', q.was.length / 3, 'saved with', best.length / 3, 'off', (gone(q.was, best) * 1000).toFixed(2), 'mm') }
    for (const i of best) O.push(i) }
  console.log('parts', parts.size, 'saved', k, 'with', made, 'triangles, crumbs passed', small); return new Uint32Array(O)
  function reach3(x, y, z, a, b, c) { const abx = P[b] - P[a], aby = P[b + 1] - P[a + 1], abz = P[b + 2] - P[a + 2], acx = P[c] - P[a], acy = P[c + 1] - P[a + 1], acz = P[c + 2] - P[a + 2], px = x - P[a], py = y - P[a + 1], pz = z - P[a + 2], d00 = abx * abx + aby * aby + abz * abz, d01 = abx * acx + aby * acy + abz * acz, d11 = acx * acx + acy * acy + acz * acz, d20 = px * abx + py * aby + pz * abz, d21 = px * acx + py * acy + pz * acz, D = d00 * d11 - d01 * d01
    if (D > 1e-24) { const v = (d11 * d20 - d01 * d21) / D, w = (d00 * d21 - d01 * d20) / D; if (v >= 0 && w >= 0 && v + w <= 1) return (px - v * abx - w * acx) ** 2 + (py - v * aby - w * acy) ** 2 + (pz - v * abz - w * acz) ** 2 }
    const edge = (i, j) => { const ex = P[j] - P[i], ey = P[j + 1] - P[i + 1], ez = P[j + 2] - P[i + 2], qx = x - P[i], qy = y - P[i + 1], qz = z - P[i + 2], l = ex * ex + ey * ey + ez * ez, s = l > 0 ? Math.max(0, Math.min(1, (qx * ex + qy * ey + qz * ez) / l)) : 0; return (qx - s * ex) ** 2 + (qy - s * ey) ** 2 + (qz - s * ez) ** 2 }
    return Math.min(edge(a, b), edge(b, c), edge(c, a)) } }
`
  }
  if (W.farNoPrune) swap("far ? ['Prune'] : []", '[]')
  if (W.divide) {
    const l9 = 'light(F.d, long, { ao: 48, key: 10, rim: 8, keep: false })'; if (!t.includes(l9)) throw Error('divide: the place in the builder is not found'); swap(l9, `divide(F.d, ${JSON.stringify(W.divide)}, say); ` + l9)
    t += `
function divide(d, areas, say) { let made = 0; for (const p of prims(d)) { const names = p.listSemantics(), A = names.map((s) => p.getAttribute(s)), S = A.map((a) => a.getElementSize()), V = A.map((a) => { const o = [], e = []; for (let i = 0; i < a.getCount(); i++) { a.getElement(i, e); for (let k = 0; k < a.getElementSize(); k++) o.push(e[k]) } return o }), X = V[names.indexOf('POSITION')]; let I = [...p.getIndices().getArray()]; const was = I.length
    for (let round = 0; round < 9; round++) { const mid = new Map(), half = (a, b) => { const k = a < b ? a + '_' + b : b + '_' + a, got = mid.get(k); if (got !== undefined) return got; const m = [0, 1, 2].map((e) => (X[a * 3 + e] + X[b * 3 + e]) / 2), l = Math.hypot(...[0, 1, 2].map((e) => X[a * 3 + e] - X[b * 3 + e])), yes = areas.some(([x, y, z, r, s]) => m[2] * z > 0 && Math.hypot(m[0] - x, m[1] - y) < r && l > s); let n = -1; if (yes) { n = X.length / 3; V.forEach((v, q) => { const s = S[q], w = []; for (let e = 0; e < s; e++) w.push(Math.fround((v[a * s + e] + v[b * s + e]) / 2)); if (names[q] === 'NORMAL') { const u = Math.hypot(...w) || 1; for (let e = 0; e < 3; e++) w[e] /= u } v.push(...w) }) } mid.set(k, n); return n }, O = []; let any = 0
      for (let i = 0; i < I.length; i += 3) { let [a, b, c] = [I[i], I[i + 1], I[i + 2]], q = [half(a, b), half(b, c), half(c, a)]; const n = q.filter((v) => v >= 0).length; if (!n) { O.push(a, b, c); continue } any++
        if (n === 3) O.push(a, q[0], q[2], q[0], b, q[1], q[2], q[1], c, q[0], q[1], q[2]); else { while (n === 1 ? q[0] < 0 : q[2] >= 0) { [a, b, c] = [b, c, a]; q = [q[1], q[2], q[0]] } if (n === 1) O.push(a, q[0], c, q[0], b, c); else O.push(q[0], b, q[1], a, q[0], q[1], a, q[1], c) } }
      I = O; if (!any) break }
    if (I.length === was) continue; made += (I.length - was) / 3; A.forEach((a, q) => p.setAttribute(names[q], a.clone().setNormalized(false).setArray(new Float32Array(V[q])))); p.setIndices(p.getIndices().clone().setArray(new Uint32Array(I))) } say.notes.push('divided: ' + made + ' triangles more on the flat areas'); console.log('divided:', made, 'triangles more') }
` }
  if (W.farKeep && step === 'far') {
    swap("light = () => MeshoptSimplifier.simplify(S.idx, S.pos, 3, L.tris * 3, error, far ? ['Prune'] : [])", "light = () => { const q = MeshoptSimplifier.simplify(S.idx, S.pos, 3, L.tris * 3, error, far ? ['Prune'] : []); return [loose(S.idx, S.pos, q[0]), q[1]] }")
    t += `\nfunction loose(I, P, F) { const m = new Map(), n = P.length / 3, up = new Uint32Array(n); for (let i = 0; i < n; i++) { const k = Math.round(P[i * 3] * 1e5) + ',' + Math.round(P[i * 3 + 1] * 1e5) + ',' + Math.round(P[i * 3 + 2] * 1e5), j = m.get(k); if (j === undefined) m.set(k, i); up[i] = j ?? i } m.clear(); const root = (k) => { while (up[k] !== k) k = up[k] = up[up[k]]; return k }; for (let i = 0; i < I.length; i += 3) { up[root(I[i])] = root(I[i + 1]); up[root(I[i + 1])] = root(I[i + 2]) } const c = new Uint32Array(n); for (let i = 0; i < I.length; i += 3) c[root(I[i])]++; const o = []; for (let i = 0; i < F.length; i += 3) if (c[root(F[i])] >= 200) o.push(F[i], F[i + 1], F[i + 2]); let k = 0; for (let i = 0; i < I.length; i += 3) if (c[root(I[i])] < 200) { o.push(I[i], I[i + 1], I[i + 2]); k++ } console.log('loose triangles kept', k); return new Uint32Array(o) }\n`
  }
  if (W.shared) {
    swap("d: carving(x, W, H, x.pic.nrm && (await bump(x, W, H))) }", "d: null }; x.own = x.pic.nrm && (await bump(x, W, H))")
    swap("const n = await normalMap(g, nw, nh, (k, a, b2, c2, t, o) => {", "const n = x.pic.nrm ? await (async () => { const n = await bump(x, nw, nh); fill(n, nw, nh, cover(x.uv, x.idx, nw, nh)); return n })() : await normalMap(g, nw, nh, (k, a, b2, c2, t, o) => {")
    if (W.shared === 'own') swap("light(F.d, long, { ao: 48, key: 10, rim: 8, keep: false })", "light(F.d, long, { ao: 48, key: 10, rim: 8, keep: own })")
    swap("part = new Int16Array(W * W).fill(-1),", "part = new Int16Array(W * W).fill(-1), met = new Int32Array(W * W), share3 = new Float32Array(W * W * 3), T3 = [0, 0, 0], B3 = [0, 0, 0],")
    swap("part[i] = k; keep[i * 3] = U;", "part[i] = k; met[i] = f - first; share3[i * 3] = wa; share3[i * 3 + 1] = wb; share3[i * 3 + 2] = wc; keep[i * 3] = U;")
    swap("    out[0] = C.d[z]; out[1] = C.d[z + 1]; out[2] = C.d[z + 2]\n    return !!(out[0] || out[1] || out[2])\n  }, 'raw')\n  for (const x of src)", "    const x = src[part[g]], tt = met[g]; out[0] = out[1] = out[2] = 0; for (let c = 0; c < 3; c++) { const v = x.idx[tt * 3 + c] * 3; for (let q = 0; q < 3; q++) out[q] += x.N[v + q] * share3[g * 3 + c] }\n    let l = Math.hypot(out[0], out[1], out[2]) || 1; for (let q = 0; q < 3; q++) out[q] /= l\n    if (x.own) { frameAt(x.pos, x.uv, x.idx, tt, out, T3, B3); const s = [0, 1, 2].map((q) => x.own[z + q] / 127.5 - 1); for (let q = 0; q < 3; q++) out[q] = T3[q] * s[0] + B3[q] * s[1] + out[q] * s[2]; l = Math.hypot(out[0], out[1], out[2]) || 1; for (let q = 0; q < 3; q++) out[q] /= l }\n    return true\n  }, 'raw')\n  for (const x of src)")
    t = "import { frame as frameAt } from './lib/paint.mjs'\n" + t
  }
  if (W.hold || W.farHold) {
    swap("light = () => MeshoptSimplifier.simplify(S.idx, S.pos, 3, L.tris * 3, error, far ? ['Prune'] : [])", `held = far ? ${W.farHold ? `hold(S.pos, ${JSON.stringify(W.farHold)}${W.farFace ? ', S.idx' : ''})` : 'null'} : ${W.hold ? `hold(S.pos, ${JSON.stringify(W.hold)})` : 'null'}, light = () => held ? MeshoptSimplifier.simplifyWithAttributes(S.idx, S.pos, 3, new Float32Array(S.pos.length / 3), 1, [0], held, L.tris * 3, error, far && ${!W.farNoPrune} ? ['Prune'] : []) : MeshoptSimplifier.simplify(S.idx, S.pos, 3, L.tris * 3, error, far ? ['Prune'] : [])`)
    t += `\nfunction hold(P, H, I) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], o = new Uint8Array(P.length / 3); for (let i = 0; i < P.length; i++) { const e = i % 3; lo[e] = Math.min(lo[e], P[i]); hi[e] = Math.max(hi[e], P[i]) } const c = [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]; let n = 0; const one = H.filter((h) => !h[3]); H = H.filter((h) => h[3]); for (const h of one) { let m = 1e9; const d = (i) => Math.hypot(P[i * 3] - c[0] - h[0], P[i * 3 + 1] - c[1] - h[1], P[i * 3 + 2] - c[2] - h[2]); for (let i = 0; i < o.length; i++) m = Math.min(m, d(i)); for (let i = 0; i < o.length; i++) if (d(i) <= m + 1e-7) { o[i] = 1; n++ } if (I) { let big = -1, k = -1; for (let t = 0; t < I.length; t += 3) { if (d(I[t]) > m + 1e-7 && d(I[t + 1]) > m + 1e-7 && d(I[t + 2]) > m + 1e-7) continue; const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], u = [0, 1, 2].map((e) => P[b + e] - P[a + e]), v = [0, 1, 2].map((e) => P[c + e] - P[a + e]), s = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]); if (s > big) { big = s; k = t } } for (let e = 0; k >= 0 && e < 3; e++) if (!o[I[k + e]]) { o[I[k + e]] = 1; n++ } } if (m > 1e-3) console.log('part held point has no net near it:', h.slice(0, 3).join(' '), 'nearest', (m * 1000).toFixed(2), 'mm') } for (let i = 0; i < o.length; i++) if (H.some((h) => Math.hypot(P[i * 3] - c[0] - h[0], P[i * 3 + 1] - c[1] - h[1], P[i * 3 + 2] - c[2] - h[2]) < h[3])) { o[i] = 1; n++ } console.log('held points', n); return o }\n`
  }
  const f = `${HERE}/.build-${process.pid}.mjs`; fs.writeFileSync(f, t); process.env.OUT = OUT; process.argv = [process.argv[0], f, id, ...(step === 'far' ? ['--far'] : [])]
  try { await import(pathToFileURL(f)) } finally { for (const x of [f, ...extra]) fs.rmSync(x, { force: true }) }
  process.exit(fs.existsSync(`${OUT}/${id}.far.glb`) ? 0 : 1)
}
if (step === 'check') {
  const o = await fits(), bad = []; if (!o.near || !o.full || !o.far) bad.push('a step is missing')
  if (o.off('full') > 0.01) bad.push(`full ${(o.off('full') * 100).toFixed(1)} % off`)
  const far = o.off('far'); for (const [axis, m, what] of W.measures ?? []) { const v = axis === 'max' ? Math.max(...o.near.box) : o.near.box['xyz'.indexOf(axis)]; if (Math.abs(v - m) / m > 0.03) bad.push(`${what}: ${v} m, page ${m} m`) }
  const { view } = await import('./view.mjs'); await view(`${OUT}/${id}.glb`, [], `${OUT}/seen/${id}.jpg`)
  if (far > 0.01 && !W.more?.farLoose) { console.log(id, `far ${(far * 100).toFixed(1)} % off`); process.exit(3) }
  say({ boxes: { near: o.near, full: o.full, far: o.far }, bad }); console.log(id, bad.length ? 'BAD ' + bad.join('; ') : 'good', o.near?.box.join(' x ')); process.exit(0)
}
if (step === 'print') { console.log(print(W)); process.exit(0) }

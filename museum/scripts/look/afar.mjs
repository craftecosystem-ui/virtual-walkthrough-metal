// The colours of the great Bell as one sees it from far away, made anew: for every point of its light shapes the colour it has in pictures of the true Bell, taken along the first seconds of the film.
//   node scripts/look/afar.mjs http://localhost:3000 out
// Writes out/bell-<hour>.<hash>.bin and out/afar.json (they belong into public/world and src/metal/content), and pictures of the light form beside the true one.
// To be done again whenever the open air has other shapes or another light; tests/engine/afar.ts says so.
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import pp from 'puppeteer-core'

const [base, out, only] = process.argv.slice(2), HOURS = only ? [only] : ['day', 'gold', 'night'], TIMES = [0, 3, 6, 9, 12.5], wait = (ms) => new Promise((f) => setTimeout(f, ms)); let bad = 0
const say = (ok, what, more = '') => { console.log(ok === null ? 'note ' : ok ? 'ok   ' : 'WRONG', what, more); if (ok === false) bad++ }
fs.mkdirSync(out, { recursive: true })
const browser = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 1800000, defaultViewport: { width: 1280, height: 720, deviceScaleFactor: 1 }, args: ['--mute-audio', '--no-sandbox', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage', '--use-angle=swiftshader'] })

/** In the page: stands still at one moment of the film and lets everything come that is seen from there. */
const hold = (t) => { const e = window.__museum.engine, f = e.film; if (!window.__held) { window.__held = Object.getPrototypeOf(f).update; f.play(0, 24); f.update = () => window.__held.call(f, 0) } f.t = t; e.post.snap = true }
/** In the page: the light shapes once more, without colours, their rings where the true ones stand; then the sum of what each point is seen to be. */
const prepare = async () => {
  const e = window.__museum.engine, was = e.afar, h = e.house.afar, a = new was.constructor(e.scene, { shapes: [], points: 0, colours: {} }); await a.open(h.shapes, h.turns, e.plain.small)
  const rings = e.house.suites.flatMap((s) => s.places.flatMap((q) => q.rings ?? [])); let found = 0
  for (const q of a.parts) if (q.turns) { const r = rings.find((r) => r.ring === q.turns.ring); if (r) { q.mesh.matrix.copy(r.way); found++ } } a.root.updateMatrixWorld(true)
  const all = [...a.parts, ...a.bells], n = all.reduce((k, q) => k + q.mesh.geometry.getAttribute('position').count, 0); window.__light = { a, all, n, sum: new Float64Array(n * 3), of: new Float64Array(n) }; return { points: n, rings: found, parts: a.parts.length, bells: a.bells.length, shapes: h.shapes }
}
const take = () => {
  const e = window.__museum.engine, { a, all, sum, of } = window.__light, gl = e.gl, S = 2048, Target = e.post.scene.constructor, Raw = a.skin.constructor, Scene = e.scene.constructor, Mesh = all[0].mesh.constructor, cam = e.camera.clone(), V = cam.position.constructor
  e.hold(true); e.frame(0); cam.position.copy(e.camera.position); cam.quaternion.copy(e.camera.quaternion); cam.near = 2; cam.far = e.camera.far; cam.aspect = 1
  // as near as the whole Bell fits into the picture
  cam.up.set(0, 1, 0); cam.lookAt(0, 34, 0); cam.fov = 2 * Math.atan(46 / cam.position.distanceTo(new V(0, 34, 0))) * 180 / Math.PI; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true)
  const half = new Target(S, S, { type: 1016, samples: 4 }), flat = new Target(S, S, { type: 1009, depthBuffer: false }), deep = new Target(S, S, { type: 1015, minFilter: 1003, magFilter: 1003 })
  gl.setClearColor(0x000000, 0); gl.setRenderTarget(half); gl.clear(); gl.render(e.scene, cam)
  const quad = new Scene(), root = new Raw({ glslVersion: '300 es', vertexShader: 'in vec3 position;void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'precision highp float;uniform sampler2D uT;out vec4 o;void main(){o=vec4(sqrt(clamp(texelFetch(uT,ivec2(gl_FragCoord.xy),0).rgb,0.,1.)),1.);}', uniforms: { uT: { value: half.texture } }, depthTest: false, depthWrite: false }), g = e.post.quad.geometry, q = new Mesh(g, root); q.frustumCulled = false; quad.add(q); gl.setRenderTarget(flat); gl.render(quad, cam); const C = new Uint8Array(S * S * 4); gl.readRenderTargetPixels(flat, 0, 0, S, S, C)
  const far = new Raw({ glslVersion: '300 es', side: 2, vertexShader: 'in vec3 position;uniform mat4 modelViewMatrix;uniform mat4 projectionMatrix;out float d;void main(){vec4 p=modelViewMatrix*vec4(position,1.);d=-p.z;gl_Position=projectionMatrix*p;}', fragmentShader: 'precision highp float;in float d;out vec4 o;void main(){o=vec4(d,0.,0.,1.);}' }), only = new Scene(); for (const { mesh } of all) { const m = new Mesh(mesh.geometry, far); m.matrixAutoUpdate = false; mesh.updateWorldMatrix(true, false); m.matrix.copy(mesh.matrixWorld); m.frustumCulled = false; only.add(m) }
  gl.setRenderTarget(deep); gl.clear(); gl.render(only, cam); const D = new Float32Array(S * S * 4); gl.readRenderTargetPixels(deep, 0, 0, S, S, D); gl.setRenderTarget(null)
  let at = 0, seen = 0; const v = new V(); for (const { mesh } of all) { const p = mesh.geometry.getAttribute('position'); for (let i = 0; i < p.count; i++, at++) {
    v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld); const d = v.clone().applyMatrix4(cam.matrixWorldInverse).z * -1; v.project(cam); const x = Math.floor((v.x + 1) / 2 * S), y = Math.floor((v.y + 1) / 2 * S); if (d < 2 || x < 4 || y < 4 || x >= S - 4 || y >= S - 4) continue
    const near = (i, j) => { const k = D[((y + j) * S + x + i) * 4]; return k > 0 && Math.abs(k - d) < 0.35 }, in_ = (i, j) => near(i, j) && near(i - 1, j) && near(i + 1, j) && near(i, j - 1) && near(i, j + 1); let r = 0, b = 0, c = 0, n = 0
    for (const test of [in_, near]) { for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (test(i, j)) { const k = ((y + j) * S + x + i) * 4, w = 1 / (1 + i * i + j * j); r += w * C[k] ** 2; b += w * C[k + 1] ** 2; c += w * C[k + 2] ** 2; n += w } if (n) break }
    if (!n) continue; sum[at * 3] += r / n; sum[at * 3 + 1] += b / n; sum[at * 3 + 2] += c / n; of[at]++; seen++ } }
  for (const t of [half, flat, deep]) t.dispose(); root.dispose(); far.dispose(); e.hold(false); return seen
}
/** In the page: points nobody saw take the colour of their neighbours, and those without any that of the nearest point that was seen. Gives the colours, as roots. */
const colours = () => {
  const { all, n, sum, of } = window.__light, c = new Float64Array(n * 3), has = new Uint8Array(n); for (let i = 0; i < n; i++) if (of[i]) { has[i] = 1; for (let k = 0; k < 3; k++) c[i * 3 + k] = sum[i * 3 + k] / of[i] } const seen = has.reduce((a, b) => a + b, 0); let at = 0, spread = 0, far = 0
  for (const { mesh } of all) { const p = mesh.geometry.getAttribute('position'), ix = mesh.geometry.getIndex(), m = ix ? ix.count : p.count, id = (k) => at + (ix ? ix.getX(k) : k)
    for (let round = 0; round < 40; round++) { const add = new Map(); for (let t = 0; t + 2 < m; t += 3) { const l = [id(t), id(t + 1), id(t + 2)]; for (const a of l) if (!has[a]) for (const b of l) if (has[b]) { const s = add.get(a) ?? [0, 0, 0, 0]; for (let k = 0; k < 3; k++) s[k] += c[b * 3 + k]; s[3]++; add.set(a, s) } } if (!add.size) break; for (const [a, s] of add) { for (let k = 0; k < 3; k++) c[a * 3 + k] = s[k] / s[3]; has[a] = 1; spread++ } }
    const own = []; for (let i = 0; i < p.count; i++) if (has[at + i]) own.push(i); if (own.length) for (let i = 0; i < p.count; i++) if (!has[at + i]) { let best = Infinity, j = own[0]; for (const o of own) { const d = (p.getX(o) - p.getX(i)) ** 2 + (p.getY(o) - p.getY(i)) ** 2 + (p.getZ(o) - p.getZ(i)) ** 2; if (d < best) { best = d; j = o } } for (let k = 0; k < 3; k++) c[(at + i) * 3 + k] = c[(at + j) * 3 + k]; far++ } at += p.count }
  const b = new Uint8Array(n * 3); for (let i = 0; i < b.length; i++) b[i] = Math.round(Math.sqrt(c[i])); window.__light.bytes = b; let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return { seen, spread, far, bytes: btoa(s) }
}
/** In the page: shows either the true Bell or the light form with nothing else of the museum, as at the beginning of a visit. */
const show = (light) => {
  const e = window.__museum.engine, L = window.__light, { a } = L; e.hold(true)
  if (light) { if (!a.here) a.dress(L.bytes); L.hid = []; const keep = new Set([e.sky.mesh, a.root, ...a.bells.map((b) => b.mesh)]), holds = (o) => { let y = false; o.traverse((q) => { y ||= keep.has(q) }); return y }, walk = (o) => { for (const c of o.children) if (keep.has(c)) { L.hid.push([c, c.visible]); c.visible = true } else if (holds(c)) { L.hid.push([c, c.visible]); c.visible = true; walk(c) } else { L.hid.push([c, c.visible]); c.visible = false } }; walk(e.scene) } else { L.hid = [[a.root, a.root.visible]]; a.root.visible = false }
  const c = e.camera, gl = e.gl; gl.setClearColor(0x020202, 1); gl.setRenderTarget(e.post.scene); gl.clear(); gl.render(e.scene, c); e.post.run(null); const d = document.createElement('canvas'); d.width = e.canvas.width; d.height = e.canvas.height; const x = d.getContext('2d'); x.drawImage(e.canvas, 0, 0); const D = x.getImageData(0, 0, d.width, d.height).data; for (const [o, v] of L.hid) o.visible = v
  if (!light) { L.was = D } else if (L.was) { let two = 0, ten = 0, most = 0, thirty = 0; const n = D.length / 4; for (let i = 0; i < D.length; i += 4) { const k = Math.max(Math.abs(D[i] - L.was[i]), Math.abs(D[i + 1] - L.was[i + 1]), Math.abs(D[i + 2] - L.was[i + 2])); if (k > 2) two++; if (k > 10) ten++; if (k > 30) thirty++; most = Math.max(most, k) } L.apart = { over2: +(100 * two / n).toFixed(2), over10: +(100 * ten / n).toFixed(2), over30: +(100 * thirty / n).toFixed(2), most } }
  e.hold(false); return { url: d.toDataURL('image/jpeg', 0.9), apart: L.apart }
}
const made = { shapes: [], points: 0, colours: {} }
for (const hour of HOURS) {
  const p = await browser.newPage(); p.on('pageerror', (e) => say(false, `${hour}: an error of the page`, String(e).slice(0, 300))); await p.goto(`${base}/gallery?lang=en&noanalytics&nolive&quality=low&hour=${hour}`, { waitUntil: 'domcontentloaded', timeout: 180000 })
  await p.waitForFunction(() => window.__museum?.engine.house.airHere && window.__museum.store.getState().phase !== 'loading', { timeout: 900000, polling: 500 }); await p.evaluate((h) => { window.__museum.store.setState({ still: true }); window.__museum.engine.setHour(h) }, hour)
  const rest = async (t) => { await p.evaluate(hold, t); await wait(2500); const ok = await p.waitForFunction(() => window.__museum.engine.settled, { timeout: 600000, polling: 500 }).then(() => true, () => false); if (!ok) say(null, `${hour} ${t}`, 'not everything was sharp'); await wait(1500) }
  await rest(0); const is = await p.evaluate(prepare); say(is.rings === 7 && is.bells === 8, `${hour}: the light shapes`, JSON.stringify(is)); made.shapes = is.shapes; made.points = is.points
  for (const t of TIMES) { await rest(t); say(null, `${hour} ${t}`, `${await p.evaluate(take)} points seen`) }
  const { bytes, ...how } = await p.evaluate(colours), b = Buffer.from(bytes, 'base64'), file = `bell-${hour}.${createHash('sha256').update(b).digest('hex').slice(0, 8)}.bin`; fs.writeFileSync(path.join(out, file), b); made.colours[hour] = `/world/${file}`; say(b.length === is.points * 3, `${hour}: ${file}`, JSON.stringify(how))
  for (const t of [0, 6, 12.5]) { await rest(t); for (const light of [false, true]) { const { url, apart } = await p.evaluate(show, light); fs.writeFileSync(path.join(out, `afar-${hour}-${t}-${light ? 'light' : 'true'}.jpg`), Buffer.from(url.split(',')[1], 'base64')); if (light) say(null, `${hour} ${t}: points of the picture that differ, per cent`, JSON.stringify(apart)) } }
  await p.close()
}
fs.writeFileSync(path.join(out, 'afar.json'), JSON.stringify(made, null, 1) + '\n'); await Promise.race([browser.close(), wait(5000)]); process.exit(bad ? 1 : 0)

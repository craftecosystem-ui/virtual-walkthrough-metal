/**
 * The rooms from the places where their makers drew them, to lay both pictures side by side (scripts/look/views.json).
 *   node scripts/look/views.mjs http://localhost:3000 out medium [copper,fire]
 * A fifth word `own`: each lamp gives a highlight of its own, as on High, also on the hosted Mac.
 * SHARE=views-1-3 in the surroundings: only the first of three shares of the rooms, each with about as many views.
 * CHANGED=fire,hold-*: the rooms that changed since the last look. A share named views-changed-1-4 has only those, one named views-same-1-2 only the others, and views-sample-1-2 of the others one view in each hall, and every gate.
 * `gong`: the storey where the gong stands, with its gate open.
 * `x`, `z`: where one stands; `y`: the floor there; `yaw`: the bearing, clockwise from north; `fov`: across the picture, as the makers give it. Eyes are 1.62 m over the floor.
 */
import { told } from './without.mjs'
import fs from 'node:fs'
import path from 'node:path'
import pp from 'puppeteer-core'
import { MOST, tooMany } from './heavy.mjs'
import { sampleOf, shareOf, sideOf } from './share.mjs'
import { unasked } from './unasked.mjs'

const [base = 'http://localhost:3000', out = 'out', tier = 'medium', only = '', gleam = ''] = process.argv.slice(2), W = 1280, H = 800, wait = (ms) => new Promise((f) => setTimeout(f, ms))
// the shaft comes in pieces, one for each storey: a piece that is not packed yet has no picture
const { finished = [] } = JSON.parse(fs.readFileSync('src/metal/world/drawn.json', 'utf8')) // the hull opens as one, or not at all
const packed = new Set(Object.keys(JSON.parse(fs.readFileSync('public/rooms/index.json', 'utf8')).rooms))
const every = JSON.parse(fs.readFileSync(process.env.VIEWS ?? new URL('./views.json', import.meta.url), 'utf8')).filter((v) => !only || only.split(',').includes(v.room)).filter((v) => !/^(shaft|hold)-/.test(v.room) || packed.has(v.room)).filter((v) => !v.room.startsWith('hold-') || finished.includes('hold')), all = /\bsample\b/.test(process.env.SHARE ?? '') ? sampleOf(every) : every, rooms = shareOf(sideOf(all.map((v) => v.room), process.env.SHARE, process.env.CHANGED, every.map((v) => v.room)), process.env.SHARE); let wrong = 0
const NAMED = JSON.parse(fs.readFileSync(new URL('./heavy.json', import.meta.url), 'utf8'))
fs.mkdirSync(out, { recursive: true })
/** What the polished floor was given to mirror, brought into the range of a screen; what is empty there is green. */
const mirror = () => {
  const { polish: m, gl } = window.__museum.engine, t = m.to; if (!t || m.own.uBelowAt.value.z <= 0) return null
  const w = t.width, h = t.height, d = new Uint16Array(w * h * 4); gl.readRenderTargetPixels(t, 0, 0, w, h, d)
  const half = (n) => { const e = (n >> 10) & 31, f = n & 1023; return (n & 32768 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + f / 1024) : 2 ** -14 * (f / 1024)) }
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), i = x.createImageData(w, h)
  for (let r = 0; r < h; r++) for (let q = 0; q < w; q++) { const from = ((h - 1 - r) * w + q) * 4, to = (r * w + q) * 4, a = half(d[from + 3]); for (let k = 0; k < 3; k++) { const v = half(d[from + k]); i.data[to + k] = 255 * Math.sqrt(v / (1 + v)) } if (a < 0.02) i.data[to + 1] = 160; i.data[to + 3] = 255 }
  x.putImageData(i, 0, 0); return c.toDataURL('image/png')
}
/** What is drawn before this eye, mesh by mesh: name, how often it is drawn in one picture, its triangles, and how far it is. The floor's mirror draws the room once more. */
const drawn = () => {
  const e = window.__museum.engine, c = e.camera, out = [], seen = c.projectionMatrix.clone().multiply(c.matrixWorldInverse).elements
  const name = (o) => { for (const [id, q] of e.placed) for (const l of ['far', 'near', 'full', 'rest']) { let k = o; while (k) { if (k === q[l]) return `work ${id} ${l}`; k = k.parent } } let k = o, n = ''; while (k) { if (k.name) n = `${k.name}${n ? ` / ${n}` : ''}`; k = k.parent } return n || 'without a name' }
  const walk = (o) => {
    if (!o.visible) return; const g = o.isMesh && o.geometry, all = g ? (g.index?.count ?? g.getAttribute('position')?.count ?? 0) : 0, n = Math.max(0, Math.min(all, g?.drawRange?.count ?? all)) / 3
    if (n) { g.boundingBox || g.computeBoundingBox(); const b = g.boundingBox, q = []; for (let i = 0; i < 8; i++) { const v = b.min.clone(); if (i & 1) v.x = b.max.x; if (i & 2) v.y = b.max.y; if (i & 4) v.z = b.max.z; v.applyMatrix4(o.matrixWorld); q.push([0, 1, 2, 3].map((r) => seen[r] * v.x + seen[r + 4] * v.y + seen[r + 8] * v.z + seen[r + 12])) }
      const off = o.frustumCulled && !o.isInstancedMesh && ([0, 1].some((k) => q.every((p) => p[k] > p[3]) || q.every((p) => p[k] < -p[3])) || q.every((p) => p[3] <= 0)), times = o.isInstancedMesh ? o.count : 1
      if (!off && times) { const m = b.min.clone().add(b.max).multiplyScalar(0.5).applyMatrix4(o.matrixWorld); out.push({ name: name(o), times, triangles: Math.round(n), metres: +m.distanceTo(c.position).toFixed(1) }) } }
    for (const k of o.children) walk(k)
  }
  walk(e.scene); return out.sort((a, b) => b.triangles * b.times - a.triangles * a.times)
}
/** The plain walls that stand in for what is not built, as far as they are drawn before this eye. A visitor may see none. */
const plain = () => {
  const e = window.__museum.engine, c = e.camera, root = e.plain?.root, out = []; if (!root) return out; c.updateMatrixWorld()
  const seen = c.projectionMatrix.clone().multiply(c.matrixWorldInverse), walk = (o) => { if (!o.visible) return; const g = o.isMesh && o.geometry, n = g ? (g.index?.count ?? g.getAttribute('position')?.count ?? 0) : 0
    if (n) { g.boundingBox || g.computeBoundingBox(); const b = g.boundingBox, q = []; for (let i = 0; i < 8; i++) { const v = b.min.clone(); if (i & 1) v.x = b.max.x; if (i & 2) v.y = b.max.y; if (i & 4) v.z = b.max.z; v.applyMatrix4(o.matrixWorld); const m = seen.elements; q.push([0, 1, 2, 3].map((r) => m[r] * v.x + m[r + 4] * v.y + m[r + 8] * v.z + m[r + 12])) } if (![0, 1].some((k) => q.every((p) => p[k] > p[3]) || q.every((p) => p[k] < -p[3])) && !q.every((p) => p[3] <= 0)) out.push(`${o.name || o.parent?.name || 'part'} ${n / 3}`) }
    for (const k of o.children) walk(k) }
  walk(root); return out
}
/** Of those plain walls the ones of which a single point reaches the screen. Drawn last, after all that may stand before them, and counted by the graphics card: walls of a storey that has not come and that lies behind true ones are drawn too, and nobody sees them. */
const reaching = async () => {
  const e = window.__museum.engine, gl = e.gl.getContext(), l = [], frame = () => new Promise((r) => requestAnimationFrame(r)); e.plain.root.traverse((m) => { if (m.isMesh) l.push({ m, order: m.renderOrder, before: m.onBeforeRender, after: m.onAfterRender, asked: [] }) })
  for (const q of l) { q.m.renderOrder = 1e6; q.m.onBeforeRender = () => { const k = gl.createQuery(); gl.beginQuery(gl.ANY_SAMPLES_PASSED, k); q.asked.push(k) }; q.m.onAfterRender = () => gl.endQuery(gl.ANY_SAMPLES_PASSED) }
  for (let i = 0; i < 4; i++) await frame(); for (const q of l) { q.m.renderOrder = q.order; q.m.onBeforeRender = q.before; q.m.onAfterRender = q.after }
  const all = l.flatMap((q) => q.asked); if (!all.length) throw new Error('no plain wall was drawn while they were counted'); for (let i = 0; i < 600 && !all.every((k) => gl.getQueryParameter(k, gl.QUERY_RESULT_AVAILABLE)); i++) await frame()
  if (!all.every((k) => gl.getQueryParameter(k, gl.QUERY_RESULT_AVAILABLE))) throw new Error('the graphics card does not tell')
  const seen = l.filter((q) => q.asked.some((k) => gl.getQueryParameter(k, gl.QUERY_RESULT))).map((q) => q.m.name || q.m.parent?.name || 'part'); for (const k of all) gl.deleteQuery(k); return seen
}
for (const room of rooms) {
  // a browser for each room: a hosted Mac has little memory for pictures, and one room that is lost shall not cost the others
  const b = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 600000, defaultViewport: { width: W, height: H, deviceScaleFactor: +(process.env.SHARP ?? 2) }, args: ['--mute-audio', '--no-sandbox', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])] })
  try {
    const p = await b.newPage(), first = all.find((v) => v.room === room); p.on('pageerror', (e) => { wrong++; console.log(`WRONG ${room}: ${String(e.message ?? e).slice(0, 300)}`) })
    await unasked(p, room, () => wrong++)
    await p.goto(`${base}/gallery?lang=en&noanalytics&nolive&quality=${tier}&autostart&noarrival&hour=gold${gleam ? `&gleam=${gleam}` : ''}&room=${['house', 'voice', 'body', 'lamp', 'crown', 'sky', 'market', 'crossings', 'outside', 'lip'].includes(room) || room.startsWith('hold-') || first.gong ? 'link' : room}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
    await p.waitForFunction(() => window.__museum?.store.getState().phase === 'entered', { timeout: 420000, polling: 500 })
    p.on('console', (m) => { if (/shader|program|GLSL/i.test(m.text())) { wrong++; console.log(`WRONG ${room}: ${m.text().slice(0, 1500)}`) } }); await p.evaluate(() => { window.__museum.engine.gl.debug.checkShaderErrors = true })
    const go = (v) => p.evaluate((q, fov) => { const e = window.__museum.engine; e.teleport(q.x, q.z, q.yaw, q.pitch, q.y); e.fov = fov; if (q.gong) e.gong.set(q.gong); if (q.room === 'crown') { const g = e.gong; g.at = g.to = g.stops.length; g.y = g.dock; g.v = g.dy = g.gate = 0; g.state = 'open' } }, v, (2 * Math.atan(Math.tan((v.fov * Math.PI) / 360) / (W / H)) * 180) / Math.PI)
    if (process.env.VIEWS) await p.addStyleTag({ content: 'body *:not(:has(canvas)):not(canvas) { visibility: hidden !important }' }) // only the room
    await go(first)
    for (const v of all.filter((q) => q.room === room)) {
      await go(v); if (v.coming) await p.evaluate((id) => { window.__museum.engine.scene.traverse((m) => { if (m.userData.dusk === id) Object.defineProperty(m.material.uniforms.uDusk, 'value', { get: () => 1, set() {}, configurable: true }) }) }, v.coming) // a doorway as it is while the room behind it is still on its way
      await wait(1200); const rest = await p.waitForFunction(() => { const e = window.__museum?.engine; return e?.settled && e.post.fade >= 1 && e.post.shut >= 1 }, { timeout: 240000, polling: 500 }).then(() => true, () => false); await wait(v.name.startsWith('stroke') ? 600 : 2500)
      const s = await p.evaluate(() => { const e = window.__museum?.engine, c = e?.camera; return e ? { zone: window.__museum.store.getState().zone, eye: c.position.toArray().map((n) => +n.toFixed(2)), here: e.house.suites.filter((q) => q.state === 'here').map((q) => q.id), triangles: e.stats.triangles, calls: e.stats.calls } : null })
      const off = s ? Math.hypot(s.eye[0] - v.x, s.eye[2] - v.z) : 9, ok = rest && s && s.here.includes(room) && off < 0.3; if (!ok) wrong++; console.log(ok ? 'ok   ' : 'WRONG', `${room}-${v.name}`, JSON.stringify(s), off < 0.3 ? '' : `stands ${off.toFixed(1)} m from its place`); await p.screenshot({ path: path.join(out, `${room}-${v.name}.png`) })
      const heavy = tooMany(`${room}-${v.name}`, s?.triangles ?? 0, NAMED, tier); if (s && (s.triangles > MOST || v.counted)) { const l = await p.evaluate(drawn).catch(() => []); fs.writeFileSync(path.join(out, `${room}-${v.name}-drawn.json`), JSON.stringify(l)); console.log(`${room}-${v.name}: ${l.length} meshes, ${l.reduce((n, q) => n + q.triangles * q.times, 0)} triangles without the mirror; the most: ${l.slice(0, 12).map((q) => `${q.name} ${q.times}x${q.triangles} at ${q.metres} m`).join(', ')}`) } if (heavy) { wrong++; console.log(`WRONG ${heavy}`) }
      const stand = await p.evaluate(plain).catch(() => []); if (stand.length) { const seen = await p.evaluate(reaching).catch((e) => [`not counted: ${String(e.message ?? e).slice(0, 120)}`]); if (seen.length) { wrong++; console.log(`WRONG ${room}-${v.name}: plain walls stand in: ${seen.join(', ')}; drawn: ${stand.join(', ')}`) } else console.log(`${room}-${v.name}: plain walls only behind true ones: ${stand.join(', ')}`) }
      const under = gleam || v.name.startsWith('stroke') ? null : await p.evaluate(mirror).catch((e) => { console.log(`no mirror of ${room}-${v.name}: ${String(e.message ?? e).slice(0, 200)}`); return null }); if (under) fs.writeFileSync(path.join(out, `${room}-${v.name}-mirror.png`), Buffer.from(under.split(',')[1], 'base64'))
    }
    wrong += await told(p, room)
  } catch (e) { wrong++; console.log(`WRONG ${room}: ${String(e.message ?? e).slice(0, 300)}`) } finally { await b.close().catch(() => {}) }
}
if (wrong) { console.error(`${wrong} wrong`); process.exitCode = 1 } else console.log('all right')

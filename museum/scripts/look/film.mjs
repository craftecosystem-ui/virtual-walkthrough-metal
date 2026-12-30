/**
 * The film through the museum as it is drawn: node scripts/look/film.mjs <site> <folder> <from> <to> [tier] [bytes a second]
 * A picture every three seconds of the film. Wrong is: a room or a work that is not here while one sees it, the eye nearer than 0.3 m to anything that is drawn, a jump, an end nobody can walk from.
 */
import fs from 'node:fs'
import path from 'node:path'
import { unasked } from './unasked.mjs'
const [, , site, out, from_, to_, tier = 'low', net] = process.argv, from = +from_, to = +to_, { default: pp } = await import('puppeteer-core'), wait = (ms) => new Promise((f) => setTimeout(f, ms))
fs.mkdirSync(out, { recursive: true }); let wrong = 0; const red = (...a) => { wrong++; console.log('WRONG', ...a) }
const b = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 2400000, defaultViewport: { width: 640, height: 360, deviceScaleFactor: 1 }, args: ['--mute-audio', '--no-sandbox', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await b.newPage(); p.on('console', (m) => { if (m.text().startsWith('STILL')) console.log(m.text()) }); p.on('pageerror', (e) => red(String(e.message ?? e).slice(0, 400)))
await unasked(p, `film ${from}`, () => wrong++)
await p.goto(`${site}/gallery?lang=en&noanalytics&nolive&quality=${tier}&autostart&noarrival&hour=day&room=link`, { waitUntil: 'domcontentloaded', timeout: 120000 })
await p.waitForFunction(() => ['entered', 'walk'].includes(window.__museum?.store.getState().phase), { timeout: 1200000, polling: 500 })
await p.addStyleTag({ content: 'body *:not(:has(canvas)):not(canvas) { visibility: hidden !important }' })
if (net) await (await p.createCDPSession()).send('Network.emulateNetworkConditions', { offline: false, latency: 60, downloadThroughput: +net, uploadThroughput: 1e6 })
await p.evaluate((from) => {
  const e = window.__museum.engine, log = (window.__log = { faults: [], near: [], stills: [], darks: [], frames: 0, over: null })
  /** The nearest triangle that is drawn, by its corners in the world. */
  const nearest = () => {
    const c = e.camera.position, V = c.constructor, a = new V(), q = new V(), r = new V(), ab = new V(), ac = new V(), ap = new V(), m = e.camera.matrixWorld.clone(), mid = new V(); let best = { d: 0.6, what: '' }
    const tri = () => { ab.subVectors(q, a); ac.subVectors(r, a); ap.subVectors(c, a); const d1 = ab.dot(ap), d2 = ac.dot(ap); if (d1 <= 0 && d2 <= 0) return ap.length(); ap.subVectors(c, q); const d3 = ab.dot(ap), d4 = ac.dot(ap); if (d3 >= 0 && d4 <= d3) return ap.length(); const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return mid.copy(a).addScaledVector(ab, d1 / (d1 - d3)).distanceTo(c); ap.subVectors(c, r); const d5 = ab.dot(ap), d6 = ac.dot(ap); if (d6 >= 0 && d5 <= d6) return ap.length(); const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return mid.copy(a).addScaledVector(ac, d2 / (d2 - d6)).distanceTo(c); const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 >= d3 && d5 >= d6) return mid.copy(q).addScaledVector(ap.subVectors(r, q), (d4 - d3) / (d4 - d3 + d5 - d6)).distanceTo(c); const s = 1 / (va + vb + vc); return mid.copy(a).addScaledVector(ab, vb * s).addScaledVector(ac, vc * s).distanceTo(c) }
    e.scene.traverseVisible((o) => {
      if (!o.isMesh || !o.layers.test(e.camera.layers)) return; const g = o.geometry, pos = g.attributes.position; if (!pos) return; if (!g.boundingSphere) g.computeBoundingSphere()
      for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) {
        if (o.isInstancedMesh) { o.getMatrixAt(i, m); m.premultiply(o.matrixWorld) } else m.copy(o.matrixWorld)
        if (!(g.boundingSphere.radius > 0) || mid.copy(g.boundingSphere.center).applyMatrix4(m).distanceTo(c) > g.boundingSphere.radius * m.getMaxScaleOnAxis() + 0.6) continue
        const ix = g.index, n = Math.min((ix ?? pos).count, g.drawRange.start + g.drawRange.count)
        for (let k = g.drawRange.start; k + 2 < n; k += 3) { a.fromBufferAttribute(pos, ix ? ix.getX(k) : k).applyMatrix4(m); if (Math.abs(a.x - c.x) > 9 || Math.abs(a.y - c.y) > 9 || Math.abs(a.z - c.z) > 9) continue; q.fromBufferAttribute(pos, ix ? ix.getX(k + 1) : k + 1).applyMatrix4(m); r.fromBufferAttribute(pos, ix ? ix.getX(k + 2) : k + 2).applyMatrix4(m); const d = tri(); if (d < best.d) { let up = o, name = []; while (up && name.length < 4) { if (up.name) name.push(up.name); up = up.parent } best = { d, what: name.join(' < ') || o.material?.name || o.type } } }
      }
    }); return best
  }
  /** What keeps the film from going on: the closed door, the rooms and the works that are not here at the next place of the way. */
  const why = () => { const f = e.film, p = e.camera.position.clone(), l = p.clone(); f.at(Math.min(f.end, f.clear + 0.7), p, l); const v = e.viewAt(p); return { t: +f.t.toFixed(2), next: p.toArray().map((n) => +n.toFixed(2)), door: e.house.doors.closedOn(e.camera.position, p), asks: e.house.doors.asks, rooms: e.house.asksAt(p).filter((s) => s.state !== 'here').map((s) => `${s.id}:${s.state}`), works: [...e.works.placed.values()].filter((w) => e.works.lacks.call({ all: [w] }, v.eye, v.zones, v.rooms, 0.01)).map((w) => `${w.piece.id}@${w.slot.room}:${w.state}`), busy: e.works.busy, trip: e.house.trip.slice(0, e.house.tripNear).filter((s) => s.state !== 'here').map((s) => `${s.id}:${s.state}`), ride: f.ride, held: Math.round(e.house.held / 1e6), most: Math.round(e.house.most / 1e6) } }
  let told = 0
  let t = from, sure = -9, still = 0, dark = 0, begun = false, was = performance.now(), nah = 0
  const look = () => {
    const f = e.film, now = performance.now(), gone = (now - was) / 1000; was = now; if (!f.playing) { if (begun) { const v = e.visitor.pos; log.over = { t: f.t, end: [v.x, v.y, v.z].map((n) => +n.toFixed(2)), phase: window.__museum.store.getState().phase }; return } return requestAnimationFrame(look) }
    begun = true; log.frames++; const seen = Math.min(e.post.fade, e.post.shut), at = [+f.t.toFixed(2), ...e.camera.position.toArray().map((n) => +n.toFixed(2))]
    if (seen > 0.05 && !e.hereAt(e.camera.position)) { if (++nah === 2) log.faults.push(['not here', ...at, e.house.asksAt(e.camera.position).filter((s) => s.state !== 'here').map((s) => `${s.id}:${s.state}`).join(' ') || 'a work']) } else nah = 0
    /* the dark at a cut is short: a slow machine draws no picture in it */ if (seen > 0.5 && f.t - t > 0.12 && dark < 0.01 && !f.stops.some((k) => k.cut && k.t > t && k.t <= f.t)) log.faults.push(['a jump', t, ...at])
    if (seen < 0.05) { if (!dark) log.darks.push([+f.t.toFixed(1), 0]); dark += gone; log.darks[log.darks.length - 1][1] = +dark.toFixed(1); log.darks[log.darks.length - 1][2] = +f.t.toFixed(1) } else dark = 0
    if (seen > 0.9 && f.t - t < 1e-4) { still += gone; if (still > 4 && now - told > 15000) { told = now; console.log('STILL ' + JSON.stringify(why())) } if (still > 1) { if (still - gone <= 1) log.stills.push([at, 0]); log.stills[log.stills.length - 1][1] = +still.toFixed(1) } } else still = 0
    if (seen > 0.9 && f.t - sure > 0.7) { sure = f.t; const n = nearest(); if (n.d < 0.3) log.near.push([+n.d.toFixed(2), ...at, n.what]) }
    t = f.t; requestAnimationFrame(look)
  }
  e.film.dips(() => { e.film.show(from); requestAnimationFrame(look) })
}, from)
let next = from, last = -1, quiet = Date.now()
for (;;) {
  const s = await p.evaluate(() => { const e = window.__museum.engine, s = window.__museum.store.getState(); return { t: e.film.t, on: e.film.playing, over: window.__log.over, fade: Math.min(e.post.fade, e.post.shut), zone: s.zone, hour: s.hour, rain: s.rain, storm: s.storm, gong: +e.gong.y.toFixed(1), clear: e.film.clear, line: s.caption, gate: e.house.doors.asks, lacks: e.house.trip.slice(0, e.house.tripNear).filter((q) => q.state !== 'here').map((q) => `${q.id}:${q.state}`).join(' ') } })
  if (s.t !== last) { last = s.t; quiet = Date.now() } else if (Date.now() - quiet > 420000) { red('nothing moves any more', JSON.stringify(s)); await p.screenshot({ path: path.join(out, `stuck-${s.t.toFixed(1)}.png`) }); break }
  if (s.over || s.t > to) break
  if (s.t >= next && s.fade >= 1) { await p.screenshot({ path: path.join(out, `${s.t.toFixed(1).padStart(5, '0')}-${s.zone}.png`) }); console.log(s.t.toFixed(1), s.zone, s.hour, s.rain ? 'rain' : '', s.storm ? 'storm' : '', `gong ${s.gong}`, `clear to ${s.clear.toFixed(1)}`, s.line); next = s.t + 3 }
  await wait(250)
}
const log = await p.evaluate(async () => { const e = window.__museum.engine; if (e.film.playing) { e.film.leave(); await new Promise((f) => setTimeout(f, 1500)); const v = e.visitor.pos; window.__log.over = { t: e.film.t, end: [v.x, v.y, v.z].map((n) => +n.toFixed(2)), phase: window.__museum.store.getState().phase, zone: window.__museum.store.getState().zone } } return window.__log })
for (const f of log.faults) red(...f); for (const n of log.near) red('too near', ...n)
console.log(`${log.frames} frames`); console.log('stood still', JSON.stringify(log.stills)); console.log('dark', JSON.stringify(log.darks)); console.log('left at', JSON.stringify(log.over)); if (log.over?.phase !== 'entered') red('nobody can walk after the film')
const light = await p.waitForFunction(() => { const e = window.__museum.engine; return e.post.fade >= 1 && e.post.shut >= 1 }, { timeout: 600000, polling: 1000 }).then(() => true, () => false); if (!light) red('it stays dark after the film', JSON.stringify(await p.evaluate(() => { const e = window.__museum.engine, s = window.__museum.store.getState(); return { zone: s.zone, waits: s.awaited, lacks: e.lacksHall.map((q) => q.id), fit: e.fitToSee } }).catch((x) => String(x))))
await wait(3000); await p.screenshot({ path: path.join(out, `left-${from}.png`) }); await b.close(); if (wrong) process.exitCode = 1

/** The film as a visitor sees it, on a computer with a graphics card: begun with its button, never touched until its end.
 *   node film-card.mjs <address> <folder> [tier]      MBIT (20), CHROME_PATH, CHROME_ARGS as in doors.mjs; FROM a second to begin at
 * A small picture every five seconds of the film. FILM lines: every second of the film with its frame times and triangles; every wait and every dark; the end. */
import fs from 'node:fs'
import path from 'node:path'
import pp from 'puppeteer-core'
import { unasked } from './unasked.mjs'

const [base, out = 'film', tier = 'low'] = process.argv.slice(2), MBIT = +(process.env.MBIT ?? 20), FROM = +(process.env.FROM ?? 0), wait = (ms) => new Promise((f) => setTimeout(f, ms)); if (!base) throw new Error('the address is wanted'); fs.mkdirSync(out, { recursive: true })
const b = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 600000, defaultViewport: { width: 1536, height: 864, deviceScaleFactor: 1 }, args: ['--mute-audio', '--no-sandbox', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', `--use-angle=${process.platform === 'darwin' ? 'metal' : 'default'}`, ...(process.env.CHROME_ARGS ?? '').split(' ').filter(Boolean)] })
const says = [], say = (l) => { says.push(l); console.log(l); fs.writeFileSync(path.join(out, 'film.txt'), says.join('\n')) }; let bad = 0
try {
  const p = await b.newPage(); p.on('pageerror', (e) => { bad++; say(`FILM error ${String(e?.message ?? e).slice(0, 300)}`) }); await p.setCacheEnabled(true)
  if (MBIT > 0) await p.emulateNetworkConditions({ download: (MBIT * 1e6) / 8, upload: (MBIT * 1e6) / 8, latency: 40 })
  await unasked(p, 'the film', () => bad++, say)
  await p.goto(`${base}/gallery?lang=en&noanalytics&nolive&quality=${tier}&autostart&noarrival&room=link`, { waitUntil: 'domcontentloaded', timeout: 180000 })
  await p.waitForFunction(() => document.querySelector('.st')?.dataset.phase === 'walk' && !!window.__museum?.engine, { timeout: 240000, polling: 250 })
  const card = await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), x = g?.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : '?' }); say(`CARD ${card} ; line ${MBIT || 'as the server gives it'} Mbit/s ; ${tier} ; ${base}`)
  if (/swiftshader|llvmpipe|basic render/i.test(card)) throw new Error(`no graphics card: ${card}`)
  await wait(4000)
  await p.evaluate(() => { // all that is timed is timed in the page
    const e = window.__museum.engine, L = (window.__film = { secs: {}, stills: [], darks: [], jumps: [], hour: null, asked: performance.now(), begun: 0, over: 0, t: 0 }), hour0 = window.__museum.store.getState().hour; L.hour = hour0
    let was = performance.now(), t = -1, still = null, dark = null
    const f = () => {
      const now = performance.now(), ms = now - was; was = now; const film = e.film; if (!film.playing) { if (L.begun) { L.over = now; return } return requestAnimationFrame(f) }
      if (!L.begun) L.begun = now; const s = window.__museum.store.getState(), seen = Math.min(e.post.fade, e.post.shut), k = Math.floor(film.t), q = (L.secs[k] ??= { n: 0, sum: 0, max: 0, tri: 0, zone: s.zone, hour: s.hour }); L.t = film.t
      if (seen > 0.05) { q.n++; q.sum += ms; q.max = Math.max(q.max, ms); q.tri = Math.max(q.tri, e.stats?.triangles ?? e.gl.info.render.triangles) }
      if (seen < 0.05) { dark ??= { t: film.t, at: now, zone: s.zone }; still = null } else { if (dark) { L.darks.push([+dark.t.toFixed(1), +((now - dark.at) / 1000).toFixed(2), +film.t.toFixed(1), dark.zone]); dark = null }
        if (film.t - t < 1e-4) still ??= { t: film.t, at: now }; else { if (still && now - still.at > 400) L.stills.push([+still.t.toFixed(1), +((now - still.at) / 1000).toFixed(1), s.zone, e.house.suites.filter((x) => x.state === 'coming').map((x) => x.id).join(' ')]); still = null } }
      t = film.t; requestAnimationFrame(f)
    }; requestAnimationFrame(f)
  })
  const pressed = await p.evaluate((from) => { const e = window.__museum.engine; if (from) { e.film.dips(() => e.film.show(from)); return 'set to a second, without the button' } const l = [...document.querySelectorAll('button')].find((q) => /film/i.test(q.getAttribute('aria-label') ?? '') && q.offsetParent); if (!l) return ''; l.click(); return l.getAttribute('aria-label') }, FROM)
  if (!pressed) throw new Error('there is no button for the film'); say(`FILM button: ${pressed}`)
  let next = FROM, last = -1, quiet = Date.now(); const t0 = Date.now()
  for (;;) {
    const s = await p.evaluate(() => { const e = window.__museum.engine, L = window.__film; return { t: L.t, begun: L.begun, over: L.over, seen: Math.min(e.post.fade, e.post.shut), zone: window.__museum.store.getState().zone, line: window.__museum.store.getState().caption, clock: document.querySelector('.ui-tour__place')?.textContent ?? '' } })
    if (s.over) break; if (Date.now() - t0 > 1500000) throw new Error(`not at its end after 25 minutes, at ${s.t.toFixed(1)} s`)
    if (s.t !== last) { last = s.t; quiet = Date.now() } else if (s.begun && Date.now() - quiet > 120000) { await p.screenshot({ type: 'jpeg', quality: 80, path: path.join(out, `stuck-${s.t.toFixed(0)}.jpg`) }); throw new Error(`stood still for two minutes at ${s.t.toFixed(1)} s in ${s.zone}`) }
    if (s.begun && s.t >= next && s.seen > 0.95) { await p.screenshot({ type: 'jpeg', quality: 70, path: path.join(out, `${s.t.toFixed(0).padStart(3, '0')}-${s.zone}.jpg`) }); say(`FILM at ${s.t.toFixed(1)} ${s.zone}${s.clock} “${s.line}”`); next = Math.floor(s.t / 5) * 5 + 5 }
    await wait(120)
  }
  await wait(3000); await p.screenshot({ type: 'jpeg', quality: 70, path: path.join(out, 'after.jpg') })
  const L = await p.evaluate(() => { const L = window.__film, s = window.__museum.store.getState(); return { ...L, phase: document.querySelector('.st')?.dataset.phase, zone: s.zone, now: s.hour } }), all = Object.entries(L.secs).filter(([, q]) => q.n), n = all.reduce((x, [, q]) => x + q.n, 0), sum = all.reduce((x, [, q]) => x + q.sum, 0)
  for (const [k, q] of all) say(`FILM s ${k} ${q.zone} ${q.hour} mean ${(q.sum / q.n).toFixed(1)} ms, longest ${q.max.toFixed(0)} ms, ${q.tri} triangles`)
  for (const [t, s, zone, coming] of L.stills) say(`FILM stood still at ${t} s for ${s} s in ${zone}: ${coming}`)
  for (const [t, s, to, zone] of L.darks) say(`FILM dark at ${t} s for ${s} s, on at ${to} s, from ${zone}`)
  say(`FILM whole: ${((L.over - L.begun) / 1000).toFixed(0)} s by the clock, mean ${(sum / n).toFixed(1)} ms, longest ${Math.max(...all.map(([, q]) => q.max)).toFixed(0)} ms, most triangles ${Math.max(...all.map(([, q]) => q.tri))}, ${L.stills.length} times still, ${L.darks.length} darks; hour before ${L.hour}, after ${L.now}; ends in ${L.zone}, ${L.phase}`)
} catch (x) { bad++; say(`FILM FAILED: ${String(x?.message ?? x).slice(0, 300)}`) }
await b.close().catch(() => {}); process.exit(bad ? 1 : 0)

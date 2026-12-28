/**
 * The built site in a browser: the opening page, the page of the gallery, and a walk into each room that is named, with a picture of each. It fails when a page does not
 * open, on an error of the page, a shader that does not compile, a file that is not there, or a picture that is black or of one colour. Wants a machine with a graphics chip.
 *   node scripts/look/opens.mjs http://localhost:3000 out medium copper,brass,fire [http://localhost:4100]
 * With the last word, the store of scripts/look/store.mjs, it also says how much was fetched on the way into each room.
 */
import { LAPTOP, MISSING } from './without.mjs'
import fs from 'node:fs'
import path from 'node:path'
import pp from 'puppeteer-core'
import sharp from 'sharp'
import { unasked } from './unasked.mjs'

const [base = 'http://localhost:3000', out = 'out', tier = 'medium', rooms = 'copper', store = ''] = process.argv.slice(2), wrong = [], errors = new Set(), mac = process.platform === 'darwin'
/** Works that are in no archive yet: known, and told once at the beginning; not an error of the page. */
const known = (t) => MISSING.some((id) => t.includes(`/pieces/${id}.`) || t.includes(`/${id}.`) || t.includes(`work not here ${id} `))
const bare = MISSING.filter((id) => !LAPTOP.includes(id)); if (bare.length) console.log(`${bare.length} works of the collection have no file yet: ${bare.join(' ')}`); if (LAPTOP.length) console.log(`${LAPTOP.join(' ')}: comes from the laptop, not shown here`)
const say = (ok, what, more = '') => { console.log(ok ? 'ok   ' : 'WRONG', what, more); if (!ok) wrong.push(what) }, wait = (ms) => new Promise((f) => setTimeout(f, ms)); fs.mkdirSync(out, { recursive: true })
const fetched = async () => { if (!store) return ''; const l = await (await fetch(`${store}/asked`)).json(), no = l.filter(([u, s]) => s === 404 && !known(u)); if (no.length) say(false, 'every file is in the store', no.slice(0, 5).map(([u]) => u).join(' ')); const by = {}; for (const [u, , n] of l) { const k = u.split('/')[1]; by[k] = (by[k] ?? 0) + n } return `fetched ${Object.entries(by).map(([k, n]) => `${k} ${(n / 1e6).toFixed(1)} MB`).join(', ') || 'nothing'}` }
/** What was fetched, by room: shapes and light, and skins. */
const parts = async () => { const by = {}; for (const [u, , n] of await (await fetch(`${store}/asked`)).json()) { const [, k, r] = u.split('/'), id = k === 'skins' ? `${r.split('-')[0]} skins` : k === 'rooms' ? `${r} room` : k; by[id] = (by[id] ?? 0) + n } return Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${(n / 1e6).toFixed(1)}`).join(', ') + ' MB' }
/** A hosted Mac has a small shared graphics chip, and Chrome stops a chip that does not answer for some seconds. So the browser is opened as visitors have it first; only if the
 * graphics are lost there, once without that watch, and at last at one point of the picture to one of the page. What was lost is always said: it is never passed over. */
const WAYS = [['as visitors have it', 2, []], ['without the watch over the graphics chip', 2, ['--disable-gpu-watchdog']], ['without that watch, at half the points', 1, ['--disable-gpu-watchdog']]]
const LOST = () => { window.__lost = []; addEventListener('webglcontextlost', (e) => window.__lost.push([Math.round(performance.now()), e.statusMessage]), true) }
const open = async ([name, deviceScaleFactor, more]) => {
  const b = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 600000, defaultViewport: { width: 1280, height: 800, deviceScaleFactor }, args: ['--mute-audio', '--no-sandbox', '--ignore-gpu-blocklist', '--enable-logging=stderr', `--use-angle=${mac ? 'metal' : 'default'}`, ...more] })
  let said = ''; b.process().stderr.on('data', (d) => { said += d }); return { b, name, chrome: () => said.split('\n').filter((l) => /gpu|metal|angle|context|memory/i.test(l) && !/CONSOLE|voice_transcription|registration_request/.test(l)).slice(-25).join('\n') }
}
/** Whether the first room stands for twenty seconds with its graphics. */
const holds = async (w) => {
  const p = await w.b.newPage(), t = Date.now(); await p.evaluateOnNewDocument(LOST); p.on('console', (m) => { if (/\[metal\]|INVALID_|lost|shader/i.test(m.text()) && !known(m.text())) console.log('      page:', m.text().slice(0, 300)) })
  await p.goto(`${base}/gallery?lang=en&noanalytics&nolive&quality=${tier}&autostart&noarrival&hour=gold&room=${rooms.split(',')[0]}`, { waitUntil: 'domcontentloaded', timeout: 120000 }); let last = {}, still = 0
  while (Date.now() - t < 420000 && still < 20) {
    const s = await p.evaluate(() => { const m = window.__museum, e = m?.engine, g = e?.gl.getContext(), x = g?.getExtension('WEBGL_debug_renderer_info'); return { lost: window.__lost, phase: m?.store.getState().phase, card: x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : '', largest: g?.getParameter(g.MAX_TEXTURE_SIZE), idle: !!e?.house.idle, here: e?.house.suites.filter((q) => q.state === 'here').map((q) => q.id), coming: e?.house.suites.filter((q) => q.state === 'coming').map((q) => q.id), pictures: Math.round((e?.house.pictures.weight ?? 0) / 1e6), programs: e?.gl.info.programs?.length } }).catch((e) => ({ lost: [], no: String(e.message) }))
    if (s.lost?.length) { console.log(`LOST  ${w.name}: the graphics were lost after ${(s.lost[0][0] / 1000).toFixed(1)} s ("${s.lost[0][1]}"); just before: ${JSON.stringify(last)}\n${w.chrome()}`); await p.close().catch(() => {}); return false }
    if (s.phase) last = s; still = s.idle ? still + 1 : 0; await wait(1000)
  }
  console.log(`      ${w.name}: stands after ${Math.round((Date.now() - t) / 1000)} s: ${JSON.stringify(last)}`); await p.close(); return true
}
let way; for (const w of WAYS) { way = await open(w); if (await holds(way)) break; await way.b.close(); way = null }
if (!way) { console.error('the graphics were lost in every way'); process.exit(1) }
const browser = way.b; say(way.name === WAYS[0][0], `the pictures are taken ${way.name}`)
try {
  const p = await browser.newPage(); let where = ''; await unasked(p, 'the way in', () => wrong.push('it began again'))
  await p.evaluateOnNewDocument(LOST); p.on('pageerror', (e) => errors.add(`${where}: ${String(e.message ?? e).slice(0, 300)}`)); p.on('response', (r) => { if (r.status() >= 400 && !known(r.url())) errors.add(`${where}: ${r.status()} ${new URL(r.url()).pathname}`) })
  p.on('console', (m) => { const t = m.text(); if (known(t)) return; if (/\[metal\]|INVALID_|shader/i.test(t) || (m.type() === 'error' && !/Failed to load resource/.test(t))) errors.add(`${where}: ${t.slice(0, 300)}`) })
  /** One picture as a visitor sees it, and whether there is something to see in it. */
  const picture = async (name) => { const f = path.join(out, `${name}.png`); await p.screenshot({ path: f }); const { channels } = await sharp(f).stats(), mean = channels.slice(0, 3).reduce((n, c) => n + c.mean, 0) / 3, spread = Math.max(...channels.slice(0, 3).map((c) => c.stdev)); say(mean > 6 && spread > 4, `${name}: there is something to see`, `light ${mean.toFixed(0)}, spread ${spread.toFixed(0)} of 255`) }
  for (const [name, u] of [['opening', '/?lang=en'], ['gallery', `/gallery?lang=en&noanalytics&nolive&quality=${tier}`]]) { where = name; const r = await p.goto(base + u, { waitUntil: 'load', timeout: 120000 }); say(r.status() === 200, `${u} answers`, r.status()); if (name === 'gallery') say(await p.waitForFunction(() => ['ready', 'entered'].includes(window.__museum?.store.getState().phase), { timeout: 420000, polling: 500 }).then(() => true, () => false), 'the museum is loaded', await fetched()); await wait(4000); await picture(name) }
  /* The way in, as one walks it: where one arrives, the chain, the gate, the bridge to the Round, and a walkway between two bells. The outside has to stand there, not its plain stand-in. */
  where = 'the way in'; await p.goto(`${base}/gallery?lang=en&noanalytics&nolive&quality=${tier}&autostart&noarrival&hour=gold&room=link`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  if (await p.waitForFunction(() => window.__museum?.store.getState().phase === 'entered', { timeout: 420000, polling: 500 }).then(() => true, () => false)) for (const [name, x, z, yaw, pitch] of [['arrival', 0, 150, 0, 4], ['chain', 0, 108, 0, 4], ['gate', 0, 72, 0, 4], ['bridge', 0, 48, 0, 2], ['walkway', 20.4, 20.4, 45, 0], ['walkway-back', 20.4, 20.4, 225, 0]]) {
    where = name; await p.evaluate((...a) => window.__museum.engine.teleport(...a), x, z, yaw, pitch, 0); await wait(1500)
    const rest = await p.waitForFunction(() => { const e = window.__museum?.engine; return e?.settled && e.post.fade >= 1 }, { timeout: 240000, polling: 1000 }).then(() => true, () => false); await wait(2500)
    const s = await p.evaluate(() => { const e = window.__museum?.engine; return e ? { zone: window.__museum.store.getState().zone, suites: e.house.suites.map((q) => `${q.id} ${q.state}`), calls: e.stats.calls, triangles: e.stats.triangles, memory: Math.round(e.house.pictures.weight / 1e6), error: e.gl.getContext().getError() } : { lost: window.__lost } })
    say(rest && !s.lost, `${name}: all of it is here`, await fetched()); console.log('     ', JSON.stringify(s)); if (s.lost) { console.log(way.chrome()); break } say(s.suites.includes('outside here'), `${name}: the baked outside stands, not its plain walls`); say(s.error === 0, `${name}: the graphics card has no complaint`, s.error); await picture(name)
  } else say(false, 'the way in: the museum opens')
  for (const room of rooms.split(',').filter(Boolean)) {
    where = room; await p.goto(`${base}/gallery?lang=en&noanalytics&nolive&quality=${tier}&autostart&noarrival&hour=gold&room=${room}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
    if (!(await p.waitForFunction(() => window.__museum?.store.getState().phase === 'entered', { timeout: 420000, polling: 500 }).then(() => true, () => false))) { say(false, `${room}: the museum opens`); continue }
    const calm = () => p.waitForFunction(() => { const e = window.__museum?.engine; return e?.settled && e.post.fade >= 1 }, { timeout: 180000, polling: 1000 }).then(() => true, () => false), rest = await calm(); await wait(3000); const gone = await p.evaluate(() => (window.__museum ? '' : JSON.stringify(window.__lost))); if (gone) { say(false, `${room}: the graphics stay`, `${gone}\n${way.chrome()}`); await picture(`${room}-lost`); continue }
    const s = await p.evaluate(() => { const e = window.__museum.engine, g = e.gl.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return { zone: window.__museum.store.getState().zone, card: x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : '', size: [g.drawingBufferWidth, g.drawingBufferHeight], helped: e.house.pictures.helped, suites: e.house.suites.map((q) => `${q.id} ${q.state}`), calls: e.stats.calls, triangles: e.stats.triangles, error: g.getError() } })
    say(rest, `${room}: all of it is here`, await fetched()); console.log('     ', JSON.stringify(s)); say(s.suites.includes(`${room} here`), `${room}: the baked room stands, not its plain walls`); say(s.error === 0, `${room}: the graphics card has no complaint`, s.error); await picture(`${room}-1`)
    /* the map has one size and tells where one is; the card of the gong is small at rest and grows under the pointer */
    const map = await p.evaluate(() => { const e = document.querySelector('.ui-map__card'), r = e?.getBoundingClientRect(); return e ? { wide: Math.round(r.width), inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, here: e.querySelectorAll('.is-current').length } : null }); say(map && map.wide > 120 && map.inside && map.here > 0, `${room}: the map is there, whole, with the room one is in marked`, JSON.stringify(map))
    for (const [name, card] of [['card', '.sk, .gc']]) {
      const wide = () => p.evaluate((q) => Math.round(document.querySelector(q)?.getBoundingClientRect().width ?? 0), card), small = await wide(); if (!small) continue
      await p.hover(card); await wait(700); const grown = await wide(); say(grown > small, `${room}: the ${name} grows when one points at it`, `${small} to ${grown} px`); await picture(`${room}-${name}`); await p.mouse.move(640, 60); await wait(500); say((await wide()) === small, `${room}: the ${name} is small again`)
    }
    await p.focus('canvas').catch(() => {}); await p.keyboard.down('KeyW'); await wait(3500); await p.keyboard.up('KeyW'); await wait(800); await calm(); await wait(1500); await picture(`${room}-2`); console.log('      a few steps on:', await fetched())
  }
  const bad = await p.evaluate(() => { const g = window.__museum?.engine.gl; return (g?.info.programs ?? []).filter((q) => q.diagnostics && !q.diagnostics.runnable).map((q) => q.name) }); say(!bad.length, 'every shader compiles', bad.join(' '))
  /* A walk once round the Fire at 1.3 m a second, all that is fetched on it: as a computer, and as a telephone, which reads KTX2 level by level because no helper unpacks for it. */
  if (rooms.split(',').includes('fire') && store) for (const phone of [false, true]) {
    where = phone ? 'walk on a telephone' : 'walk on a computer'; const q = await browser.newPage(); q.on('pageerror', (e) => errors.add(`${where}: ${String(e.message ?? e).slice(0, 300)}`)); await unasked(q, where, () => wrong.push('it began again')); await q.setCacheEnabled(false); await p.goto('about:blank'); await fetched()
    if (phone) { await q.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true }); await q.evaluateOnNewDocument(() => { const f = WebGL2RenderingContext.prototype.getExtension; WebGL2RenderingContext.prototype.getExtension = function (n) { return /bptc|rgtc|s3tc/i.test(n) ? null : f.call(this, n) } }) }
    await q.goto(`${base}/gallery?lang=en&noanalytics&nolive${phone ? '' : `&quality=${tier}`}&autostart&noarrival&hour=gold&room=fire`, { waitUntil: 'domcontentloaded', timeout: 120000 })
    if (!(await q.waitForFunction(() => window.__museum?.store.getState().phase === 'entered', { timeout: 420000, polling: 500 }).then(() => true, () => false))) { say(false, `${where}: the museum opens`); continue }
    const calm = () => q.waitForFunction(() => window.__museum.engine.house.idle, { timeout: 180000, polling: 1000 }).then(() => true, () => false); await wait(3000); await calm(); const at = await parts(); console.log(`${where}: arrived, ${at}`)
    const told = await q.evaluate(async () => {
      const e = window.__museum.engine, s = e.house.suites.find((k) => k.id === 'fire'), stops = s.info.captures.map((c) => c.at).map(([x, , z]) => [Math.atan2(x, -z), Math.hypot(x, z)]).sort((a, b) => a[0] - b[0]); let n = 0
      for (let i = 0; i < stops.length; i++) { const [a, r] = stops[i], [b0, r1] = stops[(i + 1) % stops.length], b = b0 <= a ? b0 + 2 * Math.PI : b0, k = Math.max(1, Math.round(((b - a) * (r + r1)) / 2 / 0.65)); for (let j = 0; j < k; j++) { const t = a + ((b - a) * j) / k, d = r + ((r1 - r) * j) / k; e.teleport(Math.sin(t) * d, -Math.cos(t) * d, (t * 180) / Math.PI + 90, -6, -9); n++; await new Promise((f) => setTimeout(f, 500)) } }
      return { metres: Math.round(n * 0.65), tier: window.__museum.store.getState().tier, helped: e.house.pictures.helped, zone: window.__museum.store.getState().zone, memory: Math.round(e.house.pictures.weight / 1e6) }
    }); await calm(); console.log(`${where}: ${JSON.stringify(told)}, on the way ${await parts()}`); const f = path.join(out, `fire-${phone ? 'telephone' : 'computer'}.png`); await q.screenshot({ path: f }); await q.close()
  }
} finally { await browser.close() }
for (const e of errors) say(false, e)
if (wrong.length) { console.error(`${wrong.length} wrong`); process.exitCode = 1 } else console.log('all right')

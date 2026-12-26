/**
 * The built site in a browser: the opening page, the page of the gallery, and a walk into each room that is named, with a picture of each. It fails when a page does not
 * open, on an error of the page, a shader that does not compile, a file that is not there, or a picture that is black or of one colour. Wants a machine with a graphics chip.
 *   node scripts/look/opens.mjs http://localhost:3000 out medium copper,brass,fire [http://localhost:4100]
 * With the last word, the store of scripts/look/store.mjs, it also says how much was fetched on the way into each room.
 */
import fs from 'node:fs'
import path from 'node:path'
import pp from 'puppeteer-core'
import sharp from 'sharp'

const [base = 'http://localhost:3000', out = 'out', tier = 'medium', rooms = 'copper', store = ''] = process.argv.slice(2), wrong = [], errors = new Set(), mac = process.platform === 'darwin'
const say = (ok, what, more = '') => { console.log(ok ? 'ok   ' : 'WRONG', what, more); if (!ok) wrong.push(what) }, wait = (ms) => new Promise((f) => setTimeout(f, ms)); fs.mkdirSync(out, { recursive: true })
const fetched = async () => { if (!store) return ''; const l = await (await fetch(`${store}/asked`)).json(), no = l.filter(([, s]) => s === 404); if (no.length) say(false, 'every file is in the store', no.slice(0, 5).map(([u]) => u).join(' ')); const by = {}; for (const [u, , n] of l) { const k = u.split('/')[1]; by[k] = (by[k] ?? 0) + n } return `fetched ${Object.entries(by).map(([k, n]) => `${k} ${(n / 1e6).toFixed(1)} MB`).join(', ') || 'nothing'}` }
const browser = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 600000, defaultViewport: { width: 1280, height: 800, deviceScaleFactor: 2 }, args: ['--mute-audio', '--no-sandbox', '--ignore-gpu-blocklist', `--use-angle=${mac ? 'metal' : 'default'}`] })
try {
  const p = await browser.newPage(); let where = ''
  p.on('pageerror', (e) => errors.add(`${where}: ${String(e.message ?? e).slice(0, 300)}`)); p.on('response', (r) => { if (r.status() >= 400) errors.add(`${where}: ${r.status()} ${new URL(r.url()).pathname}`) })
  p.on('console', (m) => { const t = m.text(); if (/\[metal\]|INVALID_|shader/i.test(t) || (m.type() === 'error' && !/Failed to load resource/.test(t))) errors.add(`${where}: ${t.slice(0, 300)}`) })
  /** One picture as a visitor sees it, and whether there is something to see in it. */
  const picture = async (name) => { const f = path.join(out, `${name}.png`); await p.screenshot({ path: f }); const { channels } = await sharp(f).stats(), mean = channels.slice(0, 3).reduce((n, c) => n + c.mean, 0) / 3, spread = Math.max(...channels.slice(0, 3).map((c) => c.stdev)); say(mean > 6 && spread > 4, `${name}: there is something to see`, `light ${mean.toFixed(0)}, spread ${spread.toFixed(0)} of 255`) }
  for (const [name, u] of [['opening', '/?lang=en'], ['gallery', `/gallery?lang=en&noanalytics&nolive&quality=${tier}`]]) { where = name; const r = await p.goto(base + u, { waitUntil: 'load', timeout: 120000 }); say(r.status() === 200, `${u} answers`, r.status()); if (name === 'gallery') say(await p.waitForFunction(() => ['ready', 'entered'].includes(window.__museum?.store.getState().phase), { timeout: 420000, polling: 500 }).then(() => true, () => false), 'the museum is loaded', await fetched()); await wait(4000); await picture(name) }
  for (const room of rooms.split(',').filter(Boolean)) {
    where = room; await p.goto(`${base}/gallery?lang=en&noanalytics&nolive&quality=${tier}&autostart&noarrival&hour=day&room=${room}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
    if (!(await p.waitForFunction(() => window.__museum?.store.getState().phase === 'entered', { timeout: 420000, polling: 500 }).then(() => true, () => false))) { say(false, `${room}: the museum opens`); continue }
    const calm = () => p.waitForFunction(() => { const e = window.__museum.engine; return e.house.idle && e.works.idle }, { timeout: 180000, polling: 1000 }).then(() => true, () => false), rest = await calm(); await wait(3000)
    const s = await p.evaluate(() => { const e = window.__museum.engine, g = e.gl.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return { zone: window.__museum.store.getState().zone, card: x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : '', size: [g.drawingBufferWidth, g.drawingBufferHeight], helped: e.house.pictures.helped, suites: e.house.suites.map((q) => `${q.id} ${q.state}`), calls: e.stats.calls, triangles: e.stats.triangles, error: g.getError() } })
    say(rest, `${room}: all of it is here`, await fetched()); console.log('     ', JSON.stringify(s)); say(s.suites.includes(`${room} here`), `${room}: the baked room stands, not its plain walls`); say(s.error === 0, `${room}: the graphics card has no complaint`, s.error); await picture(`${room}-1`)
    await p.focus('canvas').catch(() => {}); await p.keyboard.down('KeyW'); await wait(3500); await p.keyboard.up('KeyW'); await wait(800); await calm(); await wait(1500); await picture(`${room}-2`); console.log('      a few steps on:', await fetched())
  }
  const bad = await p.evaluate(() => { const g = window.__museum.engine.gl; return (g.info.programs ?? []).filter((q) => q.diagnostics && !q.diagnostics.runnable).map((q) => q.name) }); say(!bad.length, 'every shader compiles', bad.join(' '))
} finally { await browser.close() }
for (const e of errors) say(false, e)
if (wrong.length) { console.error(`${wrong.length} wrong`); process.exitCode = 1 } else console.log('all right')

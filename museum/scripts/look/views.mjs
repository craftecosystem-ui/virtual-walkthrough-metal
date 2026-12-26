/**
 * The rooms from the places where their makers drew them, to lay both pictures side by side (scripts/look/views.json).
 *   node scripts/look/views.mjs http://localhost:3000 out medium [copper,fire]
 * A fifth word `own`: each lamp gives a highlight of its own, as on High, also on the hosted Mac.
 * `x`, `z`: where one stands; `y`: the floor there; `yaw`: the bearing, clockwise from north; `fov`: across the picture, as the makers give it. Eyes are 1.62 m over the floor.
 */
import fs from 'node:fs'
import path from 'node:path'
import pp from 'puppeteer-core'

const [base = 'http://localhost:3000', out = 'out', tier = 'medium', only = '', gleam = ''] = process.argv.slice(2), W = 1280, H = 800, wait = (ms) => new Promise((f) => setTimeout(f, ms))
const all = JSON.parse(fs.readFileSync(new URL('./views.json', import.meta.url), 'utf8')).filter((v) => !only || only.split(',').includes(v.room)), rooms = [...new Set(all.map((v) => v.room))]; let wrong = 0
fs.mkdirSync(out, { recursive: true })
for (const room of rooms) {
  // a browser for each room: a hosted Mac has little memory for pictures, and one room that is lost shall not cost the others
  const b = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 600000, defaultViewport: { width: W, height: H, deviceScaleFactor: 2 }, args: ['--mute-audio', '--no-sandbox', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', `--use-angle=${process.platform === 'darwin' ? 'metal' : 'default'}`] })
  try {
    const p = await b.newPage(), first = all.find((v) => v.room === room); p.on('pageerror', (e) => { wrong++; console.log(`WRONG ${room}: ${String(e.message ?? e).slice(0, 300)}`) })
    await p.goto(`${base}/gallery?lang=en&noanalytics&nolive&quality=${tier}&autostart&noarrival&hour=day${gleam ? `&gleam=${gleam}` : ''}&room=${['house', 'voice', 'body', 'lamp', 'crown', 'sky'].includes(room) ? 'link' : room}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
    await p.waitForFunction(() => window.__museum?.store.getState().phase === 'entered', { timeout: 420000, polling: 500 })
    const go = (v) => p.evaluate((q, fov) => { const e = window.__museum.engine; e.teleport(q.x, q.z, q.yaw, q.pitch, q.y); e.fov = fov }, v, (2 * Math.atan(Math.tan((v.fov * Math.PI) / 360) / (W / H)) * 180) / Math.PI)
    await go(first)
    for (const v of all.filter((q) => q.room === room)) {
      await go(v); await wait(1200); const rest = await p.waitForFunction(() => { const e = window.__museum?.engine; return e?.house.idle && e.works.idle && e.whole && e.post.fade >= 1 && e.post.shut >= 1 }, { timeout: 240000, polling: 500 }).then(() => true, () => false); await wait(v.name.startsWith('stroke') ? 600 : 2500)
      const s = await p.evaluate(() => { const e = window.__museum?.engine, c = e?.camera; return e ? { zone: window.__museum.store.getState().zone, eye: c.position.toArray().map((n) => +n.toFixed(2)), here: e.house.suites.filter((q) => q.state === 'here').map((q) => q.id), triangles: e.stats.triangles, calls: e.stats.calls } : null })
      const off = s ? Math.hypot(s.eye[0] - v.x, s.eye[2] - v.z) : 9, ok = rest && s && s.here.includes(room) && off < 0.3; if (!ok) wrong++; console.log(ok ? 'ok   ' : 'WRONG', `${room}-${v.name}`, JSON.stringify(s), off < 0.3 ? '' : `stands ${off.toFixed(1)} m from its place`); await p.screenshot({ path: path.join(out, `${room}-${v.name}.png`) })
    }
  } catch (e) { wrong++; console.log(`WRONG ${room}: ${String(e.message ?? e).slice(0, 300)}`) } finally { await b.close().catch(() => {}) }
}
if (wrong) { console.error(`${wrong} wrong`); process.exitCode = 1 } else console.log('all right')

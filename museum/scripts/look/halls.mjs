/**
 * Every hall as a visitor finds it, on the site that is open to all: from the place where one arrives, turned to both sides, and along the hall, with the eyes at their own height (scripts/look/halls.json).
 *   node scripts/look/halls.mjs https://great-bell.vercel.app out low house
 * Instead of a part the name of one view may be given, with dashes for its spaces.
 * `at` of a view: x, z, the way one looks (compass), up or down, the floor. `wide`: a second picture of 1920 x 1080. The room is fetched while small pictures are drawn; the photograph is a whole frame of the page, without its buttons.
 */
import fs from 'node:fs'
import path from 'node:path'
import pp from 'puppeteer-core'
import { unasked } from './unasked.mjs'

const [base, out, tier = 'low', part] = process.argv.slice(2), wait = (ms) => new Promise((f) => setTimeout(f, ms)), views = JSON.parse(fs.readFileSync(process.env.VIEWS ?? new URL('./halls.json', import.meta.url), 'utf8')).filter((v) => v.part === part || v.name.replace(/[^a-z0-9]+/g, '-') === part), rows = []; let wrong = 0
fs.mkdirSync(out, { recursive: true }); if (!views.length) throw new Error(`no views for ${part}`)
const b = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 900000, defaultViewport: { width: 1536, height: 640, deviceScaleFactor: 1 }, args: [...(process.env.HERE ? ['--disable-web-security'] : []), '--mute-audio', '--no-sandbox', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])] })
try {
  const p = await b.newPage(); p.on('pageerror', (e) => { wrong++; process.exitCode = 1; console.log('WRONG', String(e.message ?? e).slice(0, 300)) })
  await unasked(p, part, () => wrong++)
  await p.goto(`${base}/gallery?lang=en&noanalytics&nolive&quality=${tier}&autostart&noarrival&hour=${views[0].hour ?? 'gold'}&at=${views[0].at.join()}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
  await p.waitForFunction(() => window.__museum?.engine, { timeout: 300000, polling: 500 })
  const size = (k) => p.evaluate((n) => { const e = window.__museum.engine; e.fixedScale = true; e.scale = n; e.fit() }, k), frames = (n) => p.evaluate((k) => new Promise((f) => { const g = () => (k-- ? requestAnimationFrame(g) : f()); g() }), n)
  await size(0.2); await p.waitForFunction(() => window.__museum.store.getState().phase === 'entered', { timeout: 600000, polling: 500 })
  await p.addStyleTag({ content: 'body *:not(:has(canvas)):not(canvas) { visibility: hidden !important }' })
  for (const v of views) try {
    const t0 = Date.now(), name = v.name.replace(/[^a-z0-9]+/g, '-'); await size(0.2)
    await p.evaluate(([x, z, yaw, pitch, y], gong) => { const e = window.__museum.engine; e.teleport(x, z, yaw, pitch, y); if (gong === 'crown') { const g = e.gong; g.at = g.to = g.stops.length; g.y = g.dock; g.v = g.dy = g.gate = 0; g.state = 'open' } else if (gong) e.gong.set(gong) }, v.at, v.gong)
    await wait(1500); const rest = await p.waitForFunction(() => { const e = window.__museum.engine; return e.settled && e.post.fade >= 1 && e.post.shut >= 1 }, { timeout: 420000, polling: 500 }).then(() => true, () => false)
    await size(1); await wait(3000); await frames(8); await p.screenshot({ path: path.join(out, `${name}.jpg`), type: 'jpeg', quality: 90 })
    if (v.wide) { await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 }); await wait(1500); await size(1); await frames(8); await p.screenshot({ path: path.join(out, `${name}-1920.jpg`), type: 'jpeg', quality: 90 }); await p.setViewport({ width: 1536, height: 640, deviceScaleFactor: 1 }) }
    const s = await p.evaluate(() => { const e = window.__museum.engine, q = window.__museum.store.getState(); return { zone: q.zone, tier: q.tier, hour: q.hour, eye: e.camera.position.toArray().map((n) => +n.toFixed(2)), triangles: e.stats.triangles, calls: e.stats.calls } })
    if (!rest || Math.hypot(s.eye[0] - v.at[0], s.eye[2] - v.at[1]) > 0.3) wrong++; rows.push({ ...v, file: `${name}.jpg`, rest, ...s, seconds: Math.round((Date.now() - t0) / 1000) }); console.log(rest ? 'ok   ' : 'WRONG not at rest', v.name, JSON.stringify(s), rows.at(-1).seconds)
  } catch (e) { wrong++; console.log('WRONG', v.name, String(e.message ?? e).slice(0, 300)) } finally { fs.writeFileSync(path.join(out, `${part}.json`), JSON.stringify(rows, null, 1)) }
} finally { await b.close().catch(() => {}) }
console.log(wrong ? `${wrong} wrong` : 'all right')

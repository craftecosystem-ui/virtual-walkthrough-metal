/**
 * What the narrower shared highlight of smooth skins (`.1+.9*smoothstep(.2,.45,rough)` in ROOM_FS) does on High under the open sky and at a crossing, where the lamps have no highlight of their own.
 *   node scripts/look/width.mjs http://localhost:3000 out
 * Each place is taken twice with the program and twice with that one line as it was before (`1.`), changed in the browser alone. The second picture of each pair tells how much moves by itself. With the pictures goes a sheet: with the line, without it, and where they differ, ten times as strong.
 */
import fs from 'node:fs'
import path from 'node:path'
import pp from 'puppeteer-core'
import sharp from 'sharp'
import { unasked } from './unasked.mjs'

const [base = 'http://localhost:3000', out = 'out'] = process.argv.slice(2), W = 1280, H = 800, wait = (ms) => new Promise((f) => setTimeout(f, ms)), LINE = '(.1+.9*smoothstep(.2,.45,rough))'
const PLACES = [{ name: 'arrival', room: 'outside', x: 0, z: 150, y: 0, yaw: 0, pitch: 4, fov: 84 }, { name: 'south-crossing', room: 'crossings', x: 0, z: 29.3, y: 0, yaw: 0, pitch: 4, fov: 84 }]
let wrong = 0; fs.mkdirSync(out, { recursive: true }); const say = (t) => { wrong++; console.log(`WRONG ${t}`) }
for (const how of ['with', 'without']) {
  const b = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 600000, defaultViewport: { width: W, height: H, deviceScaleFactor: 1 }, args: ['--mute-audio', '--no-sandbox', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', `--use-angle=${process.platform === 'darwin' ? 'metal' : 'default'}`] })
  try {
    const p = await b.newPage(); p.on('pageerror', (e) => say(`${how}: ${String(e.message ?? e).slice(0, 300)}`))
    await p.evaluateOnNewDocument((line, change) => { window.__lines = 0; const was = WebGL2RenderingContext.prototype.shaderSource; WebGL2RenderingContext.prototype.shaderSource = function (s, text) { if (text.includes(line)) { window.__lines++; if (change) text = text.replaceAll(line, '1.') } return was.call(this, s, text) } }, LINE, how === 'without')
    await p.evaluateOnNewDocument((at) => { Date.now = () => at }, Date.UTC(2026, 11, 27, 6)) // the great rings turn with the clock on the wall: both ways see them at the same hour
    await unasked(p, how, () => wrong++)
    await p.goto(`${base}/gallery?lang=en&noanalytics&nolive&quality=high&autostart&noarrival&hour=gold&room=link`, { waitUntil: 'domcontentloaded', timeout: 120000 }); await p.waitForFunction(() => window.__museum?.store.getState().phase === 'entered', { timeout: 420000, polling: 500 })
    await p.addStyleTag({ content: 'body *:not(:has(canvas)):not(canvas) { visibility: hidden !important }' })
    for (const v of PLACES) {
      await p.evaluate((q, fov) => { const e = window.__museum.engine; e.teleport(q.x, q.z, q.yaw, q.pitch, q.y); e.fov = fov }, v, (2 * Math.atan(Math.tan((v.fov * Math.PI) / 360) / (W / H)) * 180) / Math.PI); await wait(1500)
      const rest = await p.waitForFunction((id) => { const e = window.__museum?.engine; return e?.house.suites.some((q) => q.id === id && q.state === 'here') && e.settled && e.post.fade >= 1 && e.post.shut >= 1 }, { timeout: 240000, polling: 500 }, v.room).then(() => true, () => false); if (!rest) say(`${v.name} ${how}: not at rest`); await wait(2500)
      for (const n of [1, 2]) { await p.screenshot({ path: path.join(out, `${v.name}-${how}-${n}.png`) }); await wait(1000) }
    }
    const lines = await p.evaluate(() => window.__lines); if (!lines) say(`${how}: no program has the line`); console.log(`${how}: the line is in ${lines} programs`)
  } catch (e) { say(`${how}: ${String(e.message ?? e).slice(0, 300)}`) } finally { await b.close().catch(() => {}) }
}
const raw = async (n) => (await sharp(path.join(out, n)).removeAlpha().raw().toBuffer({ resolveWithObject: true })).data
const apart = (a, b) => { let sum = 0, many = 0, most = 0; for (let i = 0; i < a.length; i += 3) { const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])); sum += d; if (d > 8) many++; if (d > most) most = d } const n = a.length / 3; return `mean ${(sum / n).toFixed(2)} of 255, ${((100 * many) / n).toFixed(2)} % of the points by more than 8, at most ${most}` }
for (const { name } of PLACES) try {
  const [a, a2, b] = await Promise.all(['with-1', 'with-2', 'without-1'].map((k) => raw(`${name}-${k}.png`))), d = Buffer.alloc(a.length); for (let i = 0; i < a.length; i++) d[i] = Math.min(255, 10 * Math.abs(a[i] - b[i]))
  console.log(`${name}: with against without: ${apart(a, b)}; twice the same: ${apart(a, a2)}`)
  await sharp({ create: { width: W * 3, height: H, channels: 3, background: '#000' } }).composite([{ input: path.join(out, `${name}-with-1.png`), left: 0, top: 0 }, { input: path.join(out, `${name}-without-1.png`), left: W, top: 0 }, { input: d, raw: { width: W, height: H, channels: 3 }, left: W * 2, top: 0 }]).jpeg({ quality: 90 }).toFile(path.join(out, `${name}.jpg`))
} catch (e) { say(`${name}: ${String(e.message ?? e).slice(0, 200)}`) }
if (wrong) { console.error(`${wrong} wrong`); process.exitCode = 1 } else console.log('all right')

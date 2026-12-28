/**
 * What the lamps of a room cost, each with a highlight of its own or all in one, from the same places and in the same browser.
 *   node scripts/look/times.mjs http://localhost:3000 out medium bronze-door,thread-door
 * A frame is drawn whole and waited for, so the figures count the graphics card too. On a hosted Mac they compare the ways, they do not tell the frames of a visitor.
 */
import fs from 'node:fs'
import path from 'node:path'
import pp from 'puppeteer-core'
import { unasked } from './unasked.mjs'

const [base = 'http://localhost:3000', out = 'out', tier = 'medium', names = ''] = process.argv.slice(2), W = 1280, H = 800, wait = (ms) => new Promise((f) => setTimeout(f, ms))
const all = JSON.parse(fs.readFileSync(new URL('./views.json', import.meta.url), 'utf8')).filter((v) => names.split(',').includes(`${v.room}-${v.name}`)), rows = []; let wrong = 0
/** How many lamps a point draws by themselves, and into how many points along and across a long one is divided. */
const WAYS = [['one', null], ['0', [0, 1, 1]], ['2', [2, 1, 1]], ['3', [3, 1, 1]], ['4', [4, 1, 1]], ['6', [6, 1, 1]], ['6 of 2 x 2', [6, 2, 2]]]
fs.mkdirSync(out, { recursive: true })
for (const v of all) for (const own of [false, true]) {
  const b = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 600000, defaultViewport: { width: W, height: H, deviceScaleFactor: 1 }, args: ['--mute-audio', '--no-sandbox', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', `--use-angle=${process.platform === 'darwin' ? 'metal' : 'default'}`] }), name = `${v.room}-${v.name}`
  try {
    const p = await b.newPage(), t0 = Date.now(); p.on('pageerror', (e) => { wrong++; console.log(`WRONG ${name}: ${String(e.message ?? e).slice(0, 300)}`) })
    await unasked(p, name, () => wrong++)
    await p.goto(`${base}/gallery?lang=en&noanalytics&nolive&quality=${tier}&autostart&noarrival&hour=gold&gleam=${own ? 'own' : 'one'}&room=link`, { waitUntil: 'domcontentloaded', timeout: 120000 })
    await p.waitForFunction(() => window.__museum?.store.getState().phase === 'entered', { timeout: 420000, polling: 500 }); const entered = Date.now() - t0
    await p.evaluate((q, fov) => { const e = window.__museum.engine; e.teleport(q.x, q.z, q.yaw, q.pitch, q.y); e.fov = fov }, v, (2 * Math.atan(Math.tan((v.fov * Math.PI) / 360) / (W / H)) * 180) / Math.PI)
    await wait(1500); await p.waitForFunction(() => { const e = window.__museum?.engine; return e?.settled && e.post.fade >= 1 && e.post.shut >= 1 }, { timeout: 300000, polling: 500 }); await wait(2500)
    for (const [way, set] of own ? WAYS.slice(1) : WAYS.slice(0, 1)) {
      const ms = await p.evaluate(async (set) => {
        const e = window.__museum.engine, g = e.gl.getContext(), one = new Uint8Array(4), list = new Set(); e.hold(true); e.scene.traverse((o) => { for (const m of [o.material].flat()) if (m?.uniforms?.uApart) list.add(m.uniforms.uApart) })
        if (set) for (const u of list) { u.value.x = set[0]; u.value.y = set[1]; u.value.z = set[2] }
        const draw = () => { const t = performance.now(); e.frame(1e-4); g.bindFramebuffer(g.FRAMEBUFFER, null); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, one); return performance.now() - t }
        for (let i = 0; i < 12; i++) draw(); const l = []; for (let i = 0; i < 40; i++) { l.push(draw()); if (i % 10 === 9) await new Promise((f) => setTimeout(f, 30)) } l.sort((a, b) => a - b)
        return { middle: l[20], least: l[2], most: l[37], lists: list.size, w: e.post.scene.width, h: e.post.scene.height }
      }, set)
      rows.push({ view: name, way, entered, ...ms }); console.log(`${name.padEnd(14)} ${way.padEnd(11)} ${ms.middle.toFixed(1)} ms (${ms.least.toFixed(1)} to ${ms.most.toFixed(1)}), ${ms.w} x ${ms.h}, inside after ${(entered / 1000).toFixed(0)} s`)
      await p.screenshot({ path: path.join(out, `${name}-${way.replace(/ /g, '')}.png`) })
      if (own && !ms.lists) { wrong++; console.log(`WRONG ${name}: no surface has lamps of its own`) }
    }
    const bad = await p.evaluate(() => (window.__museum.engine.gl.info.programs ?? []).filter((q) => q.diagnostics && !q.diagnostics.runnable).map((q) => q.name)); if (bad.length) { wrong++; console.log(`WRONG ${name}: shaders do not compile: ${bad.join(' ')}`) }
  } catch (e) { wrong++; console.log(`WRONG ${name}: ${String(e.message ?? e).slice(0, 300)}`) } finally { await b.close().catch(() => {}) }
}
fs.writeFileSync(path.join(out, 'times.json'), JSON.stringify(rows, null, 1)); if (wrong) process.exitCode = 1

/** The top of the gong's post and the ceiling over the Lamp as a visitor sees them: node scripts/look/gong-top.mjs <site> <folder> <tier> <hour> <view> */
import fs from 'node:fs'
import path from 'node:path'
import { unasked } from './unasked.mjs'
const [, , site, out, tier, hour, views] = process.argv, { default: pp } = await import('puppeteer-core'), wait = (ms) => new Promise((f) => setTimeout(f, ms))
/** `at`: x, z, the way one looks (compass), up or down, the floor. `gong`: the storey where it stands, `crown` under the Crown, or a height in metres on its way. */
const VIEWS = {
  'lamp-45': { at: [0, 7.6, 0, 45, 56], gong: 'lamp' }, 'lamp-80': { at: [0, 7.6, 0, 80, 56], gong: 'lamp' }, 'lamp-wall': { at: [2.4, 7.2, 150, 48, 56], gong: 'lamp' }, 'lamp-gate': { at: [0.9, 14.6, 355.69, 14, 56], gong: 'lamp' }, 'lamp-sill': { at: [0.6, 11.4, 357, 36, 56], gong: 'lamp' }, 'lamp-under': { at: [4.2, 7.4, 346.2, 32.16, 56], gong: 'sky' },
  half: { at: [0, 7.6, 0, 50, 51.2], gong: 51.2 }, 'crown-eye': { at: [0, 6.6, 0, -38, 64.82], gong: 'lamp' }, 'crown-shut': { at: [0, 9.2, 0, -12, 64.82], gong: 'crown' },
  'mouth-up': { at: [0, 7.6, 0, 45, 0], gong: 'mouth' }, 'fire-up': { at: [0, 7.6, 0, 45, -9], gong: 'fire' }, 'house-up': { at: [0, 7.6, 0, 45, 8.6], gong: 'house' }, 'sky-up': { at: [0, 7.6, 0, 45, 46.4], gong: 'sky' }, 'fire-down': { at: [0, 7.6, 0, -30, 0], gong: 'mouth' }
}
const all = views.split(' '); for (const q of all) if (!VIEWS[q]) throw new Error(`no view ${q}`)
fs.mkdirSync(out, { recursive: true }); let wrong = 0
const b = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 2400000, defaultViewport: { width: 1100, height: 648, deviceScaleFactor: 1 }, args: ['--mute-audio', '--no-sandbox', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await b.newPage(); p.on('pageerror', (e) => { wrong++; console.log('WRONG', String(e.message ?? e).slice(0, 400)) }); p.on('console', (m) => { if (/shader|program|GLSL|ERROR/i.test(m.text()) && !/not supported/.test(m.text())) { wrong++; console.log('WRONG', m.text().slice(0, 2000)) } })
await unasked(p, all[0], () => wrong++)
await p.goto(`${site}/gallery?lang=en&noanalytics&nolive&quality=${tier}&autostart&noarrival&hour=${hour}&room=link`, { waitUntil: 'domcontentloaded', timeout: 120000 })
await p.waitForFunction(() => ['entered', 'walk'].includes(window.__museum?.store.getState().phase), { timeout: 1200000, polling: 500 })
await p.addStyleTag({ content: 'body *:not(:has(canvas)):not(canvas) { visibility: hidden !important }' })
for (const view of all) { const v = VIEWS[view], stand = () => p.evaluate(({ at: [x, z, yaw, pitch, y], gong }) => { const e = window.__museum.engine, g = e.gong; e.teleport(x, z, yaw, pitch, y); e.fov = 60; if (gong === 'crown') g.lift(); else if (typeof gong === 'number') { g.set('lamp'); g.y = gong; e.teleport(x, z, yaw, pitch, y) } else g.set(gong) }, v)
await stand(); await wait(3000); await stand()
const rest = await p.waitForFunction(() => { const e = window.__museum.engine; return e.settled && e.post.fade >= 1 && e.post.shut >= 1 }, { timeout: 900000, polling: 1000 }).then(() => true, () => false)
await wait(8000); await p.screenshot({ path: path.join(out, `${view}-${hour}-${tier}.png`) })
// the same picture without what engine/ceiling.ts adds: the ceiling as it was
const without = (on) => p.evaluate((q) => { const l = []; window.__museum.engine.scene.traverse((m) => { if (/^ceiling (ring|eye|capital)$/.test(m.name)) l.push(m) }); for (const m of l) if (q) m.layers.mask = m.userData.mask ?? m.layers.mask; else { m.userData.mask = m.layers.mask; m.layers.mask = 0; for (const c of m.children) { c.userData.mask = c.layers.mask; c.layers.mask = 0 } } if (q) for (const m of l) for (const c of m.children) c.layers.mask = c.userData.mask ?? c.layers.mask; return l.length }, on)
if (await without(false)) { await wait(5000); await p.screenshot({ path: path.join(out, `${view}-${hour}-${tier}-was.png`) }); await without(true) }
console.log(view, hour, tier, rest ? 'at rest' : 'NOT AT REST', JSON.stringify(await p.evaluate(() => { const e = window.__museum.engine, l = []; e.scene.traverse((m) => { if (m.isMesh && /^ceiling/.test(m.name)) l.push([m.name, m.visible, +m.matrixWorld.elements[13].toFixed(3)]) }); return { zone: window.__museum.store.getState().zone, gong: e.gong.y, eye: e.camera.position.toArray().map((n) => +n.toFixed(2)), ...e.stats, here: e.house.suites.filter((q) => q.state === 'here').map((q) => q.id), top: l } })))
}
await b.close(); if (wrong) process.exitCode = 1

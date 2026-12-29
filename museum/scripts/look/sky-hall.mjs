/** The hall of the Sky as a visitor sees it, for one hour of the day: node scripts/look/sky-hall.mjs <site> <folder> <tier> <day|gold|night> */
import fs from 'node:fs'
import path from 'node:path'
import { unasked } from './unasked.mjs'
const [, , site, out, tier, hour] = process.argv, { default: pp } = await import('puppeteer-core'), { default: sharp } = await import('sharp'), wait = (ms) => new Promise((f) => setTimeout(f, ms))
const Y = JSON.parse(fs.readFileSync(new URL('../../src/metal/world/drawn.json', import.meta.url), 'utf8')).floors.sky, AT = { day: 13, gold: 17.25, night: 21.5 }[hour]
const pt = (r, b, y) => [r * Math.sin((b * Math.PI) / 180), Y + y, -r * Math.cos((b * Math.PI) / 180)], sun = 180 + (AT - 12) * 15
/** Where the pictures are taken: the two ways in that the museum itself sets (`room`), and places to stand and look. */
const VIEWS = [{ name: 'west', eye: pt(16.6, 227, 1.65), at: pt(16.4, 262, 2.7) }, { name: 'door', eye: pt(17.2, 195.5, 1.65), at: pt(16.6, 250, 2.2) }, { name: 'east', room: 'heavens' }, { name: 'beam', eye: pt(17.6, sun - 26, 1.65), at: pt(17.0, sun, 2.4) }, { name: 'up', eye: pt(15.4, sun - 12, 1.65), at: pt(17.0, sun + 8, 6.6) }, { name: 'south', eye: pt(22.2, 180, 1.65), at: pt(12, 180, 2.6) }, { name: 'floor', eye: pt(17.8, sun - 13, 1.65), at: pt(17.1, sun, 0) }]
fs.mkdirSync(out, { recursive: true })
const browser = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 2400000, defaultViewport: { width: 1100, height: 648, deviceScaleFactor: 1 }, args: ['--mute-audio', '--no-sandbox', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
let wrong = 0
for (const room of (process.env.ROOMS ?? 'hours heavens').split(' ')) if (['hours', 'heavens'].includes(room)) {
  const p = await browser.newPage(); p.on('pageerror', (e) => { wrong++; console.log('WRONG', String(e.message ?? e).slice(0, 400)) }); p.on('console', (m) => { if (/shader|program|GLSL|ERROR/i.test(m.text()) && !/not supported/.test(m.text())) { wrong++; console.log('WRONG', m.text().slice(0, 3000)) } })
  await unasked(p, room, () => wrong++)
  await p.goto(`${site}/gallery?lang=en&noanalytics&nolive&quality=${tier}&autostart&noarrival&hour=${hour}&room=${room}`, { waitUntil: 'domcontentloaded', timeout: 120000 }); await p.waitForFunction(() => window.__museum?.store.getState().phase === 'entered' || window.__museum?.store.getState().phase === 'walk', { timeout: 1200000, polling: 500 })
  await p.addStyleTag({ content: 'body *:not(:has(canvas)):not(canvas) { visibility: hidden !important }' })
  for (const v of VIEWS.filter((v) => (v.room ?? 'hours') === room).sort((x, y) => !!y.room - !!x.room)) {
    if (v.eye) await p.evaluate(({ eye, at }) => { const e = window.__museum.engine, c = e.camera; e.teleport(eye[0], eye[2], 0, 0, eye[1] - 1.65); e.rig = () => { c.position.set(...eye); c.up.set(0, 1, 0); c.lookAt(...at); c.updateMatrixWorld() } }, v)
    const end = Date.now() + 240000; let was = null, rest = false
    while (Date.now() < end) { await wait(4000); const ok = await p.evaluate(() => { const e = window.__museum.engine; return e.house.idle && e.works.idle && e.whole && e.post.fade >= 1 }), now = await sharp(await p.screenshot()).greyscale().resize(220).raw().toBuffer(); if (ok && was && now.reduce((s, x, i) => s + Math.abs(x - was[i]), 0) / now.length < 0.6) { rest = true; break } was = now }
    await p.screenshot({ path: path.join(out, `${v.name}-${hour}-${tier}.png`) }); const g = await sharp(path.join(out, `${v.name}-${hour}-${tier}.png`)).greyscale().raw().toBuffer(), s = [...g].sort((x, y) => x - y)
    console.log(v.name, hour, tier, rest ? 'at rest' : 'NOT AT REST', 'median', s[s.length >> 1], 'under 16', ((100 * s.findIndex((x) => x >= 16)) / s.length).toFixed(1) + ' %', JSON.stringify(await p.evaluate(() => { const e = window.__museum.engine; return { ...e.stats, chart: !!e.heavens?.u.uChart.value, pos: e.camera.position.toArray().map((x) => +x.toFixed(2)), fov: e.camera.fov } })))
  }
  await p.close()
}
await browser.close(); if (wrong) process.exitCode = 1

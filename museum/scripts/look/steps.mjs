import fs from 'node:fs'
import path from 'node:path'
import puppeteer from 'puppeteer-core'
import sharp from 'sharp'
import { sameShot } from './proof.mjs'
import { unasked } from './unasked.mjs'

// node scripts/look/steps.mjs <address> <out> <work> [<work> …]
// Draws works on High, Medium and Low beside one another, each step as a visitor gets it, and tells the colour of a patch in the middle. STANDS: stands of the same rooms before which the camera is moved back step by step, to tell where a room is no longer drawn.
const [base, out, ...ids] = process.argv.slice(2), W = 960, H = 720, wait = (ms) => new Promise((f) => setTimeout(f, ms)), shots = [], stands = (process.env.STANDS ?? '').split(' ').filter(Boolean)
if (!base || !out || !ids.length) { console.error('steps.mjs <address> <out> <work> …'); process.exit(1) }
fs.mkdirSync(out, { recursive: true })
const told = (p) => p.evaluate(() => { const e = window.__museum.engine, s = window.__museum.store.getState(), r = (v) => +v.toFixed(2), v = e.visitor.pos, c = e.camera.position; return { zone: s.zone, phase: s.phase, camera: [c.x, c.y, c.z].map(r), visitor: [v.x, v.y, v.z].map(r), gong: [r(e.gong.y), e.gong.state], sight: e.sight && { zones: e.sight.zones, rooms: [...e.sight.rooms] }, shown: e.house.suites.filter((q) => q.places.some((o) => o.root.visible)).map((q) => q.id), here: e.house.suites.filter((q) => q.state === 'here').map((q) => q.id) } })
for (const tier of ['high', 'medium', 'low']) {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 600000, defaultViewport: { width: W, height: H, deviceScaleFactor: 1 }, args: ['--mute-audio', '--no-sandbox', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', `--use-angle=${process.platform === 'darwin' ? 'metal' : 'default'}`] })
  try {
    const p = await browser.newPage(); p.on('pageerror', (e) => { process.exitCode = 1; console.log(`WRONG ${tier}: ${String(e.message ?? e).slice(0, 300)}`) })
    await unasked(p, tier, () => { process.exitCode = 1 })
    await p.goto(`${base}/gallery?lang=en&noanalytics&nolive&quality=${tier}&autostart&noarrival&hour=gold&room=link`, { waitUntil: 'domcontentloaded', timeout: 120000 }); await p.waitForFunction(() => window.__museum?.store.getState().phase === 'entered' || window.__museum?.store.getState().phase === 'walk', { timeout: 420000, polling: 500 })
    await p.addStyleTag({ content: 'body *:not(:has(canvas)):not(canvas) { visibility: hidden !important }' })
    const grey = async () => sharp(await p.screenshot()).greyscale().raw().toBuffer()
    const stand = (id, far, lift) => p.evaluate((id, far, lift) => {
      const e = window.__museum.engine, q = e.placed.get(id) ?? [...e.placed.values()].find((o) => o.slot.id === id); if (!q) return false; const size = Math.max(q.tall, q.radius * 2), d = far || Math.max(0.35, size * 1.9), yaw = (e.faces(q) * Math.PI) / 180, mid = [q.slot.x, q.slot.y + q.tall / 2, q.slot.z], c = e.camera, flat = Math.sqrt(1 - lift * lift)
      e.teleport(q.slot.x + Math.sin(yaw) * 1.3, q.slot.z - Math.cos(yaw) * 1.3, e.faces(q) + 180, 0, q.slot.y - 1); e.fov = far ? 60 : Math.min(60, Math.max(4, (2 * Math.atan((size * 0.75) / d) * 180) / Math.PI))
      e.rig = () => { c.position.set(mid[0] + Math.sin(yaw) * d * flat, mid[1] + d * lift, mid[2] - Math.cos(yaw) * d * flat); c.up.set(0, 1, 0); c.lookAt(...mid); c.updateMatrixWorld() }; return true
    }, id, far, lift)
    for (const id of ids) {
      if (!(await stand(id, 0, 0.2))) { process.exitCode = 1; console.log(`WRONG ${tier} ${id}: it stands nowhere`); continue }
      const end = Date.now() + 150000; let rest = false
      while (Date.now() < end && !rest) { const ready = await p.evaluate((id) => { const e = window.__museum.engine, q = e.placed.get(id), l = e.works.wants(q); return q.root.visible && !!(q[l] || (l === 'near' && q.full)) && e.post.fade >= 1 && e.house.there('dancer') }, id); if (!ready) { await wait(500); continue } const one = await grey(); await wait(6000); rest = sameShot(one, await grey()) }
      const file = path.join(out, `${id}-${tier}.png`); await p.screenshot({ path: file }); const { data, info } = await sharp(file).extract({ left: 380, top: 260, width: 200, height: 220 }).raw().toBuffer({ resolveWithObject: true }), sum = [0, 0, 0]; let burnt = 0
      for (let i = 0; i < data.length; i += info.channels) { for (let k = 0; k < 3; k++) sum[k] += data[i + k]; if (data[i] > 245 && data[i + 1] > 245) burnt++ } const n = data.length / info.channels, says = `${tier}: ${sum.map((v) => Math.round(v / n)).join(' ')}, burnt ${((burnt / n) * 100).toFixed(1)} %${rest ? '' : ' (not at rest)'}`
      console.log(id, says); shots.push({ id, tier, file, says })
    }
    if (tier === 'medium') for (const id of stands) for (const far of [1, 2, 3, 3.5, 4, 4.5, 5]) { if (!(await stand(id, far, 0.2))) continue; await wait(9000); console.log(`${id} from ${far} m`, JSON.stringify(await told(p))); await p.screenshot({ path: path.join(out, `back-${id}-${far}.png`) }) }
    // the same place with a visitor's own eyes, on their feet: the engine moves the camera itself
    if (tier === 'medium') for (const id of stands) for (const far of [1.3, 3, 4, 5]) { await p.evaluate((id, far) => { const e = window.__museum.engine, s = [...e.placed.values()].find((o) => o.slot.id === id)?.slot; if (!s) return; e.rig = null; const yaw = (s.yaw * Math.PI) / 180; e.teleport(s.x + Math.sin(yaw) * far, s.z - Math.cos(yaw) * far, s.yaw + 180, 0, s.y - 1) }, id, far); await wait(9000); console.log(`${id}, a visitor ${far} m away`, JSON.stringify(await told(p))); await p.screenshot({ path: path.join(out, `feet-${id}-${far}.png`) }) }
  } catch (e) { process.exitCode = 1; console.log(`WRONG ${tier}: ${String(e.message ?? e).slice(0, 400)}`) } finally { await browser.close().catch(() => {}) }
}
const cw = 640, ch = 480, row = ch + 26, parts = []
for (const s of shots) { const left = ['high', 'medium', 'low'].indexOf(s.tier) * cw, top = ids.indexOf(s.id) * row; parts.push({ input: await sharp(s.file).resize(cw, ch).toBuffer(), left, top }, { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${cw}" height="26"><text x="6" y="18" font-family="Helvetica, Arial, sans-serif" font-size="15">${s.id}  ${s.says}</text></svg>`), left, top: top + ch }) }
await sharp({ create: { width: cw * 3, height: ids.length * row, channels: 3, background: '#fff' } }).composite(parts).jpeg({ quality: 88 }).toFile(path.join(out, 'steps.jpg'))

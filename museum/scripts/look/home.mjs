/**
 * The pictures of the opening page's features, from the running program: 1280 x 720, English, evening light, with everything loaded. Somebody looks at each before it is shown.
 *   node scripts/look/home.mjs http://localhost:3000 out high
 */
import fs from 'node:fs'
import path from 'node:path'
import pp from 'puppeteer-core'

const [base = 'http://localhost:3000', out = 'out', tier = 'high'] = process.argv.slice(2), wait = (ms) => new Promise((f) => setTimeout(f, ms)); let wrong = 0; fs.mkdirSync(out, { recursive: true })
const bare = 'body *:not(:has(canvas)):not(canvas) { visibility: hidden !important }', key = async (p, k, shift = false) => { if (shift) await p.keyboard.down('Shift'); await p.keyboard.press(k); if (shift) await p.keyboard.up('Shift') }
const SHOTS = [
  { name: 'f-bell', room: 'link', at: [0, 150, 0, 6, 0], fov: 60, hide: true }, { name: 'f-bell-2', room: 'link', at: [0, 150, 0, 12, 0], fov: 75, hide: true },
  { name: 'f-sound', room: 'brass', at: [-33.421, -10.416, 336, 6, 0], fov: 70, act: async (p) => { await p.waitForSelector('.gc-strike', { timeout: 20000 }); await key(p, 'KeyB'); await wait(350) }, needs: '.sk [role="status"]' },
  { name: 'f-map', room: 'copper', at: [-11.183, 36.301, 174, -3.6, 0], fov: 60, act: async (p) => { await key(p, 'KeyM', true); await wait(2500) }, needs: '[role="dialog"], dialog[open]' },
  { name: 'f-languages', room: 'copper', at: [-18.757, 24.455, 159, 6, 0], fov: 65, act: async (p) => { await p.click('.ui-lang > button'); await wait(700) }, needs: '.ui-lang [role="menu"]' },
]
for (const s of SHOTS) {
  const b = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 600000, defaultViewport: { width: 1280, height: 720, deviceScaleFactor: 2 }, args: ['--mute-audio', '--no-sandbox', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', `--use-angle=${process.platform === 'darwin' ? 'metal' : 'default'}`] })
  try {
    const p = await b.newPage(); await p.goto(`${base}/gallery?lang=en&noanalytics&nolive&quality=${tier}&autostart&noarrival&room=${s.room}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
    await p.waitForFunction(() => window.__museum?.store.getState().phase === 'entered', { timeout: 420000, polling: 500 })
    await p.evaluate((at, fov) => { const e = window.__museum.engine; e.teleport(...at); e.fov = fov }, s.at, s.fov); if (s.hide) await p.addStyleTag({ content: bare }); await wait(1500)
    const rest = await p.waitForFunction(() => { const e = window.__museum?.engine; return e?.house.idle && e.works.idle && e.whole && e.post.fade >= 1 && e.post.shut >= 1 }, { timeout: 240000, polling: 500 }).then(() => true, () => false)
    await wait(12000) // what the program says on arrival has gone by then
    if (s.act) await s.act(p); const there = !s.needs || (await p.$(s.needs)) !== null, ok = rest && there; if (!ok) wrong++
    await p.screenshot({ path: path.join(out, `${s.name}.png`) }); console.log(ok ? 'ok   ' : 'WRONG', s.name, rest ? '' : 'not all of it is here', there ? '' : `nothing of ${s.needs}`)
  } catch (e) { wrong++; console.log(`WRONG ${s.name}: ${String(e.message ?? e).slice(0, 300)}`) } finally { await b.close().catch(() => {}) }
}
if (wrong) { console.error(`${wrong} wrong`); process.exitCode = 1 }

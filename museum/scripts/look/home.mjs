/**
 * Photographs the running museum for the home page: day's light, English, with everything loaded. Which pictures, and from where: landing-shots.mjs.
 *   node scripts/look/home.mjs http://localhost:3000 public/brand/landing high                 every picture that has not been taken yet
 *   node scripts/look/home.mjs http://localhost:3000 public/brand/landing high f-map,f-photo   only these; `all`: every one, anew
 *   node scripts/look/home.mjs list                                                            pictures that came from a run on GitHub were looked at and copied into public/brand/landing: only the list is written anew
 * Into public/brand/landing it writes app/landing/captured.json too, and the page shows a picture only when it is named there. Somebody looks at each before that.
 */
import fs from 'node:fs'
import path from 'node:path'
import pp from 'puppeteer-core'
import { PANELS, SHOTS } from './landing-shots.mjs'

const [base = 'http://localhost:3000', out = 'out', tier = 'high', which = ''] = process.argv.slice(2), wait = (ms) => new Promise((f) => setTimeout(f, ms)); let wrong = 0; if (process.argv[2] !== 'list') fs.mkdirSync(out, { recursive: true })
const only = which && which !== 'all' ? which.split(',') : null, HOME = 'public/brand/landing', asked = (s) => (only ? only.includes(s.name) : which === 'all' || (!s.again && !fs.existsSync(path.join(HOME, `${s.name}.webp`))))
const listed = () => fs.writeFileSync('app/landing/captured.json', `${JSON.stringify({ note: 'Written by scripts/look/home.mjs: the pictures in public/brand/landing/.', files: fs.readdirSync(HOME).filter((f) => /\.(webp|webm|mp4)$/.test(f)).sort() }, null, 1)}\n`)
if (process.argv[2] === 'list') { listed(); process.exit(0) }
const bare = 'body *:not(:has(canvas)):not(canvas) { visibility: hidden !important }'
const key = async (p, k, shift = false) => { if (shift) await p.keyboard.down('Shift'); await p.keyboard.press(k); if (shift) await p.keyboard.up('Shift') }
/** Everything in sight is here, and the dark between two rooms is over. */
const whole = (p) => p.waitForFunction(() => { const e = window.__museum?.engine; return e?.settled && e.post.fade >= 1 && e.post.shut >= 1 }, { timeout: 240000, polling: 500 }).then(() => true, () => false)
/** What is done before the picture of a panel. */
const ACT = {
  strike: async (p) => { await p.waitForSelector('.gc-strike', { timeout: 20000 }); await key(p, 'KeyB'); await wait(350) },
  film: () => wait(9000), stop: () => wait(5000), map: async (p) => { await key(p, 'KeyM', true); await wait(2500) }, passport: async (p) => { await key(p, 'KeyK'); await wait(2500) },
  languages: async (p) => { await p.click('.ui-lang > button'); await wait(700) },
  closer: async (p) => { await key(p, 'KeyC'); await wait(9000); for (let k = 0; k < 2; k++) { await p.keyboard.press('+'); await wait(400) } await wait(4000) },
  photo: async (p) => { await key(p, 'KeyP'); await wait(2500); await p.mouse.move(500, 300); await p.mouse.move(520, 320); await wait(700) },
  views: async (p) => { await key(p, 'KeyP'); await wait(1500); await p.evaluate(() => document.querySelector('.st-frames button')?.click()); await wait(3000); await whole(p); await p.mouse.move(500, 300); await p.mouse.move(520, 320); await wait(700) },
}
/** A picture that is all but black is a mistake, whatever the program says of itself. */
const dark = (p, png) => p.evaluate(async (b) => { const i = new Image(); i.src = `data:image/png;base64,${b}`; await i.decode(); const c = document.createElement('canvas'); c.width = 160; c.height = 100; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 160, 100); const d = x.getImageData(0, 0, 160, 100).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (Math.max(d[k], d[k + 1], d[k + 2]) < 9) n++; return n / 16000 }, png)

for (const s of [...SHOTS, ...PANELS.map((q) => ({ ...q, panel: true }))]) {
  if (!asked(s)) continue
  const w = s.w ?? (s.panel ? 1440 : 1600), h = s.h ?? 900
  const b = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 600000, defaultViewport: { width: w, height: h }, args: ['--mute-audio', '--no-sandbox', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', `--use-angle=${process.platform === 'darwin' ? 'metal' : 'default'}`] })
  try {
    const p = await b.newPage(), [link, hash] = (s.link ?? `?room=${s.room}`).split('#'); await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }])
    await p.goto(`${base}/gallery?lang=en&noanalytics&nolive&hour=day&quality=${tier}&autostart&noarrival${link.replace('?', '&')}${hash ? `#${hash}` : ''}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
    await p.waitForFunction(() => ['entered', 'film', 'walk', 'inspect'].includes(window.__museum?.store.getState().phase), { timeout: 420000, polling: 500 })
    // a work that may be seen in the room only stays out of every picture that is shown elsewhere
    await p.evaluate(() => { window.__museum.engine.works.forShow = true })
    if (!s.panel) { await p.evaluate((at, lens) => { const e = window.__museum.engine; e.teleport(...at); e.fov = lens }, s.at, s.lens); await p.addStyleTag({ content: bare }) }
    await wait(1500); const rest = s.act === 'film' || (await whole(p)); if (s.act !== 'film') await wait(12000) // what the program says on arrival has gone by then
    if (s.act) await ACT[s.act](p)
    const there = !s.needs || (await p.$(s.needs)) !== null, black = await dark(p, await p.screenshot({ type: 'png', encoding: 'base64' })), ok = rest && there && black < 0.6; if (!ok) wrong++
    if (ok) await p.screenshot({ path: path.join(out, `${s.name}.webp`), type: 'webp', quality: 84 })
    console.log(ok ? 'ok   ' : 'WRONG', s.name, rest ? '' : 'not all of it is here', there ? '' : `nothing of ${s.needs}`, black < 0.6 ? '' : `${Math.round(black * 100)} % of it is black`)
  } catch (e) { wrong++; console.log(`WRONG ${s.name}: ${String(e.message ?? e).slice(0, 300)}`) } finally { await b.close().catch(() => {}) }
}
if (path.resolve(out) === path.resolve(HOME)) listed()
if (wrong) { console.error(`${wrong} wrong`); process.exitCode = 1 }

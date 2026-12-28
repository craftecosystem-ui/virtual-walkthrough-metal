/**
 * Photographs the running museum for the home page: by evening unless a picture names its hour, English, with everything loaded. Which pictures, and from where: landing-shots.mjs.
 *   node scripts/look/home.mjs http://localhost:3000 public/brand/landing high                 every picture that has not been taken yet
 *   node scripts/look/home.mjs http://localhost:3000 public/brand/landing high f-map,f-photo   only these; `all`: every one, anew
 *   node scripts/look/home.mjs list                                                            pictures that came from a run on GitHub were looked at and copied into public/brand/landing: only the list is written anew, and what still has no picture is named
 * Into public/brand/landing it writes app/landing/captured.json too, and the page shows a picture only when it is named there. Somebody looks at each before that.
 */
import { told } from './without.mjs'
import fs from 'node:fs'
import path from 'node:path'
import pp from 'puppeteer-core'
import { PANELS, SHOTS } from './landing-shots.mjs'
import { unasked } from './unasked.mjs'

const [base = 'http://localhost:3000', out = 'out', tier = 'high', which = ''] = process.argv.slice(2), wait = (ms) => new Promise((f) => setTimeout(f, ms)); let wrong = 0; if (process.argv[2] !== 'list') fs.mkdirSync(out, { recursive: true })
const only = which && which !== 'all' ? which.split(',') : null, HOME = 'public/brand/landing', asked = (s) => (only ? only.includes(s.name) : which === 'all' || (!s.again && !fs.existsSync(path.join(HOME, `${s.name}.webp`))))
const listed = () => fs.writeFileSync('app/landing/captured.json', `${JSON.stringify({ note: 'Written by scripts/look/home.mjs: the pictures in public/brand/landing/.', files: fs.readdirSync(HOME).filter((f) => /\.(webp|webm|mp4)$/.test(f)).sort() }, null, 1)}\n`)
if (process.argv[2] === 'list') {
  listed(); const { FEATURE_GROUPS, ROOM_GROUPS } = await import('../../app/landing/cards.ts'), left = [...ROOM_GROUPS.flat().map((r) => r.room), ...FEATURE_GROUPS.flat().filter((f) => !f.hours).map((f) => f.image), 'hero-gold', 'hero-gold-tall', 'f-walk'].filter((n) => !fs.existsSync(path.join(HOME, `${n}.webp`)))
  if (left.length) console.error(`no picture yet: ${left.join(', ')}`); process.exit(left.length ? 1 : 0)
}
const bare = 'body *:not(:has(canvas)):not(canvas) { visibility: hidden !important }'
const key = async (p, k, shift = false) => { if (shift) await p.keyboard.down('Shift'); await p.keyboard.press(k); if (shift) await p.keyboard.up('Shift') }
/** On a machine without a graphics card (ANGLE=swiftshader, a hosted Linux runner) a picture takes seconds: while things are fetched it draws small ones, and the photograph is taken from whole ones. */
const SLOW = process.env.ANGLE === 'swiftshader'
const size = (p, k) => p.evaluate((n) => { const e = window.__museum.engine; e.fixedScale = true; e.scale = n; e.fit() }, k)
const frames = (p, n = SLOW ? 12 : 2) => p.evaluate((k) => new Promise((done) => { const f = () => (k-- ? requestAnimationFrame(f) : done()); f() }), n)
/** Everything in sight is here, and the dark between two rooms is over. */
const whole = (p) => p.waitForFunction(() => { const e = window.__museum?.engine; return e?.settled && e.post.fade >= 1 && e.post.shut >= 1 }, { timeout: SLOW ? 1200000 : 240000, polling: 500 }).then(() => true, () => false)
/** What is done before the picture of a panel. */
const ACT = {
  strike: async (p) => { await p.waitForSelector('.gc-strike', { timeout: SLOW ? 240000 : 20000 }); await key(p, 'KeyB'); await wait(350) },
  // the tenth second, held still until the bell and all about it is there
  film: async (p) => { await p.waitForSelector('.st-seek', { timeout: 60000 }); await p.click('.ui-tour__play'); await p.$eval('.st-seek', (i) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, '10'); i.dispatchEvent(new Event('input', { bubbles: true })) }); await wait(3000); await whole(p); await wait(3000) },
  stop: async (p) => { await p.click('.ui-tour__play'); await wait(1500) }, map: async (p) => { await key(p, 'KeyM', true); await wait(2500) }, passport: async (p) => { await key(p, 'KeyK'); await wait(2500) },
  languages: async (p) => { await p.click('.ui-lang > button'); await wait(700) },
  closer: async (p) => { await key(p, 'KeyC'); await wait(9000); for (let k = 0; k < 2; k++) { await p.keyboard.press('+'); await wait(400) } await wait(4000) },
  photo: async (p) => { await key(p, 'KeyP'); await wait(2500); await p.mouse.move(500, 300); await p.mouse.move(520, 320); await wait(700) },
  views: async (p) => { await key(p, 'KeyP'); await wait(1500); await p.evaluate(() => document.querySelector('.st-frames button')?.click()); await wait(3000); await whole(p); await p.mouse.move(500, 300); await p.mouse.move(520, 320); await wait(700) },
}
/** A picture that is all but black is a mistake, whatever the program says of itself. */
const dark = (p, png) => p.evaluate(async (b) => { const i = new Image(); i.src = `data:image/webp;base64,${b}`; await i.decode(); const c = document.createElement('canvas'); c.width = 160; c.height = 100; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 160, 100); const d = x.getImageData(0, 0, 160, 100).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (Math.max(d[k], d[k + 1], d[k + 2]) < 9) n++; return n / 16000 }, png)

for (const s of [...SHOTS, ...PANELS.map((q) => ({ ...q, panel: true }))]) {
  if (!asked(s)) continue
  const { rooms } = JSON.parse(fs.readFileSync('public/rooms/index.json', 'utf8')), away = (s.built ?? []).filter((k) => !rooms[k] || rooms[k].waits)
  if (away.length) { wrong++; console.log(`WRONG ${s.name}: ${away.join(', ')} not built yet, or waiting for the first look`); continue }
  const w = s.w ?? (s.panel ? 1440 : 1600), h = s.h ?? 900
  const b = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 600000, defaultViewport: { width: w, height: h }, args: ['--mute-audio', '--no-sandbox', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', '--enable-unsafe-swiftshader', `--use-angle=${process.env.ANGLE ?? (process.platform === 'darwin' ? 'metal' : 'default')}`] })
  try {
    const p = await b.newPage(), [link, hash] = (s.link ?? `?room=${s.room}`).split('#'); await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }])
    await unasked(p, s.name, () => wrong++)
    await p.goto(`${base}/gallery?lang=en&noanalytics&nolive&hour=${s.hour ?? 'gold'}&quality=${tier}&autostart&noarrival${link.replace('?', '&')}${hash ? `#${hash}` : ''}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
    await p.waitForFunction(() => ['entered', 'film', 'walk', 'inspect'].includes(window.__museum?.store.getState().phase), { timeout: 420000, polling: 500 })
    if (s.hour && (await p.evaluate(() => window.__museum.store.getState().hour)) !== s.hour) { console.log(`later ${s.name}: nobody can choose its hour yet`); continue }
    // a work that may be seen in the room only stays out of every picture that is shown elsewhere; and a slow machine takes longer, never coarser
    await p.evaluate(() => { const e = window.__museum.engine; e.works.forShow = true }); await size(p, SLOW ? 0.2 : 1)
    const stand = () => p.evaluate((at, lens, gong) => { const e = window.__museum.engine; e.teleport(...at); e.fov = lens; if (gong === 'dock') { const g = e.gong; g.up = true; g.at = g.to = g.stops.length; g.y = g.dock; g.v = g.dy = g.gate = 0; g.state = 'open' } else if (gong) e.gong.set(gong) }, s.at, s.lens, s.gong)
    if (!s.panel) { await stand(); await p.addStyleTag({ content: bare }) }
    if (s.act === 'stop') { await p.waitForSelector('.ui-tour__play', { timeout: SLOW ? 240000 : 30000 }); await p.click('.ui-tour__play') } // the guide waits until all is there, or it would have looked elsewhere by then
    await wait(1500); const rest = s.act === 'film' || (await whole(p)); if (s.act !== 'film') await wait(12000) // what the program says on arrival has gone by then
    if (s.gong) { await stand(); await wait(1500); await whole(p) } // the shaft was built round an empty place
    await size(p, 1); if (s.act) await ACT[s.act](p)
    if (SLOW && !['strike', 'stop'].includes(s.act)) { await whole(p); await size(p, 1) } await frames(p); if (/^(photo|views)$/.test(s.act ?? '')) { await p.evaluate(() => { setInterval(() => dispatchEvent(new PointerEvent('pointermove')), 400) }); await wait(3000); await frames(p) }
    const there = s.works ? await p.evaluate((at) => { const l = [...window.__museum.engine.placed.values()].filter((q) => q.slot.id.startsWith(at)); return l.length > 0 && l.every((q) => q.far || q.near || q.full) }, s.works) : !s.needs || (await p.$(s.needs)) !== null, taken = await p.screenshot({ type: 'webp', quality: 84, encoding: 'base64' }), black = await dark(p, taken), without = await told(p, s.name), ok = rest && there && black < 0.6 && !without; if (!ok) wrong++
    // one that is wrong is kept beside the others to be looked at, never among the pictures of the page
    if (ok || path.resolve(out) !== path.resolve(HOME)) fs.writeFileSync(path.join(out, `${ok ? '' : 'wrong-'}${s.name}.webp`), Buffer.from(taken, 'base64'))
    console.log(ok ? 'ok   ' : 'WRONG', s.name, rest ? '' : 'not all of it is here', there ? '' : `nothing of ${s.works ?? s.needs}`, black < 0.6 ? '' : `${Math.round(black * 100)} % of it is black`)
  } catch (e) { wrong++; console.log(`WRONG ${s.name}: ${String(e.message ?? e).slice(0, 300)}`) } finally { await b.close().catch(() => {}) }
}
if (path.resolve(out) === path.resolve(HOME)) listed()
if (wrong) { console.error(`${wrong} wrong`); process.exitCode = 1 }

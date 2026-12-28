/**
 * The copper plate by itself, without the museum: its own page is bundled here, played from the first step to the last with the keys a visitor has, and drawn on the way.
 *   node scripts/look/chase.mjs <out> [quality: low | medium | high]
 */
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { build } from 'esbuild'
import pp from 'puppeteer-core'

const [out = 'out', tier = 'medium'] = process.argv.slice(2), wait = (ms) => new Promise((f) => setTimeout(f, ms)), mac = process.platform === 'darwin', site = path.join(out, 'page'); fs.mkdirSync(site, { recursive: true })
const css = [...fs.readFileSync('app/layout.tsx', 'utf8').matchAll(/^import '([^']+\.css)'/gm)].map((m) => (m[1].startsWith('.') ? `import ${JSON.stringify(path.posix.join('./app', m[1]).replace(/^(?!\.)/, './'))}` : `import '${m[1]}'`)).join('\n')
await build({ stdin: { resolveDir: process.cwd(), loader: 'tsx', contents: `${css}
import './src/metal/ui/stone-ui.css'
import './src/metal/i18n/fonts.css'
import { createRoot } from 'react-dom/client'
import { useEffect, useRef } from 'react'
import Chase from './src/metal/games/chase/Chase'
import { useSay } from './src/metal/games/chase/say'
import './src/metal/games/games.css'
import { set } from './src/metal/engine/state'
import * as rules from './src/metal/games/chase/rules'
import { bcp47, speakIn } from './src/metal/i18n'
import { dirOf } from './src/metal/i18n/core'
import { LANGUAGES } from './src/metal/i18n/languages'
import { running } from './src/metal/games/chase/scene'
set({ tier: '${tier}' } as never)
Object.assign(window, { game: running, rules, tongue: LANGUAGES.map((l) => l.id), speak: async (l) => { await speakIn(l); document.documentElement.lang = bcp47(l); document.documentElement.dir = dirOf(l) } })
// the dialog of a station (ui/StationPanel), until the plate has a station of its own
function Page() { const d = useRef<HTMLDialogElement>(null), r = useSay(); useEffect(() => { if (!d.current!.open) d.current!.showModal() }, []); return <dialog ref={d} data-ui data-station className="st-station st-station--over"><header className="ui-info__head st-station__head"><div className="ui-kicker">Metal</div><h2 className="ui-info__title">{r('chase.show')}</h2></header><div className="st-station__in"><Chase onDone={() => {}} /></div></dialog> }
createRoot(document.getElementById('root')!).render(<div className="st"><Page /></div>)` }, bundle: true, format: 'esm', splitting: true, outdir: site, entryNames: 'page', jsx: 'automatic', target: 'es2022', loader: { '.woff2': 'file', '.woff': 'file', '.svg': 'file', '.jpg': 'file', '.webp': 'file' }, define: { 'process.env.NODE_ENV': '"production"', 'process.env': '{}' }, external: ['/fonts/*'], logLevel: 'warning' })
fs.writeFileSync(path.join(site, 'index.html'), '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="page.css"><div id="root"></div><script type="module" src="page.js"></script></html>')
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.woff2': 'font/woff2' }, server = http.createServer((q, r) => { const u = decodeURIComponent(new URL(q.url, 'http://x').pathname), f = [path.join(site, u === '/' ? 'index.html' : u), path.join('public', u)].find((k) => fs.existsSync(k) && fs.statSync(k).isFile()); if (!f) { r.writeHead(404); return r.end() } r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r) }); await new Promise((f) => server.listen(4200, f))

const b = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 900000, args: ['--mute-audio', '--no-sandbox', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', `--use-angle=${mac ? 'metal' : 'swiftshader'}`] })
const log = [], say = (s) => { log.push(s); console.log(s) }, faults = [], start = Date.now(), SMALL = { width: 900, height: 560, deviceScaleFactor: 1 }, LARGE = { width: 1440, height: 900, deviceScaleFactor: 1 }, PHONE = { width: 390, height: 844, deviceScaleFactor: 2 }
const open = async (query = '') => {
  const p = await b.newPage(); p.on('console', (m) => { if (['error', 'warn'].includes(m.type()) && !/Failed to load|GPU stall|GroupMarker/.test(m.text())) { faults.push(m.text().slice(0, 1500)); say(`page: ${m.text().slice(0, 1500)}`) } }); p.on('pageerror', (e) => { faults.push(String(e)); say(`page: ${String(e.stack ?? e).slice(0, 900)}`) })
  await p.setViewport(query === 'touch' ? { ...PHONE, hasTouch: true } : SMALL); if (query) await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); await p.goto('http://localhost:4200/', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.game?.()?.stage?.ready, { timeout: 120000 })
  // this machine draws slowly: between the pictures the game runs without being drawn
  await p.evaluate(() => { const s = game().stage; window.real = s.paint; s.paint = () => {} }); return p
}
/** A picture of this very moment: time stands still while the page is made large. */
const shot = async (p, name, size = LARGE) => {
  await p.evaluate(() => { const s = game().stage; s.paused = true }); await p.setViewport(size); await wait(400)
  await p.evaluate(() => { const s = game().stage; s.paint = window.real; s.scale = 1; s.top = Math.min(devicePixelRatio, 1.75); s.renderer.setPixelRatio(s.top); s.fit(); game().look(true); s.paint(); s.paint() }); await wait(500); await p.screenshot({ path: path.join(out, `${name}.jpg`), type: 'jpeg', quality: 90 })
  await p.setViewport(SMALL); await wait(200); await p.evaluate(() => { const s = game().stage; s.paint = () => {}; s.pause(false) }); say(`${name} at ${Math.round((Date.now() - start) / 1000)} s`)
}
/** The same moment in the other languages of the game, on a wide screen and on a phone: the words have to fit their buttons. */
const tongues = async (p, name) => { for (const l of ['ur', 'ta', 'en']) { await p.evaluate(async (l) => { game().stage.paused = true; await speak(l) }, l); await wait(500); await p.evaluate(async () => { await document.fonts.ready }); if (l !== 'en') { await shot(p, `${name}-${l}`); await shot(p, `${name}-${l}-phone`, PHONE) } } }
/** The scene alone, 1280 by 720, for the card on the opening page. */
/** On a phone nobody has to scroll for the pitch, the hardness, the punches or the hammer, in any language: each stands whole in the picture or on the bench, and none lies on another. */
const TINY = { width: 360, height: 640, deviceScaleFactor: 2 }, WIDE = { width: 844, height: 390, deviceScaleFactor: 2 }
const fits = async (p, name, all = true) => {
  await go(p, () => { const g = game(); g.stage.paused = true; g.said = 'soft'; g.tell() }); const wrong = []; let low = 1e9
  for (const [size, k] of [[PHONE, 'upright'], [TINY, 'small'], [WIDE, 'on its side']]) { await p.setViewport(size); await wait(300); for (const l of all ? await go(p, () => tongue) : ['en']) { await go(p, async (l) => { await speak(l); await new Promise((f) => setTimeout(f, 60)); await document.fonts.ready }, l)
    const r = await go(p, () => { const box = (q) => { const e = document.querySelector(q), b = e?.getBoundingClientRect(); return b && { q, l: b.left, r: b.right, t: b.top, b: b.bottom, cut: e.scrollWidth > e.clientWidth + 1 } }, stage = box('.gm-stage'), bench = box('.gm-bench'), foot = box('.gm-foot'), over = box('.gc-over'), pick = box('.gc-pick'), tap = box('.gc-hold'), bad = []
      const inside = (a, x) => { if (!a) return bad.push('missing'); if (a.l < x.l - 1 || a.r > x.r + 1 || a.t < x.t - 1 || a.b > x.b + 1) bad.push(`${a.q} out of sight`) }, free = innerWidth > 760 ? { ...stage, r: bench.l } : { ...stage, b: bench.t }; for (const a of [over, pick]) inside(a, free); if (over && pick && over.b > pick.t) bad.push('one lies on the other'); inside(tap, { ...bench, b: foot.t })
      for (const e of document.querySelectorAll('.gc-over *, .gc-pick button')) if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') bad.push(`cut: ${e.textContent.slice(0, 30)}`); return { bad, room: pick && over ? pick.t - over.b : 0 } })
    low = Math.min(low, r.room); if (r.bad.length) wrong.push(`${k} ${l}: ${[...new Set(r.bad)].join(', ')}`) } }
  await go(p, () => speak('en')); await p.setViewport(SMALL); await wait(200); await go(p, () => game().stage.pause(false)); say(`${name}, all in sight on a phone: ${wrong.length ? wrong.join('; ') : 'yes'}; between them ${Math.round(low)} px at least`); if (wrong.length) bad++
}
const card = async (p, name) => {
  const url = await p.evaluate(() => {
    const g = game(), s = g.stage, was = s.inset, c = document.createElement('canvas'); s.paused = true; s.paint = window.real; s.inset = { x: 0, y: 0 }; s.w = c.width = 1280; s.h = c.height = 720; s.renderer.setPixelRatio(2); s.renderer.setSize(1280, 720, false); s.camera.aspect = 16 / 9; s.camera.clearViewOffset(); s.camera.updateProjectionMatrix(); s.resized(); g.look(true); s.paint(); s.paint()
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(s.canvas, 0, 0, 1280, 720); s.paint = () => {}; s.inset = was; s.renderer.setPixelRatio(1); s.fit(); return c.toDataURL('image/webp', 0.86)
  }); fs.writeFileSync(path.join(out, `${name}.webp`), Buffer.from(url.split(',')[1], 'base64')); say(`${name}, ${Math.round((url.length * 3) / 4096)} KB`)
}
/** What a hand can do, by keys: `work` holds Space until a step is done, softens the sheet when the copper is hard, and minds the pitch. */
const hands = (p) => p.evaluate(() => {
  const send = (t, k) => dispatchEvent(new KeyboardEvent(t, { key: k, code: k === ' ' ? 'Space' : k.length === 1 && /[a-z]/.test(k) ? `Key${k.toUpperCase()}` : k, bubbles: true })), key = (k, up = true) => { send('keydown', k); if (up) send('keyup', k) }, frame = () => new Promise(requestAnimationFrame)
  const until = async (f, what) => { game().stage.paused = false; game().stage.invalidate(); for (let n = 0; n < 24000; n++) { if (f()) return; game().stage.invalidate(); await frame() } throw new Error(`it never comes to ${what}: ${JSON.stringify(game().view())}`) }, there = () => until(() => { const v = game().view(); return !v.busy && v.place !== 'lift' }, 'the bench')
  let tap = false, flame = false; const hold = (on) => { if (on !== tap) { tap = on; send(on ? 'keydown' : 'keyup', ' ') } }, warm = (on) => { if (on !== flame) { flame = on; send(on ? 'keydown' : 'keyup', 'w') } }
  window.hand = { key, frame, until, there, hold, warm,
    work: async (full = 1, most = 1e9) => { const n = game().s.taps; await until(() => { const g = game(), v = g.view(); if (v.busy) return false; if (v.far >= full || g.s.taps - n >= most || g.idle) return true; if (v.stiff > 0.6) { hold(false); warm(false); key('Enter'); return false } if (v.bed === 'soft' || v.bed === 'smokes') { hold(false); warm(false); return false } if (v.step === 'raise' && (v.bed === 'firm' || flame)) { hold(false); warm(g.s.pitch < 45); if (flame) return false } hold(true); return false }, `${full} of the step`); hold(false); warm(false) },
    next: async () => { hold(false); key('n'); await there() },
  }
})
const go = (p, f, ...a) => p.evaluate(f, ...a), state = (p) => go(p, () => { const g = game(), v = g.view(); return JSON.stringify({ step: v.step, far: +v.far.toFixed(2), stiff: +v.stiff.toFixed(2), pitch: Math.round(g.s.pitch), said: v.said, tally: v.tally, risen: +rules.risen(g.s).toFixed(2), ground: rules.ground(g.s), dented: +rules.dented(g.s).toFixed(3), thin: +Math.min(...g.s.thin).toFixed(2), tears: g.s.tears.length }) })
/** Where a place of the sheet, in its own millimetres, lies on the screen. */
const spot = (p, x, y) => go(p, (x, y) => { const g = game(), k = g.work.position.clone().set(x / 1000, y / 1000, 0).applyMatrix4(g.work.matrixWorld).project(g.stage.camera), r = g.stage.canvas.getBoundingClientRect(); return [r.left + ((k.x + 1) / 2) * r.width, r.top + ((1 - k.y) / 2) * r.height] }, x, y)
/** To the moment when the hammer meets the tool, with a hand at work. */
const falling = (p) => go(p, async () => { hand.hold(true); const n = game().s.taps; await hand.until(() => game().s.taps > n + 6 && game().since > 0.02 && game().since < 0.07, 'a tap') })

let bad = 0; const fell = async (e) => { bad++; say(String(e.stack ?? e).slice(0, 700)); for (const [i, p] of (await b.pages()).entries()) await p.screenshot({ path: path.join(out, `fault-${i}.jpg`), type: 'jpeg' }).catch(() => {}) }
try {
  const p = await open(); await hands(p); say(await go(p, () => { const g = game().stage.renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'a card without a name' }))
  await go(p, () => hand.until(() => game().time > 0.3, 'start')); await shot(p, '01-start'); await go(p, () => hand.work(0.5)); await falling(p); await shot(p, '02-line'); await go(p, () => hand.work(2)); say(await state(p)); await shot(p, '03-lined')
  await go(p, async () => { hand.key('n'); await hand.until(() => game().go > 0.52, 'red heat') }); await shot(p, '04-red'); await go(p, () => hand.until(() => game().go > 0.665, 'water')); await shot(p, '05-water'); await go(p, () => hand.there()); await shot(p, '06-back')
  await go(p, () => hand.work(0.45)); await falling(p); await shot(p, '07-raise'); await shot(p, '07-phone', PHONE); await shot(p, '07-phone-small', TINY); await shot(p, '07-phone-side', WIDE); await fits(p, 'raising'); await go(p, () => { game().said = 'soft'; game().tell(); return speak('ta') }); await shot(p, '07-phone-warned', PHONE); await go(p, () => { game().said = 'soft'; game().tell() }); await shot(p, '07-phone-side-warned', WIDE); await go(p, () => speak('en')); await go(p, async () => { await hand.work(0.93); hand.key('2'); await hand.work() }); say(await state(p)); await shot(p, '08-raised'); await tongues(p, '08')
  await go(p, async () => { hand.warm(true); await hand.until(() => game().s.pitch > 60, 'soft pitch') }); await shot(p, '09-warm'); await go(p, () => hand.warm(false))
  await go(p, () => hand.next()); await shot(p, '10-front'); await go(p, () => hand.work(0.5)); await falling(p); await shot(p, '11-sharpen'); await shot(p, '11-phone', PHONE); await fits(p, 'sharpening'); await go(p, () => hand.work(2)); say(await state(p)); await go(p, () => hand.key('2')); await go(p, () => hand.work(2, 400)); say(await state(p)); await shot(p, '12-chased')
  const plate = async (p, m) => { await go(p, async () => { await hand.next(); const t = game().sway; await hand.until(() => game().sway > t + 0.4, 'the light') }); const end = await go(p, () => ({ found: rules.judge(game().s), tally: game().view().tally, text: document.querySelector('.gk-end')?.textContent, kept: localStorage.getItem('metal.games.v1') })); say(`${m}: ${JSON.stringify(end)}`); return end }
  const one = await plate(p, 'flower'); if (one.found.length || !one.text || !/chase/.test(one.kept ?? '')) { bad++; say('the end is not as it should be') } await shot(p, '13-plate'); await shot(p, '13-phone', PHONE); await tongues(p, '13'); await card(p, 'card-chase'); const turn = await go(p, async () => { const a = game().work.quaternion.y, t = (game().sway = 4.6); await hand.until(() => game().sway > t + 0.1, 'the turn'); return Math.abs(game().work.quaternion.y - a) }); say(`turned by ${turn.toFixed(2)}`); if (turn < 0.1) { bad++; say('the plate does not turn') } await shot(p, '14-plate-turned'); await go(p, async () => { game().sway = 10.3; await hand.until(() => game().sway > 10.4, 'the other end') }); await shot(p, '14-plate-back')
  // the other drawing, made well
  await go(p, async () => { game().again(); game().choose('leaf'); await hand.work(2); await hand.next(); await hand.work(0.93); hand.key('2'); await hand.work(); await hand.next(); await hand.work(2); hand.key('2'); await hand.work(2, 400) }); const two = await plate(p, 'leaf'); if (two.found.length) { bad++; say('the leaves are not as they should be') } await shot(p, '15-leaves')
  // a careless hand, with a real mouse: stray lines, hammered in one place until it tears, pitch burnt, little relief, hardly sharpened
  await go(p, async () => { game().again(); game().choose('flower'); await hand.work(0.82); hand.hold(false) }); await p.mouse.move(...(await spot(p, -44, -38))); await p.mouse.down(); for (let x = -40; x <= 40; x += 8) await p.mouse.move(...(await spot(p, x, -40 + 3 * Math.sin(x)))); await go(p, () => hand.until(() => !game().path.length, 'the end of the stroke')); await p.mouse.up(); const drawn = await go(p, () => rules.ground(game().s).stray)
  await go(p, async () => { await hand.next(); await hand.until(() => game().view().bed === 'gives', 'good pitch') }); await p.mouse.move(...(await spot(p, 0, 23))); await p.mouse.down(); await go(p, () => hand.until(() => game().s.tears.length > 0, 'a tear')); await p.mouse.up(); say(await state(p)); await shot(p, '16-torn')
  await go(p, async () => { hand.warm(true); await hand.until(() => game().s.pitch > 92 && game().s.burnt > 0.3, 'smoke') }); await shot(p, '17-smoke'); await go(p, async () => { hand.warm(false); await hand.work(0.82); await hand.next(); await hand.work(0.82) }); const three = await plate(p, 'careless'); say(`stray ${drawn}`); if (!three.found.includes('torn') || !three.found.includes('stray') || !three.found.includes('burnt')) { bad++; say('the faults are not told') } await shot(p, '18-bad'); await p.close()
} catch (e) { await fell(e) }
try {
  // on a phone, with little motion: read in the order in which it is seen; a real Tab and a real Space on the button; a finger on the sheet; the pause
  const f = await open('touch'); await hands(f); await wait(500); const order = await go(f, () => { const l = [...document.querySelectorAll('.gc-over, .gc-pick, .gm-bench__in > *')].map((e) => e.getBoundingClientRect().top); return l.every((y, i) => !i || y >= l[i - 1]) })
  await go(f, () => document.activeElement?.blur()); let held = false; for (let i = 0; i < 12 && !held; i++) { await f.keyboard.press('Tab'); held = await go(f, () => !!document.activeElement?.matches('.gc-hold')) } await f.keyboard.down('Space'); await go(f, () => hand.until(() => game().s.taps > 5, 'taps by the key')); await f.keyboard.up('Space'); const n1 = await go(f, () => game().s.taps)
  await f.touchscreen.tap(...(await spot(f, 0, 23))); await go(f, (n) => hand.until(() => game().s.taps > n, 'a tap by the finger'), n1); const at = await go(f, () => [game().x, game().y].map(Math.round)); await go(f, () => { hand.key('Enter'); return hand.there() }); const quiet = await go(f, () => document.querySelector('.gm').hasAttribute('data-still') && game().s.heats === 1)
  await go(f, () => [...document.querySelectorAll('.gm-foot button')].pop().click()); await wait(300); const pause = await go(f, () => document.querySelector('.gm-rest')?.textContent ?? ''); await f.screenshot({ path: path.join(out, '19-pause.jpg'), type: 'jpeg', quality: 90 }); say(`on a phone: ${JSON.stringify({ order, key: held, at, quiet, pause })}`); if (!order || !held || !quiet || Math.hypot(at[0], at[1] - 23) > 4 || !/copper waits/.test(pause)) { bad++; say('the order, the keys, the finger or the pause are not right') }
} catch (e) { await fell(e) }
if (faults.length) bad++; say(bad ? 'NOT GOOD' : 'played from the first step to the last, no fault'); if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\`\`\`\n${log.join('\n')}\n\`\`\`\n`); fs.writeFileSync(path.join(out, 'log.txt'), log.join('\n')); fs.rmSync(site, { recursive: true }); await b.close(); server.close(); process.exitCode = bad ? 1 : 0

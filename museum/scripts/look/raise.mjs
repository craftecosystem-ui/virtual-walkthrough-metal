/**
 * The bowl by itself, without the museum: its own page is bundled here, played from the first step to the last with the keys a visitor has, and drawn on the way.
 *   node scripts/look/raise.mjs <out> [quality: low | medium | high]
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
import Raise from './src/metal/games/raise/Raise'
import { useSay } from './src/metal/games/raise/say'
import './src/metal/games/games.css'
import { set } from './src/metal/engine/state'
import * as rules from './src/metal/games/raise/rules'
import { bcp47, speakIn } from './src/metal/i18n'
import { dirOf } from './src/metal/i18n/core'
import { running } from './src/metal/games/raise/scene'
set({ tier: '${tier}' } as never)
Object.assign(window, { game: running, rules, speak: async (l) => { await speakIn(l); document.documentElement.lang = bcp47(l); document.documentElement.dir = dirOf(l) } })
// the dialog of a station (ui/StationPanel), until the bowl has a station of its own
function Page() { const d = useRef<HTMLDialogElement>(null), r = useSay(); useEffect(() => { if (!d.current!.open) d.current!.showModal() }, []); return <dialog ref={d} data-ui data-station className="st-station st-station--over"><header className="ui-info__head st-station__head"><div className="ui-kicker">Metal</div><h2 className="ui-info__title">{r('raise.show')}</h2></header><div className="st-station__in"><Raise onDone={() => {}} /></div></dialog> }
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
const card = async (p, name) => {
  const url = await p.evaluate(() => {
    const g = game(), s = g.stage, was = s.inset, c = document.createElement('canvas'); s.paused = true; s.paint = window.real; s.inset = { x: 0, y: 0 }; s.w = c.width = 1280; s.h = c.height = 720; s.renderer.setPixelRatio(2); s.renderer.setSize(1280, 720, false); s.camera.aspect = 16 / 9; s.camera.clearViewOffset(); s.camera.updateProjectionMatrix(); s.resized(); g.look(true); s.paint(); s.paint()
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(s.canvas, 0, 0, 1280, 720); s.paint = () => {}; s.inset = was; s.renderer.setPixelRatio(1); s.fit(); return c.toDataURL('image/webp', 0.86)
  }); fs.writeFileSync(path.join(out, `${name}.webp`), Buffer.from(url.split(',')[1], 'base64')); say(`${name}, ${Math.round((url.length * 3) / 4096)} KB`)
}
/** What a hand can do, by keys: `heat` until it is red all over (or up to a share of it), `ring` once round where the hammer is, `up` so many steps outwards. */
const hands = (p) => p.evaluate(() => {
  const key = (k, up = true) => { dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); if (up) dispatchEvent(new KeyboardEvent('keyup', { key: k, bubbles: true })) }, frame = () => new Promise(requestAnimationFrame), until = async (f, what) => { game().stage.paused = false; game().stage.invalidate(); for (let n = 0; n < 9000; n++) { if (f()) return; await frame() } throw new Error(`it never comes to: ${what}`) }
  window.hand = { key, frame, until,
    heat: async (full = true, hot = 0) => { const g = game(); await until(() => g.go >= 1, 'fire'); let on = false; await until(() => { const want = rules.fireHeat(g.fire) < (g.b.metal === 'brass' ? 680 : 850); if (want !== on) { on = want; if (on) key(' ', false); else dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true })) } return hot ? rules.hottest(g.b) > hot : !full || rules.soften(g.b) }, 'red'); if (on) dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true })) },
    water: async () => { key('Enter'); await until(() => game().place === 'stake' && game().go >= 1, 'stake') },
    ring: async (share = 1) => { const g = game(), from = g.tally.blows, n = Math.ceil((share * 2 * Math.PI * Math.max(g.s, 12)) / rules.ALONG); key(' ', false); await until(() => g.tally.blows >= from + n, 'once round'); dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true })); await until(() => g.swing < 0, 'rest') },
    course: async (rings) => { const g = game(); for (let i = 0; i < 40 && g.s > (g.step === 'raise' ? rules.INNER : 6); i++) key('ArrowDown'); for (let i = 0; i < rings; i++) { await window.hand.ring(); key('ArrowUp'); key('ArrowUp') } },
  }
})
const go = (p, f, ...a) => p.evaluate(f, ...a), state = (p) => go(p, () => { const g = game(), v = g.view(); return JSON.stringify({ step: v.step, far: +v.far.toFixed(2), spring: +v.spring.toFixed(2), said: v.said, tally: v.tally, cracks: g.b.cracks.length, edge: rules.edgeOf(g.b, g.sheet.form) }) })

let bad = 0
try {
  const p = await open(); await hands(p); say(await go(p, () => { const g = game().stage.renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'a card without a name' }))
  await go(p, () => hand.until(() => game().time > 0.3, 'start')); await shot(p, '01-start'); await go(p, () => hand.heat(false, 640)); await shot(p, '02-half-red'); await go(p, () => hand.heat()); await shot(p, '03-red')
  await go(p, async () => { hand.key('Enter'); await hand.until(() => game().place === 'tub' && game().wet > 0.4, 'tub') }); await shot(p, '04-water'); await go(p, () => hand.until(() => game().place === 'stake' && game().go >= 1, 'stake')); await shot(p, '05-stake')
  await go(p, () => hand.course(3)); await go(p, async () => { hand.key(' ', false); const n = game().tally.blows; await hand.until(() => game().tally.blows > n + 4 && game().swing > 0.03 && game().swing < 0.06, 'a falling hammer') }); await shot(p, '06-raise-blow'); await go(p, async () => { dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true })); await hand.until(() => game().swing < 0, 'rest'); await hand.ring(); hand.key('ArrowUp'); hand.key('ArrowUp'); await hand.ring(); hand.key('ArrowUp'); hand.key('ArrowUp'); await hand.ring() }); say(await state(p)); await shot(p, '07-one-round'); await shot(p, '07-phone', PHONE)
  await go(p, async () => { hand.key('Enter'); await hand.heat(); await hand.water(); await hand.course(6) }); say(await state(p)); await shot(p, '08-raised'); await tongues(p, '08')
  await go(p, async () => { hand.key('Enter'); await hand.heat(); await hand.water(); hand.key('n'); await hand.course(5) }); await shot(p, '09-half-smooth'); await go(p, async () => { for (let i = 0; i < 3; i++) { await hand.ring(); hand.key('ArrowUp'); hand.key('ArrowUp') } }); say(await state(p)); await shot(p, '10-smooth')
  await go(p, async () => { hand.key('n'); await hand.until(() => game().step === 'trim' && game().go >= 1, 'table') }); await shot(p, '11-line'); await go(p, async () => { hand.key(' '); await hand.until(() => game().cutting > 0.5, 'shears') }); await shot(p, '12-cut'); await go(p, async () => { await hand.until(() => game().cutting < 0, 'the end of the cut'); hand.key('n'); await hand.until(() => game().step === 'clean' && game().go >= 1, 'clean') }); say(await state(p)); await shot(p, '13-black')
  const rubs = (full) => go(p, async (full) => { const g = game(); for (let k = 0; k < 30 && g.view().far < full; k++) { const w = Math.min(75, 6 + (k % 8) * 10); for (let i = 0; i < 60 && Math.abs(g.s - w) > 3.4; i++) hand.key(g.s < w ? 'ArrowUp' : 'ArrowDown'); const from = g.a; hand.key(' ', false); await hand.until(() => g.a - from > 6.4, 'once round'); dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true })) } }, full); await rubs(0.4); await shot(p, '14-half-clean'); await rubs(0.97); say(await state(p))
  await go(p, async () => { hand.key('n'); await hand.until(() => game().step === 'show' && game().poured >= 1, 'water in the bowl'); const t = game().time; await hand.until(() => game().time > t + 1.5, 'calm water') }); await shot(p, '15-bowl'); await shot(p, '15-phone', PHONE); await tongues(p, '15'); await card(p, 'card-raise')
  const end = await go(p, () => ({ found: rules.judge(game().b, game().sheet.form), tight: rules.holds(game().b), tally: game().tally, text: document.querySelector('.gk-end')?.textContent, kept: localStorage.getItem('metal.games.v1') })); say(JSON.stringify(end)); if (end.found.length || !end.tight || !end.text || !/raise/.test(end.kept ?? '')) { bad++; say('the end is not as it should be') }
  // brass, struck on one side, never softened again until it cracks, cut too high and hardly cleaned
  await go(p, async () => { game().again('brass'); await hand.heat(); await hand.water(); const g = game(); for (let k = 0; k < 16 && !(g.b.cracks.length > 1 && g.view().far > 0.8); k++) { await hand.course(6); for (let i = 0; i < 3; i++) { hand.key('ArrowDown'); hand.key('ArrowDown'); await hand.ring(0.3) } if (k % 3 === 2 && g.view().far < 0.8) { hand.key('Enter'); await hand.heat(); await hand.water() } } }); say(await state(p)); await shot(p, '16-cracked')
  await go(p, async () => { hand.key('n'); await hand.course(6); hand.key('n'); await hand.until(() => game().step === 'planish' || (game().step === 'trim' && game().go >= 1), 'table') }); if (await go(p, () => game().step === 'planish')) await go(p, async () => { await hand.course(8); hand.key('n'); await hand.until(() => game().step === 'trim' && game().go >= 1, 'table') }); await go(p, async () => { for (let i = 0; i < 6; i++) hand.key('ArrowUp'); hand.key(' '); await hand.until(() => game().cutting < 0 && game().b.cutAt > 0, 'cut'); hand.key('n'); await hand.until(() => game().step === 'clean' && game().go >= 1, 'clean') }); await rubs(0.74); await go(p, async () => { hand.key('n'); await hand.until(() => game().step === 'show' && game().poured >= 1, 'water') }); await shot(p, '17-bad-bowl'); say(await go(p, () => document.querySelector('.gk-end')?.textContent))
  // a pointer instead of keys, and with little motion
  await p.close(); const q = await open('still'); await hands(q); const box = await (await q.$('.gm-canvas')).boundingBox(); await q.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.5); await q.mouse.down(); await go(q, async () => { for (let i = 0; i < 3; i++) await hand.frame() }); const blown = await go(q, () => game().blowing); await q.mouse.up(); await go(q, async () => { rules.cool(game().b); hand.key('Enter'); await hand.until(() => game().place === 'stake', 'stake') })
  const at = await go(q, () => { const g = game(), k = g.sheet.at(g.b, 50, g.a + 0.5).p.applyMatrix4(g.work.matrixWorld).project(g.stage.camera), r = g.stage.canvas.getBoundingClientRect(); return [r.left + ((k.x + 1) / 2) * r.width, r.top + ((1 - k.y) / 2) * r.height] }); await q.mouse.click(...at); await go(q, async () => { await hand.until(() => game().swing < 0 && game().tally.blows > 0, 'one blow') }); const s = await go(q, () => ({ s: Math.round(game().s), blows: game().tally.blows, still: document.querySelector('.gm').hasAttribute('data-still') })); say(`with the pointer: ${JSON.stringify({ blown, ...s })}`); if (!blown || s.blows !== 1 || Math.abs(s.s - 50) > 4 || !s.still) { bad++; say('the pointer or the quiet way does not work') } await shot(q, '18-still')
  // on a phone: read in the order in which it is seen; a real Tab and a real Space on the button; a finger on the sheet; the pause
  await q.close(); const f = await open('touch'); await hands(f); await go(f, async () => { rules.cool(game().b); hand.key('Enter'); await hand.until(() => game().place === 'stake' && game().go >= 1, 'stake') }); await wait(500); const order = await go(f, () => { const l = [...document.querySelector('.gm-bench__in').children].map((e) => e.getBoundingClientRect().top); return l.every((y, i) => !i || y >= l[i - 1]) })
  await go(f, () => document.activeElement?.blur()); let held = false; for (let i = 0; i < 12 && !held; i++) { await f.keyboard.press('Tab'); held = await go(f, () => !!document.activeElement?.matches('.gr-hold')) } const n0 = await go(f, () => game().tally.blows); await f.keyboard.down('Space'); await go(f, (n) => hand.until(() => game().tally.blows > n, 'a blow by the key'), n0); await f.keyboard.up('Space'); await go(f, () => hand.until(() => game().swing < 0, 'rest'))
  const spot = await go(f, () => { const g = game(), k = g.sheet.at(g.b, 50, g.a + 0.5).p.applyMatrix4(g.work.matrixWorld).project(g.stage.camera), r = g.stage.canvas.getBoundingClientRect(); return [r.left + ((k.x + 1) / 2) * r.width, r.top + ((1 - k.y) / 2) * r.height] }), n1 = await go(f, () => game().tally.blows); await f.touchscreen.tap(...spot); await go(f, (n) => hand.until(() => game().tally.blows > n && game().swing < 0, 'a blow by the finger'), n1)
  await f.keyboard.press('Tab'); await go(f, () => [...document.querySelectorAll('.gm-foot button')].pop().click()); await wait(300); const pause = await go(f, () => document.querySelector('.gm-rest')?.textContent ?? ''); await f.screenshot({ path: path.join(out, '19-pause.jpg'), type: 'jpeg', quality: 90 }); say(`on a phone: ${JSON.stringify({ order, key: held, touch: true, pause })}`); if (!order || !held || !/bowl waits/.test(pause)) { bad++; say('the order, the keys or the pause are not right') }
} catch (e) { bad++; say(String(e.stack ?? e).slice(0, 1200)) }
if (faults.length) bad++; say(bad ? 'NOT GOOD' : 'played from the first step to the last, no fault'); if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\`\`\`\n${log.join('\n')}\n\`\`\`\n`); fs.writeFileSync(path.join(out, 'log.txt'), log.join('\n')); fs.rmSync(site, { recursive: true }); await b.close(); server.close(); process.exitCode = bad ? 1 : 0

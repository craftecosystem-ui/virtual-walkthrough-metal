/**
 * The bowl of threads by itself, without the museum: bundled here, played from the first thread to the rice, once well and once badly, and drawn on the way. The game is put into the frame of a station by hand, as it has no station of its own yet.
 *   node scripts/look/thread.mjs <out> [quality: low | medium | high]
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
import './src/metal/games/games.css'
import { useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { set } from './src/metal/engine/state'
import * as rules from './src/metal/games/thread/rules'
import Thread from './src/metal/games/thread/Thread'
import { running } from './src/metal/games/thread/scene'
import { bcp47, speakIn, useT } from './src/metal/i18n'
import { dirOf } from './src/metal/i18n/core'
set({ tier: '${tier}' } as never)
Object.assign(window, { game: running, rules, ended: 0, speak: async (l) => { await speakIn(l); document.documentElement.lang = bcp47(l); document.documentElement.dir = dirOf(l) } })
function Frame() { const w = useT().station('game-thread'), d = useRef<HTMLDialogElement>(null); useEffect(() => { d.current?.showModal() }, []); return <dialog ref={d} data-ui data-station className="st-station st-station--over"><header className="ui-info__head st-station__head"><div className="ui-kicker">The Fire</div><h2 className="ui-info__title">{w.name}</h2><p>{w.line}</p></header><div className="st-station__in"><Thread onDone={() => { (window as never as { ended: number }).ended++ }} /></div></dialog> }
createRoot(document.getElementById('root')!).render(<div className="st"><Frame /></div>)` }, bundle: true, format: 'esm', splitting: true, outdir: site, entryNames: 'page', jsx: 'automatic', target: 'es2022', loader: { '.woff2': 'file', '.woff': 'file', '.svg': 'file', '.jpg': 'file', '.webp': 'file' }, define: { 'process.env.NODE_ENV': '"production"', 'process.env': '{}' }, external: ['/fonts/*'], logLevel: 'warning' })
fs.writeFileSync(path.join(site, 'index.html'), '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="page.css"><div id="root"></div><script type="module" src="page.js"></script></html>')
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.woff2': 'font/woff2' }, server = http.createServer((q, r) => { const u = decodeURIComponent(new URL(q.url, 'http://x').pathname), f = [path.join(site, u === '/' ? 'index.html' : u), path.join('public', u)].find((k) => fs.existsSync(k) && fs.statSync(k).isFile()); if (!f) { r.writeHead(404); return r.end() } r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r) }); await new Promise((f) => server.listen(4200, f))

const b = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 900000, args: ['--mute-audio', '--no-sandbox', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', `--use-angle=${mac ? 'metal' : 'swiftshader'}`] })
const log = [], say = (s) => { log.push(s); console.log(s) }, faults = [], start = Date.now(), SMALL = { width: 900, height: 560, deviceScaleFactor: 1 }, LARGE = { width: 1440, height: 900, deviceScaleFactor: 1 }, PHONE = { width: 390, height: 844, deviceScaleFactor: 2 }
const open = async (query = '') => {
  const p = await b.newPage(); p.on('console', (m) => { if (['error', 'warn'].includes(m.type()) && !/Failed to load|GPU stall|GroupMarker/.test(m.text())) { faults.push(m.text().slice(0, 1500)); say(`page: ${m.text().slice(0, 1500)}`) } }); p.on('pageerror', (e) => { faults.push(String(e)); say(`page: ${String(e.stack ?? e).slice(0, 900)}`) })
  await p.setViewport(SMALL); if (query === 'still') await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); await p.goto('http://localhost:4200/', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.game?.()?.stage?.ready, { timeout: 120000 })
  // this machine draws slowly: between the pictures the game runs without being drawn
  await p.evaluate(() => { const s = game().stage; window.real = s.paint; s.paint = () => {} }); return p
}
/** A picture of this very moment: time stands still while the page is made large. */
const shot = async (p, name, size = LARGE) => {
  await p.evaluate(() => { const s = game().stage; s.paused = true }); await p.setViewport(size); await wait(400)
  await p.evaluate(() => { const s = game().stage; s.paint = window.real; s.scale = 1; s.top = Math.min(devicePixelRatio, 1.75); s.renderer.setPixelRatio(s.top); s.fit(); game().look(true); s.paint(); s.paint() }); await wait(500); await p.screenshot({ path: path.join(out, `${name}.jpg`), type: 'jpeg', quality: 90 })
  await p.setViewport(SMALL); await wait(200); await p.evaluate(() => { const s = game().stage; s.paint = () => {}; s.pause(false) }); say(`${name} at ${Math.round((Date.now() - start) / 1000)} s`)
}
/** The same moment in other languages: the words have to fit, and the frame has to turn round for Urdu. */
const tongues = async (p, name, list = ['hi', 'ur', 'en']) => { for (const l of list) { await p.evaluate(async (l) => { game().stage.paused = true; await speak(l) }, l); await wait(700); await p.evaluate(async () => { await document.fonts.ready }); if (l !== 'en') { await shot(p, `${name}-${l}`); await shot(p, `${name}-${l}-phone`, PHONE) } } }
/** Keys, as a visitor presses them; `until` is looked at after every frame. */
const key = (p, k, up = true) => p.evaluate((k, up) => { dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); if (up) dispatchEvent(new KeyboardEvent('keyup', { key: k, bubbles: true })) }, k, up)
const free = (p, k = ' ') => p.evaluate((k) => dispatchEvent(new KeyboardEvent('keyup', { key: k, bubbles: true })), k)
const till = (p, what, max = 90) => p.evaluate(async (what, max) => { const g = game(), f = new Function('g', 'rules', `return ${what}`), t = performance.now(); g.stage.paused = false; g.stage.invalidate(); while (!f(g, rules)) { if (performance.now() - t > max * 1000) throw new Error(`never: ${what}`); await new Promise(requestAnimationFrame) } g.stage.paused = true; return Math.round((performance.now() - t) / 100) / 10 }, what, max)
const some = (p, n) => p.evaluate(async (n) => { game().stage.paused = false; game().stage.invalidate(); for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame) }, n)
const next = async (p) => { await key(p, 'n'); await till(p, 'g.go >= 1 && !g.next1') }
/** Works over the whole skin: the hand goes up slowly while the core turns. */
const over = (p, top, time) => p.evaluate(async (top, time) => { const g = game(), t = performance.now(); g.stage.paused = false; g.s = 3; g.hold(true); while (performance.now() - t < time * 1000) { g.s = 3 + (rules.LONG - 3) * top * Math.min(1, (performance.now() - t) / time / 1000); g.stage.invalidate(); await new Promise(requestAnimationFrame) } g.hold(false); return g.view().far }, top, time)
const band = (p, tool, s, time) => p.evaluate(async (tool, s, time) => { const g = game(); g.stage.paused = false; g.take(tool); g.spin(true); g.s = s; g.hold(true); const t = performance.now(); while (performance.now() - t < time * 1000) await new Promise(requestAnimationFrame); g.hold(false) }, tool, s, time)

/** The button that is held, by keys alone: Tab until it has the focus, then a real Space held down, then let go. */
const tabbed = async (p) => {
  await p.bringToFront(); await p.evaluate(() => { game().stage.paused = false }); let n = 0, on = false; while (n++ < 60 && !on) { await p.keyboard.press('Tab'); on = await p.evaluate(() => !!document.activeElement?.matches('.gk-blow')) }
  if (!on) { bad++; return say('Tab does not reach the button that is held') } const held = () => p.evaluate(() => [game().blowing, game().stage.paused]); await p.keyboard.down('Space'); await some(p, 12); const down = await held(); await p.keyboard.up('Space'); await some(p, 2); const up = await held(); await wait(1900); await some(p, 2); const later = await held(); await p.evaluate(() => { game().stage.paused = true })
  say(`the held button after ${n - 1} Tabs: Space down ${down[0] ? 'works' : 'DOES NOTHING (games/ui.tsx keeps the key to itself)'}, let go ${up[0] ? 'goes on for a moment as after a click' : 'stops'}, later ${later[0] ? 'STILL GOES' : 'stops'}`); if (later[0]) bad++
}

let bad = 0
try {
  const p = await open(); await some(p, 4); await shot(p, '01-start'); await shot(p, '01-start-phone', PHONE)
  await key(p, ' ', false); say(`half the wall in ${await till(p, 'g.wax.strokes[0].pts.at(-1)[1] > 27')} s`); await shot(p, '02-winding'); say(`the rest in ${await till(p, '!g.laying')} s`); await free(p); await some(p, 5); say(JSON.stringify(await p.evaluate(() => rules.gaps(game().wax.h)))); await shot(p, '03-wound')
  await next(p); await band(p, 'rope', 9, 4.4); await band(p, 'wave', 21, 4.4); await band(p, 'bead', 31, 4.4); await band(p, 'coil', 42, 4.6); await some(p, 5); await shot(p, '04-pattern'); await tongues(p, '04-pattern')
  // by hand, with the pointer
  { const at = await p.evaluate(() => { game().spin(false); const r = game().stage.canvas.getBoundingClientRect(); return [r.left + (r.width - game().stage.inset.x) / 2, r.top + r.height * 0.5] }); await p.evaluate(() => { game().stage.paused = false; game().take('thread') }); await p.mouse.move(at[0] - 60, at[1] - 60); await p.mouse.down(); for (let i = 0; i <= 24; i++) await p.mouse.move(at[0] - 60 + i * 5, at[1] - 60 + 14 * Math.sin(i / 2)); await some(p, 2); await p.evaluate(() => { game().stage.paused = true }); await shot(p, '05-by-hand'); await p.mouse.up(); const n = await p.evaluate(() => { const g = game(), n = g.wax.strokes.length; g.undo(); return [n, g.wax.strokes.length] }); say(`strokes ${n}`); if (n[0] !== 6 || n[1] !== 5) { bad++; say('the pointer lays no thread, or it does not come off') } }
  await next(p); await over(p, 0.45, 5); await p.evaluate(() => { game().stage.paused = true }); await shot(p, '06-coat'); say(`covered ${await over(p, 1, 11)}`); await shot(p, '07-coated')
  await key(p, 'n'); await till(p, 'g.go > .7'); await shot(p, '08-wrapped'); await till(p, 'g.step === "fire" && g.go >= 1'); await some(p, 20); await shot(p, '09-fire-low'); await tabbed(p); await key(p, 'f'); await till(p, 'g.shakeAt > .45'); await shot(p, '10-shaken'); await key(p, ' ', false); await till(p, 'g.kiln.t > 700'); await shot(p, '11-fire-high'); await shot(p, '11-fire-high-phone', PHONE); say(`the metal runs after ${await till(p, 'g.kiln.m > 1000')} s more`); await free(p); await key(p, 'Enter'); await till(p, 'g.turnAt > .75'); await shot(p, '12-turned-over'); await till(p, 'g.enough')
  await next(p); await shot(p, '13-mould'); await over(p, 0.5, 7); await p.evaluate(() => { game().stage.paused = true }); await shot(p, '14-breaking'); for (let i = 0; i < 6 && !(await p.evaluate(() => game().enough)); i++) say(`broken off ${await over(p, 1, 14)}`); await till(p, 'g.chips.alive < 1 && g.tap < 0'); await next(p); await shot(p, '15-as-cast'); say(`bright ${await over(p, 0.5, 6)}`); await shot(p, '16-half-bright'); say(`bright ${await over(p, 1, 13)}`); await shot(p, '17-bright')
  await key(p, 'n'); await till(p, 'g.step === "fill" && g.go > .45'); await shot(p, '18-turns-up'); await till(p, 'g.poured > .55'); await shot(p, '19-rice'); await till(p, 'g.poured >= 1.6'); await some(p, 5); await shot(p, '20-end'); await shot(p, '20-end-phone', PHONE); await tongues(p, '20-end')
  const end = await p.evaluate(() => ({ full: game().full, card: document.querySelector('.gk-end')?.textContent, kept: localStorage.getItem('metal.games.v1'), ended })); say(JSON.stringify(end)); if (end.full < 0.98 || !end.card || end.ended !== 1) { bad++; say('the end is not as it should be') }
  // the same bowl made badly: gaps in the wall, half the fine clay, the metal turned while it is still thick
  await p.evaluate(() => game().again()); await till(p, 'g.go >= 1'); await p.evaluate(async () => { const g = game(); g.stage.paused = false; g.s = 3; g.hold(true); const t = performance.now(); while (g.laying && performance.now() - t < 60000) { const n = g.wax.strokes[0].pts.at(-1)[1]; g.s = (n > 20 && n < 25) || (n > 42 && n < 47) ? n + 6 : n; await new Promise(requestAnimationFrame) } g.hold(false) }); await some(p, 5); await shot(p, '21-gaps'); say(JSON.stringify(await p.evaluate(() => rules.gaps(game().wax.h))))
  await next(p); await next(p); await over(p, 0.8, 9); await p.evaluate(() => { const g = game(); for (let i = 0; i < g.coat.length * 0.86; i++) g.coat[i] = 1; g.cover = rules.done(g.coat); g.feed(); g.tell() }); await next(p); await till(p, 'g.step === "fire" && g.go >= 1'); await key(p, ' ', false); await till(p, 'g.kiln.m > 925'); await free(p); await key(p, 'Enter'); await till(p, 'g.enough'); await next(p); await p.evaluate(() => { const g = game(); g.clay.fill(0); g.cover = 0; g.feed(); g.tell() }); await next(p); await over(p, 1, 9); await key(p, 'n'); await till(p, 'g.poured > 1.2'); await shot(p, '22-badly'); say(await p.evaluate(() => document.querySelector('.gk-end')?.textContent))
  // with little motion
  { const r = await p.evaluate(() => [game().rot, rules.lost(game().wax.h, game().metal), document.querySelector('.gk-end')?.textContent]); await key(p, 'ArrowRight'); await key(p, 'ArrowRight'); const t = await p.evaluate(() => game().rot); say(`lost ${r[1]}`); if (Math.abs(t - r[0]) < 0.25) { bad++; say('the keys do not turn the bowl') } if (r[1] > 0.01 && /Each thread lies/.test(r[2])) { bad++; say('the card says what is not so') } }
  await p.close(); const q = await open('still'); await key(q, ' ', false); await some(q, 90); await free(q); const s = await q.evaluate(() => ({ laid: game().wax.strokes[0]?.pts.length, still: document.querySelector('.gm').hasAttribute('data-still') })); say(`quietly: ${JSON.stringify(s)}`); if (!s.still || !(s.laid > 20)) { bad++; say('the quiet way does not work') } await shot(q, '23-still')
} catch (e) { bad++; say(String(e.stack ?? e).slice(0, 1200)) }
if (faults.length) bad++; say(bad ? 'NOT GOOD' : 'played from the first step to the last, no fault'); if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\`\`\`\n${log.join('\n')}\n\`\`\`\n`); fs.writeFileSync(path.join(out, 'log.txt'), log.join('\n')); fs.rmSync(site, { recursive: true }); await b.close(); server.close(); process.exitCode = bad ? 1 : 0

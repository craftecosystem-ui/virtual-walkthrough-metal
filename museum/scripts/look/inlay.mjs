/**
 * The black lid by itself, without the museum: bundled here, played from the first stroke to the shut box, once well and once badly, and drawn on the way. The game is put into the frame of a station by hand, as it has no station of its own yet.
 *   node scripts/look/inlay.mjs <out> [quality: low | medium | high]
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
import * as rules from './src/metal/games/inlay/rules'
import Inlay from './src/metal/games/inlay/Inlay'
import { running } from './src/metal/games/inlay/scene'
import { bcp47, speakIn, useT } from './src/metal/i18n'
import { dirOf } from './src/metal/i18n/core'
set({ tier: '${tier}' } as never)
Object.assign(window, { game: running, rules, ended: 0, speak: async (l) => { await speakIn(l); document.documentElement.lang = bcp47(l); document.documentElement.dir = dirOf(l) } })
function Frame() { const w = useT().station('game-inlay'), d = useRef<HTMLDialogElement>(null); useEffect(() => { d.current?.showModal() }, []); return <dialog ref={d} data-ui data-station className="st-station st-station--over"><header className="ui-info__head st-station__head"><div className="ui-kicker">The Fire</div><h2 className="ui-info__title">{w.name}</h2><p>{w.line}</p></header><div className="st-station__in"><Inlay onDone={() => { (window as never as { ended: number }).ended++ }} /></div></dialog> }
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
  await p.evaluate(() => { const s = game().stage; s.paint = window.real; s.scale = 1; s.top = Math.min(devicePixelRatio, 1.75); s.renderer.setPixelRatio(s.top); s.fit(); game().view_(true); s.paint(); s.paint() }); await wait(500); await p.screenshot({ path: path.join(out, `${name}.jpg`), type: 'jpeg', quality: 90 })
  await p.setViewport(SMALL); await wait(200); await p.evaluate(() => { const s = game().stage; s.paint = () => {}; s.pause(false) }); say(`${name} at ${Math.round((Date.now() - start) / 1000)} s`)
}
/** The same moment in other languages: the words have to fit, and the frame has to turn round for Urdu. */
const tongues = async (p, name, list = ['hi', 'ur', 'en']) => { for (const l of list) { await p.evaluate(async (l) => { game().stage.paused = true; await speak(l) }, l); await wait(700); await p.evaluate(async () => { await document.fonts.ready }); if (l !== 'en') { await shot(p, `${name}-${l}`); await shot(p, `${name}-${l}-phone`, PHONE) } } }
/** Keys, as a visitor presses them; `until` is looked at after every frame. */
const key = (p, k, up = true) => p.evaluate((k, up) => { dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); if (up) dispatchEvent(new KeyboardEvent('keyup', { key: k, bubbles: true })) }, k, up)
const free = (p, k = ' ') => p.evaluate((k) => dispatchEvent(new KeyboardEvent('keyup', { key: k, bubbles: true })), k)
const till = (p, what, max = 90) => p.evaluate(async (what, max) => { const g = game(), f = new Function('g', 'rules', `return ${what}`), t = performance.now(); g.stage.paused = false; g.stage.invalidate(); while (!f(g, rules)) { if (performance.now() - t > max * 1000) throw new Error(`never: ${what}`); await new Promise(requestAnimationFrame) } g.stage.paused = true; return Math.round((performance.now() - t) / 100) / 10 }, what, max)
const some = (p, n) => p.evaluate(async (n) => { game().stage.paused = false; game().stage.invalidate(); for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame) }, n)
const next = async (p) => { await key(p, 'n'); await till(p, 'g.go >= 1 && !g.then') }
/** Holds Space: the hand goes on by itself, until something is so. */
const work = async (p, what) => { await key(p, ' ', false); const t = await till(p, what); await free(p); return t }

/** The button that is held, by keys alone: Tab until it has the focus, then a real Space held down, then let go. */
const tabbed = async (p) => {
  await p.bringToFront(); await p.evaluate(() => { game().stage.paused = false }); let n = 0, on = false; while (n++ < 60 && !on) { await p.keyboard.press('Tab'); on = await p.evaluate(() => !!document.activeElement?.matches('.gk-blow')) }
  if (!on) { bad++; return say('Tab does not reach the button that is held') } const held = () => p.evaluate(() => [game().holding, game().stage.paused]); await p.keyboard.down('Space'); await some(p, 12); const down = await held(); await p.keyboard.up('Space'); await some(p, 2); const up = await held(); await wait(1900); await some(p, 2); const later = await held(); await p.evaluate(() => { game().stage.paused = true })
  say(`the held button after ${n - 1} Tabs: Space down ${down[0] ? 'works' : 'DOES NOTHING (games/ui.tsx keeps the key to itself)'}, let go ${up[0] ? 'goes on for a moment as after a click' : 'stops'}, later ${later[0] ? 'STILL GOES' : 'stops'}`); if (later[0]) bad++
}

let bad = 0
try {
  const p = await open(); await some(p, 4); await shot(p, '01-start'); await shot(p, '01-start-phone', PHONE)
  await work(p, 'g.far > .4'); await shot(p, '02-half-dark'); say(`dark in ${await work(p, 'g.far > .97')} s more`); await next(p); await shot(p, '03-drawn')
  await key(p, ' ', false); await till(p, 'g.l > 1'); await shot(p, '04-cutting'); await free(p); await tongues(p, '04-cutting')
  // by hand, with the pointer: along a line that is not cut yet
  { const at = await p.evaluate(() => { const g = game(), s = g.stage, r = s.canvas.getBoundingClientRect(); g.stage.paused = false; g.lid.updateMatrixWorld(); s.camera.updateMatrixWorld(); window.deep = g.cut[4].depth.slice(); return Array.from({ length: 30 }, (_, i) => { const q = g.spot(rules.LINES[4].x[i * 2], rules.LINES[4].y[i * 2]).applyMatrix4(g.lid.matrixWorld).project(s.camera); return [r.left + (q.x + 1) / 2 * r.width, r.top + (1 - q.y) / 2 * r.height] }) }); await p.mouse.move(...at[0]); await p.mouse.down(); for (const q of at) { await p.mouse.move(...q); await some(p, 3) } await p.mouse.up(); const d = await p.evaluate(() => { const c = game().cut[4].depth; let n = 0; for (let i = 0; i < 58; i++) if (c[i] > window.deep[i] + 0.02) n++; return n }); say(`deeper by hand at ${d} of 58 places`); if (d < 30) { bad++; say('the pointer cuts nothing') } }
  say(`the rest in ${await work(p, '!g.holding')} s`); await shot(p, '05-cut'); say(`said ${await p.evaluate(() => game().view().said)}`)
  await next(p); await key(p, ' ', false); await till(p, 'g.l > 3'); await shot(p, '06-laying'); await till(p, '!g.holding'); await free(p); await shot(p, '07-laid'); await next(p); await key(p, ' ', false); await till(p, 'g.l > 6'); await shot(p, '08-tapping'); await till(p, '!g.holding'); await free(p); const up = await p.evaluate(() => game().lifted); say(`sprung ${up}`); await shot(p, '09-in')
  await next(p); await work(p, 'g.far > .45'); await shot(p, '10-filing'); await work(p, 'g.far > .985'); await next(p); await shot(p, '11-white'); await key(p, ' ', false); await till(p, 'g.sweep > 330'); await shot(p, '12-paste'); await free(p); await work(p, 'g.far > .985 && g.sweep > 830'); await key(p, 'n'); await till(p, 'g.go > .5'); await shot(p, '13-washing'); await till(p, 'g.step === "oil" && g.go >= 1'); await shot(p, '14-black'); await work(p, 'g.far > .5'); await shot(p, '15-oil'); await work(p, 'g.far > .985')
  await key(p, 'n'); await till(p, 'g.step === "shut" && g.go > .5'); await shot(p, '16-shutting'); await till(p, 'g.go >= 1'); await till(p, 'g.rot > .35'); await shot(p, '17-end'); await shot(p, '17-end-phone', PHONE); await tongues(p, '17-end'); await till(p, 'g.rot > 2.2'); await shot(p, '18-turned'); for (const [n, a] of [['a', 2.6], ['b', 3], ['c', 3.5]]) { await till(p, `g.rot > ${a}`); await shot(p, `18-turned-${n}`) }
  const end = await p.evaluate(() => ({ ...game().result, card: document.querySelector('.gk-end')?.textContent, kept: localStorage.getItem('metal.games.v1'), ended })); say(JSON.stringify(end)); if (end.marks < 97 || !end.card || end.ended !== 1) { bad++; say('the end is not as it should be') }
  // the same lid cut in haste
  await p.evaluate(() => game().again()); await till(p, 'g.go >= 1'); await work(p, 'g.far > .97'); await next(p); await key(p, '3'); await work(p, '!g.holding'); await shot(p, '19-shallow'); await next(p); await work(p, '!g.holding'); await next(p); await key(p, '2'); await key(p, ' ', false); await till(p, '!g.holding'); await free(p); const lifts = await p.evaluate(() => game().lifted); say(`sprung ${lifts}`); await shot(p, '20-lifts'); await shot(p, '20-lifts-phone', PHONE); if (lifts < 50) { bad++; say('nothing springs up') }
  // half of it is put right, the rest is torn off by the file
  await key(p, 't'); say(`back to ${await p.evaluate(() => game().step)}`); await shot(p, '21-taken-out'); await key(p, ' ', false); await till(p, 'g.l > 5'); await free(p); await next(p); await work(p, '!g.holding'); await next(p); await key(p, '2'); await work(p, '!g.holding'); say(`still sprung ${await p.evaluate(() => game().lifted)}`); await next(p); await work(p, 'g.far > .5'); await shot(p, '22-torn'); await work(p, 'g.far > .97'); await next(p); await work(p, 'g.far > .985 && g.sweep > 830'); await next(p); await work(p, 'g.far > .97'); await key(p, 'n'); await till(p, 'g.step === "shut" && g.rot > .35'); await shot(p, '23-badly'); const poor = await p.evaluate(() => ({ ...game().result, card: document.querySelector('.gk-end')?.textContent })); say(JSON.stringify(poor)); if (poor.marks >= 90 || !poor.found.includes('line.broken')) { bad++; say('the hasty lid is too good') }
  // with little motion
  { const r = await p.evaluate(() => game().rot); await key(p, 'ArrowRight'); await key(p, 'ArrowRight'); const t = await p.evaluate(() => game().rot); if (t - r < 0.3) { bad++; say('the keys do not turn the box') } } await p.close(); const q = await open('still'); await work(q, 'g.far > .2'); const s = await q.evaluate(() => ({ far: game().far, still: document.querySelector('.gm').hasAttribute('data-still') })); say(`quietly: ${JSON.stringify(s)}`); if (!s.still) { bad++; say('the quiet way does not work') } await shot(q, '24-still'); await tabbed(q)
} catch (e) { bad++; say(String(e.stack ?? e).slice(0, 1200)) }
if (faults.length) bad++; say(bad ? 'NOT GOOD' : 'played from the first step to the last, no fault'); if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\`\`\`\n${log.join('\n')}\n\`\`\`\n`); fs.writeFileSync(path.join(out, 'log.txt'), log.join('\n')); fs.rmSync(site, { recursive: true }); await b.close(); server.close(); process.exitCode = bad ? 1 : 0

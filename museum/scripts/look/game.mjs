/**
 * One game by itself, without the museum: its own page is bundled here, played from the first step to the last with the keys a visitor has, and drawn on the way.
 *   node scripts/look/game.mjs <out> [quality: low | medium | high]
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
import { StationPanel } from './src/metal/ui/StationPanel'
import { set } from './src/metal/engine/state'
import * as rules from './src/metal/games/strike/rules'
import { bcp47, speakIn } from './src/metal/i18n'
import { dirOf } from './src/metal/i18n/core'
import { running } from './src/metal/games/strike/scene'
set({ tier: '${tier}' } as never)
Object.assign(window, { game: running, rules, speak: async (l) => { await speakIn(l); document.documentElement.lang = bcp47(l); document.documentElement.dir = dirOf(l) } })
createRoot(document.getElementById('root')!).render(<div className="st"><StationPanel id="game-strike" /></div>)` }, bundle: true, format: 'esm', splitting: true, outdir: site, entryNames: 'page', jsx: 'automatic', target: 'es2022', loader: { '.woff2': 'file', '.woff': 'file', '.svg': 'file', '.jpg': 'file', '.webp': 'file' }, define: { 'process.env.NODE_ENV': '"production"', 'process.env': '{}' }, external: ['/fonts/*'], logLevel: 'warning',
  // a game opens with its room; here every room counts as open
  plugins: [{ name: 'open', setup: (x) => x.onLoad({ filter: /drawn\.json$/ }, (a) => ({ loader: 'json', contents: JSON.stringify({ ...JSON.parse(fs.readFileSync(a.path, 'utf8')), finished: ['fire', 'house', 'voice', 'body', 'lamp'] }) })) }] })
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
/** The same moment in the other languages of the game, on a wide screen and on a phone: the words have to fit their buttons. */
const tongues = async (p, name) => { for (const l of ['hi', 'bn', 'en']) { await p.evaluate(async (l) => { game().stage.paused = true; await speak(l) }, l); await wait(500); await p.evaluate(async () => { await document.fonts.ready }); if (l !== 'en') { await shot(p, `${name}-${l}`); await shot(p, `${name}-${l}-phone`, PHONE) } } }
/** The scene alone, 1280 by 720, for the card on the opening page. */
const card = async (p, name) => {
  const url = await p.evaluate(() => {
    const g = game(), s = g.stage, was = s.inset, c = document.createElement('canvas'); s.paused = true; s.paint = window.real; s.inset = { x: 0, y: 0 }; s.w = c.width = 1280; s.h = c.height = 720; s.renderer.setPixelRatio(2); s.renderer.setSize(1280, 720, false); s.camera.aspect = 16 / 9; s.camera.clearViewOffset(); s.camera.updateProjectionMatrix(); s.resized(); g.look(true); s.paint(); s.paint()
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(s.canvas, 0, 0, 1280, 720); s.paint = () => {}; s.inset = was; s.renderer.setPixelRatio(1); s.fit(); return c.toDataURL('image/webp', 0.86)
  }); fs.writeFileSync(path.join(out, `${name}.webp`), Buffer.from(url.split(',')[1], 'base64')); say(`${name}, ${Math.round((url.length * 3) / 4096)} KB`)
}
/** Plays a step as somebody would, with the keys. Ends when it is finished, or at the blow `until`, just as the hammer lands. */
const play = (p, places, turns, o = {}) => p.evaluate(async ({ places, turns, until, full, low }) => {
  const g = game(), R = rules, far = R.farEnd(g.step), key = (k, up = true) => { dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); if (up) dispatchEvent(new KeyboardEvent('keyup', { key: k, bubbles: true })) }, frame = () => new Promise(requestAnimationFrame), step = g.step; let blows = 0, blowing = false
  g.stage.paused = false; g.stage.invalidate()
  for (let n = 0; n < 20000; n++) {
    await frame(); if (g.go < 1 || g.swing >= 0) continue; const heat = R.heatAt(g.iron.q, g.place === 'fire' ? 26 : g.mm, far)
    if (g.place === 'fire') { if (heat > 1185) { key('Enter'); blowing = false } else { const want = R.fireHeat(g.fire) < 1360; if (want !== blowing) { blowing = want; if (want) key(' ', false); else dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true })) } } if (until === 'hot' && heat > 1080) return { heat, blows }; continue }
    if (R.progress(g.iron.q, step) >= full) return { blows, heat, far: R.progress(g.iron.q, step), tally: g.tally }
    if (heat < low) { key('Enter'); continue } if (step === 'punch' && R.canTurnOver(g.iron.q)) { if (until === 'over') return { blows, heat }; key('t'); await new Promise((f) => setTimeout(f, 500)); continue }
    const w = places[Math.floor(blows / (turns ? 2 : 1)) % places.length]; if (turns && g.turned !== (blows % 2 === 1)) key('t'); for (let i = 0; i < 40 && Math.abs(g.mm - w) > 1.6; i++) { const a = g.mm; key('ArrowLeft'); if (Math.abs(g.mm - w) > Math.abs(a - w)) key('ArrowRight'), key('ArrowRight') }
    key(' '); blows++; if (until === blows) { while (!g.hit) await frame(); await frame(); g.stage.paused = true; return { blows, heat } }
  }
  throw new Error(`the step ${step} never ends`)
}, { places, turns, until: o.until ?? null, full: o.full ?? 0.86, low: o.low ?? 900 })
const next = (p) => p.evaluate(async () => { const g = game(); while (g.swing >= 0) await new Promise(requestAnimationFrame); dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true })); return g.step })
const settle = (p) => p.evaluate(async () => { const g = game(); g.stage.paused = false; g.stage.invalidate(); while (g.go < 1) await new Promise(requestAnimationFrame) })
const some = (p, n) => p.evaluate(async (n) => { game().stage.paused = false; game().stage.invalidate(); for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame) }, n)

let bad = 0
try {
  const p = await open(), D = [5, 13, 22, 31, 40, 49, 8, 17, 26], B = [26, 38, 50, 62, 74, 86], F = [6, 18, 30]; say(await p.evaluate(() => { const g = game().stage.renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'a card without a name' }))
  await some(p, 3); await shot(p, '01-fire-low'); say(JSON.stringify(await play(p, D, true, { until: 'hot' }))); await shot(p, '02-fire-hot')
  say(JSON.stringify(await play(p, D, true, { until: 3 }))); await shot(p, '03-draw-blow'); say(JSON.stringify(await play(p, D, true, { full: 0.95 }))); await shot(p, '04-draw-done'); await shot(p, '04-draw-phone', PHONE)
  await next(p); await settle(p); await shot(p, '05-bend-begins'); say(JSON.stringify(await play(p, B, false, { until: 4 }))); await card(p, 'f-games'); await shot(p, '06-bend-blow'); say(JSON.stringify(await play(p, B, false, { full: 0.95 }))); await shot(p, '07-bend-done')
  await next(p); say(JSON.stringify(await play(p, F, false, { until: 3 }))); await shot(p, '08-flatten-blow'); say(JSON.stringify(await play(p, F, false, { full: 0.95 }))); await shot(p, '09-flatten-done')
  await next(p); await settle(p); say(JSON.stringify(await play(p, [18], false, { until: 1, full: 1 }))); await shot(p, '10-punch-first-side'); await tongues(p, '10-punch'); say(JSON.stringify(await play(p, [18], false, { until: 'over', full: 1 }))); await p.evaluate(() => dispatchEvent(new KeyboardEvent('keydown', { key: 't', bubbles: true }))); await some(p, 30); await shot(p, '10-punch-turned-over'); say(JSON.stringify(await play(p, [18], false, { full: 1 }))); await some(p, 8); await shot(p, '11-punch-done')
  await next(p); await settle(p); await shot(p, '12-tub'); await p.evaluate(async () => { const g = game(); while (!g.enough) await new Promise(requestAnimationFrame) }); await next(p); await settle(p); await some(p, 4); await shot(p, '13-wall'); await shot(p, '13-wall-phone', PHONE); await tongues(p, '13-wall')
  const end = await p.evaluate(() => ({ holds: rules.holds(game().iron.q), found: rules.judge(game().iron.q, game().tally), tally: game().tally, card: document.querySelector('.gk-end')?.textContent, stamp: Object.keys(localStorage).join(' ') })); say(JSON.stringify(end)); if (!end.holds || !end.card) { bad++; say('the end is not as it should be') }
  // the same hook made badly: never turned, bent at one place, struck cold, the plate beaten at its very end
  await p.evaluate(() => { game().again(); game().stage.paused = false }); await settle(p); say(JSON.stringify(await play(p, [10, 26, 40], false, { full: 0.73, low: 700 }))); await next(p); await settle(p); say(JSON.stringify(await play(p, [44], false, { full: 0.73, low: 760 }))); await next(p); say(JSON.stringify(await play(p, [5, 5, 24], false, { full: 0.73 }))); await next(p); await settle(p); say(JSON.stringify(await play(p, [11], false, { full: 1 }))); await next(p); await settle(p); await p.evaluate(async () => { const g = game(); while (!g.enough) await new Promise(requestAnimationFrame) }); await next(p); await settle(p); await some(p, 4); await shot(p, '13-wall-badly'); say(await p.evaluate(() => document.querySelector('.gk-end')?.textContent))
  // a pointer instead of keys, and with little motion
  await p.close(); const q = await open('still'); const box = await (await q.$('.gm-canvas')).boundingBox(); await q.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.5); await q.mouse.down(); await some(q, 3); const blown = await q.evaluate(() => game().blowing); await q.mouse.up(); await q.evaluate(() => { game().iron.q.t.fill(1150, 0, 34); game().carry() }); await some(q, 3); const at = await q.evaluate(() => { const g = game(), v = g.spotAt(9).project(g.stage.camera), r = g.stage.canvas.getBoundingClientRect(); return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height] }); await q.mouse.click(...at); await some(q, 14); const s = await q.evaluate(() => ({ mm: Math.round(game().mm), blows: game().tally.blows, still: document.querySelector('.gm').hasAttribute('data-still') })); say(`with the pointer: ${JSON.stringify({ blown, ...s })}`); if (!blown || s.blows !== 1 || !s.still) { bad++; say('the pointer or the quiet way does not work') } await shot(q, '14-still')
} catch (e) { bad++; say(String(e.stack ?? e).slice(0, 1200)) }
if (faults.length) bad++; say(bad ? 'NOT GOOD' : 'played from the first step to the last, no fault'); if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\`\`\`\n${log.join('\n')}\n\`\`\`\n`); fs.writeFileSync(path.join(out, 'log.txt'), log.join('\n')); fs.rmSync(site, { recursive: true }); await b.close(); server.close(); process.exitCode = bad ? 1 : 0

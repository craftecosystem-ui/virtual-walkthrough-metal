/**
 * The game at the drawplate by itself, without the museum: its own page is bundled here, played from the first step to the last with the keys a visitor has, and drawn on the way.
 *   node scripts/look/wire.mjs <out> [quality: low | medium | high]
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
import * as rules from './src/metal/games/wire/rules'
import { bcp47, speakIn } from './src/metal/i18n'
import { dirOf, LANGS } from './src/metal/i18n/core'
import { running } from './src/metal/games/wire/scene'
set({ tier: '${tier}' } as never)
Object.assign(window, { game: running, rules, langs: LANGS.map((l) => l.id), speak: async (l) => { await speakIn(l); document.documentElement.lang = bcp47(l); document.documentElement.dir = dirOf(l) } })
createRoot(document.getElementById('root')!).render(<div className="st"><StationPanel id="game-wire" /></div>)` }, bundle: true, format: 'esm', splitting: true, outdir: site, entryNames: 'page', jsx: 'automatic', target: 'es2022', loader: { '.woff2': 'file', '.woff': 'file', '.svg': 'file', '.jpg': 'file', '.webp': 'file' }, define: { 'process.env.NODE_ENV': '"production"', 'process.env': '{}' }, external: ['/fonts/*'], logLevel: 'warning',
  // a game opens with its room; here every room counts as open
  plugins: [{ name: 'open', setup: (x) => x.onLoad({ filter: /drawn\.json$/ }, (a) => ({ loader: 'json', contents: JSON.stringify({ ...JSON.parse(fs.readFileSync(a.path, 'utf8')), finished: ['fire', 'house', 'voice', 'body', 'lamp'] }) })) }] })
fs.writeFileSync(path.join(site, 'index.html'), '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="page.css"><div id="root"></div><script type="module" src="page.js"></script></html>')
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.woff2': 'font/woff2' }, server = http.createServer((q, r) => { const u = decodeURIComponent(new URL(q.url, 'http://x').pathname), f = [path.join(site, u === '/' ? 'index.html' : u), path.join('public', u)].find((k) => fs.existsSync(k) && fs.statSync(k).isFile()); if (!f) { r.writeHead(404); return r.end() } r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r) }); await new Promise((f) => server.listen(4200, f))

const b = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 900000, args: ['--mute-audio', '--no-sandbox', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', `--use-angle=${mac ? 'metal' : 'swiftshader'}`] })
const rules_ = (l) => 30 + 10 * l.filter((f) => /fine|none|pull\.even|good|tight|flat\.even|full/.test(f)).length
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
/** The same moment in another language, wide and on a phone: the words have to fit, and Urdu runs the other way. */
const tongues = async (p, name, l = ['ur', 'hi']) => { for (const k of [...l, 'en']) { await p.evaluate(async (k) => { game().stage.paused = true; await speak(k) }, k); await wait(700); await p.evaluate(async () => { await document.fonts.ready }); if (k !== 'en') { if (['ur', 'hi', 'bn', 'ta'].includes(k)) await shot(p, `${name}-${k}`); await shot(p, `${name}-${k}-phone`, PHONE) } } }
/** On phones, in every language: is the whole row of holes above the foot of the bench, and are the tools in sight? */
const holes = async (p, when) => {
  const near = [], least = [99, 99, 99]
  await p.evaluate(() => { game().stage.paused = true }); const langs = await p.evaluate(() => langs)
  for (const [w, h] of [[390, 844], [360, 740], [360, 640]]) {
    await p.setViewport({ width: w, height: h, deviceScaleFactor: 1 }); const cut = [], tools = [], share = []
    for (const l of langs) {
      await p.evaluate(async (l) => { await speak(l); await document.fonts.ready }, l); await wait(180)
      const r = await p.evaluate(() => { const foot = document.querySelector('.gm-foot').getBoundingClientRect().top, top = document.querySelector('.gm-bench__in').getBoundingClientRect().top, row = [...document.querySelectorAll('.gw-holes button')].map((b) => b.getBoundingClientRect()), first = row[0].top, all = [...document.querySelectorAll('.gw-do button')].map((b) => b.getBoundingClientRect().bottom); return { n: row.length, cut: Math.max(...row.map((b) => b.bottom)) - foot, high: top - first, tools: Math.max(...all) - first, share: foot && (innerHeight - top) / innerHeight } })
      if (r.n !== 12 || r.cut > 0 || r.high > 0) cut.push(`${l} ${r.cut.toFixed(1)}`); if (r.tools > 0.5) tools.push(`${l} ${r.tools.toFixed(0)}`); share.push(r.share)
      const q = await p.evaluate(() => { const box = (s) => [...document.querySelectorAll(s)].map((b) => b.getBoundingClientRect()), row = box('.gw-holes button'), all = box('.gw-do button'); return { gap: row[0].top - Math.max(...all.map((b) => b.bottom)), size: [row[0].width, row[0].height, Math.min(...all.map((b) => b.height))] } })
      if (q.gap < 6) near.push(`${l} ${w}x${h} ${q.gap.toFixed(0)}`); q.size.forEach((x, i) => { least[i] = h > 700 ? Math.min(least[i], x) : least[i] })
    }
    say(`the row of holes, ${when}, ${w} by ${h}, ${langs.length} languages: cut in ${cut.length ? cut.join(', ') : 'none'}; over the tools in ${tools.length ? tools.join(', ') : 'none'}; the bench takes ${Math.round(Math.min(...share) * 100)} to ${Math.round(Math.max(...share) * 100)} of 100`); if (cut.length || tools.length) { bad++ }
  }
  say(`on the taller phones a hole is at least ${least[0].toFixed(0)} by ${least[1].toFixed(0)}, a tool ${least[2].toFixed(0)} high; less than 6 between tools and holes: ${near.join(', ') || 'nowhere'}`); if (Math.min(...least) < 43.5) { bad++ }
  await p.evaluate(() => speak('en')); await p.setViewport(SMALL); await wait(200); await p.evaluate(() => game().stage.pause(false))
}
/** The leaf small, as it was drawn before and as it is now: two pictures three times enlarged, and how much its points flicker while it turns a little; the measure is the same leaf drawn eight times finer. */
const small = async (p, name) => {
  const r = await p.evaluate(async () => {
    const g = game(), s = g.stage, was = s.inset, cardWas = g.card, turn = g.leaf.rotation.y, wires = [], tubes = []; s.paused = true; g.card = null; s.inset = { x: 0, y: 0 }; s.paint = window.real; g.leaf.traverse((o) => { if (o.material?.customProgramCacheKey?.().startsWith('wire-') && !wires.includes(o.material)) wires.push(o.material); if (o.material?.customProgramCacheKey?.().startsWith('wire-')) tubes.push(o.geometry) }); const turnOver = () => tubes.forEach((q) => { const a = q.index.array; for (let i = 0; i < a.length; i += 3) { const k = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = k } q.index.needsUpdate = true })
    const swap = (t, a, b) => { if (!t.includes(a)) throw new Error(`not in the shader: ${a.slice(0, 60)}`); return t.replace(a, b) }, now = wires.map((m) => [m.onBeforeCompile, m.customProgramCacheKey])
    const before = () => wires.forEach((m, i) => { const [make, key] = now[i]; m.onBeforeCompile = (x) => { make(x); x.vertexShader = swap(x.vertexShader, 'more = .5 *', 'more = 0. *'); let f = x.fragmentShader; f = swap(f, 'smoothstep(.6, 1.5, fwidth', 'smoothstep(.5, 1.9, fwidth'); f = swap(f, 'close = 1. - smoothstep(.05, .2, fwidth(vU.y))', 'close = 1.'); f = swap(f, 'mix(.84, .3', 'mix(1., .3'); f = swap(f, '(1. - close) * (1. - smoothstep(.4', '0. * (1. - smoothstep(.4'); f = swap(f, 'mix(1., .58,', 'mix(1., 1.,'); f = f.replace(/\{ vec3 ax = dFdx.*?\} \/\//, 'material.roughness = min(1., max(material.roughness, .62 * length(fwidth(normal)))); //'); x.fragmentShader = f }; m.customProgramCacheKey = () => `before-${key.call(m)}`; m.needsUpdate = true })
    const after = () => wires.forEach((m, i) => { [m.onBeforeCompile, m.customProgramCacheKey] = now[i]; m.needsUpdate = true })
    const W = 260, H = 300, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = W; c.height = H; x.imageSmoothingQuality = 'high'
    const size = (k) => { s.w = W; s.h = H; s.renderer.setPixelRatio(k); s.renderer.setSize(W, H, false); s.camera.aspect = W / H; s.camera.clearViewOffset(); s.camera.updateProjectionMatrix(); s.resized(); g.look(true) }
    const film = () => { const l = []; for (let i = 0; i < 9; i++) { g.leaf.rotation.y = turn + i * 0.006; s.paint(); let from = s.canvas, w = from.width; while (w > W * 2) { const q = document.createElement('canvas'); q.width = w / 2; q.height = (w / 2) * (H / W); q.getContext('2d').drawImage(from, 0, 0, q.width, q.height); from = q; w /= 2 } x.drawImage(from, 0, 0, W, H); l.push(x.getImageData(0, 0, W, H).data) } return l }
    const flicker = (l) => { let sum = 0, n = 0; for (let i = 1; i < l.length - 1; i++) for (let k = 0; k < l[i].length; k += 4) { const a = l[i - 1][k + 1], b = l[i][k + 1], d = l[i + 1][k + 1]; if (Math.max(a, b, d) < 95) continue; sum += Math.abs(2 * b - a - d); n++ } return Math.round((sum / n) * 100) / 100 }
    const lit = (d) => { let n = 0; for (let k = 0; k < d.length; k += 4) n += Math.max(0, d[k + 1] - 70); return Math.round(n / 1000) }
    const large = (d) => { x.putImageData(new ImageData(d, W, H), 0, 0); const q = document.createElement('canvas'); q.width = W * 3; q.height = H * 3; const y = q.getContext('2d'); y.imageSmoothingEnabled = false; y.drawImage(c, 0, 0, W * 3, H * 3); return q.toDataURL('image/png') }
    size(1); before(); turnOver(); const a = film(); after(); turnOver(); const b = film(); size(8); const f = film(); const out = { before: large(a[4]), after: large(b[4]), fine: large(f[4]), flicker: { before: flicker(a), after: flicker(b), fine: flicker(f) }, lit: { before: lit(a[4]), after: lit(b[4]), fine: lit(f[4]) } }
    g.leaf.rotation.y = turn; s.paint = () => {}; s.inset = was; g.card = cardWas; s.renderer.setPixelRatio(1); s.fit(); s.pause(false); return out
  }); for (const k of ['before', 'after', 'fine']) fs.writeFileSync(path.join(out, `${name}-${k}.png`), Buffer.from(r[k].split(',')[1], 'base64')); say(`the small leaf flickers: ${JSON.stringify(r.flicker)}, its light: ${JSON.stringify(r.lit)}`); if (r.flicker.after > r.flicker.before || r.lit.after < r.lit.fine * 0.7 || r.lit.after > r.lit.fine * 1.6) { bad++; say('the thin silver is not as it should be') }
}
/** The scene alone, 1280 by 720, for the card on the opening page. */
/** The picture a visitor saves, caught on its way to the disk. */
const saved = async (p, name, size) => {
  await p.evaluate(() => { game().stage.paused = true }); await p.setViewport(size); await wait(400)
  const url = await p.evaluate(async () => { const g = game(), s = g.stage, make = URL.createObjectURL, click = HTMLAnchorElement.prototype.click; let b; URL.createObjectURL = (x) => { b = x; return make.call(URL, x) }; HTMLAnchorElement.prototype.click = () => {}; s.paint = window.real; await g.save(); s.paint = () => {}; URL.createObjectURL = make; HTMLAnchorElement.prototype.click = click; return await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b) }) })
  fs.writeFileSync(path.join(out, `${name}.jpg`), Buffer.from(url.split(',')[1], 'base64')); await p.setViewport(SMALL); await wait(200); await p.evaluate(() => game().stage.pause(false)); say(name)
}
const card = async (p, name) => {
  const url = await p.evaluate(() => {
    const g = game(), s = g.stage, was = s.inset, cardWas = g.card, c = document.createElement('canvas'); s.paused = true; s.paint = window.real; g.card = null; s.inset = { x: 0, y: 0 }; s.w = c.width = 1280; s.h = c.height = 720; s.renderer.setPixelRatio(2); s.renderer.setSize(1280, 720, false); s.camera.aspect = 16 / 9; s.camera.clearViewOffset(); s.camera.updateProjectionMatrix(); s.resized(); g.look(true); s.paint(); s.paint()
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(s.canvas, 0, 0, 1280, 720); s.paint = () => {}; s.inset = was; g.card = cardWas; s.renderer.setPixelRatio(1); s.fit(); return c.toDataURL('image/webp', 0.86)
  }); fs.writeFileSync(path.join(out, `${name}.webp`), Buffer.from(url.split(',')[1], 'base64')); say(`${name}, ${Math.round((url.length * 3) / 4096)} KB`)
}
/** Hands of a visitor, inside the page: keys only. `until` is a picture's moment: the step stops there with the key still held. */
const hands = (p) => p.evaluate(() => {
  const key = (k, up = true) => { dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); if (up) dispatchEvent(new KeyboardEvent('keyup', { key: k, bubbles: true })) }, let_ = () => dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true })), frame = () => new Promise(requestAnimationFrame), go = () => { game().stage.paused = false; game().stage.invalidate() }
  const till = async (f, what) => { for (let i = 0; i < 9000; i++) { if (f()) return; game().stage.invalidate(); await frame() } throw new Error(`never: ${what}, ${JSON.stringify(game().view())}`) }, settle = async () => { go(); await till(() => game().go >= 1 && game().poke >= 1 && game().waxing >= 1, 'settled') }
  window.act = {
    key, let_, settle, go, till, next: async () => { await settle(); await till(() => game().swing < 0, 'rest'); key('n'); await settle(); return game().step },
    /** One hole: holds while there is room, lets go before it breaks. */
    pull: async (at) => { const g = game(); await settle(); const d = g.w.d, k = g.hole, mid = (rules.needs(g.w, k) + rules.bears(g.w)) / 2; let held = g.holding; for (let i = 0; i < 9000; i++) { if (g.w.d < d) return 'through'; if (at && g.pull.s > at) return 'there'; if (g.said === 'snap' || g.said === 'stuck') return 'snap'; const want = g.pull.want < mid; if (want !== held) { held = want; if (want) key(' ', false); else let_() } await frame() } throw new Error('the pull never ends') },
    burn: async (share) => { const g = game(); await settle(); key(' ', false); await till(() => rules.softShare(g.step === 'solder' ? g.joint : g.heat) >= share || g.said === 'melted', 'soft'); if (share >= 1) let_() },
    water: async () => { key('Enter'); await settle() }, ready: async () => { const g = game(); if (rules.hardness(g.w) > 0.62) { key('f'); await act.burn(1); await act.water() } if (rules.fits(g.w, g.hole) === 'blunt') key('p'); if (g.w.wax < 0.5) key('w'); await settle() },
    file: async () => { for (let s = 0; s < 4; s++) { for (let i = 0; i < 2; i++) { key(' '); await till(() => game().swing < 0, 'stroke') } if (s < 3) key('t') } }, hold: async (f) => { await settle(); key(' ', false); await till(f, 'held') },
    beat: async (n) => { for (let i = 0; i < n; i++) { key(' '); await till(() => game().swing < 0, 'blow') } }, wind: async (k, to) => { const g = game(); await settle(); g.choose(k); key(' ', false); await till(() => g.fill[k] >= to || !g.holding, 'wound'); let_() },
  }
})
const act = (p, f, ...a) => p.evaluate(f, ...a), log2 = (x) => say(JSON.stringify(x))
let bad = 0
try {
  const p = await open(); await hands(p); say(await p.evaluate(() => { const g = game().stage.renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'a card without a name' }))
  await act(p, () => act.settle()); await shot(p, '01-start'); await act(p, async () => { act.go(); act.key(' '); await act.till(() => game().swing > 0.14, 'filing') }); await shot(p, '02-file'); await act(p, async () => { await act.till(() => game().swing < 0, 'filed'); await act.file(); act.key(' '); const from = performance.now(); await act.till(() => performance.now() > from + 1200, 'laid aside') }); await shot(p, '02-pointed')
  await act(p, () => act.next()); await shot(p, '03-plate'); await act(p, async () => { act.key('w'); await act.till(() => game().waxing > 0.4, 'waxing') }); await shot(p, '03-wax'); await act(p, () => act.pull(0.45)); await shot(p, '04-pull'); await shot(p, '04-pull-phone', PHONE); await act(p, () => act.pull())
  for (let i = 1; i < 12; i++) {
    if (i === 3) { await act(p, async () => { act.go(); act.key('f'); await act.burn(0.55) }); await shot(p, '05-flame'); await shot(p, '05-flame-phone', PHONE); await act(p, async () => { await act.burn(1); await act.water() }) }
    await act(p, () => act.ready()); if (i === 6) { await act(p, () => act.pull(0.3)); await shot(p, '06-middle'); await tongues(p, '06-middle', ['ur', 'hi', 'ml', 'ta', 'sat']); await holes(p, 'while drawing') } if (i === 11) { await act(p, () => act.pull(0.4)); await shot(p, '06-last'); await shot(p, '06-last-phone', PHONE) } const r = await act(p, () => act.pull()); if (r !== 'through') { bad++; say(`hole ${i + 1}: ${r}`) }
  }
  log2(await act(p, () => ({ w: game().w, tally: game().tally }))); await act(p, () => act.settle()); await shot(p, '07-drawn')
  await act(p, async () => { if (rules.hardness(game().w) > 0.3) { act.key('f'); await act.burn(1); await act.water() } await act.next(); await act.settle() }); await shot(p, '08-twist-begins'); await act(p, () => act.hold(() => game().twist > 0.45)); await shot(p, '08-twist'); await act(p, async () => { await act.hold(() => game().twist > 0.98); act.let_() }); await shot(p, '08-twisted')
  await act(p, async () => { await act.next(); await act.burn(1); await act.water() }); await shot(p, '09-flat-begins'); await act(p, async () => { await act.beat(5); act.key(' '); await act.till(() => game().hit, 'hit') }); await shot(p, '09-flatten'); await act(p, async () => { await act.till(() => game().swing < 0, 'rest'); await act.beat(11) }); await shot(p, '09-flat')
  await act(p, () => act.next()); await shot(p, '10-leaf-empty'); for (let k = 0; k < 8; k++) { if (k === 5) { await act(p, () => act.hold(() => game().fill[5] > 0.6)); await shot(p, '10-leaf-winding'); await shot(p, '10-leaf-phone', PHONE); await act(p, () => act.let_()) } await act(p, (k) => act.wind(k, 0.97), k) } await shot(p, '10-leaf-full')
  await act(p, () => act.next()); await act(p, () => act.burn(0.45)); await shot(p, '11-solder'); await act(p, async () => { await act.till(() => game().enough, 'joined'); act.let_() }); await shot(p, '11-soldered'); await act(p, () => act.next()); await act(p, () => act.till(() => game().turned > 0.5, 'turned')); await shot(p, '12-end'); await shot(p, '12-end-phone', PHONE); await saved(p, '13-saved', LARGE); await saved(p, '13-saved-phone', PHONE); await card(p, 'wire-card'); await small(p, '14-small'); await tongues(p, '12-end', ['ur', 'bn', 'ta'])
  const end = await p.evaluate(() => ({ found: rules.judge(game().w, game().tally, game().twist, game().flat, game().fill), tally: game().tally, scale: game().scale, l: game().w.l, card: document.querySelector('.gk-end')?.textContent, best: localStorage.getItem('metal.games.v1') })); log2(end); if (!end.card || rules_(end.found) < 100) { bad++; say('the end is not as it should be') }
  // the same badly, in gold: two holes skipped, stopped halfway, too long in the flame, little twist, uneven, loose and crowded
  await act(p, async () => { game().again(); act.go(); await act.settle(); game().choice('gold') }); await shot(p, '20-gold'); await act(p, async () => { await act.file(); await act.next(); act.key('w'); game().choose(2); await act.settle(); act.key(' ', false); await act.till(() => /snap|stuck/.test(game().said ?? ''), 'snapped') }); await shot(p, '21-snap'); await holes(p, 'after a break')
  await act(p, async () => { act.let_(); game().choose(0); for (let i = 0; i < 10; i++) { await act.ready(); if (i < 3) { await act.pull(0.3); act.let_(); await act.till(() => game().pull.stops > 0 || game().pull.s === 0, 'stopped') } await act.pull(); act.let_() } })
  await act(p, async () => { act.key('f'); await act.settle(); act.key(' ', false); await act.till(() => rules.hottest(game().heat) > 830, 'bright') }); await shot(p, '22-bright'); await act(p, async () => { await act.till(() => game().tally.melts > 1, 'melted'); act.let_() }); await shot(p, '22-melted'); await act(p, async () => { await act.water(); await act.next(); await act.hold(() => game().twist > 0.63); act.let_(); await act.next(); await act.burn(1); await act.water(); for (let i = 0; i < 60 && !game().enough; i++) { game().choose([0, 1, 2, 3, 4, 5, 6, 7, 1, 1, 5][i % 11]); await act.beat(1) } }); await shot(p, '23-uneven')
  await act(p, async () => { await act.next(); for (let k = 0; k < 8; k++) await act.wind(k, [0.6, 1.25, 0.98, 0.55, 1.28, 0.7, 0.98, 0.58][k]) }); await shot(p, '24-leaf-badly'); await act(p, async () => { await act.next(); for (let i = 0; i < 4 && !game().enough; i++) { await act.burn(1); act.let_(); if (game().joint.gone.some(Boolean)) { game().mend(); await act.settle(); for (let k = 0; k < 8; k++) if (!game().fill[k]) await act.wind(k, 0.9); await act.next() } } await act.next(); await act.till(() => game().turned > 1.2, 'turned') }); await shot(p, '25-end-badly'); say(await p.evaluate(() => document.querySelector('.gk-end')?.textContent))
  // a pointer instead of keys, and with little motion
  await p.close(); const q = await open('still'); await hands(q); await act(q, async () => { await act.settle(); await act.file(); await act.next(); act.key('w'); await act.settle() }); const box = await (await q.$('.gm-canvas')).boundingBox(), X = box.x + box.width * 0.3, Y = box.y + box.height * 0.8; await q.mouse.move(X, Y); await q.mouse.down()
  for (let i = 1; i < 160; i++) { const s = await q.evaluate(() => ({ f: game().pull.want, d: game().w.d, n: rules.needs(game().w, game().hole), b: rules.bears(game().w), said: game().said, far: (Math.min(game().stage.open.w, game().stage.open.h * 1.3) * 0.36) / 0.92 })); if (s.d < 2 || s.said === 'snap') break; await q.mouse.move(X + Math.min(1, i / 12) * ((s.n + s.b) / 2) * s.far, Y); await wait(60) } await q.mouse.up(); const drag = await q.evaluate(() => ({ d: game().w.d, snaps: game().tally.snaps, still: document.querySelector('.gm').hasAttribute('data-still') })); say(`with the pointer: ${JSON.stringify(drag)}`); if (drag.d !== 1.75 || !drag.still) { bad++; say('the pointer or the quiet way does not work') } await shot(q, '30-still')
} catch (e) { bad++; say(String(e.stack ?? e).slice(0, 1600)) }
if (faults.length) bad++; say(bad ? 'NOT GOOD' : 'played from the first step to the last, no fault'); if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\`\`\`\n${log.join('\n')}\n\`\`\`\n`); fs.writeFileSync(path.join(out, 'log.txt'), log.join('\n')); fs.rmSync(site, { recursive: true }); await b.close(); server.close(); process.exitCode = bad ? 1 : 0

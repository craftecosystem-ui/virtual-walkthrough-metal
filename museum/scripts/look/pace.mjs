/**
 * The pace of the games on a real graphics card: each opened as a visitor opens it, at rest and while its button is held, on a laptop's size and on a phone's.
 *   node scripts/look/pace.mjs <out> [qualities, by commas] [games, by commas, or all] [sizes, by commas: laptop, phone, full]
 * On Windows the graphics card draws by itself. CARD=Radeon stops the run when the browser has chosen another card than the one meant.
 * `opens` is how long a visitor waits from the click to the first picture.
 * `picture` is the time from one picture that is really drawn to the next: what the eye has. The stage leaves a beat out while the card still works, so the beat of the page alone would flatter; where nothing moves, nothing is drawn.
 * `beat` is the beat of the page, `draw` how long one takes when the card is waited for. `scale` tells how far the stage has taken its own sharpness back, `sharp` how many pixels are drawn for one of the page (never under 1), and at which size.
 */
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { build } from 'esbuild'
import pp from 'puppeteer-core'

const [out = 'out', tiers = 'medium', only = 'all', sizes = 'laptop,phone'] = process.argv.slice(2), wait = (ms) => new Promise((f) => setTimeout(f, ms)), mac = process.platform === 'darwin', win = process.platform === 'win32', site = path.join(out, 'page'); fs.mkdirSync(site, { recursive: true })
const games = only !== 'all' ? only.split(',') : fs.readdirSync('src/metal/games', { withFileTypes: true }).filter((d) => d.isDirectory() && fs.existsSync(`src/metal/games/${d.name}/scene.ts`)).map((d) => d.name)
const SIZES = { laptop: { width: 1366, height: 700, deviceScaleFactor: 1 }, phone: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, full: { width: 1920, height: 1080, deviceScaleFactor: 1 } }, SECS = 6
const css = [...fs.readFileSync('app/layout.tsx', 'utf8').matchAll(/^import '([^']+\.css)'/gm)].map((m) => (m[1].startsWith('.') ? `import ${JSON.stringify(path.posix.join('./app', m[1]).replace(/^(?!\.)/, './'))}` : `import '${m[1]}'`)).join('\n')
await build({ stdin: { resolveDir: process.cwd(), loader: 'tsx', contents: `${css}
import './src/metal/ui/stone-ui.css'
import './src/metal/i18n/fonts.css'
import { createRoot } from 'react-dom/client'
import { StationPanel } from './src/metal/ui/StationPanel'
import { set } from './src/metal/engine/state'
${games.map((g) => `import { running as ${g} } from './src/metal/games/${g}/scene'`).join('\n')}
const ask = new URLSearchParams(location.search), id = ask.get('game')!; set({ tier: ask.get('quality') } as never)
Object.assign(window, { game: ({ ${games.join(', ')} } as never as Record<string, () => unknown>)[id] })
createRoot(document.getElementById('root')!).render(<div className="st"><StationPanel id={'game-' + id} /></div>)` }, bundle: true, format: 'esm', splitting: true, outdir: site, entryNames: 'page', jsx: 'automatic', target: 'es2022', loader: { '.woff2': 'file', '.woff': 'file', '.svg': 'file', '.jpg': 'file', '.webp': 'file' }, define: { 'process.env.NODE_ENV': '"production"', 'process.env': '{}' }, external: ['/fonts/*'], logLevel: 'warning',
  plugins: [{ name: 'open', setup: (x) => x.onLoad({ filter: /drawn\.json$/ }, (a) => ({ loader: 'json', contents: JSON.stringify({ ...JSON.parse(fs.readFileSync(a.path, 'utf8')), finished: ['fire', 'house', 'voice', 'body', 'lamp'] }) })) }] })
fs.writeFileSync(path.join(site, 'index.html'), '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="page.css"><div id="root"></div><script type="module" src="page.js"></script></html>')
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.woff2': 'font/woff2' }, server = http.createServer((q, r) => { const u = decodeURIComponent(new URL(q.url, 'http://x').pathname), f = [path.join(site, u === '/' ? 'index.html' : u), path.join('public', u)].find((k) => fs.existsSync(k) && fs.statSync(k).isFile()); if (!f) { r.writeHead(404); return r.end() } r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r) }); await new Promise((f) => server.listen(0, '127.0.0.1', f))
const b = await pp.launch({ executablePath: process.env.CHROME_PATH ?? (mac ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : win ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/google-chrome'), headless: true, protocolTimeout: 300000, args: ['--mute-audio', '--no-sandbox', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', `--use-angle=${process.env.ANGLE ?? (mac ? 'metal' : win ? 'd3d11' : 'swiftshader')}`, ...(process.env.LOW_POWER ? ['--force_low_power_gpu'] : [])] })
const rows = [], log = []; let bad = 0
const say = (s) => { log.push(s); console.log(s) }, row = (game, size, when, m) => { const [z, quality] = size.split(' '); rows.push({ game, size: z, quality, when, ...m }); say(`${game.padEnd(7)} ${size.padEnd(13)} ${when.padEnd(5)} picture ${m.pictures > 1 ? m.picture.join(' / ') : 'none'} ms (${m.pictures}), beat ${m.beat.join(' / ')} ms, draw ${m.draw.join(' / ')} ms, ${m.frames} frames, scale ${+m.scale.toFixed(3)}, sharp ${+m.sharp.toFixed(3)} (${m.drawn.join(' x ')})`) }
/** Median, 95th in a hundred and longest: first from frame to frame as the visitor has it, then for single frames that are waited for. */
const measure = (p) => p.evaluate(async (secs) => {
  const of = (l) => { const s = [...l].sort((a, b) => a - b); return [s[s.length >> 1], s[Math.floor(s.length * 0.95)], s[s.length - 1]].map((v) => +(v ?? 0).toFixed(1)) }, next = () => new Promise(requestAnimationFrame), beat = [], draw = [], s = window.game().stage, gl = s.renderer.getContext(), px = new Uint8Array(4)
  const real = s.paint, at = []; s.paint = () => { at.push(performance.now()); real.call(s) }
  let was = await next(); const end = was + secs * 1000; while (was < end) { const t = await next(); beat.push(t - was); was = t }
  s.paint = real; const picture = at.slice(1).map((t, i) => t - at[i])
  for (let i = 0; i < 60; i++) { await next(); const t = performance.now(); s.paint(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); draw.push(performance.now() - t) }
  return { pictures: at.length, picture: of(picture), beat: of(beat), draw: of(draw), frames: beat.length, scale: s.scale, sharp: s.renderer.getPixelRatio(), drawn: [s.canvas.width, s.canvas.height] }
}, SECS)
/** The button that is held: the first that says it is pressed while the pointer is down. Until one is there, the button that is lit, at the foot first, takes the game on. */
async function hold(p, id) {
  await p.evaluate(() => { const s = window.game().stage; window.real = s.paint; s.paint = () => {} }) // the way there need not be drawn
  try { return (id === 'thread' ? null : await seek(p)) ?? (await hand(p)) } finally { await p.evaluate(() => { window.game().stage.paint = window.real }) }
}
/** Where the work is done by hand and not by a button, the hand is held on the work itself. */
async function hand(p) {
  const at = await p.evaluate(() => { const s = window.game().stage, r = s.canvas.getBoundingClientRect(); return [r.left + (r.width - s.inset.x) / 2, r.top + (r.height - (s.inset.y || 0)) / 2] })
  await p.mouse.move(at[0], at[1]); await p.mouse.down(); await p.mouse.move(at[0] + 4, at[1] + 2); await wait(300); return 'the hand on the work'
}
async function seek(p) {
  for (let step = 0; step < 120; step++) {
    // the games' own marks for it; a button without one shows itself by being pressed
    const own = await p.evaluate(() => { const e = document.querySelector('.gm-bench :is(.gk-blow, [data-hold="tap"]):not([disabled])'); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, e.textContent] })
    if (own) { await p.mouse.move(own[0], own[1]); await p.mouse.down(); await wait(300); return own[2] }
    const spots = await p.evaluate(() => [...document.querySelectorAll('.gm-bench button[aria-pressed]:not([disabled])')].map((e, i) => { e.dataset.try = i; return i }))
    for (const i of spots) {
      const q = `.gm-bench button[data-try="${i}"]`, at = await p.evaluate((s) => { const e = document.querySelector(s); if (!e || e.getAttribute('aria-pressed') === 'true') return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, e.textContent] }, q); if (!at) continue
      const pressed = () => p.evaluate((s) => document.querySelector(s)?.getAttribute('aria-pressed') === 'true', q)
      await p.mouse.move(at[0], at[1]); await p.mouse.down(); await wait(350); if (await pressed()) { await p.mouse.up(); await wait(250); if (!(await pressed())) { await p.mouse.down(); await wait(200); return at[2] } } else await p.mouse.up()
    }
    await p.evaluate(() => { const lit = [...document.querySelectorAll('.gm-bench__in .st-btn--lit:not([disabled])')], e = document.querySelector('.gm-foot .st-btn--lit:not([disabled])') ?? lit[lit.length - 1]; e?.click() }); await wait(400)
  }
  return null
}
for (const tier of tiers.split(',')) for (const id of games) for (const size of sizes.split(',')) {
  const view = SIZES[size], label = `${size} ${tier}`
  const p = await b.newPage()
  try {
    p.on('pageerror', (e) => { bad++; say(`${id}: ${String(e).slice(0, 300)}`) }); await p.setViewport(view); await p.goto(`http://127.0.0.1:${server.address().port}/?game=${id}&quality=${tier}`, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.game?.()?.stage, { timeout: 60000 }); const opens = await p.evaluate(async () => { const s = window.game().stage, t = performance.now(); while (!s.ready) await new Promise((f) => setTimeout(f, 5)); return Math.round(performance.now() - t) }), first = await p.evaluate(() => window.game().stage.renderer.info.programs.length); await wait(3000)
    if (!rows.length) { const card = await p.evaluate(() => { const g = window.game().stage.renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return String(x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'the card does not say its name') }); say(card); if (process.env.CARD && !new RegExp(process.env.CARD, 'i').test(card)) { console.error(`not measured: this is not the card "${process.env.CARD}"`); await b.close(); process.exit(2) } }
    row(id, label, 'rest', await measure(p)); const name = await hold(p, id); if (name) { row(id, label, 'held', await measure(p)); const made = (await p.evaluate(() => window.game().stage.renderer.info.programs.length)) - first; say(`        held: ${name}; made ready in ${opens} ms${made > 0 ? `; ${made} programs made later` : ''}`); Object.assign(rows.at(-1), { opens, later: made }); await p.mouse.up() } else { bad++; say(`${id} ${label}: no button found that is held`) }
    await p.screenshot({ path: path.join(out, `${id}-${size}-${tier}.jpg`), type: 'jpeg', quality: 80 })
  } catch (e) { bad++; say(`${id} ${label}: ${String(e).slice(0, 300)}`) }
  await p.close()
}
fs.writeFileSync(path.join(out, 'pace.json'), JSON.stringify(rows, null, 1)); fs.writeFileSync(path.join(out, 'log.txt'), log.join('\n')); if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `Median / 95th in a hundred / longest.\n\`\`\`\n${log.join('\n')}\n\`\`\`\n`)
{ // the same as a table, to be pasted into an answer
  const c = (g, l, w) => { const x = rows.find((x) => x.game === g && `${x.size} ${x.quality}` === l && x.when === w); return x ? (x.pictures > 1 ? x.picture.join(' / ') : 'nothing moves') : '-' }, t = ['| Game | Size, quality | At rest | Held | Longest single drawing, held | Made ready in |', '|---|---|---|---|---|---|']
  for (const x of rows.filter((x) => x.when === 'rest')) { const l = `${x.size} ${x.quality}`, h = rows.find((y) => y.game === x.game && y.size === x.size && y.quality === x.quality && y.when === 'held'); t.push(`| ${x.game} | ${l} | ${c(x.game, l, 'rest')} | ${c(x.game, l, 'held')} | ${h?.draw[2] ?? '-'} | ${h?.opens ?? '-'} |`) }
  fs.writeFileSync(path.join(out, 'table.md'), `${log[0]}\n\nFrom one drawn picture to the next in ms: median / 95th in a hundred / longest.\n\n${t.join('\n')}\n`); console.log(`\n${t.join('\n')}`)
}
await b.close(); server.close(); fs.rmSync(site, { recursive: true }); process.exitCode = bad ? 1 : 0

/** One game by itself, on a page of its own, before it has a station in the museum. The scripts that play a game (pour.mjs …) say what to do; this bundles the page, opens it, holds time still for a picture and keeps the log. */
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { build } from 'esbuild'
import pp from 'puppeteer-core'

export const wait = (ms) => new Promise((f) => setTimeout(f, ms))
export const LARGE = { width: 1440, height: 900, deviceScaleFactor: 1 }, PHONE = { width: 390, height: 844, deviceScaleFactor: 2 }
const SMALL = { width: 900, height: 560, deviceScaleFactor: 1 }
/** `id` is the folder of the game, `file` its component. The head of the dialog says the name of its station, in the language that is spoken. */
export async function table({ id, file, out, tier }) {
  const mac = process.platform === 'darwin', site = path.join(out, 'page'); fs.mkdirSync(site, { recursive: true })
  const css = [...fs.readFileSync('app/layout.tsx', 'utf8').matchAll(/^import '([^']+\.css)'/gm)].map((m) => (m[1].startsWith('.') ? `import ${JSON.stringify(path.posix.join('./app', m[1]).replace(/^(?!\.)/, './'))}` : `import '${m[1]}'`)).join('\n')
  await build({ stdin: { resolveDir: process.cwd(), loader: 'tsx', contents: `${css}
import './src/metal/ui/stone-ui.css'
import './src/metal/i18n/fonts.css'
import './src/metal/games/games.css'
import { useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import Game from './src/metal/games/${id}/${file}'
import * as rules from './src/metal/games/${id}/rules'
import { running } from './src/metal/games/${id}/scene'
import { set } from './src/metal/engine/state'
import { bcp47, speakIn, useT } from './src/metal/i18n'
import { dirOf } from './src/metal/i18n/core'
set({ tier: '${tier}' } as never)
Object.assign(window, { game: running, rules, speak: async (l) => { await speakIn(l); document.documentElement.lang = bcp47(l); document.documentElement.dir = dirOf(l) } })
function Over() { const w = useT().station('game-${id}'), ref = useRef<HTMLDialogElement>(null); useEffect(() => { if (!ref.current!.open) ref.current!.showModal() }, []); return <dialog ref={ref} data-ui data-station className="st-station st-station--over"><header className="ui-info__head st-station__head"><div className="ui-kicker">Trial</div><h2 className="ui-info__title">{w.name}</h2><p>{w.line}</p></header><div className="st-station__in"><Game onDone={() => { (window as never as { done: number }).done = 1 }} /></div></dialog> }
createRoot(document.getElementById('root')!).render(<div className="st"><Over /></div>)` }, bundle: true, format: 'esm', splitting: true, outdir: site, entryNames: 'page', jsx: 'automatic', target: 'es2022', loader: { '.woff2': 'file', '.woff': 'file', '.svg': 'file', '.jpg': 'file', '.webp': 'file' }, define: { 'process.env.NODE_ENV': '"production"', 'process.env': '{}' }, external: ['/fonts/*'], logLevel: 'warning' })
  fs.writeFileSync(path.join(site, 'index.html'), '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="page.css"><div id="root"></div><script type="module" src="page.js"></script></html>')
  const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.woff2': 'font/woff2' }, server = http.createServer((q, r) => { const u = decodeURIComponent(new URL(q.url, 'http://x').pathname), f = [path.join(site, u === '/' ? 'index.html' : u), path.join('public', u)].find((k) => fs.existsSync(k) && fs.statSync(k).isFile()); if (!f) { r.writeHead(404); return r.end() } r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r) }); await new Promise((f) => server.listen(4200, f))
  const b = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 900000, args: ['--mute-audio', '--no-sandbox', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', `--use-angle=${mac ? 'metal' : 'swiftshader'}`] })
  const log = [], start = Date.now(), faults = [], say = (s) => { log.push(s); console.log(s) }; let bad = 0
  const open = async (query = '') => {
    const p = await b.newPage(); p.on('console', (m) => { if (['error', 'warn'].includes(m.type()) && !/Failed to load|GPU stall|GroupMarker/.test(m.text())) { faults.push(m.text()); say(`page: ${m.text().slice(0, 1500)}`) } }); p.on('pageerror', (e) => { faults.push(String(e)); say(`page: ${String(e.stack ?? e).slice(0, 900)}`) })
    await p.setViewport(SMALL); if (query === 'still') await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); await p.goto('http://localhost:4200/', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.game?.()?.stage?.ready, { timeout: 120000 })
    // this machine draws slowly: between the pictures the game runs without being drawn
    await p.evaluate(() => { const s = game().stage; window.real = s.paint; s.paint = () => {}; window.frame = () => new Promise(requestAnimationFrame); window.key = (k, up = true) => { dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); if (up) dispatchEvent(new KeyboardEvent('keyup', { key: k, bubbles: true })) } }); return p
  }
  /** A picture of this very moment: time stands still while the page is made large. */
  const shot = async (p, name, size = LARGE) => {
    await p.evaluate(() => { game().stage.paused = true }); await p.setViewport(size); await wait(400)
    await p.evaluate(() => { const s = game().stage; s.paint = window.real; s.scale = 1; s.top = Math.min(devicePixelRatio, 1.75); s.renderer.setPixelRatio(s.top); s.fit(); game().look(true); s.paint(); s.paint() }); await wait(500); await p.screenshot({ path: path.join(out, `${name}.jpg`), type: 'jpeg', quality: 90 })
    await p.setViewport(SMALL); await wait(200); await p.evaluate(() => { const s = game().stage; s.paint = () => {}; s.pause(false) }); say(`${name} at ${Math.round((Date.now() - start) / 1000)} s`)
  }
  /** The same moment in other languages, wide and on a phone. */
  const tongues = async (p, name, l = ['hi', 'ur']) => { for (const k of [...l, 'en']) { await p.evaluate(async (k) => { game().stage.paused = true; await speak(k) }, k); await wait(700); await p.evaluate(async () => { await document.fonts.ready }); if (k !== 'en') { await shot(p, `${name}-${k}`); await shot(p, `${name}-${k}-phone`, PHONE) } } }
  /** The scene alone, 1280 by 720, for a card. */
  const card = async (p, name) => {
    const url = await p.evaluate(() => { const g = game(), s = g.stage, was = s.inset, c = document.createElement('canvas'); s.paused = true; s.paint = window.real; s.inset = { x: 0, y: 0 }; s.w = c.width = 1280; s.h = c.height = 720; s.renderer.setPixelRatio(2); s.renderer.setSize(1280, 720, false); s.camera.aspect = 16 / 9; s.camera.clearViewOffset(); s.camera.updateProjectionMatrix(); s.resized(); g.look(true); s.paint(); s.paint(); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(s.canvas, 0, 0, 1280, 720); s.paint = () => {}; s.inset = was; s.renderer.setPixelRatio(1); s.fit(); return c.toDataURL('image/webp', 0.88) })
    fs.writeFileSync(path.join(out, `${name}.webp`), Buffer.from(url.split(',')[1], 'base64')); say(`${name}, ${Math.round((url.length * 3) / 4096)} KB`)
  }
  const fail = (s) => { bad++; say(s) }
  const end = async () => { if (faults.length) bad++; say(bad ? 'NOT GOOD' : 'played from the first step to the last, no fault'); if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\`\`\`\n${log.join('\n')}\n\`\`\`\n`); fs.writeFileSync(path.join(out, 'log.txt'), log.join('\n')); fs.rmSync(site, { recursive: true }); await b.close(); server.close(); process.exitCode = bad ? 1 : 0 }
  return { open, shot, tongues, card, say, fail, end }
}

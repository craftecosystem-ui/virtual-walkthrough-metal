/**
 * The film behind the first picture of the home page: the view of hero-gold, with the rings turning and the clouds drifting, while the eye glides a few metres and comes back.
 *   node scripts/look/hero-film.mjs http://localhost:3000 out     needs ffmpeg; writes hero.webm, hero.mp4, hero-gold.webp (its first picture, so that the still goes over into it unseen), and eight pictures to look at
 * Every picture is drawn by itself with the same step of time, however long it takes, so nothing stutters. The rings follow the clock of the day, which is set for each picture; the clouds follow the steps.
 * It begins a little before its beginning: its last second goes over into that, and so into its own first picture.
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import pp from 'puppeteer-core'
import { SHOTS } from './landing-shots.mjs'
import { noted } from './landing-seen.mjs'
import { arranging } from './arranged.mjs'
import { unasked } from './unasked.mjs'

const [base = 'http://localhost:3000', out = 'out'] = process.argv.slice(2), HERO = SHOTS.find((s) => s.name === 'hero-gold'), FPS = 30, N = FPS * 18, OVER = FPS * 1.5, W = 1920, H = 1080, wait = (ms) => new Promise((f) => setTimeout(f, ms))
const dir = path.join(out, 'pictures'); fs.mkdirSync(dir, { recursive: true })
const b = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 1500000, defaultViewport: null, args: ['--mute-audio', '--no-sandbox', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', `--use-angle=${process.env.ANGLE ?? 'metal'}`] })
const p = await b.newPage(); await p.setViewport({ width: W, height: H, deviceScaleFactor: 1 }); await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]); await unasked(p, 'the film', () => { process.exitCode = 1 })
await p.goto(`${base}/gallery?lang=en&noanalytics&nolive&hour=${HERO.hour ?? 'day'}&quality=high&autostart&noarrival&room=${HERO.room}`, { waitUntil: 'domcontentloaded', timeout: 120000 })
await p.waitForFunction(() => window.__museum?.store.getState().phase === 'entered', { timeout: 420000, polling: 500 })
const whole = () => p.waitForFunction(() => { const e = window.__museum.engine; return e.settled && e.post.fade >= 1 && e.post.shut >= 1 }, { timeout: 600000, polling: 500 })
await p.evaluate((at, lens) => { const e = window.__museum.engine; e.works.forShow = true; e.fixedScale = true; e.scale = 1; e.fit(); e.teleport(...at); e.fov = lens }, HERO.at, HERO.lens)
await wait(1500); await whole()
// the true small bells, and none as a plain shell; nobody on the bridge
await p.waitForFunction(() => { const e = window.__museum.engine, h = e.house, l = [...new Set(h.suites.filter((s) => h.farBell(s)).map((s) => s.far))]; for (const s of l) { s.seen = performance.now(); if (s.state === 'away') void h.bring(s) } return e.plain.small.every((m) => !m.visible) && l.every((s) => s.state === 'here') }, { timeout: 600000, polling: 500 })
await wait(12000); await whole(); const seen = await noted(p, HERO)
// the best moment of a day for the rings, as for the still, and nobody at all: thousands of small steps would be seen to repeat
await arranging({ wait, whole, frames: () => wait(200) })(p, { ...HERO, clear: 1e9, span: N / FPS }); const AT = await p.evaluate(() => { const t = Date.now(); window.__at = t; Date.now = () => window.__at; return t }); console.log('from', new Date(AT).toISOString())
await p.evaluate((far) => {
  const e = window.__museum.engine, c = e.camera
  // from here on nothing moves but by our steps
  cancelAnimationFrame(e.raf); e.paused = true; const from = c.position.clone(), to = c.getWorldDirection(from.clone()).multiplyScalar(far).add(from), own = from.clone()
  e.rig = () => { const a = window.__turn; own.copy(from); own.z -= 1.9 * (1 - Math.cos(a)); own.x += 0.5 * Math.sin(a); own.y += 0.22 * (1 - Math.cos(a)); c.position.copy(own); c.up.set(0, 1, 0); c.lookAt(to); c.updateMatrixWorld() }
  e.u.uTime.value = 60
}, 100)
const one = (i) => p.evaluate((k, n, fps, at) => { const e = window.__museum.engine; window.__at = at + (k / fps) * 1000; window.__turn = ((k % n) / n) * 2 * Math.PI; e.frame(1 / fps); return k < n + 1 ? e.canvas.toDataURL('image/png').split(',')[1] : '' }, i, N, FPS, AT)
const began = Date.now(); console.log('canvas', await p.evaluate(() => { const c = window.__museum.engine.canvas; return `${c.width}x${c.height}` }))
for (let i = -OVER - 60; i < N; i++) { const png = await one(i); if (i >= -OVER) fs.writeFileSync(path.join(dir, `${String(i + OVER).padStart(4, '0')}.png`), Buffer.from(png, 'base64')); if (i % 60 === 0) console.log('picture', i, 'of', N, `${Math.round((Date.now() - began) / 1000)} s`) }
console.log('at the end', await p.evaluate(() => { const e = window.__museum.engine; return JSON.stringify({ shells: e.plain.small.filter((m) => m.visible).length, without: [...(e.without ?? [])].length, room: window.__museum.store.getState().zone }) }))
// the still is the film's own first picture
const still = await p.evaluate(async (b64) => { const i = new Image(); i.src = `data:image/png;base64,${b64}`; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL('image/webp', 0.86).split(',')[1] }, fs.readFileSync(path.join(dir, `${String(OVER).padStart(4, '0')}.png`)).toString('base64'))
fs.writeFileSync(path.join(out, 'hero-gold.webp'), Buffer.from(still, 'base64')); fs.writeFileSync(path.join(out, 'hero-gold.json'), `${JSON.stringify(seen)}\n`); await b.close()

const ff = (...a) => { const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...a], { stdio: 'inherit' }); if (r.status !== 0) throw new Error('ffmpeg failed') }
const film = ['-framerate', String(FPS), '-start_number', String(OVER), '-i', path.join(dir, '%04d.png'), '-framerate', String(FPS), '-t', String(OVER / FPS), '-i', path.join(dir, '%04d.png')]
// the colours of the web, said in the file too, or the film would be a shade beside the still
const looks = `[0]format=gbrp,settb=AVTB[a];[1]format=gbrp,settb=AVTB[b];[a][b]xfade=transition=fade:duration=${OVER / FPS}:offset=${(N - OVER) / FPS},scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p`, told = ['-an', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']
ff(...film, '-filter_complex', looks, '-c:v', 'ffv1', ...told, path.join(out, 'pictures', 'whole.mkv'))
const from = ['-i', path.join(out, 'pictures', 'whole.mkv')], log = path.join(out, 'pictures', 'log'), rate = process.env.RATE ?? '2850k'
for (const n of ['1', '2']) ff(...from, '-c:v', 'libvpx-vp9', '-b:v', rate, '-pass', n, '-passlogfile', log, '-row-mt', '1', '-threads', '4', '-tile-columns', '2', '-g', '240', '-quality', 'good', '-cpu-used', n === '1' ? '4' : '1', ...told, ...(n === '1' ? ['-f', 'null', '/dev/null'] : [path.join(out, 'hero.webm')]))
for (const n of ['1', '2']) ff(...from, '-c:v', 'libx264', '-b:v', rate, '-maxrate', '6000k', '-bufsize', '9000k', '-preset', 'slower', '-aq-mode', '3', '-pass', n, '-passlogfile', `${log}4`, ...told, ...(n === '1' ? ['-f', 'null', '/dev/null'] : ['-movflags', '+faststart', path.join(out, 'hero.mp4')]))
for (const f of ['hero.webm', 'hero.mp4']) { ff('-i', path.join(out, f), '-vf', `select='not(mod(n,${Math.floor(N / 8)}))',scale=960:-1`, '-fps_mode', 'vfr', '-frames:v', '8', path.join(out, `${f.replace('.', '-')}-%d.png`)); ff('-i', path.join(out, f), '-frames:v', '1', path.join(out, `${f.replace('.', '-')}-first.png`)); ff('-sseof', '-0.2', '-i', path.join(out, f), '-update', '1', path.join(out, `${f.replace('.', '-')}-last.png`)); console.log(f, (fs.statSync(path.join(out, f)).size / 1e6).toFixed(2), 'MB') }

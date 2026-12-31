/**
 * Where the graphics of a browser are lost: one room, small and at Low, and how long it stands. Says which programs and pictures were made last before they were lost.
 *   node scripts/look/alone.mjs <address with ?room=…> <out> [rooms of the index that may load, with commas; "-" for none; empty: all of them] [extensions that are hidden, as a pattern]
 */
import fs from 'node:fs'
import path from 'node:path'
import pp from 'puppeteer-core'
import { unasked } from './unasked.mjs'

const [address, out, only = '', hide = ''] = process.argv.slice(2), wait = (ms) => new Promise((f) => setTimeout(f, ms)), mac = process.platform === 'darwin'; fs.mkdirSync(out, { recursive: true })
const b = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 300000, defaultViewport: { width: 960, height: 540, deviceScaleFactor: 1 }, args: ['--mute-audio', '--no-sandbox', '--ignore-gpu-blocklist', '--enable-logging=stderr', `--use-angle=${mac ? 'metal' : 'default'}`] })
let chrome = ''; b.process().stderr.on('data', (d) => { chrome += d })
const p = await b.newPage(); p.on('console', (m) => { if ((m.type() === 'error' && !/Failed to load/.test(m.text())) || (/\[metal\]|lost|shader/i.test(m.text()) && !/work not here/.test(m.text()))) console.log('page:', m.text().slice(0, 300)) }); p.on('pageerror', (e) => { process.exitCode = 1; console.log('WRONG page:', String(e.message ?? e).slice(0, 300)) })
/* the last things that were given to the graphics chip, with their size and the time they took */
await p.evaluateOnNewDocument((hide) => {
  const G = WebGL2RenderingContext.prototype, L = (window.__given = { last: [], textures: 0, bytes: 0, largest: 0, programs: 0, slow: [], lost: null }), note = (what, ms) => { L.last.push([Math.round(performance.now()), what, Math.round(ms)]); if (L.last.length > 60) L.last.shift(); if (ms > 300) L.slow.push([what, Math.round(ms)]) }
  const wrap = (k, tell) => { const f = G[k]; if (f) G[k] = function (...a) { const t = performance.now(), r = f.apply(this, a), s = tell(a); if (s) note(s, performance.now() - t); return r } }
  const size = (w, h, d = 1) => { L.textures++; L.largest = Math.max(L.largest, w * h * d) }
  wrap('texStorage2D', (a) => { size(a[3], a[4]); return `texture ${a[3]}×${a[4]} form ${a[2].toString(16)} ${a[1]} levels` }); wrap('texStorage3D', (a) => { size(a[3], a[4], a[5]); return `texture ${a[3]}×${a[4]}×${a[5]} form ${a[2].toString(16)}` })
  wrap('texImage2D', (a) => { if (a.length > 8) { size(a[3], a[4]); return a[3] * a[4] > 65536 ? `texture ${a[3]}×${a[4]} form ${a[2].toString(16)}` : '' } return '' }); wrap('renderbufferStorageMultisample', (a) => `buffer ${a[3]}×${a[4]} of ${a[1]} samples`)
  const part = (k, d) => wrap(k, (a) => { const v = a.find((x) => ArrayBuffer.isView(x)); L.bytes += v?.byteLength ?? 0; return `${k} ${a.filter((x) => typeof x === 'number').join(' ')} ${v ? `${v.constructor.name} ${v.byteLength}` : ''}${d}` }); for (const k of ['compressedTexSubImage2D', 'texSubImage2D', 'texSubImage3D', 'texImage3D', 'compressedTexSubImage3D', 'compressedTexImage2D', 'copyTexSubImage2D', 'blitFramebuffer', 'generateMipmap', 'invalidateFramebuffer', 'bufferData']) part(k, '')
  wrap('linkProgram', () => { L.programs++; return `program ${L.programs}` }); wrap('getProgramParameter', (a) => (a[1] === 0x8b82 ? `program asked for` : '')); wrap('shaderSource', (a) => `shader of ${a[1].length} letters`); wrap('readPixels', () => 'read back'); wrap('finish', () => 'finish')
  if (hide) { const own = G.getExtension, all = G.getSupportedExtensions, no = new RegExp(hide, 'i'); G.getExtension = function (n) { return no.test(n) ? null : own.call(this, n) }; G.getSupportedExtensions = function () { return all.call(this).filter((n) => !no.test(n)) } }
  addEventListener('webglcontextlost', (e) => { L.lost ??= [Math.round(performance.now()), e.statusMessage] }, true)
}, hide)
if (only) { await p.setRequestInterception(true); p.on('request', (r) => { if (new URL(r.url()).pathname !== '/rooms/index.json') return r.continue(); const v = JSON.parse(fs.readFileSync('public/rooms/index.json', 'utf8')); v.rooms = Object.fromEntries(Object.entries(v.rooms).filter(([k]) => only.split(',').includes(k))); r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(v) }) }) }
await unasked(p, 'alone', () => { process.exitCode = 1 })
const start = Date.now(); let last = '', still = 0, lost = null; await p.goto(address, { waitUntil: 'domcontentloaded', timeout: 120000 })
while (Date.now() - start < 300000 && still < 30) {
  const s = await p.evaluate(() => { const m = window.__museum, e = m?.engine, g = e?.gl?.getContext?.(), x = g?.getExtension('WEBGL_debug_renderer_info'), l = window.__given; return { ...l, last: l.last.slice(-40), phase: m?.store.getState().phase, zone: m?.store.getState().zone, card: x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : '', rooms: e?.house?.suites?.map((q) => `${q.id} ${q.state}`), idle: e?.house ? !!e.house.idle : m?.store.getState().phase === 'entered' } }).catch(() => null)
  if (s?.lost) { lost = s; break } if (s) { last = s; still = s.idle && s.phase === 'entered' ? still + 1 : 0 } await wait(1000)
}
await p.screenshot({ path: path.join(out, 'alone.png') })
const f = (s) => (s ? `${s.phase} in ${s.zone}, ${s.card}; ${s.programs} programs, ${s.textures} textures, ${(s.bytes / 1e6).toFixed(0)} MB given, the largest of ${(s.largest / 1e6).toFixed(1)} million points; ${s.rooms?.join(', ') ?? ''}\n  slow: ${JSON.stringify(s.slow)}\n  last: ${s.last.map((x) => x.join(' ')).join('\n        ')}` : 'nothing')
const word = lost ? `LOST after ${(lost.lost[0] / 1000).toFixed(1)} s ("${lost.lost[1]}")\nbefore: ${f(last)}\nthen: ${f(lost)}\nChrome: ${chrome.split('\n').filter((l) => /gpu|metal|angle|context|memory/i.test(l) && !/CONSOLE/.test(l)).slice(-25).join('\n')}` : still >= 30 ? `STANDS, after ${Math.round((Date.now() - start) / 1000)} s\n${f(last)}` : `not at rest after 300 s\n${f(last)}`
console.log(word); if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\`\`\`\n${word}\n\`\`\`\n`); await b.close(); if (lost) process.exitCode = 1

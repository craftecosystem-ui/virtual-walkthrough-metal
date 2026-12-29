/**
 * The two sounds of the gong as files to listen to, and a trial of the microphone: node scripts/sound/hear.mjs <out> <words.wav>
 * The browser gets words.wav for a microphone. It must give an echo, stay under a level, answer each phrase once, and let the microphone go.
 */
import { build } from 'esbuild'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import pp from 'puppeteer-core'
const [out, words] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true })
const { outputFiles } = await build({ entryPoints: ['scripts/sound/hear.page.ts'], bundle: true, format: 'iife', write: false, define: { 'process.env.NODE_ENV': '"production"' }, loader: { '.webp': 'empty', '.css': 'empty' }, logLevel: 'error' }), code = outputFiles[0].text
const web = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = u === '/words.wav' ? words : path.join('public', u); if (u === '/') { r.setHeader('content-type', 'text/html'); return r.end('<!doctype html><script src="/hear.js"></script>') } if (u === '/hear.js') { r.setHeader('content-type', 'text/javascript'); return r.end(code) } if (!u.includes('..') && fs.existsSync(f) && fs.statSync(f).isFile()) return r.end(fs.readFileSync(f)); r.statusCode = 404; r.end() }).listen(3100)
const wav = (name, [a, b], rate = 48000) => { const w = Buffer.alloc(44 + a.length * 4); w.write('RIFF', 0); w.writeUInt32LE(36 + a.length * 4, 4); w.write('WAVEfmt ', 8); w.writeUInt32LE(16, 16); w.writeUInt16LE(1, 20); w.writeUInt16LE(2, 22); w.writeUInt32LE(rate, 24); w.writeUInt32LE(rate * 4, 28); w.writeUInt16LE(4, 32); w.writeUInt16LE(16, 34); w.write('data', 36); w.writeUInt32LE(a.length * 4, 40); a.forEach((v, i) => { w.writeInt16LE(v, 44 + i * 4); w.writeInt16LE(b[i], 46 + i * 4) }); fs.writeFileSync(path.join(out, name), w); let top = 0; for (const v of a) top = Math.max(top, Math.abs(v)); console.log(name, (a.length / rate).toFixed(1), 's, highest', (top / 32768).toFixed(2)) }
/** Stands in the page before anything else: counts what could keep or send a sound, holds each microphone given out, and reads the level at the very end. */
const gauge = () => {
  const w = window; w.__mic = { tracks: [], asked: 0, kept: 0, level: [], last: 0 }; const ask = navigator.mediaDevices?.getUserMedia?.bind(navigator.mediaDevices); if (ask) navigator.mediaDevices.getUserMedia = async (c) => { w.__mic.asked++; w.__mic.wants = JSON.stringify(c); const s = await ask(c); w.__mic.tracks.push(...s.getTracks()); return s }
  for (const n of ['MediaRecorder', 'RTCPeerConnection', 'WebSocket']) { const O = w[n]; if (O) w[n] = new Proxy(O, { construct(t, a) { w.__mic.kept++; return Reflect.construct(t, a) } }) } const d = AudioContext.prototype.createMediaStreamDestination; AudioContext.prototype.createMediaStreamDestination = function () { w.__mic.kept++; return d.call(this) }
  const con = AudioNode.prototype.connect; AudioNode.prototype.connect = function (to, ...a) { const r = con.call(this, to, ...a); if (to === this.context.destination && this.context instanceof AudioContext) { const m = this.context.createAnalyser(), x = new Float32Array(m.fftSize = 8192), t0 = performance.now(); con.call(this, m); setInterval(() => { if (m.context.state !== 'running') return; m.getFloatTimeDomainData(x); let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); w.__mic.level.push([+((performance.now() - t0) / 1000).toFixed(2), +p.toFixed(3)]) }, 100) } return r }
}
{
  let wrong = 0; const must = (ok, what) => { console.log(ok ? 'ok   ' : 'WRONG', what); if (!ok) wrong++ }
  const b = await pp.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 600000, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${path.resolve(words)}`] })
  try {
    const p = await b.newPage(); p.on('pageerror', (e) => must(false, String(e.message ?? e))); p.on('console', (m) => console.log('page:', m.text().slice(0, 300))); await p.evaluateOnNewDocument(gauge); await p.goto('http://localhost:3100/')
    const ms = await p.evaluate(() => window.hear.cost()); must(Math.max(...ms.slice(1)) < 60, `each sound of the gate is made in ${ms} ms`)
    wav('gate-in-the-hall-4m.wav', await p.evaluate(() => window.hear.gate(15, 'round'))); wav('gate-in-the-hall-9m.wav', await p.evaluate(() => window.hear.gate(19.8, 'round'))); wav('gate-on-the-gong.wav', await p.evaluate(() => window.hear.gate(5, 'gong')))
    const e = await p.evaluate(() => window.hear.echo('/words.wav')); wav('voice-and-echo.wav', e.sound); console.log('echoes at', e.at, 'highest', e.tops); must(e.tops.length > 0 && e.tops.every((t) => t < 0.43), 'the echo is there and under its level')
    const l = await p.evaluate(() => window.hear.live(48)), m = await p.evaluate(() => ({ ...window.__mic, tracks: window.__mic.tracks.map((t) => t.readyState) })); fs.writeFileSync(path.join(out, 'live.json'), JSON.stringify({ l, m })); console.log(JSON.stringify(l)); console.log('asked', m.asked, m.wants, m.tracks.join())
    const n = l.log.filter((q) => q[1] === 'answering').length, top = Math.max(...m.level.map((q) => q[1])); must(n >= 2, `${n} answers to a voice in 48 s`); must(n <= 4, 'one answer to one phrase'); must(top > 0.05 && top < 1, `the highest level at the end of the museum is ${top}`)
    const third = (a, z) => Math.max(...m.level.filter((q) => q[0] >= a && q[0] < z).map((q) => q[1])), len = m.level.at(-1)[0]; console.log('highest in each quarter', [0, 1, 2, 3].map((k) => third((len * k) / 4, (len * (k + 1)) / 4)))
    must(['listening', 'hearing', 'answering'].includes(l.on), `on while it runs: ${l.on}`); must(l.after === 'off' && l.raced === 'off' && l.muted === 'off' && l.disposed.state === 'off' && !l.disposed.ready, 'off by the button, while the browser asks, by “sound off”, and when the museum goes'); must(l.third !== 'off', 'it can be switched on again'); must(m.tracks.length >= 3 && m.tracks.every((t) => t === 'ended'), 'every microphone was let go'); must(m.kept === 0, 'no recorder and no sender was made')
  } finally { await b.close(); web.close() }
  if (wrong) process.exitCode = 1
}

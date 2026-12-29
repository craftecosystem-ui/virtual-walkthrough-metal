import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { CATCH, Catcher } from '../../src/metal/sound/catch'
import { ECHO } from '../../src/metal/sound/echo'
import { leafGoes, leafRests } from '../../src/metal/sound/leaf'
import { hold, LINES, setting, wrong } from '../../src/metal/sutradhar/lines'

const R = 16000, N = 256
let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1
/** Something like a voice: a buzz with syllables. */
const voice = (secs: number, loud: number) => Float32Array.from({ length: Math.floor(secs * R) }, (_, i) => { const t = i / R; return loud * (Math.sin(880 * t) + 0.6 * Math.sin(1760 * t) + 0.4 * Math.sin(5200 * t)) * (0.55 + 0.45 * Math.sin(2 * Math.PI * 4 * t)) })
const join = (...l: Float32Array[]) => { const d = new Float32Array(l.reduce((n, q) => n + q.length, 0)); let o = 0; for (const q of l) { d.set(q, o); o += q.length } return d }
const still = (secs: number, hiss = 0.0008) => Float32Array.from({ length: Math.floor(secs * R) }, () => rnd() * hiss)
const peak = (d: Float32Array) => d.reduce((p, v) => Math.max(p, Math.abs(v)), 0)
function feed(c: Catcher, d: Float32Array) { const out: Float32Array[] = []; for (let i = 0; i + N <= d.length; i += N) { const s = c.feed(d.subarray(i, i + N)); if (s) { out.push(s); c.until(1) } } return out }

test('a phrase is caught whole, with the breath between two sentences, once, and always equally loud', () => {
  for (const loud of [0.02, 0.1, 0.45]) { const l = feed(new Catcher(R), join(still(1), voice(0.6, loud), still(0.6), voice(0.6, loud), still(2))); assert.equal(l.length, 1, String(loud)); assert.ok(l[0].length / R > 1.7 && l[0].length / R < 2.3, String(l[0].length / R)); assert.ok(peak(l[0]) <= CATCH.top + 1e-6 && peak(l[0]) > 0.12, String(peak(l[0]))) }
})
test('silence, the hum of a room and a click are no voice', () => {
  assert.equal(feed(new Catcher(R), still(20)).length, 0); assert.equal(feed(new Catcher(R), join(still(1), voice(0.04, 0.5), still(3))).length, 0)
  const hum = Float32Array.from({ length: 40 * R }, (_, i) => 0.05 * Math.sin((2 * Math.PI * 110 * i) / R)); assert.ok(feed(new Catcher(R), join(still(1), hum)).length <= 1, 'a hum that starts is taken for a voice at most once')
})
test('while the answer sounds nothing is heard, and before it is known neither', () => {
  const c = new Catcher(R); let n = 0; const d = join(still(1), voice(1, 0.2), still(1), voice(6, 0.4)); for (let i = 0; i + N <= d.length; i += N) if (c.feed(d.subarray(i, i + N))) n++; assert.equal(n, 1); assert.ok(c.closed)
})
test('no whistling: with a loudspeaker right at the microphone one word gives one echo, and then it is quiet', () => {
  for (const couple of [0.5, 1, 4]) {
    const room = new Float32Array(90 * R), c = new Catcher(R), word = voice(1, 0.2); let caught = 0, last = 0
    for (let i = 0; i + N <= room.length; i += N) {
      const x = Float32Array.from({ length: N }, (_, k) => { const at = i + k; return Math.max(-1, Math.min(1, couple * room[at] + (at >= R && at < 2 * R ? word[at - R] : 0) + rnd() * 0.0008)) }), said = c.feed(x); if (!said) continue
      // the answer: three softer repeats in a ringing that dies within ECHO.ring, at the highest level it may have
      caught++; const long = said.length / R + ECHO.first + 2 * ECHO.again + ECHO.ring, from = i + N, n = Math.floor(long * R); for (let k = 0; k < n && from + k < room.length; k++) { const t = k / R; room[from + k] += ECHO.top * ((said[k % said.length] ?? 0) / CATCH.top) * Math.exp(-t * 0.8) * Math.min(1, (n - k) / (0.5 * R)); last = from + k } c.until(long + ECHO.after)
    }
    assert.equal(caught, 1, `coupled ${couple}`); assert.ok(last / R < 12); assert.ok(peak(room) <= ECHO.top + 1e-6); assert.equal(peak(room.subarray(20 * R)), 0)
  }
})
test('the microphone stays in the page: no recorder, no sender, no store, not one of the visitors’ own modules', () => {
  const needs = (f: string) => [...fs.readFileSync(`src/metal/sound/${f}`, 'utf8').matchAll(/(?:from|import)\s*\(?\s*'([^']+)'/g)].map((m) => m[1]); assert.deepEqual(needs('catch.ts'), []); assert.deepEqual(needs('echo.ts').sort(), ['./catch', './tuning'])
  for (const f of ['src/metal/sound/echo.ts', 'src/metal/sound/catch.ts', 'src/metal/ui/GongVoice.tsx']) assert.doesNotMatch(fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''), /MediaRecorder|RTCPeerConnection|createMediaStreamDestination|fetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|WebTransport|BroadcastChannel|indexedDB|localStorage|sessionStorage|caches\b|showSaveFilePicker|captureStream/, f)
  const asks: string[] = [], all = (d: string) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) all(f); else if (/\.tsx?$/.test(f) && /getUserMedia\s*\(|startEcho\s*\(/.test(fs.readFileSync(f, 'utf8'))) asks.push(path.basename(f)) } }; all('src'); all('app')
  assert.deepEqual(asks.sort(), ['GongVoice.tsx', 'echo.ts'], 'only the button in the card of the gong asks for the microphone')
})
test('the page may ask for the microphone itself and nobody else may; every other entry of that header is as it was', () => { assert.match(fs.readFileSync('next.config.ts', 'utf8'), /'xr-spatial-tracking=\(self\), camera=\(self\), microphone=\(self\), geolocation=\(self\)'/) })
test('the museum can take the button away: on as built, and off there is none, nor a microphone left on', () => {
  assert.equal(setting('sound', 'echo'), true); const line = LINES.get('sound.echo')!; assert.equal(wrong(line, false), null); assert.ok(wrong(line, 'no')); hold([{ scope: 'museum', key: 'sound.echo', json: false }] as never); assert.equal(setting('sound', 'echo'), false); hold(undefined); assert.equal(setting('sound', 'echo'), true)
  const t = fs.readFileSync('src/metal/ui/GongVoice.tsx', 'utf8'); assert.match(t, /may = setting\('sound', 'echo'\), free = may && walks/); assert.match(t, /if \(!free\) stopEcho\(\)/); assert.ok(t.indexOf('if (!may) return null') < t.indexOf('if (!sound) return'), 'nothing of it is shown, not even the word about the sound')
})
test('the gong itself is no voice: while it goes and its gate sounds nothing is caught, and afterwards one is heard again', () => {
  const c = new Catcher(R), gate = join(leafGoes(R, true, 1.4), leafRests(R, true)).map((v) => v * 0.3); let n = 0; feed(c, still(1))
  for (let i = 0; i + N <= gate.length; i += N) { c.close(1.2); if (c.feed(gate.subarray(i, i + N))) n++ } assert.equal(n, 0); assert.equal(feed(c, join(still(2), voice(1, 0.2), still(2))).length, 1)
  assert.match(fs.readFileSync('src/metal/sound/index.ts', 'utf8'), /if \(THE_GONG\.state !== 'open'\) holdEcho\(1\.2\)/)
})

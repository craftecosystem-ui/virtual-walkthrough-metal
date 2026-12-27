import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { raw } from '../../src/metal/engine/glsl'
import { FS } from '../../src/metal/engine/sky'
import { onMoment } from '../../src/metal/engine/events'
import { get, set, setWeather, weatherOf } from '../../src/metal/engine/state'
import { LEAST, pause, Storm } from '../../src/metal/engine/storm'
import { ROOM_FS } from '../../src/metal/engine/metal'
import { HAZE } from '../../src/metal/engine/glsl'
import { ofMoment } from '../../src/metal/sound/captions'
import { ECHOES } from '../../src/metal/sound/rooms'
import { after, aside, FALLS, over, through } from '../../src/metal/sound/storm'
import { CLAPS, Deck, reach, RECORDINGS } from '../../src/metal/sound/weather'

test('in clear weather nothing of rain or storm is reckoned: every line waits behind its gate', () => {
  assert.match(FS, /\nif\(uCloudy>0\.\)c=covered\(c,d\);\n/); assert.match(HAZE, /if\(uCloudy>0\.\)\{float w_/); assert.match(ROOM_FS, /float bare_=0\.;if\(uCloudy>0\.\)/); assert.match(ROOM_FS, /if\(uStorm\.z>0\.\)o3\+=/); assert.equal(weatherOf(get()), 'clear')
})
test('lightning harms nobody: eight seconds at least between flashes, two pulses at most, and with less motion no bolt', () => {
  for (let i = 0; i < 500; i++) assert.ok(pause() >= LEAST)
  for (const still of [false, true]) {
    const s = new Storm(new THREE.Scene(), { uBolt: { value: new THREE.Vector4() } }, raw), times: number[] = [], off = onMoment((m) => { if (m.k === 'flash') times.push(now) }); let now = 0, was = 0, up = false, rises: number[] = []
    for (; now < 400; now += 1 / 60) { const f = s.update(1 / 60, 1, still, 0), k = f ? f.straight + f.sky : 0; if (k > was + 0.05 && !up) { up = true; rises.push(now) } else if (k < was) up = false; was = k; if (still) assert.ok(!s.parts[0].visible) } off(); s.dispose()
    assert.ok(times.length > 10); times.reduce((a, b) => { assert.ok(b - a >= LEAST - 0.02, `${b - a}`); return b }); rises.forEach((a, i) => { assert.ok(rises.filter((b) => b >= a && b < a + 1).length <= 2, `${i}`) }); rises = []
  }
})
test('thunder follows its flash as sound does, near ones cracked and far ones rolled', () => {
  assert.ok(Math.abs(after(3430) - 10) < 0.2); assert.deepEqual([400, 1200, 2500].map(reach), ['near', 'middle', 'far']); assert.ok(over(400, 1) > over(2500, 1)); assert.equal(ofMoment({ k: 'flash', away: 500, power: 1, yaw: 0 }), 'thunder'); assert.ok(aside(0, 15) < aside(8, 15) && aside(-1, 15) === 1)
  const d = new Deck(); let was = ''; for (let i = 0; i < 40; i++) { const c = d.next('near')!; assert.notEqual(c, was); was = c }
})
test('every clap and the rain are here, free to use, with who recorded them', () => {
  assert.equal(CLAPS.length, 13); for (const [n, r] of Object.entries(RECORDINGS)) { assert.ok(fs.existsSync(`public/sound/storm/${n}.mp3`), n); assert.match(r.licence, /^(CC0|Public domain)$/); assert.ok(r.by && r.title && r.url.startsWith('https://')) }
  assert.equal(fs.readdirSync('public/sound/storm').length, Object.keys(RECORDINGS).length)
})
test('no place is without its rain, and none inside is louder than the open air', () => { for (const e of ECHOES) { const room = e.id === 'open' || e.id === 'hollow' ? e.id : e.id === 'bell' ? 'copper' : e.id === 'pierced' ? 'thread' : e.id === 'shaft' ? 'gong' : e.id === 'way' ? 'steps' : e.id === 'forge' ? 'fire' : e.id === 'round' || e.id === 'dancer' ? e.id : 'lamps', [a, b] = FALLS(room), [g, hz] = through(room); assert.ok(a + b > 0 && a + b <= 1 && g > 0 && g <= 1 && hz >= 200, e.id) } })
test('a storm is always rain', () => { setWeather('storm'); assert.equal(weatherOf(get()), 'storm'); setWeather('rain'); assert.equal(weatherOf(get()), 'rain'); set({ rain: false, storm: true }); assert.equal(weatherOf(get()), 'clear'); setWeather('clear') })

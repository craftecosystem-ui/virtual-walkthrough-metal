/** Place, moon, weather and the single sounds; the stops of the tours; the most important place of a picture; and what differs from hour to hour. */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { afterEach, it } from 'node:test'
import { bundledContent } from '../../src/metal/content/seed'
import { FILM } from '../../src/metal/engine/post'
import { WORK_FS } from '../../src/metal/engine/metal'
import { FS } from '../../src/metal/engine/sky'
import { ENGLISH, tongue } from '../../src/metal/i18n/core'
import { offerOf } from '../../src/metal/market/offer'
import { openSky, SKIES } from '../../src/metal/sky/sun'
import { fileOf, focusOf, focusRows } from '../../src/metal/sutradhar/focus'
import { moonAngle, skied } from '../../src/metal/sutradhar/light'
import { cleanRows, hold, setting, SETTINGS, stand } from '../../src/metal/sutradhar/lines'
import { placeSet, skiesShown, stayAt, voiceAt } from '../../src/metal/sutradhar/shown'
import { TWEAKED } from '../../src/metal/sutradhar/tweak'
import { LONG, longLines, longOpen } from '../../src/metal/tour/long'
import { placesFor, recordingAt, staying, STOPS, wordsAt } from '../../src/metal/tour/stops'
import { FIRST } from '../../src/metal/world/plan'
import { robot } from './metal-robot'

const row = (key: string, json: unknown, scope = 'museum') => ({ scope, key, json }), PIECES = bundledContent().pieces, EN = tongue('en', ENGLISH)
const ids = (l: readonly { stop: { id: string } }[]) => l.map((p) => p.stop.id)
const even = (t: string) => { for (const [a, b] of ['{}', '()']) assert.equal(t.split(a).length, t.split(b).length, a + b) }
afterEach(() => { hold(undefined); stand({ room: undefined, lang: undefined, hour: undefined }) })

it('is as made while nothing is set', () => {
  assert.equal(placeSet(), null); assert.equal(skiesShown(), SKIES); assert.equal(skied(FS), FS); assert.equal(focusOf('/media/a.jpg'), undefined)
  assert.equal(longLines(), LONG); assert.deepEqual(ids(placesFor(PIECES)), STOPS.map((s) => s.id)); assert.ok(STOPS.every((s) => !stayAt(s.id) && !voiceAt(s.id, 'en')))
  for (const k of ['crickets', 'rain', 'thunder', 'work'] as const) assert.equal(setting('sound', k), 1)
  assert.deepEqual([setting('sky', 'moon'), setting('sky', 'moonPhase'), setting('sky', 'weather')], [1, 'full', 'clear'])
})
it('refuses what is out of its limits or in a place it does not reach', () => {
  assert.equal(cleanRows([row('sky.lat', 60), row('sky.lon', 10), row('sky.moon', 3), row('sky.moon', 0.1), row('sky.moonPhase', 'new'), row('sky.weather', 'snow'), row('sound.rain', 3), row('sound.thunder', -1), row('walks.main', ['nowhere']), row('walks.main', ['link', 'link']), row('walks.stay.copper', 900), row('walks.stay.ride', 20), row('walks.voice.copper', 'javascript:x'), row('walks.stay.copper', 20, 'museum;lang:hi'),
    row('pictures.focus', [0.5]), row('pictures.focus', [0.5, 1.2], 'work:files/a.jpg'), row('pictures.focus', [0.5, 0.5]), row('pictures.focus', ['0', 0], 'work:files/a.jpg'), row('sky.moon', 1.2, 'museum;hour:night')]), undefined)
})
it('shows the sun of the place set for everybody', () => { hold([row('sky.place', 'museum'), row('sky.lat', 28.61), row('sky.lon', 77.21)]); assert.deepEqual(placeSet(), { lat: 28.61, lon: 77.21, name: '' }) })
it('takes rain and storm away, by a link too', () => { hold([row('sky.rain', false), row('sky.weather', 'storm')]); assert.deepEqual(skiesShown(), ['clear']); for (const w of ['rain', 'storm'] as const) assert.equal(openSky(w, skiesShown()), 'clear') })
it('draws the moon larger and in another phase, in one program', () => {
  hold([row('sky.moon', 1.5), row('sky.moonPhase', 'half')]); const s = skied(FS); assert.ok(s.includes('sqrt(z)/1.5000/')); assert.ok(s.includes('max(a-10.6250,0.)')); assert.match(s, /vec3 l=pow\(texture\(uMoon[^;]*smoothstep[^;]*;return mix\(c,l\+c/); assert.ok(s.includes('m>.9)c=moonFace')); assert.ok(s.includes('p.x*2.06*1.0000')); even(s)
  // full moon of 23 January 2027 and new moon of 7 January 2027, to a day
  const at = (d: string) => Math.abs(moonAngle('real', Date.parse(d))), day = (2 * Math.PI) / 29.53; assert.ok(at('2027-01-22T12:17:00Z') < day); assert.ok(Math.PI - at('2027-01-07T20:24:00Z') < day)
})
it('finds each of its places exactly once in its program as that is really built', () => { for (const [k, p] of Object.entries(TWEAKED)) assert.equal((k === 'grade' ? FILM : ['has', 'tint', 'rough'].includes(k) ? WORK_FS : FS).split(p.at).length, 2, k) })
it('gives each hour its own sky in the one program', () => {
  hold([row('sky.sun', 0.5, 'museum;hour:night'), row('sky.clouds', 0.4)]); const s = skied(FS); even(s)
  assert.ok(s.includes('mix(1.,(1.0000*(1.-uHours.x-uHours.y)+0.5000*uHours.x+1.0000*uHours.y),pow(a,64.))')); assert.ok(s.includes('.75-.6*0.4000'))
})
it('hears each sound as loud as it is set for the room and the hour', () => {
  hold([row('sound.rain', 0.5), row('sound.rain', 0, 'room:lamps'), row('sound.wind', 0.4, 'museum;hour:night'), row('rooms.light', 1.3, 'room:copper;hour:night')])
  assert.deepEqual([setting('sound', 'rain', { room: 'lamps' }), setting('sound', 'rain', { room: 'link' })], [0, 0.5]); stand({ hour: 'night', room: 'copper' }); assert.deepEqual([setting('sound', 'wind'), setting('rooms', 'light')], [0.4, 1.3]); stand({ hour: 'gold' }); assert.deepEqual([setting('sound', 'wind'), setting('rooms', 'light')], [1, 1])
  const code = fs.readFileSync('src/metal/sound/index.ts', 'utf8'); for (const k of ['crickets', 'rain', 'thunder', 'work']) assert.match(code, new RegExp(`(this\\.set\\(l\\)|own)\\.${k}\\b`), k)
  assert.match(fs.readFileSync('src/metal/games/kit.ts', 'utf8'), /setting\('sound', 'work'\)/)
})
it('lists the stops of the short tour by their own names', () => assert.deepEqual(SETTINGS.walks.fields.main.kind === 'list' && SETTINGS.walks.fields.main.options.map(([id]) => id), STOPS.map((s) => s.id)))
it('leads through the stops the curators chose, in their order, and never into a closed room', () => {
  hold([row('walks.main', ['gong', 'copper', 'link'])]); assert.deepEqual(ids(placesFor(PIECES)), ['gong', 'copper', 'link'])
  hold([row('walks.main', ['gong', 'copper', 'link']), row('rooms.closed', ['copper'])]); assert.deepEqual(ids(placesFor(PIECES)), ['gong', 'link'])
  hold([row('walks.long', ['iron', ' ', 'nowhere', 'gong'])]); assert.deepEqual(longLines(), ['iron', 'nowhere', 'gong']); assert.deepEqual(longOpen(PIECES), ['iron', 'gong'])
})
it('stays longer at a stop, but never too short for what happens there', () => {
  const [copper] = placesFor(PIECES).filter((p) => p.stop.id === 'copper'), text = wordsAt(copper, EN).text, made = staying(copper, text)
  hold([row('walks.stay.copper', 60)]); assert.equal(staying(copper, text), 60); hold([row('walks.stay.copper', 1)]); assert.equal(staying(copper, text), made)
})
it('plays the recording of a stop in the language of the visitor, or that of its room, or none', () => {
  const all = placesFor(PIECES), at = (id: string) => all.find((p) => p.stop.id === id)!
  hold([row('walks.voice.hollow', '/media/a-hi.mp3', 'museum;lang:hi'), row('walks.voice.copper', '/media/b.mp3'), row('rooms.spoken', '/media/room.mp3', 'room:copper'), row('rooms.spoken', '/media/round.mp3', 'room:round')])
  assert.deepEqual([recordingAt(at('hollow'), 'hi'), recordingAt(at('hollow'), 'en'), recordingAt(at('hollow'), 'ta')], ['/media/a-hi.mp3', '', '']); assert.deepEqual([recordingAt(at('copper'), 'en'), recordingAt(at('copper'), 'hi'), recordingAt(at('round'), 'en')], ['/media/b.mp3', '', '/media/round.mp3'])
})
it('keeps the most important place of a picture in sight, by the name of its file', () => {
  const rows = cleanRows([row('pictures.focus', [0.375, 0.2], 'work:files/pot-1a2b3c4d.webp')])!; assert.equal(fileOf('https://a.example/x/artworks/pot-1a2b3c4d.webp?v=2'), 'pot-1a2b3c4d.webp')
  assert.deepEqual(focusOf('https://a.example/x/artworks/pot-1a2b3c4d.webp', rows), { objectPosition: '37.5% 20%' }); assert.equal(focusOf('/media/other.webp', rows), undefined); assert.equal(focusOf('', rows), undefined)
  const said = { categories: [], orders: [], stones: [], finishes: [], tallest: 300, promise: '', asks: true }; assert.equal('focus' in offerOf({ ...said, focus: [] }), false); assert.deepEqual(offerOf({ ...said, focus: focusRows([...rows, row('sky.moon', 1.2)]) }).focus, rows)
})
it('finds a way from every stop to every other one of the same storey, so that they may stand in any order', () => {
  const r = robot(FIRST), all = placesFor(PIECES).filter((p) => !p.stop.ride), at = (id: string) => { const [x, z, , , y] = all.find((p) => p.stop.id === id)!.pose; return { x, y, z } }
  for (const [gong, middle] of [['mouth', 'round'], ['lamp', 'images']] as const) {
    r.gong.set(gong); const low = at(middle).y; for (const p of all) if (p.stop.id !== middle && (low < 1 ? p.pose[4] < 1 : p.pose[4] > 1)) for (const [a, b] of [[middle, p.stop.id], [p.stop.id, middle]]) assert.ok(r.way.find(at(a), at(b))?.whole, `${a} to ${b}`)
  }
})

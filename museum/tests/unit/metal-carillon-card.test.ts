import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { en, ROOMS } from '../../src/metal/i18n/en'
import { HEARD, ofMoment, ofRoom } from '../../src/metal/sound/captions'
import { besideBells, bellOfKey, CHIMES } from '../../src/metal/ui/chimes'
import { CARILLON } from '../../src/metal/world/carillon'
import { FLOORS } from '../../src/metal/world/plan'

const src = (f: string) => readFileSync(new URL(`../../src/metal/${f}`, import.meta.url), 'utf8')
test('the card names the eight bells in the order in which they hang', () => {
  assert.deepEqual(CHIMES, ['sa', 're', 'ga', 'ma', 'pa', 'dha', 'ni', 'high']); assert.equal(CHIMES.length, CARILLON.length)
  for (const n of CHIMES) assert.ok(`note.${n}` in en, n)
})
test('keys 1 to 8 strike them, in the row above the letters and in the block of figures', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map((n) => [bellOfKey(`Digit${n}`), bellOfKey(`Numpad${n}`)]), [1, 2, 3, 4, 5, 6, 7, 8].map((n) => [n, n]))
  for (const c of ['Digit0', 'Digit9', 'KeyB', 'F1', 'Numpad0', '']) assert.equal(bellOfKey(c), 0, c)
})
test('the card stands there near the bells on the Lip, and nowhere below or across from them', () => {
  const [x, , z] = CARILLON[3].at
  assert.ok(besideBells({ x, y: FLOORS.market, z })); assert.ok(!besideBells({ x, y: 0, z })); assert.ok(!besideBells({ x: -x, y: FLOORS.market, z }))
  assert.match(src('ui/StoneApp.tsx'), /<Carillon \/>/)
})
test('what is struck there, and the fire, are told in words', () => {
  assert.equal(ofMoment({ k: 'chime', n: 3 }), 'chime'); assert.deepEqual(ofRoom('fire'), ['fire', 'hammer']); for (const h of HEARD) assert.ok(`heard.${h}` in en, h)
})
test('no text says that a part of the museum will open later, or names what does not stand in its room', () => {
  assert.doesNotMatch(en['tour.ride'], /later/); /* only the two gongs sound in the ring of the struck, only the two great horns in that of the blown */ assert.doesNotMatch(ROOMS.struck.about, /struck here/); assert.match(ROOMS.struck.about, /one of the two gongs, and it sounds/); assert.match(ROOMS.blown.about, /one of the two great horns, and it sounds/); assert.doesNotMatch(ROOMS.shield.about, /balcony/i); assert.doesNotMatch(ROOMS.hours.about, /sunlight/); assert.doesNotMatch(ROOMS.heavens.line, /globe|astrolabe/i)
})

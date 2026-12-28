import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { hourAt, OPEN, openHour, openSky, SKIES } from '../../src/metal/sky/sun'
import { bellOfKey } from '../../src/metal/ui/chimes'

test('an hour is offered only when it is proven; the evening always is, and stands in for the others', () => {
  assert.ok(OPEN.includes('gold') && SKIES.includes('clear')); assert.equal(openHour('night', ['gold']), 'gold'); assert.equal(openHour('day', ['gold', 'night']), 'gold'); assert.equal(openHour('night', ['gold', 'night']), 'night')
  assert.equal(hourAt(60, ['gold', 'night']), 'gold'); assert.equal(hourAt(-20, ['gold', 'night']), 'night'); assert.equal(openSky('storm', ['clear', 'rain']), 'rain'); assert.equal(openSky('storm', ['clear']), 'clear')
})
test('beside the carillon the figures play the bells, and only elsewhere choose the hour', () => {
  assert.deepEqual([1, 2, 3, 8, 9].map((n) => bellOfKey(`Digit${n}`)).map(Boolean), [true, true, true, true, false])
  // the card listens before everything else and lets nothing through; the keys of the hour listen after it, on the same document
  const card = fs.readFileSync('src/metal/ui/Carillon.tsx', 'utf8'), app = fs.readFileSync('src/metal/ui/StoneApp.tsx', 'utf8')
  assert.match(card, /addEventListener\('keydown', f, true\)/); assert.match(card, /e\.preventDefault\(\); e\.stopPropagation\(\)/); assert.match(app, /document\.addEventListener\('keydown', keys\)/)
})
test('the film turns no hour that it does not name, and none that is not open', () => {
  const film = fs.readFileSync('src/metal/engine/film.ts', 'utf8'); assert.match(film, /let hr: Hour \| null = null/); assert.match(film, /if \(this\.hours && hr && hr !== this\.hour\)/); assert.match(film, /setHour\(openHour\(hr\)\)/)
})
test('the lamp one carries has its key, and the help names it, as soon as there is a night to carry it through', () => {
  assert.match(fs.readFileSync('src/metal/ui/StoneApp.tsx', 'utf8'), /k === 'f'\) \{ if \(HOURS_OPEN\) set\(\{ torch: !get\(\)\.torch \}\)/)
  const help = fs.readFileSync('src/metal/ui/Help.tsx', 'utf8'); assert.match(help, /\['torch\.carry', null, \['F'\]\]/); assert.match(help, /'torch\.carry': \(\) => HOURS_OPEN/)
})

import assert from 'node:assert/strict'
import test from 'node:test'
import drawn from '../../src/metal/world/drawn.json'

// Every ring is opened for this file alone, before the plan is read.
;(drawn as { finished?: string[] }).finished = ['fire', 'house', 'market', 'field', 'voice', 'body', 'sky', 'hold']
const load = async () => ({ ...(await import('../../src/metal/world/plan')), ...(await import('../../src/metal/tour/long')), ...(await import('../../src/metal/tour/stops')), ...(await import('../../src/metal/i18n/core')), ...(await import('../../src/metal/content/seed')), ...(await import('../../src/metal/sutradhar/shown')) })

test('with every ring open each line of the long tour is a stop with its words, and it takes about an hour', async () => {
  const { LONG, stopsOf, placesFor, wordsAt, staying, minutesOf, longStops, bundledContent, tongue, ENGLISH, PLAN, FIRST } = await load(), pieces = bundledContent().pieces, en = tongue('en', ENGLISH)
  const obs = PLAN.stands.filter((s) => FIRST(s.room)).map((s) => ({ x: s.x, z: s.z, r: s.r, y0: s.floor - 0.2, y1: s.floor + 2.4 })), places = placesFor(pieces, stopsOf(LONG, pieces, obs)), there = new Set(places.map((p) => p.stop.id))
  // the stall waits for the Lip, which does not open with the rings
  assert.deepEqual(LONG.filter((l) => !there.has(l)), ['market']); assert.equal(new Set(LONG).size, LONG.length)
  for (const p of places) assert.ok(wordsAt(p, en, pieces).text || p.stop.id === 'leaves', p.stop.id)
  const stood = places.reduce((n, p) => n + staying(p, wordsAt(p, en, pieces).text), 0) / 60; console.log(`${places.length} stops, ${stood.toFixed(1)} minutes standing, said to take ${minutesOf(places.length)}`)
  assert.equal(longStops(pieces), places.length); assert.ok(minutesOf(places.length) >= 50 && minutesOf(places.length) <= 65)
})
test('the long tour goes through every room that is told of', async () => {
  const { LONG, ZONES } = await load(); const told = new Set(LONG)
  assert.deepEqual(ZONES.map((z) => z.id).filter((z) => !told.has(z) && !['cymbals', 'gong', 'dancer', 'bazaar', 'treasury', 'drawers', 'carillon'].includes(z)), [])
})
test('a room that is closed is left out, with its works', async () => {
  const { LONG, stopsOf, placesFor, longStops, bundledContent, notBuilt } = await load(), pieces = bundledContent().pieces
  try { notBuilt(['house']); const ids = placesFor(pieces, stopsOf(LONG, pieces, [])).map((p) => p.stop.id); for (const id of ['house', 'd968b149', 'f9d8dcff']) assert.ok(!ids.includes(id), id); assert.ok(ids.includes('table')); assert.equal(longStops(pieces), ids.length) } finally { notBuilt([]) }
})

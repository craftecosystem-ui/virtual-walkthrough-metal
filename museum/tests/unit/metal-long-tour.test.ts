import assert from 'node:assert/strict'
import test from 'node:test'
import drawn from '../../src/metal/world/drawn.json'

const kept = new Map<string, string>(); Object.assign(globalThis, { localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k), clear: () => kept.clear() } })
// Every ring is opened for this file alone, before the plan is read.
;(drawn as { finished?: string[] }).finished = ['fire', 'house', 'market', 'field', 'voice', 'body', 'sky', 'hold']
const load = async () => ({ ...(await import('../../src/metal/world/plan')), ...(await import('../../src/metal/tour/long')), ...(await import('../../src/metal/tour/stops')), ...(await import('../../src/metal/i18n/core')), ...(await import('../../src/metal/content/seed')), ...(await import('../../src/metal/sutradhar/shown')) })

test('with every ring open each line of the long tour is a stop with its words, and it takes about an hour', async () => {
  const { LONG, stopsOf, placesFor, wordsAt, staying, minutesOf, longOpen, bundledContent, tongue, ENGLISH, PLAN, FIRST, STATION_BY_ID } = await load(), pieces = bundledContent().pieces, en = tongue('en', ENGLISH)
  const obs = PLAN.stands.filter((s) => FIRST(s.room)).map((s) => ({ x: s.x, z: s.z, r: s.r, y0: s.floor - 0.2, y1: s.floor + 2.4 })), places = placesFor(pieces, stopsOf(LONG, pieces, obs)), there = new Set(places.map((p) => p.stop.id))
  // the stall waits for the Lip, which does not open with the rings
  assert.deepEqual(LONG.filter((l) => !there.has(l)), STATION_BY_ID.market ? [] : ['market']); assert.equal(new Set(LONG).size, LONG.length)
  for (const p of places) assert.ok(wordsAt(p, en, pieces).text || p.stop.id === 'leaves', p.stop.id)
  const stood = places.reduce((n, p) => n + staying(p, wordsAt(p, en, pieces).text), 0) / 60; console.log(`${places.length} stops, ${stood.toFixed(1)} minutes standing, said to take ${minutesOf(places.length)}`)
  assert.deepEqual(longOpen(pieces), places.map((p) => p.stop.id)); assert.ok(minutesOf(places.length) >= 50 && minutesOf(places.length) <= 65)
})
test('the long tour goes through every room that is told of', async () => {
  const { LONG, ZONES } = await load(); const told = new Set(LONG)
  assert.deepEqual(ZONES.map((z) => z.id).filter((z) => !told.has(z) && !['cymbals', 'gong', 'dancer', 'bazaar', 'treasury', 'drawers', 'carillon'].includes(z)), [])
})
test('a room that is closed is left out, with its works', async () => {
  const { LONG, stopsOf, placesFor, longOpen, leftAt, keepStop, bundledContent, notBuilt } = await load(), pieces = bundledContent().pieces
  try { notBuilt(['house']); const ids = placesFor(pieces, stopsOf(LONG, pieces, [])).map((p) => p.stop.id); for (const id of ['house', 'd968b149', 'f9d8dcff']) assert.ok(!ids.includes(id), id); assert.ok(ids.includes('table')); assert.deepEqual(longOpen(pieces), ids)
    // left at the House, which has closed since: one goes on with the next open stop
    keepStop('house'); assert.equal(longOpen(pieces)[leftAt(longOpen(pieces))], 'table') } finally { notBuilt([]); keepStop(null) }
})
test('whoever leaves the long tour may go on at that stop later, and after its end it begins anew', async () => {
  const { leftAt, keepStop, longOpen, bundledContent } = await load(), open = longOpen(bundledContent().pieces)
  assert.equal(leftAt(open), 0); keepStop('81441583'); assert.equal(open[leftAt(open)], '81441583'); keepStop('link'); assert.equal(leftAt(open), 0); keepStop('81441583'); keepStop(null); assert.equal(leftAt(open), 0)
  localStorage.setItem('metal.tour', 'something else'); assert.equal(leftAt(open), 0); localStorage.clear()
})
test('in Hindi, Tamil and Urdu every stop tells its words in that language, and a voice reads them so', async () => {
  const { LONG, stopsOf, placesFor, wordsAt, WORDS, tongue, bundledContent } = await load(), pieces = bundledContent().pieces, places = placesFor(pieces, stopsOf(LONG, pieces, [])), own = { hi: /[\u0900-\u097f]/, ta: /[\u0b80-\u0bff]/, ur: /[\u0600-\u06ff]/ }
  for (const l of ['hi', 'ta', 'ur'] as const) {
    const w = tongue(l, await WORDS[l]!()), english: string[] = []
    for (const p of places) { const q = wordsAt(p, w, pieces); if (!own[l].test(q.title) || (q.text && !own[l].test(q.text)) || (q.aloud && q.aloud.lang !== l)) english.push(p.stop.id) }
    assert.deepEqual(english, [], l)
  }
})

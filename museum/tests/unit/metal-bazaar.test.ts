/** The bazaar on the Lip: its stall can be reached, its shelves are not bare, and every word of it is there in every language. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LANGS, load } from '../../src/metal/i18n/core'
import { seedListings } from '../../src/metal/market/seed'
import { market } from '../../src/metal/market/said/en'
import { SAID } from '../../src/metal/market/said'
import fs from 'node:fs'
import type { PublicListing } from '../../src/metal/market/types'
import { modelOf, drawnIn, WARE_IDS, wareOf, WARES } from '../../src/metal/market/wares'
import { listingIn, priceIn, sayIn } from '../../src/metal/market/words'
import { MOTIF } from '../../src/metal/ui/seals'
import { before } from '../../src/metal/world/before'
import { lay } from '../../src/metal/world/layout'
import { EVERY_STATION, gongOf, layoutOf, openOf, PLAN, stationIn, WHOLE } from '../../src/metal/world/plan'

const holes = (s: string) => [...new Set(s.match(/\{\w+\}/g) ?? [])].sort().join()
test('the stall stands in the bazaar, one can stand before its counter, and it has its seal and its name in every language', async () => {
  const s = EVERY_STATION.find((q) => q.kind === 'market')!, whole = lay(layoutOf(WHOLE, gongOf(WHOLE))), at = before([{ x: s.x, z: s.z, r: s.r }], s, s.r + 1.2, 1.1, whole)
  assert.ok(at && !s.waits); assert.equal(whole.zoneAt(s.x, s.z, s.y), 'bazaar'); const r = Math.hypot(at[0], at[1]); assert.ok(r > 60.5 && r < 61.9, `on the walk, before the counter: ${r}`); assert.ok(MOTIF[s.id])
  for (const { id } of LANGS) { const { t } = await load(id); assert.ok(t('todo.market'), id) }
})
test('a station is shown only where its floor is open, not where the stairs to it are', () => {
  for (const s of EVERY_STATION) assert.ok(stationIn(s, WHOLE), s.id); const s = EVERY_STATION.find((q) => q.kind === 'market')!
  assert.equal(stationIn(s, openOf({ rooms: PLAN.rooms })), PLAN.rooms.some((r) => r.id === 'lip-west' && openOf({ rooms: PLAN.rooms })(r.id)))
})
test('the shelves are not bare: every ware has a picture, a shape and words, and a price is never more than an estimate', () => {
  const all = seedListings(); assert.equal(all.length, 12); assert.equal(new Set(all.map((l) => l.id)).size, 12)
  for (const l of all) { const w = wareOf(l.id)!; assert.ok(l.title && l.description && fs.statSync(`src/metal/market/stills/${w}.webp`).size > 2000, l.id); assert.equal(drawnIn(modelOf(w).src), w); assert.equal(l.confirmed, false); assert.equal(l.availability, 'ask'); assert.ok(!l.price || l.guide, l.id); assert.equal(!!l.price, WARES[w].price > 0) }
  assert.match(priceIn(sayIn('en', null), { minor: 120000, currency: 'INR' }, true), /^About .*1,200$/)
})
test('no word of the bazaar is missing in any language, and none has lost what is filled in', async () => {
  const keys = Object.keys(market) as (keyof typeof market)[]
  for (const { id } of LANGS) { if (id === 'en') continue; const own = await SAID[id]?.(); assert.ok(own, id); assert.deepEqual(Object.keys(own).sort(), [...keys].sort(), id); for (const k of keys) { assert.ok(own[k].trim(), `${id} ${k}`); assert.equal(holes(own[k]), holes(market[k]), `${id} ${k}`) } }
})
test('a ware is told in the language of the visitor until a curator writes it anew', async () => {
  const hi = sayIn('hi', await SAID.hi!()), l = seedListings()[0] as PublicListing; assert.equal(listingIn(hi, l).title, hi(`ware.${WARE_IDS[0]}`)); assert.equal(listingIn(hi, { ...l, title: 'New' }).title, 'New')
})
test('in a line from right to left a price is one piece, the sign before the number', async () => {
  for (const id of ['ur', 'ks', 'sd'] as const) assert.match(priceIn(sayIn(id, await SAID[id]!()), { minor: 450000, currency: 'INR' }, true), /\u2066₹\s?4,500\u2069/, id)
})

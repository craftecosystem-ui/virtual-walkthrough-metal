import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkFit, freeSlots, hasPlace } from '../../src/metal/content/fit'
import { raise, SLOT_BY_ID } from '../../src/metal/world/plan'

const CASED = 'brass-3', BARE = 'brass-4', dims = { w: 0.026, h: 0.026, d: 0.004, triangles: 1, bytes: 1 }
const coin = (i: number, slot: string, own?: { turn?: [number, number, number]; shift?: [number, number, number] }) => ({ id: `c${i}`, title: `Coin ${i}`, slot, model: '/media/c.glb', height: 0.026, dims, own }), coins = (n: number, slot: string) => Array.from({ length: n }, (_, i) => coin(i, slot))
const stops = (all: ReturnType<typeof coin>[], p = all[all.length - 1]) => checkFit(p, all).filter((q) => q.level === 'block' && q.field === 'slot').map((q) => q.message)
const s = SLOT_BY_ID[CASED], was = { ...s }; raise(CASED, 1, undefined, undefined, undefined, { case: [0.52, 0.064, 0.52] }); test.after(() => { delete s.case; Object.assign(s, was) })

test('up to six works stand in a case, and nowhere else more than one', () => {
  for (let n = 1; n <= 5; n++) assert.deepEqual(stops(coins(n, CASED)), []); assert.doesNotMatch(stops(coins(6, CASED)).join(), /in one case/); assert.match(stops(coins(7, CASED)).join(), /7 works in one case, 6 at most/)
  assert.deepEqual(stops(coins(1, BARE)), []); assert.match(stops(coins(2, BARE)).join(), /already stands here/)
  assert.ok(hasPlace(CASED, coins(5, CASED)) && !hasPlace(CASED, coins(6, CASED)) && hasPlace(BARE, []) && !hasPlace(BARE, coins(1, BARE)))
})
test('a work that does not fit the case is told to the staff, and only its own faults', () => {
  const all = [coin(0, CASED), coin(1, CASED), coin(2, CASED, { shift: [0, 0.05, 0] })]; assert.match(stops(all).join(), /Coin 2.*through the lid/); assert.deepEqual(stops(all, all[0]), []); assert.match(stops(all.slice(0, 2).concat(coin(2, CASED, { shift: [-0.13, 0, 0] }))).join(), /runs into/)
})
test('a new work is offered an empty stand before a case with room left', () => {
  const free = freeSlots(coins(2, CASED)).map((q) => q.id); assert.equal(free.at(-1), CASED); assert.ok(!freeSlots(coins(6, CASED)).some((q) => q.id === CASED)); assert.ok(!freeSlots(coins(1, BARE)).some((q) => q.id === BARE))
})

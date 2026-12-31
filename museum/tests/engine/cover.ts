import assert from 'node:assert/strict'
import { test } from 'node:test'
import { hear } from '../../src/metal/engine/again'
import { coverOf } from '../../src/metal/engine/cover'
import { set } from '../../src/metal/engine/state'
import { ASKS_ANEW, LIFTS, Patience, Vain } from '../../src/metal/engine/without'

/** The engine's own answer, with a room and works that are made up. */
const cover = async (o: { there: () => boolean; near: () => boolean; settled: () => number; steps?: () => number }) => {
  globalThis.requestAnimationFrame ??= (() => 0) as never; const { Engine } = await import('../../src/metal/engine/engine'); const e = Object.create(Engine.prototype) as { coverEnded(ms: number): boolean; readonly fitToSee: boolean }
  Object.assign(e, { film: { playing: false }, flight: null, visitor: { pos: { x: 0, y: 0, z: 20 } }, cover: new Patience(), lifted: false, sight: null, sightIn: () => null, sees: () => ['round'], house: { missing: () => [], waitedIn: (r: unknown) => r, there: o.there, share: () => 0.5, steps: o.steps ?? (() => 0), awaits: () => [] }, works: { lacks: (eye: { y: number }) => { assert.equal(eye.y, 1.62); return o.near() }, get settled() { return o.settled() } } }); return e
}
test('the time it takes never lifts the cover while works still come: one that settles every 3 seconds for 200 holds it to the end', async (c) => {
  let t = 0; c.mock.method(performance, 'now', () => t); c.mock.method(console, 'warn', () => {}); const e = await cover({ there: () => true, near: () => t < 200000, settled: () => Math.floor(t / 3000) })
  while (coverOf(e.fitToSee, t, e.coverEnded(t)).stays) { t += 1000; assert.ok(t <= 200000, 'waits when all are here') } assert.equal(t, 200000)
})
test('a room whose files are all here and whose shapes are made ready one by one holds the cover, longer than nothing may move; when that stops too, it lifts', async (c) => {
  let t = 0; c.mock.method(performance, 'now', () => t); c.mock.method(console, 'warn', () => {}); const until = async (ready: number, stops: number) => { t = 0; const e = await cover({ there: () => t >= ready, near: () => false, settled: () => 0, steps: () => Math.floor(Math.min(t, stops) / 5000) }); while (coverOf(e.fitToSee, t, e.coverEnded(t)).stays) t += 1000; return t }
  assert.equal(await until(90000, 90000), 90000, 'whole when it lifts'); assert.equal(await until(300000, 20000), 51000, 'nothing moves any more'); assert.equal(await until(300000, 300000), 300000, 'five minutes on a slow line, and nothing unfinished is seen')
})
test('the house counts the steps of the rooms that are waited for, and of no others', async () => {
  globalThis.requestAnimationFrame ??= (() => 0) as never; const { House } = await import('../../src/metal/engine/house'), h = Object.create(House.prototype) as { steps(z: string): number; turn(s: object): Promise<unknown> }
  const s = [{ id: 'a', state: 'coming', pictures: [] }, { id: 'b', state: 'here', pictures: [] }, { id: 'c', state: 'coming', pictures: [] }]; Object.assign(h, { suites: s, e: { hidden: true }, needed: (q: { id: string }) => q.id !== 'c' }); assert.equal(h.steps('round'), 0)
  for (const q of s) await h.turn(q); await h.turn(s[0]); assert.equal(h.steps('round'), 2)
})
test('the room and every work in sight hold the cover', async () => {
  let there = false, near = true; const e = await cover({ there: () => there, near: () => near, settled: () => 0 }); assert.equal(e.fitToSee, false); there = true; assert.equal(e.fitToSee, false); near = false; assert.equal(e.fitToSee, true)
})
test('a work in sight without its far form keeps the cover until nothing moves any more; one behind a wall, in a hall out of sight, or known not to come does not', async (c) => {
  let t = 0; c.mock.method(performance, 'now', () => t); c.mock.method(console, 'warn', () => {}); const { Works } = await import('../../src/metal/engine/works')
  const work = (room: string, zone: string, o = {}) => ({ far: null, near: null, full: null, lost: -1e9, radius: 0.5, slot: { room, zone, x: 3, y: 0, z: 22 }, ...o }), w = Object.create(Works.prototype) as { placed: Map<string, object>; large: Map<string, object>; lacks(e: object, z: string[], r: Set<string> | null): boolean }; w.large = new Map(); w.placed = new Map()
  const eye = { x: 8, y: 1.62, z: 20 }, lacks = (...l: object[]) => { w.placed = new Map(l.map((q, i) => [String(i), q])); return w.lacks(eye, ['round'], new Set(['round'])) }
  assert.equal(lacks(work('round', 'round')), true); assert.equal(lacks(work('round', 'round', { far: {} })), false, 'its far form is enough'); assert.equal(lacks(work('iron', 'iron')), false); assert.equal(lacks(work('mouth-south', 'round')), false, 'behind a wall'); assert.equal(lacks(work('round', 'round', { lost: 5 })), false); const over = work('round', 'round', { slot: { room: 'round', zone: 'round', x: 27, y: 0, z: -11 } }); assert.equal(lacks(over), true); w.placed = new Map([['0', over]]); assert.equal(w.lacks({ x: -27, y: 1.62, z: 11 }, ['round'], new Set(['round'])), false, 'behind the core of the great bell')
  const e = await cover({ there: () => true, near: () => lacks(work('round', 'round')), settled: () => Math.floor(Math.min(t, 180000) / 3000) }); while (coverOf(e.fitToSee, t, e.coverEnded(t)).stays) t += 1000; assert.equal(t, 211000)
})
test('behind the cover the works in sight are asked for first, however near others are', async () => {
  const { Works } = await import('../../src/metal/engine/works'), asked: string[] = [], work = (id: string, room: string, z: number) => ({ id, far: null, near: null, full: null, lost: -1e9, state: 0, radius: 0.5, slot: { room, zone: room, x: 0, y: 0, z } })
  const all = [work('beside, behind a wall', 'iron', 21), work('far off, in sight', 'round', 32), work('near, in sight', 'round', 24), work('sold out', 'round', 23)]; all[3].lost = performance.now()
  const w = Object.create(Works.prototype) as { stream(s: string[], most: number, v: object | null): void }, now = { n: 0 }; Object.assign(w, { placed: new Map(all.map((q) => [q.id, q])), large: new Map(), e: { house: { hallFirst: false }, camera: { position: { x: 0, y: 1.62, z: 20 }, matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] } } }, tidy: () => {}, due: () => () => 'far', folded: () => false, apart: (q: { slot: { z: number } }) => q.slot.z - 20, fetch: (q: { id: string; state: number }) => { asked.push(q.id); q.state = 3; now.n++ } }); Object.defineProperty(w, 'busy', { get: () => now.n, set: () => {} })
  w.stream(['iron', 'round'], 12, { eye: { x: 0, y: 1.62, z: 20 }, zones: ['round'], rooms: new Set(['round']) }); assert.deepEqual(asked, ['near, in sight', 'far off, in sight', 'beside, behind a wall'])
  asked.length = 0; now.n = 0; for (const q of all) q.state = 0; w.stream(['iron', 'round', 'chain'], 12, { eye: { x: 0, y: 1.62, z: 20 }, zones: ['round'], rooms: new Set(['round']), only: 'chain' }); assert.deepEqual(asked, ['near, in sight', 'far off, in sight'], 'in the open air nothing else until the cover lifts')
})
test('under a cover the number goes on while the works in sight come, also when the hall itself is here', async () => {
  const { Works } = await import('../../src/metal/engine/works'), work = (o = {}) => ({ far: null, near: null, full: null, lost: -1e9, radius: 0.5, slot: { room: 'round', zone: 'round', x: 3, y: 0, z: 22 }, ...o }), l = [work(), work(), work(), work(), work({ slot: { room: 'iron', zone: 'iron', x: 3, y: 0, z: 22 } })]
  const w = Object.create(Works.prototype) as { hereOf(v: object): number }; Object.defineProperty(w, 'all', { value: l }); const view = { eye: { x: 8, y: 1.62, z: 20 }, zones: ['round'], rooms: new Set(['round']) }, seen = [w.hereOf(view)]; for (const q of l.slice(0, 3)) { q.far = {} as never; seen.push(w.hereOf(view)) } l[3].lost = 5; seen.push(w.hereOf(view)); assert.deepEqual(seen, [0, 0.25, 0.5, 0.75, 1]); l.length = 0; assert.equal(w.hereOf(view), 1)
})
test('a room that has just opened does not go dark again for a work two rooms away in the same zone, only for one that can be seen', async (c) => {
  c.mock.method(performance, 'now', () => 1000); const { Works } = await import('../../src/metal/engine/works'), work = (room: string, o = {}) => ({ far: null, near: null, full: null, lost: -1e9, radius: 0.5, slot: { room, zone: 'round', x: 3, y: 0, z: 22 }, ...o })
  const w = Object.create(Works.prototype) as { placed: Map<string, object>; large: Map<string, object>; e: object; bare(z: string[]): boolean }; w.large = new Map(); w.e = { camera: { position: { x: 0, y: 1.62, z: 20 } } }; const e = (await cover({ there: () => true, near: () => false, settled: () => 0 })) as unknown as { lacking(z: string): boolean; fitToSee: boolean; works: object; viewFrom: () => object; flight: string | null }
  e.works = w; e.viewFrom = () => ({ eye: { x: 0, y: 1.62, z: 20 }, zones: ['round'], rooms: new Set(['round']) }); const holds = (...l: object[]) => { w.placed = new Map(l.map((q, i) => [String(i), q])) }
  holds(work('round', { far: {} }), work('two rooms away')); assert.equal(w.bare(['round']), true); assert.equal(e.fitToSee, true, 'the cover lifts'); assert.equal(e.lacking('round'), false, 'and the room stays open')
  holds(work('round')); assert.equal(e.fitToSee, false); assert.equal(e.lacking('round'), true, 'one in sight still holds it'); holds(work('round', { far: {} })); assert.equal(e.lacking('round'), false)
})
test('the frame asks for this and not for every work of the zone', async () => { const s = (await import('node:fs')).readFileSync('src/metal/engine/engine.ts', 'utf8'); assert.match(s, /const on = this\.stocked[^;]* bare = on && \(this\.lacking\(at\) \|\|[^;]* waits = on && \(bare \|\|/); assert.ok(!/const waits = [^;]*works\.bare/.test(s)) })
test('the visitor\'s own lamp follows the light a work has: gentle on a dark bronze, strong beside the lamps over the gold, and never so strong that silver burns white', async () => {
  globalThis.requestAnimationFrame ??= (() => 0) as never; const { besideOwn } = await import('../../src/metal/engine/engine'), of = (own: number, material?: string) => Math.round(besideOwn(own, material) * 10) / 10
  assert.deepEqual([0, 7.3, 13.9, 46, 347, 1e4].map((k) => of(k)), [2, 4.3, 6, 10.9, 16, 16]); assert.deepEqual(['Silver', 'Silver, gilding', 'Nickel silver', 'Tin'].map((m) => of(46, m)), [4, 4, 4, 4])
  assert.deepEqual(['Gold, silver', 'Brass, silver', 'Zinc alloy, silver', 'Steel'].map((m) => of(46, m)), [10.9, 10.9, 10.9, 10.9], 'the black of Bidri is no pale metal'); assert.equal(of(2, 'Silver'), of(2, 'Bronze'))
})
test('a work whose file never opens holds neither a room nor a cover longer than fifteen seconds after the last byte; one that has not been asked for yet is waited for', async (c) => {
  globalThis.requestAnimationFrame ??= (() => 0) as never; let t = 1000; c.mock.method(performance, 'now', () => t); const { Works } = await import('../../src/metal/engine/works'), w = Object.create(Works.prototype) as { lacks(eye: object, zones: string[], rooms: null): boolean }
  const q = { far: null, near: null, full: null, lost: -1e9, state: 0, since: undefined as number | undefined, radius: 0.3, slot: { zone: 'gold', room: 'gold', x: 1, y: 9, z: 1 } }; Object.defineProperty(w, 'all', { value: [q] }); const lacks = () => w.lacks({ x: 0, y: 9, z: 0 }, ['gold'], null)
  t = 60000; assert.ok(lacks(), 'not asked for yet'); q.state = 3; q.since = t; assert.ok(lacks()); t += 14900; assert.ok(lacks()); hear(); t += 14900; assert.ok(lacks(), 'on a slow line files still come'); t += 200; assert.ok(!lacks())
})
test('while the hall is lacking no finer picture goes before a first one, not even at the feet; in the dark only what is waited for', async () => {
  const { Pictures } = await import('../../src/metal/engine/light'), p = Object.create(Pictures.prototype) as { only: string | null; bound: boolean; may(q: object, waited: boolean): boolean }, first = { short: true, urgent: true }, other = { short: true }, fine = { short: false }, feet = { short: false, blurred: true }
  p.only = null; for (const q of [first, other, fine, feet]) assert.ok(p.may(q, true)); p.only = 'ahead'; assert.deepEqual([first, other, fine, feet].map((q) => !!p.may(q, true)), [true, true, false, false]); assert.deepEqual([fine, feet].map((q) => !!p.may(q, false)), [false, true])
  p.only = 'dark'; assert.deepEqual([first, other, fine, feet].map((q) => !!p.may(q, true)), [true, false, false, false]); assert.ok(p.may(other, false)); p.bound = true; assert.ok(!p.may(other, false), 'the shapes of what ends the dark are still being read'); p.only = 'way'; assert.deepEqual([first, other, fine, feet].map((q) => !!p.may(q, false)), [true, false, false, true]); p.bound = false; assert.ok(p.may(other, false))
})
test('the doorways of the hall below open only when the open air itself is here, not with the bridges or its far rings', async () => {
  globalThis.requestAnimationFrame ??= (() => 0) as never; const { House } = await import('../../src/metal/engine/house'), h = Object.create(House.prototype) as { suites: object[]; readonly airHere: boolean }
  for (const [state, here] of [['away', false], ['coming', false], ['here', true]] as const) { h.suites = [{ id: 'crossings', state: 'here' }, { id: 'outside-rings', state: 'here' }, { id: 'outside', state }]; assert.equal(h.airHere, here, state) } h.suites = [{ id: 'round', state: 'here' }]; assert.equal(h.airHere, true, 'a museum without open air has open doorways')
})
test('who would not wait stands in the hall as soon as it is here, without its works; without the hall the cover stays for him too', async () => {
  let there = false; const e = await cover({ there: () => there, near: () => true, settled: () => 0 }); set({ eager: true }); try { assert.equal(e.fitToSee, false); there = true; assert.equal(e.fitToSee, true) } finally { set({ eager: false }) } assert.equal(e.fitToSee, false, 'everybody else waits for the works')
})
test('the cover stays as long as one would be set down before a shut door', async () => {
  const e = await cover({ there: () => true, near: () => false, settled: () => 0 }), house = (e as unknown as { house: { shutAhead?: boolean } }).house; house.shutAhead = true; assert.equal(e.fitToSee, false); house.shutAhead = false; assert.equal(e.fitToSee, true)
})
test('the view from the air is never black: the cover stays until what is seen from there is here, and is not lifted by what was seen from the ground', async () => {
  let hollow: string[] = ['outside'], there = false; const e = await cover({ there: () => there, near: () => false, settled: () => 0 }), q = e as unknown as { flight: string; reckoned: string | null; house: object; works: object; awaited: string }
  Object.assign(q.house, { hollow: () => hollow }); Object.defineProperty(q.works, 'bare', { value: () => false }); q.flight = 'chain'; assert.equal(e.fitToSee, false); hollow = []; there = true; assert.equal(e.fitToSee, false, 'the eye has not gone up yet'); q.reckoned = 'chain'; assert.equal(e.fitToSee, true); there = false; assert.equal(e.fitToSee, false); assert.equal(q.awaited, 'chain')
})
test('a door whose works never come holds nobody for ever: after half a minute of silence the cover lifts', async (c) => {
  let t = 0; c.mock.method(performance, 'now', () => t); c.mock.method(console, 'warn', () => {}); hear(); const until = async (steps: () => number) => { t = 0; hear(); const e = await cover({ there: () => true, near: () => false, settled: () => 0, steps }); (e as unknown as { house: { shutAhead: boolean } }).house.shutAhead = true; while (coverOf(e.fitToSee, t, e.coverEnded(t)).stays) { t += 1000; assert.ok(t < 400000, 'it lies for ever') } return t }
  assert.equal(await until(() => 0), 31000); assert.equal(await until(() => Math.floor(Math.min(t, 60000) / 5000)), 91000, 'not while something still comes')
})
test('the first picture of a room does not stand for all of them: the number waits until all are listed, goes on from there without a leap back, and whoever waits for a sign of life sees each picture meanwhile', async () => {
  globalThis.requestAnimationFrame ??= (() => 0) as never; const { House } = await import('../../src/metal/engine/house'), { MADE } = await import('../../src/metal/engine/until'), h = Object.create(House.prototype) as { share(z: string): number; steps(z: string): number }
  const pic = (here: boolean, coming = 0) => ({ want: 0, top: here ? 0 : 99, aim: (k: number) => k, coming }), room = { id: 'sky', state: 'coming', info: { glb: '/rooms/sky/a.glb' }, got: 1, made: 0, steps: 1, pictures: [pic(true)] }; Object.assign(h, { suites: [room], e: { hidden: true }, needed: () => true })
  const first = h.share('heavens'), signs = h.steps('heavens'); assert.ok(first < 0.3, `one picture is not the room: ${first}`); room.pictures.push(pic(true)); assert.equal(h.share('heavens'), first); assert.equal(h.steps('heavens'), signs + 1, 'the wait sees it')
  let last = first; const goesOn = () => { const now = h.share('heavens'); assert.ok(now > last, `${now} after ${last}`); last = now }; room.made = MADE.lamps; goesOn(); room.pictures.push(...Array.from({ length: 18 }, () => pic(false))); room.made = MADE.dressed; goesOn()
  room.pictures[2] = pic(false, 0.5); goesOn(); room.pictures[2] = pic(true); goesOn(); for (let k = 3; k < 20; k++) { room.pictures[k] = pic(true); goesOn() } room.made = 1; goesOn(); assert.equal(last, 1)
})
test('a cover that waits for what nobody has asked for asks for it after five seconds, lifts after fifteen, and writes both down; on whatever is on its way it waits as before', async (c) => {
  let t = 1e6, coming = false, here = false; const said: string[] = [], asked: number[] = []; c.mock.method(performance, 'now', () => t); c.mock.method(console, 'warn', (...a: unknown[]) => { said.push(a.join(' ')) }); hear()
  const make = async (asks: () => void) => { const e = await cover({ there: () => here, near: () => false, settled: () => 0 }), q = e as unknown as { house: object; works: object }; Object.assign(q, { vain: new Vain() }); Object.assign(q.house, { released: false, asksFor: () => { asked.push(t); asks(); return ['lip-far'] }, awaits: () => ['lip-far'] }); Object.defineProperty(q.house, 'nothingComes', { get: () => !coming }); Object.defineProperty(q.works, 'idle', { value: true }); return e }
  const lies = (e: Awaited<ReturnType<typeof make>>, most = 400000) => { const from = t; while (coverOf(e.fitToSee, t - from, e.coverEnded(t - from)).stays) { t += 500; if (t - from > most) return Infinity } return t - from }
  const never = await make(() => {}), took = lies(never); assert.ok(took > LIFTS && took <= LIFTS + 1500, `${took}`); assert.ok(asked.length >= 1 && asked[0] - 1e6 > ASKS_ANEW - 1 && asked[0] - 1e6 < ASKS_ANEW + 1500, `${asked}`); assert.equal((never as unknown as { house: { released: boolean } }).house.released, true); assert.ok(said.some((q) => /nobody had asked for.*lip-far/.test(q)) && said.some((q) => /waited in vain.*lip-far/.test(q)), said.join(' | '))
  t += 1e6; hear(); const cures = await make(() => { here = true }), quick = lies(cures); assert.ok(quick > ASKS_ANEW - 1 && quick <= ASKS_ANEW + 1500, `${quick}`)
  t += 1e6; here = false; coming = true; hear(); asked.length = 0; const slow = await make(() => {}), waits = lies(slow); assert.ok(waits > 30000 && !asked.length, `${waits}: a file that is on its way is waited for as before`)
})

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { coverOf } from '../../src/metal/engine/cover'
import { Patience } from '../../src/metal/engine/without'

/** The engine's own answer, with a room and works that are made up. */
const cover = async (o: { there: () => boolean; near: () => boolean; settled: () => number }) => {
  globalThis.requestAnimationFrame ??= (() => 0) as never; const { Engine } = await import('../../src/metal/engine/engine'); const e = Object.create(Engine.prototype) as { coverEnded(ms: number): boolean; readonly fitToSee: boolean }
  Object.assign(e, { film: { playing: false }, flight: null, visitor: { pos: { x: 0, y: 0, z: 20 } }, cover: new Patience(), lifted: false, sight: null, sightIn: () => null, sees: () => ['round'], house: { there: o.there, share: () => 0.5, awaits: () => [] }, works: { lacks: (eye: { y: number }) => { assert.equal(eye.y, 1.62); return o.near() }, get settled() { return o.settled() } } }); return e
}
test('one clock for each cover, never set back: a work that settles every 3 seconds for 200 does not hold it longer than two minutes', async (c) => {
  let t = 0; c.mock.method(performance, 'now', () => t); c.mock.method(console, 'warn', () => {}); const e = await cover({ there: () => true, near: () => t < 200000, settled: () => Math.floor(t / 3000) })
  while (coverOf(e.fitToSee, t, e.coverEnded(t)).stays) { t += 1000; assert.ok(t <= 200000, 'waits as long as the works settle') } assert.equal(t, 121000)
})
test('the room and every work in sight hold the cover', async () => {
  let there = false, near = true; const e = await cover({ there: () => there, near: () => near, settled: () => 0 }); assert.equal(e.fitToSee, false); there = true; assert.equal(e.fitToSee, false); near = false; assert.equal(e.fitToSee, true)
})
test('a work in sight without its far form keeps the cover until the limit; one behind a wall, in a hall out of sight, or known not to come does not', async (c) => {
  let t = 0; c.mock.method(performance, 'now', () => t); c.mock.method(console, 'warn', () => {}); const { Works } = await import('../../src/metal/engine/works')
  const work = (room: string, zone: string, o = {}) => ({ far: null, near: null, full: null, lost: -1e9, radius: 0.5, slot: { room, zone, x: 3, y: 0, z: 22 }, ...o }), w = Object.create(Works.prototype) as { placed: Map<string, object>; large: Map<string, object>; lacks(e: object, z: string[], r: Set<string> | null): boolean }; w.large = new Map(); w.placed = new Map()
  const eye = { x: 8, y: 1.62, z: 20 }, lacks = (...l: object[]) => { w.placed = new Map(l.map((q, i) => [String(i), q])); return w.lacks(eye, ['round'], new Set(['round'])) }
  assert.equal(lacks(work('round', 'round')), true); assert.equal(lacks(work('round', 'round', { far: {} })), false, 'its far form is enough'); assert.equal(lacks(work('iron', 'iron')), false); assert.equal(lacks(work('mouth-south', 'round')), false, 'behind a wall'); assert.equal(lacks(work('round', 'round', { lost: 5 })), false); const over = work('round', 'round', { slot: { room: 'round', zone: 'round', x: 27, y: 0, z: -11 } }); assert.equal(lacks(over), true); w.placed = new Map([['0', over]]); assert.equal(w.lacks({ x: -27, y: 1.62, z: 11 }, ['round'], new Set(['round'])), false, 'behind the core of the great bell')
  const e = await cover({ there: () => true, near: () => lacks(work('round', 'round')), settled: () => Math.floor(t / 3000) }); while (coverOf(e.fitToSee, t, e.coverEnded(t)).stays) t += 1000; assert.equal(t, 121000)
})

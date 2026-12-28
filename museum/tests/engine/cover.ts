import assert from 'node:assert/strict'
import { test } from 'node:test'
import { coverOf } from '../../src/metal/engine/cover'
import { Patience } from '../../src/metal/engine/without'

/** The engine's own answer, with a room and works that are made up. */
const cover = async (o: { there: () => boolean; near: () => boolean; settled: () => number }) => {
  globalThis.requestAnimationFrame ??= (() => 0) as never; const { Engine } = await import('../../src/metal/engine/engine'); const e = Object.create(Engine.prototype) as { coverEnded(ms: number): boolean; readonly fitToSee: boolean }
  Object.assign(e, { film: { playing: false }, flight: null, visitor: { pos: { x: 0, y: 0, z: 20 } }, cover: new Patience(), lifted: false, sight: null, sightIn: () => null, sees: () => ['round'], house: { there: o.there, share: () => 0.5, awaits: () => [] }, works: { bare: (_: unknown, within: number) => { assert.equal(within, 6, 'only works beside one are waited for'); return o.near() }, get settled() { return o.settled() } } }); return e
}
test('one clock for each cover, never set back: a work that settles every 3 seconds for 200 does not hold it longer than two minutes', async (c) => {
  let t = 0; c.mock.method(performance, 'now', () => t); c.mock.method(console, 'warn', () => {}); const e = await cover({ there: () => true, near: () => t < 200000, settled: () => Math.floor(t / 3000) })
  while (coverOf(e.fitToSee, t, e.coverEnded(t)).stays) { t += 1000; assert.ok(t <= 200000, 'waits as long as the works settle') } assert.equal(t, 121000)
})
test('works farther away never hold the cover, the room and the works beside one do', async () => {
  let there = false, near = true; const e = await cover({ there: () => there, near: () => near, settled: () => 0 }); assert.equal(e.fitToSee, false); there = true; assert.equal(e.fitToSee, false); near = false; assert.equal(e.fitToSee, true)
})

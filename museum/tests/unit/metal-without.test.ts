import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { beforeEach, test } from 'node:test'
import { Lost } from '../../src/metal/engine/again'
import { Helpers } from '../../src/metal/engine/helpers'
import { came, fell, goOn, Patience, TIMES, without } from '../../src/metal/engine/without'

const said: string[] = []
beforeEach((t) => { said.length = 0; (t as { mock?: { method: (o: object, k: string, f: (...a: unknown[]) => void) => void } }).mock?.method(console, 'warn', (...a: unknown[]) => { said.push(a.join(' ')) }) })

test('a file that is not there, or cannot be read, holds up nobody: it was asked for three times already', () => {
  assert.ok(fell('/a.glb', new Lost('/a.glb', 404, '404'))); assert.match(without.get('/a.glb')!, /404/); assert.ok(fell('/b.glb', new Error('not a glTF'))); goOn('/b.glb', 'again'); assert.match(without.get('/b.glb')!, /not a glTF/, 'the first cause stays')
  came('/a.glb'); came('/b.glb'); assert.equal(without.size, 0, 'what comes after all is no fault any more')
})
test('where only the way is at fault, it is waited for in three rounds', () => {
  const x = new Lost('/c.glb', 0, 'Failed to fetch'); for (let k = 1; k < TIMES; k++) assert.ok(!fell('/c.glb', x)); assert.ok(fell('/c.glb', x)); came('/c.glb'); assert.ok(!fell('/c.glb', x), 'the rounds begin anew'); came('/c.glb')
})

/** How long somebody stands in the dark, in seconds. */
function dark(share: (s: number) => number, heard: (s: number) => number, most = 1000) { const p = new Patience(); for (let s = 0; s < most; s++) if (p.ended(true, 'body', share(s), heard(s) * 1000, 100000 + s * 1000)) return s; return Infinity }
test('time stands still only as long as something moves', () => {
  assert.equal(dark(() => 0.4, () => 0), 31, 'nothing comes: half a minute'); assert.equal(dark((s) => s / 600, () => 0), Infinity, 'a slow line that brings a little more every second is waited for')
  assert.equal(dark(() => 0.4, (s) => 100 + s), 121, 'bytes come, but nothing of them is for this room: two minutes at most')
})
test('once ended it stays so until the room is here, and the next room is waited for anew', () => {
  const p = new Patience(); p.ended(true, 'body', 0.4, 0, 1000); assert.ok(p.ended(true, 'body', 0.4, 0, 40000)); assert.ok(p.ended(true, 'body', 0.6, 0, 40010), 'no flicker'); assert.ok(!p.ended(true, 'iron', 0, 0, 40020)); assert.ok(!p.ended(false, 'iron', 1, 0, 90000)); assert.ok(!p.ended(true, 'iron', 0.2, 0, 90010))
})

test('when every helper breaks, no picture waits in the line for ever', async () => {
  let made = 0; const was = globalThis.Worker
  class Broken { onmessage: unknown; onerror: ((e: { message: string }) => void) | null = null; constructor() { made++ } postMessage(m: { ask?: boolean }) { if (m.ask) setTimeout(() => this.onerror?.({ message: 'broken' }), 1) } terminate() {} }
  globalThis.Worker = Broken as unknown as typeof Worker
  try { const h = new Helpers(2); await assert.rejects(h.make(['/a']), /broken/); await assert.rejects(h.make(['/b']), /no helper is left/); assert.equal(made, 6, 'four were begun anew'); h.stop() } finally { globalThis.Worker = was }
})

test('no file of the rooms is fetched without an end', () => {
  for (const f of ['house', 'works', 'light']) assert.doesNotMatch(readFileSync(new URL(`../../src/metal/engine/${f}.ts`, import.meta.url), 'utf8'), /await fetch\(/, f)
})

test('for a check, whatever is gone on without is a fault, but for the works that are in no archive yet', async () => {
  const { unknown } = await import('../../scripts/look/without.mjs'); assert.deepEqual(unknown([['/pieces/abc.far.glb', '404'], ['/rooms/x/room.glb', '404']], ['abc']), [['/rooms/x/room.glb', '404']])
})

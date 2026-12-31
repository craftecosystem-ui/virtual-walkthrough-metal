import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import type { Camera, Object3D, WebGLRenderer } from 'three'
import { Card, HUNG, VAIN } from '../../src/metal/engine/card'
import { AT_MOST, Pause } from '../../src/metal/engine/pause'

/** A card that works through what it is sent in its order, by a clock of its own. `asked`: how long whoever asked it something had to stand still. */
function slow(programs: number[]) {
  const s = { t: 0, end: 0, asked: [] as number[], open: 0, lost: false }, send = (ms: number) => { s.end = Math.max(s.end, s.t) + ms }
  const ctx = { SYNC_GPU_COMMANDS_COMPLETE: 1, SYNC_STATUS: 2, UNSIGNALED: 3, flush() {}, fenceSync: () => { s.open++; return s.lost ? null : { at: Math.max(s.end, s.t) } }, deleteSync: () => { s.open-- }, isContextLost: () => s.lost, getSyncParameter: (m: { at: number }) => (s.t >= m.at ? 4 : 3) }
  let given = 0; const made = programs.map((ms) => { let at = Infinity; return { begin: () => { at = Math.max(s.end, s.t) + ms }, isReady: () => { const stood = Math.max(0, s.end - s.t); s.asked.push(stood); s.t += stood; return s.t >= at }, getUniforms: () => { given++; s.asked.push(Math.max(0, s.end - s.t)) }, getAttributes() {} } }), stuff = made.map((currentProgram) => ({ currentProgram })), told: number[] = []
  const gl = { getContext: () => ctx, properties: { get: (m: object) => m }, compile: () => { told.push(s.t); for (const p of made) p.begin(); return new Set(stuff) } } as unknown as WebGLRenderer
  const card = new Card(gl, async (ms) => { s.t += ms; await null }, () => s.t); return { s, send, card, told, given: () => given, compile: () => card.compile({} as Object3D, {} as Camera) }
}
test('nobody stands still in a question while the card is at work: a picture of 200 seconds is waited for beside it', async () => {
  const q = slow([30, 50]); q.send(200000); q.card.mark(); assert.equal(q.card.busy, true); await q.compile(); assert.deepEqual(q.s.asked.filter((ms) => ms > 0), []); assert.ok(q.s.t >= 200000 && q.s.t < 200200, `${q.s.t}`); assert.ok(q.s.asked.length < 40, `${q.s.asked.length} questions`); assert.equal(q.card.busy, false); assert.equal(q.s.open, 0, 'no mark is left')
})
test('a quick card is through within a few looks, and what is known to be ready is never asked about again', async () => {
  const q = slow([0]); await q.compile(); assert.ok(q.s.t <= 8); const n = q.s.asked.length; assert.equal(n, 2); assert.equal(q.given(), 1, 'what it wants to be given is asked for while nothing is before it'); await q.compile(); assert.equal(q.s.asked.length, n); assert.equal(q.told.length, 2)
})
test('a card that is never idle is asked all the same after a while, and one that was lost holds nobody', async () => {
  const q = slow([0]); q.send(10); const busy = setInterval(() => {}, 1e6); try { Object.defineProperty(q.card, 'busy', { get: () => true }); await q.compile(); assert.ok(q.s.t >= 2000 && q.s.t < 2100, `${q.s.t}`) } finally { clearInterval(busy) }
  const l = slow([1e9]); l.s.lost = true; await l.compile(); assert.equal(l.s.asked.length, 0); assert.equal(l.card.busy, false)
})
test('a program that never becomes ready, and a card that never answers, hold nobody for ever', async (c) => {
  const said = c.mock.method(console, 'warn', () => {}), q = slow([10, 1e12]); await q.compile(); assert.ok(q.s.t >= VAIN && q.s.t < VAIN + 200, `${q.s.t}`); assert.equal(q.given(), 1, 'the one that is ready is used'); assert.equal(q.s.open, 0, 'no mark is left')
  const h = slow([10]); h.send(1e12); await h.compile(); assert.ok(h.s.t >= HUNG && h.s.t < HUNG + 200, `${h.s.t}`); assert.equal(h.s.asked.length, 0, 'it is not asked while it is at work'); assert.equal(said.mock.callCount(), 2)
  const l = slow([80000, 160000, 240000]); await l.compile(); assert.equal(l.given(), 3, 'as long as one after the other becomes ready, all are waited for'); assert.equal(said.mock.callCount(), 2)
})
test('under the cover no picture is begun while the card is at the last one, and the pause runs from its end', () => {
  let busy = false; const b = new Pause(() => busy); assert.ok(b.due(0)); b.drew(5); busy = true; for (let t = 10; t < 90000; t += 1000) assert.equal(b.due(t), false); busy = false; assert.equal(b.due(90000), false); assert.equal(b.due(90000 + AT_MOST - 1), false, 'the pause runs from the end of the picture, not from its start'); assert.equal(b.due(90000 + AT_MOST), true)
})
test('the engine marks what it draws under the cover, and every program is waited for in this way', () => {
  const s = fs.readFileSync('src/metal/engine/engine.ts', 'utf8'); assert.ok(s.includes('private rest = new Pause(() => this.card.busy)')); assert.ok(s.includes('this.gl.compileAsync = (o, c, s) => this.card.compile(o, c, s)')); assert.ok(s.indexOf('if (under) this.card.mark()') > s.indexOf('else draw(c, null)'))
})

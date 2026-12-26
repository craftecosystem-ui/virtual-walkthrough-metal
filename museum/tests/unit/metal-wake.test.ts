import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MOMENT, swingAt, Wake } from '../../src/metal/engine/wake'

const run = (m: Wake, s: number, x = 2.5, pace = 0, calm = false, dt = 1 / 60) => { const out: { t: number; tone: number; strength: number; glow: number }[] = []; for (let i = 0; i < s / dt; i++) { const q = m.step(x, 0, pace, dt, calm); if (q) out.push({ t: q.time, tone: q.tone, strength: q.strength, glow: q.glow }) } return out }

test('three breaths of stillness wake it, once, and it ends by itself', () => {
  const m = new Wake(); assert.equal(run(m, MOMENT.breaths - 0.1).length, 0); const o = run(m, 40)
  assert.ok(Math.abs(o.length / 60 - MOMENT.length) < 0.1); assert.equal(o.at(-1)!.tone, 0); assert.equal(o.at(-1)!.t, -1); assert.equal(run(m, 60).length, 0)
  run(m, 1, 2.5, 1.2); assert.ok(run(m, 20).length > 0)
})
test('who walks off lets it die away without a jump, and it wakes nowhere else', () => {
  const m = new Wake(); run(m, 16); const o = run(m, 3, 2.5, 1.2); assert.ok(o.length / 60 < MOMENT.fade + 0.1); assert.ok(Math.max(...o.slice(1).map((q, i) => Math.abs(q.tone - o[i].tone))) < 0.002)
  assert.equal(run(new Wake(), 40, 5).length + run(new Wake(), 40, 1).length + run(new Wake(), 40, 1e3).length, 0)
})
test('reduced motion: nothing swings, only the tone and a slow brightening', () => {
  const o = run(new Wake(), 40, 2.5, 0, true); assert.ok(o.every((q) => q.strength === 0)); assert.ok(Math.max(...o.map((q) => q.glow)) <= 0.12 + 1e-9)
})
test('every drop has its turn and hangs still at the end', () => {
  for (let i = 0; i < 192; i++) { assert.ok(Array.from({ length: 210 }, (_, k) => swingAt(k / 10, i / 192)).some((v) => v > 0.5)); assert.ok(swingAt(MOMENT.length, i / 192) < 0.01) }
})

import assert from 'node:assert/strict'
import test from 'node:test'
import { onMoment } from '../../src/metal/engine/events'
import { strikeSand } from '../../src/metal/engine/sand'
import { SANDS, STRIKERS, strikerOn, swing, swings, wideAt } from '../../src/metal/world/figures'
import { PLAN, SLOTS } from '../../src/metal/world/plan'

const grid = (b: number) => Array.from({ length: 81 }, (_, i) => Array.from({ length: 81 }, (_, j) => [(i - 40) / 40, ((j - 40) / 40) * b])).flat().filter(([x, y]) => Math.abs(y) < wideAt(b, x))
test('the figures are swings of one plate: each has the same strength, and neither holds any of the other', () => {
  for (const s of Object.values(SANDS)) {
    const at = grid(s.b), [p, q] = s.figures.map((f) => at.map(([x, y]) => swing(f, s.b, x, y))), mean = (a: number[], b: number[]) => a.reduce((n, v, i) => n + v * b[i], 0) / a.length
    assert.ok(Math.abs(mean(p, p) - 1) < 0.08 && Math.abs(mean(q, q) - 1) < 0.08); assert.ok(Math.abs(mean(p, q)) < 0.03); assert.ok(s.figures[1].tone > s.figures[0].tone)
    const n = 33, w = swings(s, n); assert.ok(Math.abs(w[(16 * n + 16) * 2] - swing(s.figures[0], s.b, 0, 0)) < 1e-4)
  }
})
test('the plate lies free: no work stands on it, no sacred work within a metre and a half of it', () => {
  for (const [id, s] of Object.entries(SANDS)) { assert.ok(PLAN.bells.some((b) => b.id === id)); for (const q of SLOTS) if (q.room === id) assert.ok(Math.hypot(q.x - s.at[0], q.z - s.at[1]) - q.r - s.half > (q.sacred ? 1.5 : 0.3), q.id) }
})
test('a striker is met by a look at it and tells its tone once', () => {
  STRIKERS.forEach((s, n) => { const o = [s.x + 2, s.y + 1.6, s.z + 1]; assert.equal(strikerOn(o, [s.x - o[0], s.y + 0.6 - o[1], s.z - o[2]])?.n, n); assert.equal(strikerOn(o, [1, 0, 0]), null) })
  const told: number[] = [], off = onMoment((m) => { if (m.k === 'sand') told.push(m.i) }); assert.ok(strikeSand('bronze', 1, false, 10)); assert.ok(!strikeSand('bronze', 0, false, 10.1)); assert.ok(strikeSand('bronze', 0, false, 11)); assert.ok(!strikeSand('gold', 0, false, 20)); off(); assert.deepEqual(told, [1, 0])
})

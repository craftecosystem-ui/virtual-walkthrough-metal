import assert from 'node:assert/strict'
import { test } from 'node:test'
import { underOf } from '../../src/metal/world/cases'

const pose = [[1, 0, 0], [0, Math.SQRT1_2, Math.SQRT1_2], [0, -Math.SQRT1_2, Math.SQRT1_2]], shift = [0.035, 0.02273, 0.02629], foot = { of: 'a', size: [0.012, 0.014, 0.006] as [number, number, number] }
test('the foot under a work that leans reaches down along the slope from its lowest point, and lies as the work lies', () => {
  const b = underOf(foot, { pose, shift }), up = pose.map((r) => r[1]), top = b.c.map((v, k) => v + up[k] * b.half[1])
  assert.deepEqual(b.axes[1], up); assert.deepEqual(b.half, [0.006, 0.007, 0.003]); for (const [k, v] of top.entries()) assert.ok(Math.abs(v - (shift[k] + up[k] * 0.001)) < 1e-9)
  assert.ok(b.c[1] < shift[1] && b.c[0] === shift[0])
})
test('without a turn it stands upright under the work', () => { const b = underOf(foot, {}); assert.deepEqual(b.axes, [[1, 0, 0], [0, 1, 0], [0, 0, 1]]); assert.ok(Math.abs(b.c[1] + 0.006) < 1e-9) })

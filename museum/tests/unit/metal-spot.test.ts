import assert from 'node:assert/strict'
import test from 'node:test'
import { spotOn, SPOTS } from '../../src/metal/engine/spot'
import { PIECES } from '../../src/metal/world/collection'

test('the small lamp of a work stands before it and above, gives what is told, and is nowhere but in its rooms', () => {
  assert.equal(spotOn('gold', 'x', [0, 1, 0], 0.3, 0.1, 0, [[1, 1, 1]]), null)
  const q = spotOn('bronze', 'x', [0, 1, 0], 0.3, 0.1, 0, [[1, 1, 1], [1, 1, 1]])!, d2 = q.at[0] ** 2 + (q.at[1] - 1) ** 2 + q.at[2] ** 2
  assert.ok(q.at[2] < 0 && q.at[1] > 1); assert.ok(Math.abs(q.on / (1 + d2) - 2 * SPOTS.bronze.share) < 1e-6)
  for (const [room, s] of Object.entries(SPOTS)) for (const id of Object.keys(s.own ?? {})) assert.ok(PIECES.some((p) => p.id === id && p.slot.startsWith(`${room}-`)), id)
})

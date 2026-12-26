import assert from 'node:assert/strict'
import { test } from 'node:test'
import { brought } from '../../src/metal/ui/brought'

test('a part of the program that is lost on the way is asked for again, but not for ever and not for nobody', async () => {
  let n = 0; const lossy = (k: number) => async () => { if (++n <= k) throw new Error('lost'); return 'here' }
  assert.equal(await brought(lossy(3), undefined, [1, 1, 1]), 'here'); assert.equal(n, 4)
  n = 0; await assert.rejects(brought(lossy(9), undefined, [1, 1, 1]), /lost/); assert.equal(n, 4)
  n = 0; await assert.rejects(brought(lossy(9), () => true, [1, 1, 1]), /lost/); assert.equal(n, 1)
})

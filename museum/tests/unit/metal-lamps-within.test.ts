import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lampsFirst } from '../../src/metal/engine/within'

test('the small lamps of a flight outside the skin of the great Bell come last, each with its own size, and none is lost', () => {
  // two of the flight up from the Market that shone on the petals, one within the skin, one in a doorway, one higher up where the Bell is wide
  const out = [[-28.637, 18.072, 6.083, 0.05], [-21.927, 17.212, 17.848, 0.0625]], own = [[-24, 17.43, 10, 0.125], [1, 17.05, 29, 0.25], [-28.6, 29.4, 6, 0.5]], q = lampsFirst(Float32Array.from([out[0], own[0], own[1], out[1], own[2]].flat()))
  assert.equal(q.within, 3); assert.deepEqual([...q.list], [...Float32Array.from([...own, ...out].flat())])
})
test('a flight with all its lamps within keeps its list, and so does one without lamps', () => {
  const l = Float32Array.from([-24, 17.43, 10, 0.125, 1, 17.05, 29, 0.25]), q = lampsFirst(l); assert.equal(q.list, l); assert.equal(q.within, 2); assert.equal(lampsFirst(new Float32Array(0)).within, 0)
})

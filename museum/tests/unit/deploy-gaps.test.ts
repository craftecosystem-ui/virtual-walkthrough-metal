import assert from 'node:assert/strict'
import { test } from 'node:test'
import { openHeights, uncovered } from '../../scripts/deploy/gaps'

const storey = (low: number, high: number) => ({ covers: ['shaft'], bounds: { min: [0, low, 0], max: [0, high, 0] } })
test('a height of the shaft without its storey is named', () => {
  assert.deepEqual(openHeights({ a: storey(-8.99, 8), b: storey(7.9, 20), c: storey(20.02, 65) }, -9, 64.4), [])
  assert.deepEqual(openHeights({ a: storey(-9, 8), c: storey(20, 60) }, -9, 64.4), [[8, 20], [60, 64.4]]); assert.deepEqual(openHeights({}, -9, 64.4), [[-9, 64.4]])
  assert.deepEqual(openHeights({ a: storey(-9, 65), b: storey(10, 20) }, -9, 64.4), [])
})
test('a room of the plan that nobody packed is named; one that stands a second time, turned, counts', () => {
  assert.deepEqual(uncovered({ steps: { covers: ['east'], turned: [{ covers: ['west', 'north'] }] }, lamp: { covers: ['lamp'] } }, ['east', 'west', 'north', 'lamp', 'crown']), ['crown'])
})

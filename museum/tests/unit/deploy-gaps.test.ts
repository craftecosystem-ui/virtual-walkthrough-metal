import assert from 'node:assert/strict'
import { test } from 'node:test'
import { openHeights, uncovered, fileless, phantoms } from '../../scripts/deploy/gaps'

const storey = (low: number, high: number) => ({ covers: ['shaft'], bounds: { min: [0, low, 0], max: [0, high, 0] } })
test('a height of the shaft without its storey is named', () => {
  assert.deepEqual(openHeights({ a: storey(-8.99, 8), b: storey(7.9, 20), c: storey(20.02, 65) }, -9, 64.4), [])
  assert.deepEqual(openHeights({ a: storey(-9, 8), c: storey(20, 60) }, -9, 64.4), [[8, 20], [60, 64.4]]); assert.deepEqual(openHeights({}, -9, 64.4), [[-9, 64.4]])
  assert.deepEqual(openHeights({ a: storey(-9, 65), b: storey(10, 20) }, -9, 64.4), [])
})
test('a room of the plan that nobody packed is named; one that stands a second time, turned, counts', () => {
  assert.deepEqual(uncovered({ steps: { covers: ['east'], turned: [{ covers: ['west', 'north'] }] }, lamp: { covers: ['lamp'] } }, ['east', 'west', 'north', 'lamp', 'crown']), ['crown'])
})
test('a work that a room names and nobody entered is found, and an entered one without a file', () => {
  const w = (id: string, slot: string) => ({ id, slot, model: `/pieces/${id.replace(/~$/, '')}` }), works = [w('a', 'lip-1'), w('a~', 'lip-2'), w('b', 'lip-3')]
  const rooms = { lip: { stands: { 'lip-1': { work: 'a' }, 'lip-2': { work: 'a~' }, 'lip-3': { work: 'c' }, 'lip-10': { work: 'lip-lota' }, 'lip-11': { work: 'lip-pot', bare: true }, 'lip-12': {} } }, shaft: {} }
  assert.deepEqual(phantoms(rooms, works).map((p) => `${p.room} ${p.slot} ${p.work}`), ['lip lip-3 c', 'lip lip-10 lip-lota']); assert.equal(phantoms(rooms, works, ['lip-lota', 'c']).length, 0)
  assert.deepEqual(fileless(works, { 'a.glb': '1' }).map((p) => p.id), ['b'])
})

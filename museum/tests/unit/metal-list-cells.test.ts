import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cellsOf } from '../../scripts/rooms/lists.mjs'

const files = ['room.glb', 'far.glb'], quarters = ['east', 'west']

test('a room tells the distance of each of its cells by name', () => {
  assert.deepEqual(cellsOf({ files, cells: { east: [6], west: [8] } }, quarters), { east: [6], west: [8] })
})
test('a cell without a distance, a distance without a cell and a wrong count stop the packer', () => {
  assert.throws(() => cellsOf({ files, cells: { east: [6] } }, quarters), /no distances for the cell west/)
  assert.throws(() => cellsOf({ files, cells: { east: [6], west: [6], north: [6] } }, quarters), /no mesh belongs to the cell north/)
  assert.throws(() => cellsOf({ files, cells: { east: [6, 12], west: [6] } }, quarters), /east needs 1 distances that grow/)
})
test('distances for groups of names stay as they were', () => {
  const lists = { files, metres: { near: [6], wide: [9] }, near: ['east'], wide: ['west'] } as unknown as Parameters<typeof cellsOf>[0]
  assert.deepEqual(cellsOf(lists, quarters), { east: [6], west: [9] })
})

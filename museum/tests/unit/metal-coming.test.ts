import assert from 'node:assert/strict'
import { test } from 'node:test'
import { onTheWay, TUBE } from '../../src/metal/world/sight'

test('what only a room on its way covers is told, so that nobody in a finished room sees its plain walls', () => {
  const room = (here: boolean, ...covers: string[]) => ({ here, covers })
  assert.deepEqual(onTheWay([room(true, 'round'), room(false, 'iron', 'link-iron')]), ['iron', 'link-iron'])
  assert.deepEqual(onTheWay([room(true, 'round', 'link-iron'), room(false, 'iron', 'link-iron')]), ['iron'], 'what another room has brought already stays as it is')
  assert.deepEqual(onTheWay([room(true, 'round'), room(true, 'iron')]), []); assert.deepEqual(onTheWay([room(false, TUBE, 'sky')]), ['sky'], 'the shaft gives way storey by storey')
})

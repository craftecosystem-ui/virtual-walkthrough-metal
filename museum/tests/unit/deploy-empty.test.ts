import assert from 'node:assert/strict'
import { test } from 'node:test'
import { emptied } from '../../scripts/deploy/empty.mjs'

const p = (id: string, slot: string) => ({ id, slot, model: `/pieces/${id}` })
test('a stand without a file stays empty, whatever its room is called', () => {
  const rooms = { 'hold-east': { stands: { 'hold-east-1': {}, 'hold-east-2': {}, 'hold-east-3': {}, 'hold-east-4': { second: 'd' }, 'hold-east-5': {} } }, fire: { stands: { 'making-1': {} } }, shaft: {} }, works = [p('a', 'hold-east-1'), p('b', 'hold-east-2'), p('c', 'hold-east-3'), p('x', 'hold-east-3'), p('d', 'hold-east-4'), p('y', 'hold-east-4'), p('z', 'making-1')]
  const { rooms: r, told } = emptied<{ stands?: Record<string, { bare?: boolean; second?: unknown }> }>(rooms, works, { 'a.glb': '1', 'c.glb': '1', 'd.glb': '1' }), bare = Object.values(r).flatMap((v) => Object.entries(v.stands ?? {}).filter(([, s]) => s.bare).map(([k]) => k))
  assert.deepEqual(bare, ['hold-east-2', 'hold-east-4', 'making-1']); assert.equal(told.length, 3); assert.equal(r.shaft, rooms.shaft)
})

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { apart, type Part } from '../../scripts/deploy/apart.mjs'
import { joined } from '../../scripts/deploy/rooms.mjs'

const p = (id: string, colour: string): Part => ({ id, room: { skins: { floor: 'stair-floor', own: `${id}-own` } }, skins: { 'stair-floor': { files: { colour } }, [`${id}-own`]: { files: { colour: id } } } })
test('a shared skin in two versions: every room keeps its own, and the rooms can be laid together', () => {
  const was = [p('a', 'old'), p('b', 'new'), p('c', 'new')], { parts, told } = apart(was), { index, wrong } = joined(parts as never) as unknown as { index: { skins: Record<string, unknown> }; wrong: string[] }
  assert.deepEqual(wrong, []); assert.equal(told.length, 1); assert.match(told[0], /^stair-floor-[0-9a-f]{7}: stair-floor of a$/); assert.equal(parts[1].room.skins.floor, 'stair-floor')
  for (const [i, q] of parts.entries()) { assert.deepEqual(index.skins[q.room.skins.floor], was[i].skins['stair-floor']); assert.deepEqual(index.skins[q.room.skins.own], was[i].skins[`${q.id}-own`]) }
})
test('what is the same everywhere stays as it is', () => { const was = [p('a', 'x'), p('b', 'x')], r = apart(was); assert.deepEqual(r.parts, was); assert.deepEqual(r.told, []) })

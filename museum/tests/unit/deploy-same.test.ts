import assert from 'node:assert/strict'
import test from 'node:test'
import { differ } from '../../scripts/deploy/same.mjs'

const one = () => ({ index: { rooms: { gold: { archive: 'a', stands: { 'gold-1': { work: 'w1', at: [1, 2] } } }, iron: { archive: 'b', stands: { 'iron-1': { work: 'w2', large: { file: 'w3' } } } } }, skins: {} }, works: { files: { 'w1.glb': '1', 'w2.glb': '2', 'w3.glb': '3', 'w9.glb': '9' } } })
test('two packings are the same room by room', () => assert.deepEqual(differ(one(), one()), {}))
test('a room differs by its place, its archive or a file of a work in it, and no other room with it', () => {
  const b = one(); b.index.rooms.gold.stands['gold-1'].at[1] = 3; b.works.files['w3.glb'] = 'x'; b.works.files['w9.glb'] = 'y'
  assert.deepEqual(differ(one(), b), { gold: ['/stands/gold-1/at/1'], iron: ['w3.glb'] })
})
test('a room that is gone or new differs', () => { const b = one() as { index: { rooms: Record<string, unknown> }, works: object }; delete b.index.rooms.gold; assert.deepEqual(Object.keys(differ(one(), b)), ['gold']) })

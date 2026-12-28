import assert from 'node:assert/strict'
import { test } from 'node:test'
import { heavyFar, list, nearOnly, trianglesOf } from '../../scripts/deploy/gather.mjs'

const far = list().far!, fine = ['si-c7c58', 'd9b3c2dd', '55a10e60', '9f109d60', '12875262', 'a8255220', 'c6cbf2bb', 'b607847a', 'b9766d88', '06ac57e5', '0de8117f', '3adafd33', 'bd189bba', 'edc60852', 'ee894ccf', 'fae0aaa3', '0e0651a3', '28239e95'], more = { '57d0d360': 16000, '88c18407': 9000, ec83c593: 8000, d0948991: 8000, ca42e593: 7000, de8310ea: 9000, '8dec5f5b': 7000, 'zen20371912-env21': 6000, '82596352': 14000, '530bd21e': 9590, '23b0ede9': 15914, d6a39f45: 24880, '54b83c3d': 9905, '68c6c5b6': 6000, '7e0d3cd8': 6000, a24bcb6b: 6000 }
test('a far file has 5,000 triangles at most; works of fine shape have up to 10,000 by name, sixteen more a number of their own', () => {
  assert.equal(far.most, 5000); assert.deepEqual(far.named, { ...Object.fromEntries(fine.map((id) => [id, 10000])), ...more })
  assert.deepEqual(heavyFar({ a: 5000, ...Object.fromEntries(fine.map((id) => [id, 10000])), ...more }, far), [])
  assert.deepEqual(heavyFar({ a: 5001, constructor: 5001 }, far).map((h) => h.id), ['a', 'constructor']); assert.deepEqual(heavyFar({ d9b3c2dd: 10001 }, far), [{ id: 'd9b3c2dd', triangles: 10001, most: 10000 }])
})
test('a work without a shape for far away is named, and its packing stops', () => {
  assert.deepEqual(nearOnly(['a.far.glb', 'a.glb', 'a.full.glb', 'b.full.glb', 'b.glb', 'b.rest.glb', 'a-large.glb']), ['b', 'a-large'])
})
test('the triangles are read from the file, a shape that is used twice counts twice', () => {
  const g = Buffer.from(JSON.stringify({ nodes: [{ mesh: 0 }, { mesh: 0 }, {}], meshes: [{ primitives: [{ indices: 0, attributes: { POSITION: 1 } }, { attributes: { POSITION: 1 } }] }], accessors: [{ count: 30 }, { count: 9 }] })), b = Buffer.alloc(20 + g.length); b.writeUInt32LE(g.length, 12); g.copy(b, 20); assert.equal(trianglesOf(b), 26)
})

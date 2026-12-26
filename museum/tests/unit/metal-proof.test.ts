import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { listed, sized, parted, stays } from '../../scripts/look/proof.mjs'

const text = fs.readFileSync('scripts/look/proof.mjs', 'utf8')
test('both ways of telling a size are read, and a work without one is named', () => {
  assert.deepEqual(sized({ id: 'cde7d7de', size_m: { width_x: 1, height_y: 2, depth_z: 3 } }), [1, 2, 3]); assert.deepEqual(sized({ id: 'cde7d7de', size_m: { x: 1, y: 2, z: 3 } }), [1, 2, 3])
  for (const w of [{ id: 'cde7d7de' }, { id: 'cde7d7de', size_m: { x: 1, y: 2 } }, { id: 'cde7d7de', size_m: { x: '1', y: 2, z: 3 } }]) assert.throws(() => sized(w), /no size/); assert.throws(() => sized({ id: '../a', size_m: { x: 1, y: 1, z: 1 } }), /not the name/); assert.throws(() => sized(null), /not the name/)
})
test('a list of works is read as a list or by names, and anything else is a fault of that archive', () => {
  assert.deepEqual(listed([{ id: 'a' }]), [{ id: 'a' }]); assert.deepEqual(listed({ works: { a: { n: 1 } } }), [{ id: 'a', n: 1 }]); for (const w of [null, 3, { works: 'x' }]) assert.throws(() => listed(w), /no works/)
})
test('a fault costs its own archive, work or sheet and never the run', () => { assert.equal(text.match(/catch \(x\)/g)?.length, 4); assert.match(text, /for \(const w of l\) try \{/) })
test('three machines share the rooms: each room once, and none has much more to draw', () => {
  const works = ['a', 'a', 'a', 'a', 'b', 'b', 'b', 'c', 'c', 'd', 'e'], parts = ['1-3', '2-3', '3-3'].map((p) => parted(works, p)); assert.deepEqual(parts.flat().sort(), ['a', 'b', 'c', 'd', 'e'])
  for (const p of parts) assert.ok(works.filter((w) => p.includes(w)).length <= 4); assert.deepEqual(parted(works), ['a', 'b', 'c', 'd', 'e']); assert.throws(() => parted(works, '4-3'))
})
test('two works that belong on one stand are drawn together, any other is taken off', () => {
  const pair = { work: '9f109d60', second: { work: '98a093f6' } }; assert.ok(stays(pair, '98a093f6', '9f109d60') && stays(pair, '9f109d60', '98a093f6')); assert.ok(!stays(pair, '98a093f6', '11111111') && !stays({ work: '9f109d60' }, '9f109d60', '98a093f6') && !stays(undefined, 'a', 'b'))
})

import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { listed, placed, sized, parted, sameShot, stays } from '../../scripts/look/proof.mjs'

const text = fs.readFileSync('scripts/look/proof.mjs', 'utf8')
test('both ways of telling a size are read, and a work without one is named', () => {
  assert.deepEqual(sized({ id: 'cde7d7de', size_m: { width_x: 1, height_y: 2, depth_z: 3 } }), [1, 2, 3]); assert.deepEqual(sized({ id: 'cde7d7de', size_m: { x: 1, y: 2, z: 3 } }), [1, 2, 3])
  for (const w of [{ id: 'cde7d7de' }, { id: 'cde7d7de', size_m: { x: 1, y: 2 } }, { id: 'cde7d7de', size_m: { x: '1', y: 2, z: 3 } }]) assert.throws(() => sized(w), /no size/); assert.throws(() => sized({ id: '../a', size_m: { x: 1, y: 1, z: 1 } }), /not the name/); assert.throws(() => sized(null), /not the name/)
})
test('a list of works is read as a list or by names, and anything else is a fault of that archive', () => {
  assert.deepEqual(listed([{ id: 'a' }]), [{ id: 'a' }]); assert.deepEqual(listed({ works: { a: { n: 1 } } }), [{ id: 'a', n: 1 }]); for (const w of [null, 3, { works: 'x' }]) assert.throws(() => listed(w), /no works/)
})
test('a fault costs its own archive, work or sheet and never the run', () => { assert.equal(text.match(/catch \(x\)/g)?.length, 4); assert.match(text, /for \(const w of l\) try \{/) })
test('several machines share the works: each once, large rooms in pieces, and none has much more to draw', () => {
  const works = [...Array(41).fill('field'), ...Array(35).fill('lamp'), ...Array(9).fill('voice'), 'iron'], parts = [1, 2, 3, 4, 5].map((p) => parted(works, `${p}-5`)), of = (p: ReturnType<typeof parted>) => p.reduce((n, q) => n + q.to - q.from, 0)
  for (const room of new Set(works)) { const own = parts.flat().filter((q) => q.room === room).sort((x, y) => x.from - y.from); assert.equal(own[0].from, 0); assert.equal(own.at(-1)!.to, works.filter((w) => w === room).length); own.forEach((q, i) => { if (i) assert.equal(q.from, own[i - 1].to) }) }
  for (const p of parts) assert.ok(of(p) <= 28 && of(p) >= 10); assert.deepEqual(parted(works).map((q) => q.room), ['field', 'lamp', 'voice', 'iron']); assert.throws(() => parted(works, '4-3'))
})
test('two works that belong on one stand are drawn together, any other is taken off', () => {
  const pair = { work: '9f109d60', second: { work: '98a093f6' } }; assert.ok(stays(pair, '98a093f6', '9f109d60') && stays(pair, '9f109d60', '98a093f6')); assert.ok(!stays(pair, '98a093f6', '11111111') && !stays({ work: '9f109d60' }, '9f109d60', '98a093f6') && !stays(undefined, 'a', 'b'))
})
test('a picture is final when it no longer changes, and a black one never is', () => {
  const grey = (v: number, off = 0) => Buffer.from(Array.from({ length: 5000 }, (_, i) => (i < off ? v + 40 : v)))
  assert.ok(sameShot(grey(90), grey(90))); assert.ok(sameShot(grey(90), grey(94))); assert.ok(sameShot(grey(90), grey(90, 10))); assert.ok(!sameShot(grey(90), grey(90, 11))); assert.ok(!sameShot(grey(0), grey(0))); assert.ok(!sameShot(grey(90), Buffer.alloc(9))); assert.match(text, /await still\(p, w\.id, /)
})
test('a work is drawn on the stand the museum gives it, not on an old one its archive names', () => {
  const stands = [{ id: 'fire-engine' }, { id: 'sky-1' }]
  assert.equal(placed({ id: 'a', stand: 'waits for a place' }, [{ id: 'a', slot: 'fire-engine' }], stands), 'fire-engine'); assert.equal(placed({ id: 'a', stand: 'sky-1' }, [{ id: 'a', slot: 'gone' }], stands), 'sky-1'); assert.equal(placed({ id: 'b', stand: 'sky-1' }, [], stands), 'sky-1')
})

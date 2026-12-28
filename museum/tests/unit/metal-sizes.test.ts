import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { Picture } from '../../src/metal/engine/light'
import { cornerOf, leadOf, sizeAt, spreadOf } from '../../src/metal/engine/sizes'

test('the size asked for is never smaller than the finer of the two the card reads', () => {
  for (let d = 0.3; d < 90; d *= 1.07) { const px = d * 0.00107, texel = 0.002, reads = Math.max(0, Math.floor(Math.log2(px / texel))); assert.equal(sizeAt(px, texel), reads); assert.ok(sizeAt(px, texel, 1) <= reads); assert.ok(sizeAt(px, texel, 1.3) >= Math.max(0, reads - 2)) }
  assert.equal(sizeAt(1, 0.001, 99), 0, 'with so much in reserve all is here in full')
})
test('the reserve holds for the corner of the screen, whatever its shape', () => {
  for (const [fov, aspect] of [[60, 16 / 9], [74, 0.46], [60, 21 / 9]]) {
    const t = Math.tan((fov * Math.PI) / 360), e = 1e-5, at = (x: number, y: number) => { const n = Math.hypot(x, y, 1); return [x / n, y / n, 1 / n] }, a = at(t * aspect, t), least = Math.min(...[[e, 0], [0, e], [e, e], [e, -e]].map(([x, y]) => { const b = at(t * aspect + x, t + y); return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / Math.hypot(x, y) }))
    assert.ok(2 ** -cornerOf(fov, aspect) <= least * 1.001, `${fov} ${aspect}`)
  }
})
test('whoever runs is given the finer size earlier, and whoever is set down elsewhere is not', () => { assert.equal(leadOf(0), 0); assert.ok(leadOf(6) >= 6); assert.ok(leadOf(1e4) <= 12) })
test('the place counts where a picture is stretched most, along its longer way', () => {
  const square = (s: number, t: number, o: number) => [o, 0, 0, o + s, 0, 0, o, t, 0], uv = [0, 0, 1, 0, 0, 1]
  assert.ok(Math.abs(spreadOf(square(2, 2, 0), uv, null) - 2) < 1e-6); assert.ok(Math.abs(spreadOf(square(8, 2, 0), uv, null) - 8) < 1e-6)
  assert.ok(Math.abs(spreadOf([...square(2, 2, 0), ...square(0.5, 0.5, 9)], [...uv, ...uv], null) - 2) < 1e-6); assert.equal(spreadOf([], [], null), 0)
})
test('beyond the smallest file of a skin still smaller sizes are made from it, and its files stay as they were', () => {
  const p = new Picture({ w: 4096, h: 4096, steps: [[2, 'c'], [1, 'b'], [0, 'a']] }, 'skin', null as never), one = new Picture({ w: 2048, h: 1024, steps: [[0, 'a']] }, 'skin', null as never)
  assert.deepEqual([0, 1, 2, 3, 5, 6, 9].map((k) => p.aim(k)), [0, 1, 2, 3, 5, 6, 6]); assert.deepEqual([0, 1, 4, 9].map((k) => one.aim(k)), [0, 1, 4, 4])
})
test('the helper file is sound', () => { assert.ok(createRequire(import.meta.url)('../../public/helpers/skin.js')) })
test('the first size of a skin is one of its files, and the reserve comes after what is waited for', () => {
  const p = new Picture({ w: 4096, h: 4096, steps: [[2, 'c'], [1, 'b'], [0, 'a']] }, 'skin', null as never); p.want = 0; p.plain = p.soon = 1
  assert.equal(p.now, 2); p.top = 2; assert.ok(p.behind); assert.equal(p.now, 1); p.top = 1; assert.ok(!p.behind && p.lacks); assert.equal(p.now, 0); p.top = 0; assert.ok(!p.lacks)
  const far = new Picture({ w: 4096, h: 4096, steps: [[2, 'c']] }, 'skin', null as never); far.want = 4; far.plain = far.soon = 4; assert.equal(far.now, 4)
})
test('a phone, and a machine that says it has 4 GB or less, holds less; the reserve is there only while there is room', async () => {
  const { isSmall, reserveOf } = await import('../../src/metal/engine/sizes')
  assert.ok(isSmall({ memory: 4, coarse: false, short: 768 })); assert.ok(isSmall({ coarse: true, short: 390 })); assert.ok(!isSmall({ memory: 8, coarse: false, short: 768 })); assert.ok(!isSmall({ coarse: false, short: 768 }), 'a browser that says nothing, on no phone')
  assert.equal(reserveOf(1, false, 5000, 2900, true), 1); assert.equal(reserveOf(1, true, 1000, 1600, false), 1); assert.equal(reserveOf(1, true, 1300, 1600, false), 0); assert.equal(reserveOf(1, true, 1300, 1600, true), 1, 'no coming and going'); assert.equal(reserveOf(1, true, 1550, 1600, true), 0)
})
test('the picture nearest to the eye goes first, whatever was asked for before it, and the reserve last', () => {
  const make = (near: number, top: number, want: number, plain: number) => { const p = new Picture({ w: 4096, h: 4096, steps: [[2, 'c'], [1, 'b'], [0, 'a']] }, 'skin', null as never); p.near = near; p.top = top; p.want = want; p.plain = p.soon = plain; p.gate = 2; return p }
  const sand = make(1.3, 2, 0, 1), wall = make(6, 2, 0, 1), spare = make(0.8, 1, 0, 1), waits = make(9, 99, 2, 2); waits.urgent = true
  const next = make(1e6 + 1, 2, 0, 1), coming = make(1e6 + 2, 99, 2, 2)
  assert.deepEqual([next, spare, wall, coming, sand, waits].sort((a, b) => a.rank - b.rank), [waits, sand, coming, wall, next, spare], 'and what is not in sight after what is, but for the first size of a room that is coming')
})
test('beside the way comes first what is too coarse now, then what will be in a moment, then the reserve', () => {
  const p = new Picture({ w: 8192, h: 8192, steps: [[3, 'd'], [2, 'c'], [1, 'b'], [0, 'a']] }, 'skin', null as never); p.top = 3; p.want = 0; p.soon = 1; p.plain = 2; p.near = 1; p.gate = 3
  assert.equal(p.now, 2); const a = p.rank; p.top = 2; assert.equal(p.now, 1); assert.ok(p.nearly && !p.behind && p.rank > a); const b = p.rank; p.top = 1; assert.equal(p.now, 0); assert.ok(!p.nearly && p.lacks && p.rank > b)
})

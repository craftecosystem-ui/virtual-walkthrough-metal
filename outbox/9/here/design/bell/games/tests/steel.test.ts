import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TABLE } from '../src/metal/games/steel/film'
import { paintLeaf } from '../src/metal/games/steel/paint'
import { ageAt, at, FROM, H, hottest, leaf, named, NAMES, polish, quench, ROOM, shares, thick, untilBlue, W, warm, worthShowing } from '../src/metal/games/steel/rules'

const MID = { x: W / 2, y: H / 2 }, rgb = (nm: number) => TABLE[nm]
test('blue takes about a minute at 370 °C and more than an hour at 260 °C', () => { assert.ok(Math.abs(untilBlue(370) - 60) < 1); assert.ok(untilBlue(260) > 3600 && untilBlue(260) < 5400); assert.equal(named(thick(1)), 'blue') })
test('held as long as 310 °C needs for blue, other heats give the colours of the common chart', () => {
  const t = untilBlue(310), is = (c: number) => named(thick(t / untilBlue(c)))
  assert.deepEqual([205, 226, 260, 282, 310].map(is), ['straw', 'gold', 'brown', 'purple', 'blue'])
})
test('light in the film gives the colours their names: straw is yellow, purple has little green, blue is blue', () => {
  const [r0, g0, b0] = rgb(0); assert.ok(Math.max(r0, g0, b0) / Math.min(r0, g0, b0) < 1.15, 'bare steel is nearly without colour')
  const mid = (a: number, b: number) => rgb(Math.round((a + b) / 2)), straw = mid(FROM.straw, FROM.gold), purple = mid(FROM.purple, FROM.blue), blue = mid(FROM.blue, FROM.sky)
  assert.ok(straw[0] > straw[1] && straw[1] > straw[2] * 1.15); assert.ok(purple[1] < purple[0] && purple[1] < purple[2]); assert.ok(blue[2] > blue[1] && blue[1] > blue[0])
})
test('a flame held still colours the middle first and rings follow outwards in the one order', () => {
  const l = leaf(); for (let i = 0; i < 60; i++) warm(l, 0.1, { ...MID, r: 4 })
  const row = Array.from({ length: 14 }, (_, i) => at(l, MID.x + i, MID.y)!.nm); row.forEach((v, i) => i && assert.ok(v <= row[i - 1])); assert.ok(NAMES.indexOf(named(row[0])) >= NAMES.indexOf('purple')); assert.equal(named(row[13]), 'white')
})
test('the colour only grows, stays in the water, and goes only under the stick', () => {
  const l = leaf(); warm(l, 5, { ...MID, r: 4 }); const a = at(l, MID.x, MID.y)!.nm; warm(l, 1, null); const b = at(l, MID.x, MID.y)!.nm; assert.ok(b >= a)
  quench(l); assert.equal(hottest(l), ROOM); warm(l, 60, null); assert.equal(at(l, MID.x, MID.y)!.nm, b); assert.ok(polish(l, MID.x, MID.y, 2) > 0); assert.equal(at(l, MID.x, MID.y)!.colour, 'white')
})
test('without water the colour runs on after the flame has gone', () => {
  const go = (water: boolean) => { const l = leaf(); warm(l, 4, { ...MID, r: 4 }); if (water) quench(l); warm(l, 5, null); return at(l, MID.x + 2, MID.y)!.nm }; assert.ok(go(false) > go(true))
})
test('broken cases: a flame beside the leaf does nothing, a long wait does not burst, an untouched leaf is not shown', () => {
  const l = leaf(); warm(l, 3, { x: -30, y: -30, r: 4 }); assert.ok(hottest(l) < ROOM + 1); assert.ok(!worthShowing(l)); assert.equal(polish(l, MID.x, MID.y, 3), 0)
  warm(l, 90, { ...MID, r: 6 }); assert.ok(l.heat.every((t) => Number.isFinite(t) && t >= ROOM - 0.5 && t < 700)); assert.ok(worthShowing(l)); assert.equal(at(l, -1, 0), null)
})
test('the shares make a whole', () => { const l = leaf(); warm(l, 8, { ...MID, r: 6 }); assert.ok(Math.abs(shares(l).reduce((s, q) => s + q.share, 0) - 1) < 1e-9) })
test('age and thickness are each other’s way back', () => { for (const nm of [5, 20, 48, 80]) assert.ok(Math.abs(thick(ageAt(nm)) - nm) < 1e-6) })
test('the picture changes with colour and with hatching, and is empty beside the leaf', () => {
  const l = leaf(), a = paintLeaf(l, 180, 70); assert.equal(a.px[3], 0); warm(l, 6, { ...MID, r: 5 }); quench(l); const b = paintLeaf(l, 180, 70), c = paintLeaf(l, 180, 70, 0, (nm) => NAMES.indexOf(named(nm))); assert.notDeepEqual(a.px, b.px); assert.notDeepEqual(b.px, c.px)
})

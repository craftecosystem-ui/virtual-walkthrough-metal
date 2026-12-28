/** The games on a slow card: fewer pixels, but never fewer than one for each of the page. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fewer, sharpest } from '../../src/metal/games/sharp'

/** All the steps a card takes that is too slow for ever. */
const steps = (screen: number, low: boolean) => { const top = sharpest(screen, low), l = [top]; for (let i = 0; i < 50; i++) l.push(fewer(l[l.length - 1], top)); return l }

test('however slow the card, a game draws at least one pixel for each of the page', () => {
  for (const low of [false, true]) for (const screen of [1, 1.25, 2, 3]) {
    const l = steps(screen, low), end = l[l.length - 1]
    assert.ok(l.every((x) => x >= 1), `${screen}, ${low ? 'low' : 'medium'}: ${l}`); assert.equal(end, 1, `${screen}: exactly one for one, or a line of pixels would be missing`)
    for (let i = 1; i < l.length; i++) assert.ok(l[i] <= l[i - 1] && l[i] >= l[i - 1] * 0.86 - 1e-9, 'small steps, and never up')
    assert.equal(Math.floor(1366 * end), 1366)
  }
})
test('on an ordinary screen there is no step at all; a sharp one may fall to one, and starts at its own', () => {
  for (const low of [false, true]) assert.deepEqual([...new Set(steps(1, low))], [1])
  assert.equal(steps(1.25, false)[0], 1.25); assert.equal(steps(2, false)[0], 1.75); assert.equal(steps(3, false)[0], 1.75); assert.equal(steps(3, true)[0], 1.25)
})
test('a page made smaller has less than one from the start and keeps what it has', () => { assert.deepEqual([...new Set(steps(0.8, false))], [0.8]) })

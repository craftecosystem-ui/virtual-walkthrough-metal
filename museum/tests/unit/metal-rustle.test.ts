import assert from 'node:assert/strict'
import test from 'node:test'
import { rustle } from '../../src/metal/sound/rustle'

test('the grains are heard while they run, fewer and fewer, and end in silence', () => {
  let s = 7; const chance = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }, d = rustle(48000, 5, chance), loud = (a: number, b: number) => { let e = 0; for (let i = a * 48000; i < b * 48000; i++) e += d[i] * d[i]; return Math.sqrt(e / ((b - a) * 48000)) }
  assert.equal(d.length, 240000); assert.ok(d.every((v) => Math.abs(v) <= 0.3501)); assert.ok(loud(0, 1) > loud(2, 3) && loud(2, 3) > loud(4, 5) && loud(4, 5) > 0); assert.ok(Math.abs(d[d.length - 1]) < 1e-3)
})

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { absent, goneOut, peak, towards } from '../../scripts/rooms/hourly.mjs'

const W = 128, H = 64, eye = [0, 0, 0], lamps = [{ at: [3, 0, -3], kind: 'globe' }, { at: [0, -2, 4], kind: 'lantern' }], soft = [{ name: 'cool', from: [222, 40] as [number, number] }]
const picture = (lit: number[][], sky = 0.05) => { const data = new Float32Array(W * H * 3).fill(sky); for (const [x, y, z, v] of lit) { const l = Math.hypot(x, y, z), i = (Math.floor((Math.asin(y / l) / Math.PI + 0.5) * H) * W + (Math.floor((Math.atan2(x, -z) / (2 * Math.PI) + 0.5) * W) % W)) * 3; data.fill(v, i, i + 3) } return { data, w: W, h: H } }

test('a lamp of the list that is dark at another hour is named, and one that nobody saw by evening is not asked for', () => {
  const evening = picture([[3, 0, -3, 9], [0, -2, 4, 9]]); assert.ok(peak(evening, [3, 0, -3]) > 8); assert.deepEqual(absent(evening, evening, eye, lamps), [])
  assert.match(absent(evening, picture([[3, 0, -3, 9]]), eye, lamps).join(), /^lantern 1 at 0 -2 4: 9\.0 by evening, 0\.1$/); assert.deepEqual(absent(picture([[3, 0, -3, 9]]), picture([[3, 0, -3, 9]]), eye, lamps), [])
})
test('a soft light round a room shines by night too; by day the day is there instead', () => {
  const evening = picture([[...towards([222, 40]), 0.6]]), dark = picture([]); assert.match(absent(evening, dark, eye, [], soft, 'night').join(), /the soft light "cool"/); assert.deepEqual(absent(evening, dark, eye, [], soft, 'day'), []); assert.deepEqual(absent(evening, evening, eye, [], soft, 'night'), [])
})
test('what shines without standing in any list is missed as well', () => { const evening = picture([[1, 0, 0, 5], [0, 0, 1, 5]]); assert.equal(goneOut(evening, picture([[1, 0, 0, 5]])), 0.5); assert.equal(goneOut(evening, evening), 0); assert.equal(goneOut(picture([]), picture([])), 0) })

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ROOM_FS, UNDER } from '../../src/metal/engine/metal'

const [low, high] = /inward=1\.-smoothstep\((-?[\d.]+),(-?[\d.]+),dot\(n\.xz,p\.xz\)\/max\(rp,1\.\)\)/.exec(UNDER)!.slice(1).map(Number)
const inward = (degrees: number) => { const t = Math.min(1, Math.max(0, (-Math.sin((degrees * Math.PI) / 180) - low) / (high - low))); return 1 - t * t * (3 - 2 * t) }

test('a level floor outside the Bell mirrors the sky and none of the lamplit hollow', () => {
  for (const lean of [-90, -10, -1, 0, 1]) assert.equal(inward(lean), 0, `${lean} degrees toward the Bell`)
})
test('a wall that looks into the Bell mirrors its hollow in full', () => {
  for (const lean of [10, 30, 90]) assert.equal(inward(lean), 1, `${lean} degrees toward the Bell`)
})
test('between the two the answer changes softly, with no edge along a round part', () => {
  let most = 0; for (let d = -20; d < 20; d += 0.25) most = Math.max(most, Math.abs(inward(d + 0.25) - inward(d)))
  assert.ok(most < 0.06, `${most.toFixed(3)} in a quarter of a degree`)
  assert.ok(!UNDER.includes('step(0.,dot('), 'no yes or no')
})
test('the shape decides which way a surface looks, not its relief', () => {
  assert.ok(ROOM_FS.includes('under(vP,N,r,re)')); assert.ok(!ROOM_FS.includes('under(vP,n,'))
})

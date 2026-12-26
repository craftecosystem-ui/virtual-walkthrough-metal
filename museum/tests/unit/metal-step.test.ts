import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { stepOf } from '../../src/metal/engine/step'

const point = (metres: number, lines = 1080, lens = 60) => (metres * 2000 * Math.tan((lens * Math.PI) / 360)) / lines
const dims = JSON.parse(fs.readFileSync('src/metal/content/dims.json', 'utf8')) as Record<string, { fine: number[]; alone?: boolean }>
test('the file follows the size on the screen: distance, lens and lines of the screen', () => {
  const fine = [0.8, 0.2, 0.05]; assert.equal(stepOf(fine, point(3), true), 'far'); assert.equal(stepOf(fine, point(1.4), true), 'near'); assert.equal(stepOf(fine, point(0.6), true), 'near'); assert.equal(stepOf(fine, point(0.6, 1080, 15), true), 'full'); assert.equal(stepOf(fine, point(0.15), true), 'full')
  assert.equal(stepOf(fine, point(1.6), true), 'far'); assert.equal(stepOf(fine, point(1.6, 2160), true), 'near'); assert.equal(stepOf(fine, point(0.15), false), 'near')
})
test('an enlargement asks for a finer file than the work beside it, and neither asks for the other', () => {
  const fine = [0.42, 0.1, 0.05]; assert.equal(stepOf(fine, point(0.77), true), 'near'); assert.equal(stepOf(fine.map((v) => v * 10), point(0.77), true), 'full')
  assert.ok(!/large\.has/.test(/wants\(q: Placed[\s\S]*?\n {2}\}/.exec(fs.readFileSync('src/metal/engine/works.ts', 'utf8'))![0]))
})
test('no work tells one grain for all its files: the coarse one would then stay for ever', () => {
  for (const [id, d] of Object.entries(dims)) if (!d.alone) { assert.ok(d.fine[0] > d.fine[2], `${id} ${d.fine}`); assert.ok(d.fine[1] >= d.fine[2], `${id} ${d.fine}`) }
})

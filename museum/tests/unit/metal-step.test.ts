import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { SHARE } from '../../src/metal/engine/polish'
import { lossOf, stepOf } from '../../src/metal/engine/step'

const point = (metres: number, lines = 1080, lens = 60) => (metres * 2000 * Math.tan((lens * Math.PI) / 360)) / lines
const dims = JSON.parse(fs.readFileSync('src/metal/content/dims.json', 'utf8')) as Record<string, { fine: number[] }>
test('the file follows the size on the screen: distance, lens and lines of the screen', () => {
  const fine = [0.8, 0.2, 0.05]; assert.equal(stepOf(fine, point(3), true), 'far'); assert.equal(stepOf(fine, point(1.4), true), 'near'); assert.equal(stepOf(fine, point(0.6), true), 'near'); assert.equal(stepOf(fine, point(0.6, 1080, 15), true), 'full'); assert.equal(stepOf(fine, point(0.15), true), 'full')
  assert.equal(stepOf(fine, point(1.6), true), 'far'); assert.equal(stepOf(fine, point(1.6, 2160), true), 'near'); assert.equal(stepOf(fine, point(0.15), false), 'near')
})
test('an enlargement asks for a finer file than the work beside it', () => {
  const fine = [0.42, 0.1, 0.05]; assert.equal(stepOf(fine, point(0.77), true), 'near'); assert.equal(stepOf(fine.map((v) => v * 10), point(0.77), true), 'full')
})
test('no work tells one grain for all its files: the coarse one would then stay for ever', () => {
  // the prayer wheel is good only in its lightest file, and is always drawn from that one
  const FAR = ['b4528bbe']; for (const [id, d] of Object.entries(dims)) { if (FAR.includes(id)) { assert.deepEqual(d.fine, [0, 0, 0]); continue } assert.ok(d.fine[0] > d.fine[2], `${id} ${d.fine}`); assert.ok(d.fine[1] >= d.fine[2], `${id} ${d.fine}`) }
})
test('the mirror of a polished floor takes the file that is fine enough for its own, larger points', () => {
  const vessel = [3, 0.9683, 0.4841], dancer = [5.5903, 2.7951, 1.3976] // of the Crown: 265,394 and 93,999 triangles near by
  for (const [fine, point] of [[vessel, 4], [dancer, 6]] as const) { assert.equal(stepOf(fine, point, false), 'near'); assert.equal(stepOf(fine, point / SHARE.high, false), 'far') }
  assert.equal(stepOf(vessel, 2 / SHARE.high, false), 'near', 'close by the mirror shows the near file too'); assert.equal(stepOf(vessel, 0.4 / SHARE.high, true), 'full')
})
test('after the mirror every work is again as the eye wants it', () => {
  const s = fs.readFileSync('src/metal/engine/engine.ts', 'utf8'); assert.match(s, /this\.works\.mirrored\(true\); this\.house\.mirrored\(true\); this\.polish\.draw\([^;]+; this\.works\.mirrored\(false\); this\.house\.mirrored\(false\);/)
})
test('of a work and its enlargement only the one that would lose more has the finest file', () => {
  const small = [2.68, 1.42, 0.24], large = small.map((v) => v * 2.7) // the table fountain of the Silver Bell: 499,701 triangles each
  assert.ok(lossOf(large, point(3.1)) > lossOf(small, point(2.3)), 'before both the enlargement has it'); assert.ok(lossOf(small, point(0.6)) > lossOf(large, point(1.8)), 'close by the small one it has it')
  assert.match(fs.readFileSync('src/metal/engine/works.ts', 'utf8'), /l === 'full' && this\.yields\(q, d\) \? 'near' : l/)
})

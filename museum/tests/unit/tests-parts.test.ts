import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { deal, filesOf, LIMIT, LONG, overdue, wrongIn } from '../../scripts/tests/parts.mjs'

test('every unit test file goes to one machine, and none has much more to do than the longest file', () => {
  const all = filesOf(); assert.ok(all.length > 200, `${all.length}`); for (const f of Object.keys(LONG)) assert.ok(all.includes(`${f}.test.ts`), `${f}: no such file`)
  for (const n of [1, 6, 9]) assert.deepEqual(deal(all, n).flat().sort(), all)
})
test('the count sees a file that is missing, ran twice, was cut off or is empty, a part without rows, and too few tests', () => {
  const row = (file: string, more = {}) => JSON.stringify({ file, tests: 2, passed: 2, failed: 0, cancelled: 0, skipped: 0, seconds: 1, ...more }), says = (parts: (string | undefined)[], least = 4) => wrongIn(['a', 'b'], parts, least).wrong.join('; ')
  assert.equal(says([row('a'), `${row('b')}\n`]), ''); assert.match(says([row('a'), '']), /part 2 has no rows; b has not run/); assert.match(says([row('a'), undefined]), /part 2 has no rows/); assert.match(says([row('a'), `${row('a')}\n${row('b')}`]), /a ran 2 times/)
  assert.match(says([row('a'), row('b', { passed: 1, failed: 1 })]), /b: 1 failed/); assert.match(says([row('a'), row('b', { cancelled: 1 })]), /1 cut off/); assert.match(says([row('a'), row('b', { tests: 0, passed: 0 })]), /b: no test in it/); assert.match(says([row('a'), row('b')], 5), /4 tests passed, at least 5/); assert.match(says([row('a'), `${row('b')}\n${row('c')}`]), /c is not among/)
})
test('a file that never ends is named by its own process, and neither the runner nor a file still in its time is cut off', () => {
  const run = '/usr/bin/node --import tsx --conditions=react-server', ps = [`  10 900 ${run} --test tests/unit/a.test.ts tests/unit/b.test.ts`, `  11 ${LIMIT + 1} ${run} tests/unit/a.test.ts`, `  12 ${LIMIT} ${run} tests/unit/b.test.ts`, '  13 900 esbuild --service', ''].join('\n')
  assert.deepEqual(overdue(ps), [{ pid: 11, file: 'a.test.ts' }]); assert.deepEqual(overdue(''), []); assert.ok(LIMIT > 1.3 * Math.max(...Object.values(LONG)))
})
test('every file of tests/engine is run by a unit test, or is a help that one reads', () => {
  const units = filesOf().map((f) => fs.readFileSync(`tests/unit/${f}`, 'utf8')).join('\n')
  for (const f of fs.readdirSync('tests/engine').filter((x) => x.endsWith('.ts')).map((x) => x.slice(0, -3))) {
    const run = units.includes(`'tests/engine/${f}.ts'`) || units.includes(`[['${f}', `) || units.includes(`, ['${f}', `), read = units.includes(`from '../engine/${f}'`)
    assert.ok(run || read, `${f}: no job runs it`); if (!run) assert.doesNotMatch(fs.readFileSync(`tests/engine/${f}.ts`, 'utf8'), /^\s*test\(/m, `${f}: it has tests, and no job runs them`)
  }
})

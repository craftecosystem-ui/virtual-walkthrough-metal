import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { finest, over } from '../../src/metal/engine/step'

const at = (q: number) => q
test('nobody who may have the finest file is ever among those that lose it', () => {
  const all = [5, 1, 4, 2, 3, 6], may = finest(all, 4, (q) => q !== 1, at); assert.deepEqual([...may].sort(), [2, 3, 4, 5])
  assert.deepEqual(over(all, 4, may, at).sort(), [1, 6]); assert.deepEqual(over([1, 2], 4, may, at), []); assert.ok(over(all, 5, may, at).every((q) => !may.has(q)))
})
// the engine reads React as a browser does; the other tests run as the server does, so this one has a process of its own
test('works.ts itself fetches each file once, however many works want their finest one', () => {
  const env = { ...process.env }; delete env.NODE_TEST_CONTEXT; delete env.NODE_OPTIONS
  const r = spawnSync(process.execPath, ['--import', 'tsx', '--test', 'tests/engine/finest.ts'], { encoding: 'utf8', env }); assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /pass 3/)
})

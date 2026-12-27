import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'

// the engine reads React as a browser does, so this test has a process of its own
test('a work waits for its room, on its way or given back', () => {
  const env = { ...process.env }; delete env.NODE_TEST_CONTEXT; delete env.NODE_OPTIONS
  const r = spawnSync(process.execPath, ['--import', 'tsx', '--test', 'tests/engine/with-room.ts'], { encoding: 'utf8', env }); assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /pass 1/)
})

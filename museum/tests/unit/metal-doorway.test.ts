import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'

// as in metal-with-room.test.ts: the house itself asks for the parts of React that a server has not
test('nobody is shown the bare walls of a room behind a doorway, or a bridge over the bare sky, however one comes there', () => {
  const env = { ...process.env }; delete env.NODE_TEST_CONTEXT; delete env.NODE_OPTIONS
  const r = spawnSync(process.execPath, ['--import', 'tsx', '--test', 'tests/engine/doorway.ts'], { encoding: 'utf8', env }); assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /fail 0/)
})

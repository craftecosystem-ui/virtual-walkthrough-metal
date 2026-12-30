import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'

const env = { ...process.env }; delete env.NODE_TEST_CONTEXT; delete env.NODE_OPTIONS

test('the map takes the visitor to another floor by the gong, step by step, and whoever moves on their own ends it', () => {
  const r = spawnSync(process.execPath, ['--import', 'tsx', '--test', 'tests/engine/ride.ts'], { encoding: 'utf8', env }); assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /pass 15/)
})

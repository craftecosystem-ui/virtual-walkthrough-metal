import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'

// the engine reads React as a browser does, so these tests have a process of their own
for (const [file, what] of [['pit', 'whoever is set down before the gong does not look into its empty pit'], ['behind', 'nobody sees the bridge to the Hold without the Hold: its doors stay closed until what they hide is here, and that comes first'], ['inward', 'on the way into the hall its rooms come first, and before its door nobody waits for a landing above'], ['plate', 'the dark door before a bell stands where the bell begins, and every other where it was'], ['turned', 'the hour turns while a picture is on its way: never do two hours come together in one file'], ['standing', 'standing still, nothing is fetched after rest: what was thrown out is not asked for again from the same place'], ['noway', 'a press on a place no way leads to is answered in words'], ['with-room', 'a work waits for its room, on its way or given back'], ['aloft', 'from the crown one sees the great rings, and nothing else of the open air'], ['later', 'the middle form of a room comes behind the open door, and the near one stands there meanwhile'], ['cover', 'the cover over a jump waits for the room and every work in sight, and two minutes at most'], ['shaft', 'a storey of the shaft that is not here has its light far form in its place']]) test(what, () => {
  const env = { ...process.env }; delete env.NODE_TEST_CONTEXT; delete env.NODE_OPTIONS
  const r = spawnSync(process.execPath, ['--import', 'tsx', '--test', `tests/engine/${file}.ts`], { encoding: 'utf8', env }); assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /fail 0/)
})

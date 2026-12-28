import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import heavy from '../../src/metal/content/heavy.json'
import { finest, over, together } from '../../src/metal/engine/step'
import { PIECES } from '../../src/metal/world/collection'

const at = (q: number) => q
test('nobody who may have the finest file is ever among those that lose it', () => {
  const all = [5, 1, 4, 2, 3, 6], may = finest(all, 4, (q) => q !== 1, at); assert.deepEqual([...may].sort(), [2, 3, 4, 5])
  assert.deepEqual(over(all, 4, may, at).sort(), [1, 6]); assert.deepEqual(over([1, 2], 4, may, at), []); assert.ok(over(all, 5, may, at).every((q) => !may.has(q)))
})
// the engine reads React as a browser does; the other tests run as the server does, so this one has a process of its own
test('works.ts itself fetches each file once, however many works want their finest one', () => {
  const env = { ...process.env }; delete env.NODE_TEST_CONTEXT; delete env.NODE_OPTIONS
  const r = spawnSync(process.execPath, ['--import', 'tsx', '--test', 'tests/engine/finest.ts'], { encoding: 'utf8', env }); assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /pass 10/)
})
test('one heavy work in full at a time: the nearest has its file whatever it weighs, the next ones only while all stay light', () => {
  const at: Record<string, number> = { globe: 1, axe: 1.2, coin: 1.3, bowl: 1.4 }, w: Record<string, number> = { globe: 1e6, axe: 1e6, coin: 290000, bowl: 290000 }, of = (l: string[], first: string | null = null) => together(l, (q) => at[q], (q) => w[q], first)
  assert.deepEqual(of(['bowl', 'axe', 'coin', 'globe']), ['globe']); assert.deepEqual(of(['coin', 'bowl', 'axe']), ['axe']); assert.deepEqual(of(['bowl', 'coin']), ['coin', 'bowl']); assert.deepEqual(of([]), [])
  at.axe = 1.05; assert.equal(of(['globe', 'axe'], 'axe')[0], 'axe', 'it stays the nearest until another is clearly nearer')
})
test('the works whose finest file is heavy are works of the museum, each told once', () => { const own = new Set(PIECES.map((p) => p.id)); for (const [id, n] of Object.entries(heavy)) { assert.ok(n > 300000, id); assert.ok(own.has(id), id) } })

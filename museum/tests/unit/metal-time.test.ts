import assert from 'node:assert/strict'
import { test } from 'node:test'

type Row = { place: string; standing: number; standingOwn: number; faults: string[] }
const one = (standing: number, empty: number, more = {}) => ({ places: { round: { standing, standingEmpty: empty, worst: standing, worstEmpty: empty, turning: standing, turningEmpty: empty, walking: standing, walkingEmpty: empty, tris: 1, calls: 1, programs: 1, dark: false, ...more } } })
const judged = async (t: unknown[]): Promise<Row[]> => ((await import(new URL('../../scripts/look/time.mjs', import.meta.url).href)) as { judged: (t: unknown[]) => Row[] }).judged(t)

test('several turns are judged by their middle, the empty scene taken off', async () => { const [r] = await judged([one(20, 8), one(30, 8), one(22, 8)]); assert.equal(r.standing, 22); assert.equal(r.standingOwn, 14); assert.deepEqual(r.faults, []) })
test('the most that a place held in any turn is kept, and old files without memory still read', async () => { const m = (pictures: number) => ({ memory: { pictures, solid: 30, works: 5 } }); const [r] = (await judged([one(20, 8, m(500)), one(20, 8, m(700)), one(20, 8, m(600))])) as unknown as { memory: { pictures: number } }[]; assert.equal(r.memory.pictures, 700); assert.equal(((await judged([one(20, 8)]))[0] as unknown as { memory?: unknown }).memory, undefined) })
test('broken on purpose: too slow a room, too large a share and an empty picture are each named', async () => {
  assert.ok((await judged([one(36, 20)]))[0].faults.includes('standing over 33')); assert.ok((await judged([one(30, 8)]))[0].faults.includes('standing own share over 20')); assert.ok((await judged([one(10, 8, { dark: true })]))[0].faults.includes('empty picture'))
})

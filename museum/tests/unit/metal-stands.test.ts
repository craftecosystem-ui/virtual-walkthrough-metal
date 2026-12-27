import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { LIMITS, levelled, placed, radial, rowsOf, strangers, unnamed, weighed } from '../../scripts/rooms/stands.mjs'

const plan = JSON.parse(fs.readFileSync('src/metal/world/drawn.json', 'utf8')) as { stands: { id: string; room: string; x: number; z: number; r: number; floor: number }[] }
const own = plan.stands.filter((s) => s.room === 'gold'), told = Object.fromEntries(own.map((s) => [s.id, { top: 1.1 }])), rows = () => own.map(({ id, x, z }) => ({ id, x, z })), say = (list: unknown, stands: Record<string, { top?: number; at?: number[] }> = told) => placed(plan, 'gold', list, stands).faults.join('; ')

test('a list moves the stands of its room and nothing else', () => {
  const list = rows(); list[1].x += 0.3; const r = placed(plan, 'gold', list, told); assert.deepEqual(r.faults, [])
  assert.deepEqual(r.plan.stands.filter((s, i) => JSON.stringify(s) !== JSON.stringify(plan.stands[i])).map((s) => s.id), ['gold-2']); assert.deepEqual(r.plan.stands.map((s) => s.id), plan.stands.map((s) => s.id))
})
test('an array, a whole plan and a table of names are all read', () => {
  assert.equal(say(rows()), ''); assert.equal(say(plan), ''); assert.equal(say(Object.fromEntries(rows().map(({ id, x, z }) => [id, { x, z }]))), ''); assert.throws(() => rowsOf(7), /must be/); assert.throws(() => rowsOf({}), /must be/)
})
test('a stand that is missing, unknown, doubled or without numbers is named', () => {
  assert.match(say(rows().filter((r) => r.id !== 'gold-7')), /^gold-7: missing from the list of positions$/); assert.match(say(rows().map((r) => (r.id === 'gold-7' ? { ...r, id: 'gold-77' } : r))), /gold-77: no such stand in gold; known are gold-1, .*gold-7: missing/)
  assert.match(say([...rows(), rows()[3]]), /gold-4: named twice/); assert.match(say(rows().map((r) => (r.id === 'gold-5' ? { ...r, x: NaN } : r))), /gold-5: x must be a number/); assert.match(say(rows().map((r) => (r.id === 'gold-5' ? { x: r.x, z: r.z } : r))), /row 5 has no name.*gold-5: missing/)
  assert.match(say(rows().map((r) => (r.id === 'gold-5' ? { ...r, x: 0, z: 0 } : r))), /gold-5: \(0, 0\) lies outside gold/); assert.match(say(rows().map((r) => (r.id === 'gold-5' ? { ...rows()[3], id: 'gold-5' } : r))), /gold-4 and gold-5 stand at the same place/)
})
test('the file of the room must name the same stands', () => {
  const less = Object.fromEntries(Object.entries(told).filter(([k]) => k !== 'gold-9')); assert.match(say(rows(), less), /gold-9: missing from the stands of room.json/); assert.match(say(rows(), { ...told, 'gold-12': { top: 1 } }), /gold-12: in room.json/); assert.match(say(rows(), { ...told, 'gold-2': {} }), /gold-2: .*how high/); assert.match(say(rows(), { ...told, 'gold-2': { top: 1, at: [14, 35] } }), /gold-2: room.json puts it/)
})
test('a room over its limits is stopped, one at the limit is not', () => {
  const good = { near: 118330, middle: 76970, far: 24693, light: [2048, 2048] }, on = (q: object) => weighed({ ...good, ...q }).faults.join('; ')
  assert.equal(on({}), ''); assert.equal(on({ near: LIMITS.near }), ''); assert.match(on({ near: LIMITS.near + 1 }), /250,001 triangles/); assert.match(on({ far: LIMITS.far + 1 }), /far\.glb has 30,001/); assert.match(on({ middle: LIMITS.middle + 1 }), /middle step/); assert.match(on({ light: null }), /light\.npy is missing/); assert.match(on({ light: [8192, 8192] }), /4096 a side/); assert.match(on({ near: 0 }), /missing or empty/)
})
test('a picture of numbers that is cut off is refused, not read as black', async () => {
  const { npy } = await import('../../scripts/rooms/kit.mjs' as string) as { npy: (f: string) => { w: number; h: number } }, os = await import('node:os'), f = `${fs.mkdtempSync(`${os.tmpdir()}/npy-`)}/a.npy`, head = "{'descr': '<f2', 'fortran_order': False, 'shape': (2, 3, 3), }".padEnd(117) + '\n', b = Buffer.alloc(10 + head.length + 36); b.write('\x93NUMPY\x01\x00', 'latin1'); b.writeUInt16LE(head.length, 8); b.write(head, 10, 'latin1')
  fs.writeFileSync(f, b); assert.equal(npy(f).w, 3); fs.writeFileSync(f, b.subarray(0, -2)); assert.throws(() => npy(f), /cut off/); fs.rmSync(f)
})
test('a stand that tells the small and the large place gives both to the engine', () => {
  const small = { file: 'a', at: [1, 1.34, 2], turn: 40, pose: null, shift: [0, 0, 0.01] }, large = { file: 'a-large', at: [1.1, 1.4, 2.1], turn: 40, pose: null, shift: [0, 0, 0.1], scale: 12 }, s = levelled({ 'gold-9': { top: 1.3, small, large, pose: null }, 'gold-1': { top: 1 } })!
  assert.deepEqual(s['gold-9'], { top: 1.34, at: [1, 2], turn: 40, shift: [0, 0, 0.01], work: 'a', large: { file: 'a-large', at: [1.1, 1.4, 2.1], turn: 40, shift: [0, 0, 0.1], scale: 12 } }); assert.deepEqual(s['gold-1'], { top: 1 })
  const here = [{ id: 'a', slot: 'gold-9' }]; assert.deepEqual(strangers(s, here, () => 'The large coin is enlarged twelve times.'), []); assert.match(strangers(s, here, () => 'The large coin is enlarged ten times.').join(), /does not say that it is enlarged 12 times/); assert.match(strangers(s, [{ id: 'b', slot: 'gold-9' }]).join(), /was built for a, the collection has b/)
})
test('a stand forgets a work that is not to be shown, and keeps its place', () => { const s = levelled({ a: { small: { file: 'x', at: [1, 1.2, 2], turn: 3 }, large: { file: 'x', at: [1, 1, 1], turn: 0, scale: 2 } }, b: { top: 1, work: 'y' } }); assert.deepEqual(unnamed(s, ['x']), { a: { top: 1.2, at: [1, 2], turn: 3 }, b: { top: 1, work: 'y' } }) })
test('the height of a work is meant over the floor of its room, whether the room tells it so or in the measure of the whole plan', () => {
  const at = (y: number, top: number | undefined, floor: number) => (levelled({ a: { ...(top !== undefined && { top }), small: { file: 'x', at: [1, y, 2], turn: 0 } } }, { a: floor })!.a as { top: number }).top
  assert.equal(at(-7.71, 1.29, -9), 1.29); assert.equal(at(-9, 0, -9), 0); assert.equal(at(-7.85, undefined, -9), 1.15); assert.equal(at(1.3145, 1.302, 29.8), 1.3145); assert.equal(at(1.46, 2.133, 29.8), 1.46); assert.equal(at(1.3, 1.3, 0), 1.3); assert.equal(at(9.9, 1.3, 8.6), 1.3)
})
test('a stand that waits for its room is neither in the plan nor in a room, nor asked for', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'waiting-')), from = path.join(dir, 'plan.json'), to = path.join(dir, 'drawn.json'); t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const stand = (id: string, more = {}) => ({ id, room: 'round', level: 'mouth', x: 1, z: 2, r: 0.5, floor: 0, ...more }); fs.writeFileSync(from, JSON.stringify({ voids: [], doors: [], links: [], legs: [], gong: {}, cymbals: [], profile: [], lampRoof: [], bells: [], stands: [stand('round-6'), stand('round-7', { waiting: true })] }))
  const run = spawnSync(process.execPath, ['scripts/plan/take.mjs', from, to], { encoding: 'utf8' }); assert.equal(run.status, 0, run.stderr); assert.match(run.stdout, / 1 stands/); assert.deepEqual((JSON.parse(fs.readFileSync(to, 'utf8')) as typeof plan).stands.map((s) => s.id), ['round-6'])
  assert.deepEqual(plan.stands.filter((s) => 'waiting' in s), []); assert.deepEqual(unnamed({ a: { top: 1 }, b: { top: 1, waiting: true } } as Parameters<typeof unnamed>[0], []), { a: { top: 1 } })
  assert.equal(say([...rows(), { id: 'gold-99', x: 0, z: 0, waiting: true }], { ...told, 'gold-99': { top: 1, waiting: true } as { top: number } }), '')
  assert.match(fs.readFileSync('scripts/pieces/take.mjs', 'utf8'), /stands\.filter\(\(s\) => !s\.waiting\)/)
})
test('a case that a bake builds towards the middle is turned to it, and holds nothing of its own', () => {
  const drawn = [{ id: 'market-east-3', x: 18.515, z: -8.077 }, { id: 'market-west-5', x: -18.515, z: 8.077 }, { id: 'market-east-9', x: 11.458, z: -9.049 }], stand = { top: 0.92, works: ['a', 'b'], large: { file: 'a', scale: 4 } }
  const got = radial({ 'market-east-3': stand, 'market-west-5': { top: 0.92, turn: 7 }, 'market-east-9': { top: 1 } }, 'market-(?:east|west)-[1-7]', drawn)
  assert.deepEqual(got, { 'market-east-3': { top: 0.92, turn: -66.43 }, 'market-west-5': { top: 0.92, turn: 7 }, 'market-east-9': { top: 1 } })
})
test('two works on one stand: the second has its own place, in the measure of the whole plan', () => {
  const own = { file: 'lock', at: [-2.9, 0.95, 21.19], turn: 180, shift: [0, 0.01, 0.1] }, floors = { 'lamp-1': 56, 'sky-1': 46.9, 'fire-1': -9 }
  const s = levelled({ 'lamp-1': { top: 0.95, small: { file: 'lamp', at: [-2.8, 0.95, 21.3], turn: 180 }, second: { small: own } }, 'sky-1': { top: 1, at: [3, 4], turn: 20, second: { work: 'b', turn: 40, shift: [0.2, 0, 0] } }, 'fire-1': { top: 1.2, small: { file: 'c', at: [1, -7.8, 2], turn: 0 }, large: { file: 'c', at: [1, -7.5, 3], turn: 0, scale: 3 } } }, floors)!
  assert.deepEqual(s['lamp-1'], { top: 0.95, open: true, second: { work: 'lock', at: [-2.9, 56.95, 21.19], turn: 180, shift: [0, 0.01, 0.1] }, at: [-2.8, 21.3], turn: 180, work: 'lamp' })
  assert.deepEqual(s['sky-1'].second, { work: 'b', turn: 40, shift: [0.2, 0, 0], at: [3, 47.9, 4] }); assert.deepEqual([s['fire-1'].top, s['fire-1'].large!.at], [1.2, [1, -7.5, 3]])
})
test('a shelf for a work still to come stays empty and does not name it', () => { const r = unnamed({ a: { top: 1.4, place: { file: '8181fe0d', at: [1, 2, 3] } } } as never, []) as Record<string, object>; assert.deepEqual(r, { a: { top: 1.4 } }) })
test('a second work may be told without a word of its own round it, as its maker wrote it', () => {
  const got = levelled({ 'body-east-24': { top: 1.16, small: { file: 'a', at: [11.7865, 1.16, 4.5742], turn: 93.23 }, second: { file: 'b', at: [11.7797, 1.16, 4.4544], turn: 93.23 } } }, { 'body-east-24': 40.4 })
  assert.deepEqual(got!['body-east-24'], { top: 1.16, at: [11.7865, 4.5742], turn: 93.23, work: 'a', open: true, second: { work: 'b', at: [11.7797, 41.56, 4.4544], turn: 93.23 } })
})

import assert from 'node:assert/strict'
import fs from 'node:fs'
import { afterEach, test } from 'node:test'
import { standing } from '../../app/built'
// @ts-expect-error a plain script
import { older } from '../../scripts/deploy/table.mjs'
import { bareStands, leaveBare } from '../../src/metal/world/bare'
import { PIECES } from '../../src/metal/world/collection'
import { SLOT_BY_ID, SLOTS } from '../../src/metal/world/plan'
import { placesOf } from '../../src/metal/world/twins'
import { onView } from '../../src/metal/ui/content'
import { bareWorks } from '../engine/bare'

type Packed = { covers?: string[]; stands?: Record<string, { work?: string; bare?: boolean }> }
/** The rooms of the packed list that come from the archive the packing takes now. An older one may lack places that the plan has since; scripts/deploy/table.mjs kept stops a release with such a room. */
const packed = (): [string, Packed][] => { const v = JSON.parse(fs.readFileSync('public/rooms/index.json', 'utf8')) as { rooms: Record<string, Packed> }, late = new Set<string>(older(v)); return Object.entries(v.rooms).filter(([id]) => !late.has(id)) }

const ids = SLOTS.filter((s) => s.room === 'copper').map((s) => s.id), [a, b, c] = ids, whole = Object.fromEntries(ids.map((id) => [id, {}])), works = [{ id: 'one', slot: a }, { id: 'two', slot: b }]
afterEach(() => { for (const s of SLOTS) delete s.bare })

test('a stand that the baked room lacks, or that it built round another work, stays bare', () => {
  const full = { ...whole, [a]: { work: 'one' }, [b]: { work: 'two' } }; assert.deepEqual(bareStands(whole, ['copper'], works), [], 'an older room names no works'); assert.deepEqual(bareStands(full, ['copper'], works), [])
  assert.deepEqual(bareStands({ ...full, [b]: {} }, ['copper'], works), [b], 'the others are named, this one is empty'); assert.deepEqual(bareStands({ ...full, [b]: { case: [1, 1, 1] } }, ['copper'], works), [], 'a case')
  assert.deepEqual(bareStands({ ...full, [a]: { work: 'other' } }, ['copper'], works), [a]); const { [b]: _, ...less } = whole; assert.deepEqual(bareStands(less, ['copper'], works), [b])
  assert.deepEqual(bareStands({ ...full, [c]: { work: 'other' } }, ['copper'], works), [], 'an empty stand needs no mark')
  assert.deepEqual(bareStands({ ...full }, ['copper'], [...works, { id: 'three', slot: a }]), [], 'several works in one case')
})
test('a room that tells no stands, and a room that is not told of, change nothing', () => { assert.deepEqual(bareStands(undefined, ['copper'], works), []); assert.deepEqual(bareStands({}, ['copper'], works), []); assert.ok(bareStands(whole, ['brass', 'copper'], works).every((id) => id.startsWith('brass'))) })
test('its work is neither set nor offered, the others are, and a later bake brings it back', () => {
  const p = PIECES.find((q) => q.slot.startsWith('copper-'))!, had = onView(PIECES).length, full = { ...whole, ...Object.fromEntries(PIECES.filter((q) => q.slot.startsWith('copper-')).map((q) => [q.slot, { work: q.id }])) }, told = { ...full, [p.slot]: { work: 'other' } }
  leaveBare(told, ['copper']); assert.ok(SLOT_BY_ID[p.slot].bare); assert.deepEqual(placesOf(p, PIECES), []); assert.equal(onView(PIECES).length, had - 1); assert.ok(!onView(PIECES).includes(p))
  leaveBare(full, ['copper']); assert.equal(onView(PIECES).length, had); assert.equal(placesOf(p, PIECES).length, 1)
  assert.match(fs.readFileSync('src/metal/engine/works.ts', 'utf8'), /!slot \|\| slot\.bare/); assert.match(fs.readFileSync('src/metal/engine/house.ts', 'utf8'), /leaveBare\(info\.stands, covers\)/)
})
test('the printed guide names no work that cannot be seen; the credits still thank its makers', () => {
  assert.deepEqual(standing(works, new Set([a])), [works[1]]); const own = new Set(packed().flatMap(([, r]) => r.covers ?? [])), l = onView(PIECES).filter((p) => own.has(SLOT_BY_ID[p.slot]?.room) && !bareWorks().has(p.id)); assert.equal(standing(l).length, l.length); assert.ok(!SLOTS.some((s) => s.bare), 'nothing stays behind on the server')
  for (const f of ['guide/page.tsx', 'page.tsx']) assert.match(fs.readFileSync(`app/${f}`, 'utf8'), /standing\(onView\((all|pieces)\)\)/, f); assert.ok(!/standing/.test(fs.readFileSync('app/credits/page.tsx', 'utf8')))
})
test('no work of the packed rooms loses its stand', { skip: !fs.existsSync('public/rooms/index.json') }, () => {
  for (const [id, r] of packed()) { const bare = bareStands(r.stands, r.covers ?? []); assert.deepEqual(PIECES.filter((p) => bare.includes(p.slot) && !r.stands?.[p.slot]?.bare && !(id === 'fire' && p.slot === 'making-1')).map((p) => p.id), [], id) }
})
test('a work whose file does not come closes its room once and not at every new try', () => {
  const line = fs.readFileSync('src/metal/engine/works.ts', 'utf8').split('\n').find((l) => /^ {2}bare\(/.test(l))!; assert.match(line, /q\.lost < 0/); assert.ok(!/LOST/.test(line))
})

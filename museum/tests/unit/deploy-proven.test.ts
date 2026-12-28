import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { drawn, faults, list, partsOf, provenList, things, unproven, type Proven } from '../../scripts/deploy/gather.mjs'
import { shownOnly } from '../../scripts/deploy/rooms.mjs'
import { entered } from '../../scripts/look/prove.mjs'
import { bareStands } from '../../src/metal/world/bare'

const read = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8')), A = 'a'.repeat(64), B = 'b'.repeat(64)
const line: Proven = { id: 'one', stand: 'iron-1', from: 'metal-works-2', zip: 'iron-1-draw.zip', sha256: A, files: { 'one.glb': A, 'one.far.glb': B }, run: 5, looked: true }, pieces = [{ id: 'one', slot: 'iron-1' }]

test('every work that is served out of an archive for drawing is proven, and nothing refused is among them', () => assert.deepEqual(unproven(provenList(), [...read('src/metal/world/collection.json'), ...things()], read('scripts/pieces/refused.json')), []))
test('a line without a look, a run, a sum, its stand or its archive counts for nothing', () => {
  assert.deepEqual(unproven([line], pieces), []); const no = (v: object, why: RegExp) => assert.match(unproven([{ ...line, ...v } as Proven], pieces).join(), why)
  no({ looked: false }, /nobody has looked/); no({ run: 0 }, /run/); no({ files: { 'one.far.glb': A } }, /near file/); no({ files: { 'one.glb': 'x' } }, /no sum/); no({ files: { 'one.glb': A, 'two.glb': A } }, /two\.glb/); no({ stand: 'iron-2' }, /iron-1/); no({ id: 'two', files: { 'two.glb': A } }, /does not name/); no({ sha256: '' }, /digest/); no({ zip: '../a.zip' }, /archive/)
  assert.match(unproven([line], pieces, ['one']).join(), /not to be shown/); assert.match(unproven([line, line], pieces).join(), /twice/)
})
test('a file that was mended later comes from its own archive, with a reason, and never beside the old one', () => {
  const later = { from: 'metal-works-2', zip: 'finest-one.zip', sha256: B, files: { 'one.full.glb': B }, why: 'two broken triangles were mended' }, p = { ...line, later: [later] }; assert.deepEqual(unproven([p], pieces), [])
  assert.deepEqual(partsOf([p]).map((q) => [q.id, q.zip, Object.keys(q.files)]), [['one', 'iron-1-draw.zip', ['one.glb', 'one.far.glb']], ['one', 'finest-one.zip', ['one.full.glb']]])
  const no = (v: object, why: RegExp) => assert.match(unproven([{ ...line, later: [{ ...later, ...v }] }], pieces).join(), why); no({ why: '' }, /why/); no({ sha256: '' }, /digest/); no({ files: {} }, /brings nothing/); no({ files: { 'one.glb': B } }, /comes twice/); no({ files: { 'two.glb': B } }, /two\.glb/); no({ zip: 'iron-1-draw.zip' }, /two digests/)
})
test('the list of whole archives still takes none for drawing', () => { const l = list(); assert.match(faults({ ...l, works: [...l.works, { from: 'metal-works-2', zip: 'iron-1-draw.zip', sha256: A }] }).join(), /for drawing never goes/) })
test('a file that is not the one that was drawn stops everything', () => {
  const at = fs.mkdtempSync(path.join(os.tmpdir(), 'proven-')), f = path.join(at, 'one.glb'), sum = (s: string) => createHash('sha256').update(s).digest('hex'); fs.writeFileSync(f, 'as drawn')
  try { const p = { ...line, files: { 'one.glb': sum('as drawn') } }; assert.deepEqual(drawn(p, { 'one.glb': f }), [['one.glb', f]]); assert.throws(() => drawn({ ...p, files: { 'one.glb': sum('other') } }, { 'one.glb': f }), /another file/); assert.throws(() => drawn(p, {}), /holds no one\.glb/) } finally { fs.rmSync(at, { recursive: true, force: true }) }
})
test('a work is entered with its sums and measures, and only out of a run that drew it', () => {
  const dims = { w: 1, h: 2, d: 3, triangles: 9, bytes: 8, fine: [1, 1, 1] }, { id, stand, from, zip, sha256, files } = line, told = [{ id, stand, from, zip, sha256, files, dims }], rows = [{ id: 'one', slot: 'iron-1', height: 1, real: 1 }], was = { ...dims, bytes: 4, points: [1] }
  const lists = { proven: [], dims: { one: was }, pieces: rows }, now = entered(lists, told, 5, ['one'], { one: [2] }); assert.deepEqual(now.proven, [line]); assert.deepEqual(now.dims.one, { ...dims, points: [2] }); assert.throws(() => entered(lists, told, 5, ['one']), /seated by its points/, 'points of an older file are never lost in silence'); assert.equal(now.pieces[0].height, 2)
  const finer = { one: { ...was, points: undefined, bytes: 8, fine: [4, 1, 1] } }; assert.deepEqual(entered({ ...lists, dims: finer }, told, 6, ['one']).dims.one.fine, [4, 1, 1]); assert.deepEqual(entered({ ...lists, dims: { one: { ...finer.one, bytes: 7 } } }, told, 6, ['one']).dims.one.fine, [1, 1, 1])
  assert.equal(entered({ ...now }, told, 6, ['one']).proven.length, 1); assert.throws(() => entered({ proven: [], dims: {}, pieces: rows }, told, 5, ['two']), /not drawn/)
})
test('a stand without a proven work stays empty, and a room with fewer than half of its works stays closed', () => {
  type Room = { waits?: boolean; stands?: Record<string, { work?: string; bare?: boolean; second?: { work: string } }> }; const p = (id: string, slot: string) => ({ id, slot, model: `/pieces/${id}` }), rooms: Record<string, Room> = { iron: { stands: { 'iron-1': { work: 'a' }, 'iron-2': { work: 'b' }, 'iron-3': { work: 'c' } } }, lamp: { stands: { 'lamp-1': { work: 'd', second: { work: 'e' } } } }, outside: {} }, all = [p('a', 'iron-1'), p('b', 'iron-2'), p('c', 'iron-3'), p('d', 'lamp-1'), p('e', 'lamp-1')]
  const one = shownOnly(rooms, all, { 'a.glb': A, 'b.glb': A, 'd.glb': A }).rooms; assert.deepEqual([one.iron.stands!['iron-1'].bare, one.iron.stands!['iron-3'].bare, one.iron.waits], [undefined, true, undefined]); assert.ok(one.lamp.stands!['lamp-1'].bare && one.lamp.waits, 'a pair is shown whole or not at all'); assert.equal(one.outside.stands, undefined)
  assert.equal(shownOnly(rooms, all, { 'a.glb': A }).rooms.iron.waits, true); assert.equal(shownOnly(one, all, Object.fromEntries(all.map((q) => [`${q.id}.glb`, A]))).rooms.lamp.stands!['lamp-1'].bare, undefined)
  assert.deepEqual(bareStands({ 'copper-2': { work: 'x', bare: true } } as never, ['copper'], [{ id: 'x', slot: 'copper-2' }]).includes('copper-2'), true)
})

test('the open air gives the walk of the Lip to the packed Lip, as soon as that one opens', () => {
  const at = (waits: boolean) => (shownOnly({ outside: { covers: ['gate', 'lip-east'] }, lip: { covers: ['lip-east', 'lip-west'], waits: waits || undefined }, 'shaft-body': { covers: ['shaft'] }, 'shaft-field': { covers: ['shaft'] } } as never, [], {}).rooms as Record<string, { covers: string[] }>)
  assert.deepEqual(at(false).outside.covers, ['gate']); assert.deepEqual(at(true).outside.covers, ['gate', 'lip-east']); assert.deepEqual(at(false)['shaft-body'].covers, ['shaft'])
})

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { casesOf, faultsOf, halfPacked, headOf, skinOf, unskinned, worksOf } from '../../scripts/rooms/names.mjs'

function house(t: { after(f: () => void): void }) {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'names-')), put = (f: string, s = 'x') => { const p = path.join(top, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s) }
  t.after(() => fs.rmSync(top, { recursive: true, force: true })); put('skins/gold/skin.json', JSON.stringify({ metres: [8, 8], colour: 'gold-colour.png', rough: 0.3 })); put('skins/gold/gold-colour.png')
  return { dir: path.join(top, 'rooms/bell'), put, top }
}

test("a room's own skin bears the room's name, and a shared one keeps its own", (t) => {
  const { dir, put, top } = house(t), entry = { metres: [1, 1], colour: 'gold-colour.png' }; put('rooms/bell/gold-colour.png')
  const own = skinOf(dir, 'bell', 'gold', entry); assert.equal(own.key, 'bell-gold'); assert.equal(own.at('gold-colour.png'), path.join(dir, 'gold-colour.png')); assert.deepEqual(own.skin, entry, 'nothing of the shared skin is mixed in')
  const shared = skinOf(dir, 'bell', 'gold', {}); assert.equal(shared.key, 'gold'); assert.equal(shared.at('gold-colour.png'), path.join(top, 'skins/gold/gold-colour.png')); assert.deepEqual(shared.skin.metres, [8, 8])
})

test('a stand that asks for a scale is refused, not passed over', (t) => {
  const { dir } = house(t), of = (scale?: number) => faultsOf(dir, { id: 'bell', stands: { 'bell-1': { top: 1, scale } } }, false)
  assert.deepEqual(of(), []); assert.deepEqual(of(1), []); assert.equal(of(0.5).length, 1); assert.match(of(0.5)[0], /bell-1.*scale 0\.5/)
})

test('a case without three sizes or without a top is refused, a good one goes through', (t) => {
  const { dir } = house(t), of = (s: object) => faultsOf(dir, { id: 'bell', stands: { 'bell-1': s } }, false)
  assert.deepEqual(of({ top: 1, case: [0.52, 0.064, 0.52] }), [])
  for (const bad of [{ top: 1, case: [0.5, 0.06] }, { top: 1, case: [0.5, 0, 0.5] }, { top: 1, case: 'glass' }, { case: [0.5, 0.06, 0.5] }]) assert.match(of(bad)[0] ?? '', /bell-1.*case/)
  assert.match(fs.readFileSync(new URL('../../scripts/rooms/pack.mjs', import.meta.url), 'utf8'), /stands: room\.stands \?\? \{\}/, 'the packer hands the stands on whole')
})

test('works that do not fit their case stop the packing, and so do two on a stand without one', (t) => {
  const { dir } = house(t), sizes = { a: { w: 1, h: 1, d: 0.2 }, b: { w: 1, h: 1, d: 0.2 } }, list = (own?: object) => worksOf([{ id: 'a', title: 'A', slot: 's', height: 0.026 }, { id: 'b', title: 'B', slot: 's', height: 0.026, own }, { id: 'c', title: 'C', slot: 's', height: 1, held: true }], sizes)
  const of = (stand: object, own?: object) => faultsOf(dir, { id: 'bell', stands: { s: { top: 1, ...stand } } }, false, list(own)), box = { case: [0.52, 0.064, 0.52] }
  assert.deepEqual(of(box), []); assert.match(of({}).join(), /stand "s": 2 works on a stand without a case/); assert.match(of(box, { shift: [0, 0.05, 0] }).join(), /stand "s": "B" stands 20 mm through the lid/); assert.match(of(box, { shift: [-0.17, 0, 0] }).join(), /runs into/)
  assert.match(faultsOf(dir, { id: 'bell', stands: { s: { top: 1, ...box } } }, false, worksOf([{ id: 'x', title: 'X', slot: 's', height: 1 }], sizes)).join(), /size of "X" is not known/)
  assert.deepEqual(casesOf({ stands: { s: { top: 1, ...box }, r: { top: 1 } } }), { s: box })
})

test('a missing skin is told, and the shared picture of the same name does not stand in for it', (t) => {
  const { dir } = house(t), room = (skins: object) => ({ id: 'bell', skins })
  assert.deepEqual(faultsOf(dir, room({ gold: {}, plain: { colour: [1, 0, 0] } })), [])
  assert.deepEqual(faultsOf(dir, room({ gold: { colour: 'gold-colour.png' } })), ['skin "gold": gold-colour.png missing'])
  assert.deepEqual(faultsOf(dir, room({ silver: {} })), ['skin "silver": the shared skin "silver" missing'])
  assert.deepEqual(faultsOf(dir, room({ silver: {} }), false), [], 'packing only the light asks for no skins')
})

test('a skin without the pictures for a machine without the helpers is a fault', () => {
  const whole = { colour: 'a.ktx2', normal: 'b.ktx2', orm: 'c.ktx2', files: { colour: {}, normal: {}, rm: {} } }, bare = { files: { colour: {}, normal: {}, rm: {} } }
  assert.deepEqual(halfPacked({ x: 'good', y: 'flat' }, { good: whole, flat: {} }), []); assert.deepEqual(halfPacked({ x: 'bad', y: 'bad' }, { bad: bare }), ['bad: colour, normal, orm']); assert.deepEqual(halfPacked({ x: 'one' }, { one: { ...whole, orm: undefined } }), ['one: orm'])
  const p = fs.readFileSync('scripts/rooms/pack.mjs', 'utf8'); assert.match(p, /halfPacked\(v\.rooms\[id\]\.skins, v\.skins\)/); assert.doesNotMatch(p, /flag\('small'\)/)
})
/** The old Bidri: its loader pictures belong to another state of its wall. It goes when Bidri is packed anew. */
const OLD = ['bidri']
test('no packed room has such a skin, but for the old Bidri', () => {
  const at = 'public/rooms/index.json'; if (!fs.existsSync(at)) return; const { rooms, skins } = JSON.parse(fs.readFileSync(at, 'utf8')) as { rooms: Record<string, { skins: Record<string, string> }>; skins: Record<string, object> }
  assert.deepEqual(Object.entries(rooms).filter(([id]) => !OLD.includes(id)).flatMap(([id, r]) => halfPacked(r.skins, skins).map((t) => `${id}: ${t}`)), [])
})

test('a piece that names no skin of its room stops the packing', () => {
  const glb = (g: unknown) => { const j = Buffer.from(JSON.stringify(g)), b = Buffer.alloc(20 + j.length); b.writeUInt32LE(j.length, 12); j.copy(b, 20); return headOf(b) }, one = (name: string, material?: number) => ({ name, primitives: [{ material }] }), materials = [{ name: 'plate' }, { name: 'gone' }]
  assert.deepEqual(unskinned('room.glb', glb({ materials, meshes: [one('floor', 0)] }), { plate: {} }), [])
  assert.deepEqual(unskinned('mid.glb', glb({ meshes: [one('plate@hall-n'), one('plate@e0')] }), { plate: {} }), ['mid.glb: 2 of 2 pieces name no skin, the first is "plate@hall-n"'])
  assert.deepEqual(unskinned('far.glb', glb({ materials, meshes: [one('floor', 0), one('wall', 1)] }), { plate: {} }), ['far.glb: 1 of 2 pieces wear "gone", which the room does not know, the first is "wall"'])
})

test('several works on an open stand each tell their own place', () => {
  const size: [number, number, number] = [0.1, 0.1, 0.1], works = (b?: object) => [{ id: 'a', title: 'A', slot: 's', size, own: { centre: [-0.5, 0] as [number, number] } }, { id: 'b', title: 'B', slot: 's', size, ...(b && { own: b }) }]
  const of = (b?: object) => faultsOf('.', { id: 's', stands: { s: { top: 0.8 } } }, false, works(b)).join()
  assert.equal(of({ centre: [1.05, 0] }), ''); assert.match(of(), /not each tells its own place/); assert.match(of({ shift: [0.2, 0, 0] }), /not each tells its own place/); assert.match(of({ centre: [2, 0] }), /three numbers each/)
})

import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { lampsForWorks, pairAt, type Beam } from '../../src/metal/engine/beams'
import { astray, lampsIn } from '../../scripts/deploy/rooms.mjs'
import { belongs } from '../../src/metal/engine/until'

type Lamp = Beam & { name?: string; dark?: boolean; gleam?: boolean; works?: boolean | number }
const HOME = new URL('../../scripts/rooms/beams/', import.meta.url), lists = fs.readdirSync(HOME).map((f) => [f, JSON.parse(fs.readFileSync(new URL(f, HOME), 'utf8')) as Lamp[]] as const)
const skins = () => ({ dish: { shadow: { beams: [3, 1, 2] } } }), info = (all: Lamp[]) => lampsIn({ skins: skins() }, all) as unknown as { beams: Beam[]; forWorks?: Beam[]; skins: object }

test('without the mark a room is packed and its works are lit exactly as before', () => {
  assert.ok(lists.length > 5)
  for (const [f, all] of lists) {
    const plain = all.map(({ works: _, ...b }) => b as Lamp), r = info(plain); assert.ok(!('forWorks' in r), f); assert.equal(lampsForWorks(r), r.beams, `${f}: another list is read`)
    assert.equal(JSON.stringify(r.beams), JSON.stringify(plain.filter((b) => b.gleam !== false).map(({ name: _n, dark: _d, gleam: _g, ...b }) => b)), f)
    const p = plain[0].to; assert.deepEqual(pairAt(lampsForWorks(r), ...p), pairAt(r.beams, ...p), f)
  }
})
test('a lamp marked for the works lights them, and nothing else hears of it', () => {
  const lamp = (x: number, more = {}): Lamp => ({ at: [x, 4, 0], to: [0, 1, 0], power: [100, 100, 100], cone: 60, blend: 0.5, ...more }), all = [lamp(-2), lamp(2, { gleam: false, works: true, name: 'side' }), lamp(1), lamp(3), lamp(-3, { gleam: false })], was = info(all.map(({ works: _, ...b }) => b)), now = info(all)
  assert.deepEqual(now.beams, was.beams); assert.deepEqual(now.skins, was.skins); assert.deepEqual(now.forWorks, [{ at: [2, 4, 0], to: [0, 1, 0], power: [100, 100, 100], cone: 60, blend: 0.5 }])
  const sum = (l: readonly Beam[]) => pairAt(l, 0, 1, 0).reduce((s, q) => s + q.light[1], 0); assert.ok(sum(lampsForWorks(now)) > sum(lampsForWorks(was)) * 1.2)
  assert.deepEqual(info([lamp(1, { works: true })]).beams, [{ at: [1, 4, 0], to: [0, 1, 0], power: [100, 100, 100], cone: 60, blend: 0.5 }], 'a lamp that is mirrored lights the works already')
})
test('only the two lights on the works read the list of their own', () => {
  const own = fs.readFileSync(new URL('../../src/metal/engine/house.ts', import.meta.url), 'utf8'); assert.equal(own.split('lampsForWorks(').length - 1, 1); assert.equal(own.split('forWorks').length - 1, 1, 'named once, in the list of what a room tells')
})
test('a later list that moves the lamp of a shadow is told', () => {
  const l = [0, 1, 2, 3].map((x) => ({ at: [x, 0, 0] })), room = { beams: l, skins: skins() }; assert.deepEqual(astray(room, l), []); assert.deepEqual(astray(room, [...l, { at: [9, 0, 0] }]), []); assert.deepEqual(astray(room, [l[0], l[2], l[1], l[3]]), ['dish: 1, 2']); assert.deepEqual(astray(room, l.slice(0, 3)), ['dish: 3'])
})
test('the works of the Lip have the lamps of the Lip and not those of the open air, whatever the order of the list', () => {
  const lip = ['lip-east', 'lip-west', 'landing-west'], open = ['gate', 'chain', ...lip]; assert.ok(belongs(lip, open)); assert.ok(!belongs(open, lip)); assert.ok(belongs(lip, lip), 'of two alike the later one has it, as before')
})
test('a mirrored lamp may reach the works with a share of its light, and the room keeps all of it', () => {
  const lamp = (x: number, more = {}): Lamp => ({ at: [x, 4, 0], to: [0, 1, 0], power: [100, 100, 100], cone: 60, blend: 0.5, ...more }), all = [lamp(-3, { gleam: false }), lamp(-2, { works: 0.25 }), lamp(2)], r = info(all) as { beams: Beam[]; less?: Record<string, number> }
  assert.deepEqual(r.less, { 0: 0.25 }); assert.deepEqual(r.beams.map((b) => b.power), [[100, 100, 100], [100, 100, 100]]); assert.deepEqual(lampsForWorks(r).map((b) => b.power), [[25, 25, 25], [100, 100, 100]])
  const packer = fs.readFileSync(new URL('../../scripts/rooms/pack.mjs', import.meta.url), 'utf8'); for (const k of ['forWorks', 'less']) assert.ok(packer.includes(`${k}: room.${k}`), `the packer leaves out ${k}`)
  assert.throws(() => info([lamp(1, { works: 3 })]), /from 0 to 1/)
})

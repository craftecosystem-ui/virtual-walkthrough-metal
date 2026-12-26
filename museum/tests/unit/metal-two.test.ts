import assert from 'node:assert/strict'
import fs from 'node:fs'
import { after, test } from 'node:test'
import { levelled, strangers, unnamed } from '../../scripts/rooms/stands.mjs'
import { casesOf, faultsOf } from '../../scripts/rooms/names.mjs'
import { checkFit, hasPlace } from '../../src/metal/content/fit'
import type { StonePiece } from '../../src/metal/content/types'
import { raise, SLOT_BY_ID, slotOf, type Slot } from '../../src/metal/world/plan'

const told = JSON.parse(fs.readFileSync('scripts/rooms/stands/iron-bc912a0.json', 'utf8')) as Record<string, object>, all = levelled(told)!, id = 'iron-10', s = all[id], was = { ...SLOT_BY_ID[id] }, hammer = 'mon-ironhammerhead', hardy = 'mon-ironanvilhardy'
const put = (q = s) => raise(id, q.top, q.at as [number, number], q.turn, undefined, q as never)
after(() => { const q = SLOT_BY_ID[id] as unknown as Record<string, unknown>; for (const k of Object.keys(q)) delete q[k]; Object.assign(q, was) })

test('an open stand for two gives each work the place its room was built with', () => {
  put(); const a = slotOf({ id: hammer, slot: id })!, b = slotOf({ id: hardy, slot: id })!
  assert.ok(Math.hypot(a.x - 14.3161, a.z + 40.5384) < 1e-6); assert.deepEqual([b.x, b.y, b.z], [14.4395, 1.2997, -40.6401]); assert.equal(b.id, id); assert.equal(b.yaw, a.yaw)
  assert.equal(a.large?.file, hammer); assert.equal(b.large?.file, hardy); assert.ok(b.shift && a.shift && b.shift[1] !== a.shift[1])
})
test('nothing is drawn round it, and a real case keeps its panes', () => {
  put(); assert.equal(SLOT_BY_ID[id].case, undefined); assert.equal(SLOT_BY_ID[id].open, true)
  put({ ...s, open: undefined }); assert.deepEqual(SLOT_BY_ID[id].case, [0.42, 0.28, 0.42]); assert.equal(SLOT_BY_ID[id].open, undefined); assert.equal(SLOT_BY_ID[id].second, undefined)
  put({ ...s, second: { ...s.second!, at: [1, NaN, 2] } }); assert.equal((SLOT_BY_ID[id] as Slot).second, undefined)
})
test('two works may stand there and no third, before the room is loaded and after', () => {
  const p = (name: string) => ({ id: name, title: name, slot: id, model: `/pieces/${name}`, height: 0.1 }) as StonePiece, taken = (n: number) => checkFit(p('c'), ['a', 'b'].slice(0, n).map(p)).filter((q) => /already stands here/.test(q.message)).length
  for (const ready of [false, true]) { if (ready) put(); else { delete SLOT_BY_ID[id].open; delete SLOT_BY_ID[id].case } assert.ok(hasPlace(id, [{ slot: id }]), `${ready}`); assert.ok(!hasPlace(id, [{ slot: id }, { slot: id }])); assert.equal(taken(1), 0); assert.equal(taken(2), 2) }
  assert.ok(!hasPlace('iron-9', [{ slot: 'iron-9' }]))
})
test('the packer takes both, asks for the place of each, and refuses a stranger', () => {
  const w = (name: string) => ({ id: name, title: name, slot: id }), say = (q: object, ...l: string[]) => faultsOf('.', { id: 'iron', stands: { [id]: q } }, false, l.map(w)).join('; ')
  assert.equal(say(s, hammer, hardy), ''); assert.match(say(s, hammer, 'c'), /"c" has no place/); assert.match(say({ ...s, second: undefined }, hammer), /place of both/); assert.match(say({ ...s, open: undefined, case: undefined }, hammer, hardy), /2 works on a stand without a case/)
  assert.deepEqual(casesOf({ stands: { [id]: s } }), JSON.parse(fs.readFileSync('src/metal/content/cases.json', 'utf8')).iron)
})
test('the second work is checked like the first: its entry, its label, and whether it may be shown', () => {
  const here = [{ id: hammer, slot: id }, { id: hardy, slot: id }], one = { [id]: s }; assert.deepEqual(strangers(one, here, () => 'The large copy is enlarged three times.'), []); assert.match(strangers(one, here.slice(0, 1)).join(), /built for mon-ironanvilhardy/); assert.match(strangers(one, here, (k) => (k === hardy ? 'Small.' : 'enlarged three times')).join(), /label of mon-ironanvilhardy/)
  assert.equal(unnamed(one, [hardy])![id].second, undefined); assert.equal(unnamed(one, [hardy])![id].work, hammer); assert.equal(unnamed(one, [hammer])![id].work, undefined)
})
test('the places of the bake stand as they were, but for the two words', () => { assert.equal(Object.keys(told).length, 11); assert.deepEqual(Object.entries(told).filter(([, q]) => 'open' in q || 'case' in q).map(([k]) => k), [id]) })

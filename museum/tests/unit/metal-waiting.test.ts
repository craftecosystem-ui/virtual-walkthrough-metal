import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { chosen, mirrored } from '../../scripts/rooms/names.mjs'
import { seen } from '../../src/metal/engine/until'
import { en } from '../../src/metal/i18n/en'
import { facesNear, OURS, oursAt } from '../../src/metal/world/ours'

const json = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'))
test('a room that waits is not shown, and every waiting room is marked in the list', () => {
  assert.deepEqual(Object.keys(seen({ a: { waits: true }, b: {}, c: { waits: false } })), ['b', 'c'])
  const list = json('public/rooms/index.json').rooms; for (const id of json('scripts/rooms/waiting.json')) if (list[id]) assert.equal(list[id].waits, true, id)
  assert.match(fs.readFileSync('src/metal/engine/house.ts', 'utf8'), /rooms: peopled\(seen\(this\.index\.rooms\)\)/)
})
test('the lamps above the six hearths are left out only when asked for', () => {
  const dark = json('scripts/rooms/added.json').house.dark, beams = [...dark.map((d: { at: number[] }) => ({ at: d.at })), { at: [0, 9.5, 0] }]
  assert.equal(dark.length, 6); assert.equal(mirrored(beams, chosen(dark)).length, 7); assert.equal(mirrored(beams, chosen(dark, ['hearths'])).length, 1); assert.deepEqual(chosen([{ size: [1, 1], count: 1 }]), [{ size: [1, 1], count: 1 }])
})
test('the vessel in Copper says what it is, only near it, only to who looks at it and only in the true room', () => {
  assert.equal(en['ours.vessel'], 'Made for this museum to show how a vessel is raised; not a historical object.')
  const o = OURS[0], north = { x: o.x, z: o.z + o.r + 1 }, yes = () => true
  assert.equal(oursAt(north, 0, yes)?.says, 'ours.vessel'); assert.equal(oursAt(north, Math.PI, yes), undefined); assert.equal(oursAt({ x: o.x, z: o.z + 6 }, 0, yes), undefined); assert.equal(oursAt(north, 0, () => false), undefined)
})
test('what is modelled after everyday forms says so in its own storey only, and a work that is stood before has its label', () => {
  assert.equal(en['ours.forms'], 'Modelled for this museum after everyday forms')
  const forms = OURS.filter((o) => o.says === 'ours.forms'), yes = () => true; assert.deepEqual(forms.map((o) => o.room), ['voice-east', 'voice-east', 'body-east', 'body-west', 'body-west', 'body-west', 'lip-west', 'lip-west', 'lip-east', 'lip-east', 'lip-east', 'lip-east']); assert.ok(forms.every((o) => o.among))
  for (const o of forms) { const at = { x: o.x, y: o.y, z: o.z + o.r + 1 }; assert.equal(oursAt(at, 0, yes)?.says, 'ours.forms'); assert.equal(oursAt({ ...at, y: o.y + 10 }, 0, yes), undefined); assert.equal(facesNear(at, 0, { x: o.x, z: o.z + o.r }), true); assert.equal(facesNear(at, Math.PI, o), false) }
})
test('the path of the sun in the Hours says what it is and which evening it shows, at each group of its bodies', () => {
  assert.match(en['ours.path'], /^Modelled for this museum: the path of the sun, .* on 29 December 2026 at 18:00, Indian time\./)
  const path = OURS.filter((o) => o.says === 'ours.path'), yes = () => true, west = -Math.PI / 2; assert.equal(path.length, 4); assert.ok(path.every((o) => o.room === 'sky-west' && o.among))
  for (const o of path) { const at = { x: o.x + o.r + 1, y: o.y, z: o.z }; assert.equal(oursAt(at, west, yes)?.says, 'ours.path'); assert.equal(oursAt(at, -west, yes), undefined); assert.equal(oursAt({ ...at, y: 40.4 }, west, yes), undefined) }
})
test('the steps on the table in Bidri say that they were modelled, beside a work on the same table', () => {
  assert.equal(en['ours.steps'], 'The steps of the work, modelled for this museum')
  const o = OURS.find((x) => x.says === 'ours.steps')!, yes = () => true, west = -Math.PI / 2; assert.equal(o.room, 'bidri')
  const own = json('src/metal/world/drawn.json').stands.find((s: { id: string }) => s.id === 'bidri-12'); assert.equal(own.on, 'bidri-table'); assert.ok(Math.hypot(own.x - o.x, own.z - o.z) < o.r)
  assert.equal(oursAt({ x: 29.3, y: 0, z: -15 }, west, yes)?.says, 'ours.steps'); assert.equal(oursAt({ x: 29.3, y: 0, z: -15 }, -west, yes), undefined); assert.equal(oursAt({ x: 31, y: 0, z: -15 }, west, yes), undefined)
})

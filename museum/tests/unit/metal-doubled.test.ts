import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { clearTo, spreadOf, STILL, TURNED } from '../../src/metal/engine/doubled'

const s = STILL.lamp, at = (r: number, a: number): [number, number] => [r * Math.sin((a * Math.PI) / 180), -r * Math.cos((a * Math.PI) / 180)]
const flame = (r: number, a: number, y: number): [number, number, number] => { const [x, z] = at(r, a); return [x, y, z] }

test('a flame stands in the floor of its own gallery', () => {
  assert.ok(clearTo(s, at(16, 60), flame(20, 60, 1.6))); assert.ok(clearTo(s, at(17, 80), flame(20, 60, 2.4)))
})
test('none shines through the core of the great bell', () => {
  assert.ok(!clearTo(s, at(12, 90), flame(20, 270, 1.6))); assert.ok(!clearTo(s, at(16, 30), flame(20, 150, 1.6)))
})
test('from the hall one sees the flames of the gallery only through its door', () => {
  assert.ok(clearTo(s, at(17, 5), flame(17.4, 25, 1))); assert.ok(!clearTo(s, at(13, 5), flame(13, 25, 1))); assert.ok(!clearTo(s, at(17, 11), flame(17, 12.6, 5)))
})
test('the four walls stand alike in all four corners', () => {
  for (const [a, b] of [[5, 25], [-5, -25], [175, 155], [185, 205]]) { assert.ok(clearTo(s, at(17, a), flame(17.4, b, 1)), `${a}`); assert.ok(!clearTo(s, at(13, a), flame(13, b, 1)), `${a}`) }
})
test('a flame close over the oil keeps its shape, one far above it grows longer than wide', () => {
  const [w0, l0] = spreadOf(0.1, 0.2, 0.5, s.sharp), [w1, l1] = spreadOf(0.1, 6, 0.3, s.sharp); assert.ok(w0 < 1.01 && l0 < 1.01); assert.ok(l1 > w1 && l1 > 1.4 && l1 < 4)
})
test('what stands turned over in a floor is a skin of its room, and never the floor itself', () => {
  const rooms = JSON.parse(readFileSync(new URL('../../public/rooms/index.json', import.meta.url), 'utf8')).rooms
  for (const [id, t] of Object.entries(TURNED)) { const floor = rooms[id === 'shaft-lamp' ? 'lamp' : id].polished; for (const k of t.skins) { assert.ok(k in rooms[id].skins, `${id} ${k}`); assert.ok(!floor.skins.includes(k), `${id} ${k}`) } for (const k of t.clear ?? []) assert.ok(t.skins.includes(k), k); assert.equal(floor.y, t.y, id) }
})

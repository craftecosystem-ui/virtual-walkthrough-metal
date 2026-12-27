import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { BEYOND } from '../../src/metal/engine/beyond'
import { between, MOST, Storeys } from '../../src/metal/engine/storeys'
import { FLOORS, LAYOUT } from '../../src/metal/world/plan'

/* The eight rooms of the shaft, as high as each reaches. */
const EIGHT: Record<string, [number, number]> = { mouth: [-10.63, 7.89], house: [7.89, 15.09], market: [14.78, 20.49], field: [20.18, 29.49], voice: [29.18, 40.29], body: [39.78, 45.84], sky: [45.69, 55.44], lamp: [54.69, 64.8] }, LOW = FLOORS.fire, HIGH = FLOORS.crown - 0.4
const filled = (...without: string[]) => { const s = new Storeys(); for (const [k, [a, b]] of Object.entries(EIGHT)) if (!without.includes(k)) s.put(k, a, b); return s }
test('eight rooms share the one space of the shaft, and only all of them together take its plain walls away', () => {
  assert.ok(filled().whole(LOW, HIGH)); assert.ok(Object.keys(EIGHT).length <= MOST)
  for (const k of Object.keys(EIGHT)) { const s = filled(k), [a, b] = EIGHT[k], mid = (a + b) / 2; assert.ok(!s.whole(LOW, HIGH), k); assert.ok(!s.holds(mid), `${k} still has its plain walls`); assert.ok(filled().holds(mid)) }
})
test('a storey that goes gives back its own height and no other', () => {
  const s = filled(); s.take('field'); assert.ok(!s.holds(25)); assert.ok(s.holds(35)); assert.ok(s.holds(10)); assert.equal(s.bands.length, 7); s.put('field', ...EIGHT.field); assert.ok(s.whole(LOW, HIGH))
})
test('the house gives way storey by storey, and the plain walls listen', () => {
  const h = readFileSync('src/metal/engine/house.ts', 'utf8'), p = readFileSync('src/metal/engine/plain.ts', 'utf8')
  assert.match(h, /storey\(s\.id, s\.box\.min\.y, s\.box\.max\.y, on\)/); assert.match(p, /vW\.y>uGone\[i\]\.x&&vW\.y<uGone\[i\]\.y\)discard/)
})
test('a room on the waiting list is closed in what a visitor gets', () => {
  const json = (f: string) => JSON.parse(readFileSync(f, 'utf8')), waiting = json('scripts/rooms/waiting.json'), rooms = json('public/rooms/index.json').rooms
  for (const id of waiting) if (rooms[id]) assert.equal(rooms[id].waits, true, id)
})
test('while the lamplit halls stand in the doors of the core, the plain rooms behind them are out of the picture', () => {
  const ids = LAYOUT.rooms.map((r) => r.id); for (const c of BEYOND.until) assert.ok(ids.includes(c), c)
  const h = readFileSync('src/metal/engine/house.ts', 'utf8'); assert.match(h, /BEYOND\.level && this\.halls\) for \(const c of INNER\) veiled\.add\(c\)/); assert.match(h, /m\.visible = this\.halls/)
})
test('the gong mirrors the storey it is at, and on the way only the two it is between', () => {
  const l = [{ y: 15.4 }, { y: 0 }, { y: 8.6 }, { y: 20.8 }]
  for (const s of l) for (const off of [-0.01, 0, 0.01]) assert.deepEqual(between(l, s.y + off), [s, s, 0])
  const [a, b, k] = between(l, 18.1); assert.equal(a.y, 15.4); assert.equal(b.y, 20.8); assert.ok(Math.abs(k - 0.5) < 1e-9)
  assert.deepEqual(between(l, 30), [l[3], l[3], 0]); assert.deepEqual(between(l, -4), [l[1], l[1], 0])
})

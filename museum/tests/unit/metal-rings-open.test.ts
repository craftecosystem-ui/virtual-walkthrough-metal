import assert from 'node:assert/strict'
import { test } from 'node:test'
import { flood } from '../../src/metal/world/layout'
import { outline } from '../../src/metal/world/outline'
import { gongOf, layoutOf, openOf, PLAN } from '../../src/metal/world/plan'
import { robot } from './metal-robot'

const roomsOf = (...finished: string[]) => { const part = openOf({ rooms: PLAN.rooms, finished }), l = layoutOf(part, gongOf(part)); return { l, ids: new Set(l.rooms.map((r) => r.id)) } }, none = roomsOf().ids, rings = PLAN.order.filter((s) => PLAN.rooms.some((r) => r.id === `${s}-hall-north` && r.level === s))
test('the name of a ring opens its halls and its two sides, and nothing of another ring', () => {
  assert.ok(rings.length >= 7)
  for (const ring of rings) { const { ids } = roomsOf(ring), more = [...ids].filter((id) => !none.has(id)); assert.deepEqual([...none].filter((id) => !ids.has(id)), [], ring); assert.ok(more.every((id) => id.startsWith(`${ring}-`)), `${ring}: ${more}`); for (const r of ['hall-north', 'hall-south', 'east', 'west']) assert.ok(ids.has(`${ring}-${r}`), `${ring}-${r}`) }
})
test('every room that is opened so can be reached on foot', () => {
  for (const ring of rings) { const { l, ids } = roomsOf(ring), seen = new Set(['round']), next = ['round']; while (next.length) { const at = next.pop()!; for (const d of l.doors) for (const [a, b] of [[d.a, d.b], [d.b, d.a]]) if (a === at && !seen.has(b)) { seen.add(b); next.push(b) } } assert.deepEqual([...ids].filter((id) => id.startsWith(`${ring}-`) && !seen.has(id)), [], ring) }
})
test('from the gate one walks up its stairs, through its doors and into all its rooms, past the stands', () => {
  for (const ring of ['house', 'voice', 'sky']) {
    const part = openOf({ rooms: PLAN.rooms, finished: [ring] }), { g } = robot(part), stands = PLAN.stands.filter((s) => part(s.room)), f = flood(g, [{ x: 0, y: 0, z: 148 }], 0.5, stands.map((s) => ({ x: s.x, z: s.z, r: s.r, y0: s.floor - 0.2, y1: s.floor + 2.4 }))), rooms = g.layout.rooms.filter((q) => q.id.startsWith(`${ring}-`)); assert.ok(rooms.length >= 8, ring)
    const missed = rooms.filter((q) => { const o = outline(q.shape); return !f.places.some((p) => o.holds(p.x, p.z) && Math.abs((typeof q.y === 'function' ? q.y(p.x, p.z) : q.y ?? 0) - p.y) < 0.6) }); assert.deepEqual(missed.map((q) => q.id), [], ring)
    assert.deepEqual(stands.filter((s) => s.level === ring && !f.near(s.x, s.z, s.r + 1.1, s.floor)).map((s) => s.id), [], ring)
  }
})
test('the gong stops at a ring that is opened so', () => {
  for (const ring of rings) { const part = openOf({ rooms: PLAN.rooms, finished: [ring] }); assert.ok(gongOf(part).stops.some((q) => q.id === ring), ring) }
})
test('a word that is no ring opens nothing, and the plan as it stands opens only what it names', () => {
  assert.deepEqual([...roomsOf('outside', 'nowhere').ids], [...none]); for (const ring of rings) if (ring !== 'lamp' && !PLAN.finished?.includes(ring)) assert.ok(!layoutOf(openOf(PLAN), gongOf(openOf(PLAN))).rooms.some((r) => r.id === `${ring}-east`), ring)
})
test('the Lip opens with its own name and brings nothing else with it', () => {
  const lip = PLAN.rooms.filter((r) => r.level === 'lip').map((r) => r.id), on = openOf({ rooms: PLAN.rooms, finished: ['lip'] }), off = openOf({ rooms: PLAN.rooms }); assert.ok(lip.length)
  for (const r of PLAN.rooms) assert.equal(on(r.id), lip.includes(r.id) || off(r.id), r.id); assert.ok(lip.every((id) => !off(id)))
})

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { inward, raised } from '../../scripts/deploy/rooms.mjs'
import { heightsOf, hullFaults } from '../../src/metal/engine/caps'

// Reflections are aimed at the walls of a room. Three bakes told the heights of their walls from their own floor, and every mirror in those rooms was aimed at nothing.
const field = { hull: { axis: [0, 0], profile: [[25.4, 0], [25.4, 3.2], [22.4, 6.6], [18.4, 8.1], [11.4, 3.1]] as [number, number][] }, captures: [{ file: 'cap-1.npy', at: [0, 22.7, 21] }] }
test('walls told from the own floor of a room are found and not packed', () => { assert.equal(hullFaults(field).length, 1); assert.match(hullFaults(field)[0], /cap-1\.npy.*22\.7 m.*0 to 8\.1 m/); assert.deepEqual(hullFaults({ hull: null, captures: field.captures }), []) })
test('the list raises them to the heights of the museum', () => {
  const r = raised(field, 20.8); assert.deepEqual(r.hull.profile, [[25.4, 20.8], [25.4, 24], [22.4, 27.4], [18.4, 28.9], [11.4, 23.9]]); assert.deepEqual(hullFaults(r), []); assert.equal(raised(field), field)
  const list = JSON.parse(readFileSync('scripts/deploy/sources.json', 'utf8')).rooms; for (const [k, bake, from] of [['field', '83907fb', 20.8], ['house', '6e36c45', 8.6], ['market', '3661932', 15.4]] as const) if (list[k].bake === bake) assert.equal(list[k].hullFrom, from, k)
})
test('a vault that comes down again is as high as its highest point', () => { assert.deepEqual(heightsOf(raised(field, 20.8).hull.profile), [20.8, 28.9]); assert.match(readFileSync('src/metal/engine/house.ts', 'utf8'), /h\.axis\[1\], \.\.\.heightsOf\(p\)\)/) })
test('a lip above the floor is no wall that it mirrors: the Round is packed without its own', () => {
  const round = { hull: { profile: [[21.4, 0], [20.9, 4], [17.5, 7.5], [10.6, 7.6], [10.5, 8.4]] } }; assert.deepEqual(inward(round.hull.profile), [{ from: 3, radius: 11.55 }]); const r = raised(round, 0, 4); assert.equal(r.hull.profile.length, 4); assert.deepEqual(inward(r.hull.profile), [])
  assert.deepEqual(inward([[12.24, 64.82], [12.24, 65.87], [30, 70.42]]), [{ from: 1, radius: 8.14 }], 'the Crown has it too'); assert.deepEqual(inward([[25.4, 29.8], [25.2, 37.3], [21, 35.8], [12, 33.3]]), []); assert.deepEqual(inward([[11.77, 0], [10.79, 2.2], [8.81, 8.08], [7.35, 12.56], [2.29, 15.7]]), [])
  const own = JSON.parse(readFileSync('scripts/deploy/sources.json', 'utf8')).rooms.round; if (own.bake === 'd16d741') assert.equal(own.hullTo, 4)
})

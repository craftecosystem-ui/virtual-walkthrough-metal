import assert from 'node:assert/strict'
import { test } from 'node:test'
import { outline } from '../../src/metal/world/outline'
import * as P from '../../src/metal/world/plan'
import { faults } from '../../src/metal/world/layout-check'
import { robot } from './metal-robot'
import { rounds, standOf, WIDEST } from '../../src/metal/world/stand'
import { bundledPieces } from '../../src/metal/content/seed'
import { dimsOf } from '../../src/metal/content/fit'

const OPEN = P.openOf({ rooms: P.PLAN.rooms, finished: ['hold'] }), SHUT = P.openOf({ rooms: P.PLAN.rooms }), HOLD = P.PLAN.rooms.filter((r) => r.id.startsWith('hold-')), STANDS = P.PLAN.stands.filter((s) => s.room.startsWith('hold-'))

test('the Hold opens whole with its own word, and nothing else opens with it', () => {
  assert.equal(HOLD.length, 10); assert.ok(HOLD.every((r) => r.name === 'The Hold' && r.level === 'mouth' && OPEN(r.id) && !SHUT(r.id)))
  assert.deepEqual(P.PLAN.rooms.filter((r) => OPEN(r.id) && !SHUT(r.id)).map((r) => r.id), HOLD.map((r) => r.id))
})
test('fifty-five stands, each inside its own room, each named after it and numbered once', () => {
  assert.equal(STANDS.length, 55); assert.deepEqual(STANDS.map((s) => +s.id.split('-').pop()!).sort((a, b) => a - b), STANDS.map((_, i) => i + 1))
  for (const s of STANDS) { assert.ok(s.id.startsWith(`${s.room}-`), s.id); assert.ok(outline({ k: 'poly', p: HOLD.find((r) => r.id === s.room)!.p }).holds(s.x, s.z), `${s.id} stands outside ${s.room}`) }
})
test('its rooms do not run into each other nor into the bells, and every one can be reached', () => {
  const r = robot(OPEN), said = faults(r.g, { from: { x: 0, y: 0, z: 19.6 }, wall: 0 }).filter((l) => l.includes('hold')); assert.deepEqual(said, [])
})
test('one arrives before the first great machine, on free floor', () => {
  const [id, [x, z]] = P.ARRIVE.hold!, room = HOLD.find((r) => r.id === id)!; assert.ok(outline({ k: 'poly', p: room.p }).holds(x, z, 0.8)); for (const s of STANDS) assert.ok(Math.hypot(s.x - x, s.z - z) > s.r + 0.8, `one arrives in ${s.id}`)
})
test('one walks in over the middle bridge, through both halves, out over the side bridges and back to the Round', () => {
  for (const side of [-1, 1]) {
    const r = robot(OPEN); r.c.posts = P.PLAN.stands.filter((s) => OPEN(s.room)).map((s) => ({ x: s.x, z: s.z, r: s.r, y0: s.floor - 0.2, y1: s.floor + 2.4 })); r.b.place(0, 0, -28.7)
    const at = (s: number, t: number) => ({ x: side * (57 + t) * Math.sin(s / 57), y: 0, z: -(57 + t) * Math.cos(s / 57) })
    for (const to of [{ x: 0, y: 0, z: -40 }, at(2.5, -2.5), at(18.5, 1), at(33, -0.3), at(38, 0), { x: side * 28, y: 0, z: -28 }, { x: side * 20.3, y: 0, z: -20.3 }, { x: 0, y: 0, z: -19.6 }]) assert.equal(r.go(to), '')
    assert.equal(r.b.lost, 0)
  }
})
test('the long machines leave the way open: with every work of the Hold in its place one walks from bridge to bridge through all its rooms', () => {
  const by = new Map(STANDS.map((s) => [s.id, s])), l = bundledPieces().flatMap((p) => { const s = by.get(p.slot), d = dimsOf(p); return s && d ? [{ s, half: (Math.max(d.w, d.d) * p.height) / d.h / 2, tall: p.height }] : [] }), wide = l.filter((q) => q.half > WIDEST)
  assert.ok(wide.length >= 3, `${wide.length} long machines`); for (const q of wide) assert.deepEqual(standOf({ ...q.s, yaw: 0 }, q.half, null), standOf({ ...q.s, yaw: 0 }, WIDEST, null), `${q.s.id} is kept clear of as wide as it is long`)
  const r = robot(OPEN); r.c.posts = l.flatMap((q) => rounds({ ...q.s, yaw: 0 }, standOf({ ...q.s, yaw: 0 }, q.half, null)).map((o) => ({ ...o, y0: q.s.floor - 0.2, y1: q.s.floor + q.tall }))); r.b.place(-34.71, 0, -34.71)
  for (const [x, z] of [[-43.19, -32.32], [-30.56, -49.58], [0, -48.33], [30.56, -49.58], [43.19, -32.32], [34.71, -34.71]]) assert.equal(r.go({ x, y: 0, z }), ''); assert.equal(r.b.lost, 0)
})

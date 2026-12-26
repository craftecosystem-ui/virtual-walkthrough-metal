import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { CARDS, cardsFor, DOING, doingFor } from '../../app/landing/cards'
import { NAMES } from '../../src/metal/world/base'

test('the opening page shows a card only for a room a visitor may enter: packed, looked at and not closed', () => {
  const rooms = { copper: { covers: ['copper'] }, bronze: { covers: ['bronze'], waits: true }, lamp: { covers: ['lamp-hall-south', 'lamp-west'] }, crown: { covers: ['crown'] } }, open = new Set(Object.keys(NAMES))
  assert.deepEqual(cardsFor(rooms, open).map((c) => [c.room, c.zone]), [['copper', 'copper'], ['lamp', 'lamps'], ['crown', 'dancer']])
  open.delete('lamps'); assert.equal(cardsFor(rooms, open)[1].zone, 'images'); open.delete('copper'); assert.deepEqual(cardsFor(rooms, open).map((c) => c.room), ['lamp', 'crown'])
})
test('every card has its picture, and a room that is one of the plan needs no name of its own', () => {
  for (const c of CARDS) { assert.ok(fs.existsSync(`public/brand/landing/${c.room}.webp`), c.room); assert.equal(c.name === undefined, c.room in NAMES, c.room) }
  for (const d of DOING) assert.equal(!!d.taken, fs.existsSync(`public/brand/landing/${d.id}.webp`), d.id)
  assert.equal(new Set([...CARDS.map((c) => c.room), ...DOING.map((d) => d.id)]).size, CARDS.length + DOING.length)
})
test('the games are offered only while the room they stand in is open', () => { const has = (z: string[]) => doingFor(new Set(z)).some((d) => d.id === 'f-games'); assert.ok(has(['fire']) && !has(['copper'])); assert.ok(doingFor(new Set()).some((d) => d.id === 'f-bell')) })

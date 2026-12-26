import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { gleamsOf } from '../../scripts/rooms/names.mjs'
import { ROOM_FS, WORK_FS, roomMaterial, type Cover } from '../../src/metal/engine/metal'

// A room whose drawing keeps its lamps out of its mirrors says so skin by skin; without it the engine puts a white spot of every lamp on them.
const none = { value: null }, cover = (gleam?: number): Cover => ({ colour: null, normal: null, orm: null, rm: false, metres: [1, 1], normalScale: 1, tint: [1, 1, 1], rough: 0.2, metal: 1, f0: 0.04, cut: 0, glow: null, glowAll: null, twoSided: false, ...(gleam !== undefined && { gleam }) })
const made = (gleam?: number) => roomMaterial({}, { uDisc: none } as never, none, cover(gleam), none)

test('a skin shows its lamps whole unless its maker says less', () => { assert.equal(made().uniforms.uGleam.value, 1); assert.equal(made(0.01).uniforms.uGleam.value, 0.01) })
test('the share needs no other program', () => { assert.deepEqual(made(0.01).defines, made().defines) })
test('it lessens only the lamps: not the fire, not the disc of the sky, not the mirrored room, not the works', () => {
  const at = ROOM_FS.indexOf('F*=uGleam;'); assert.ok(at > 0)
  for (const lamps of ['F=lit*(nl*ggx', 'F+=spot;rim+=spot']) assert.ok(ROOM_FS.lastIndexOf(lamps) < at && ROOM_FS.includes(lamps), lamps)
  for (const other of ['vec4 fire=texture(uNear', 'F+=discSpread(', 'L=polished(']) assert.ok(ROOM_FS.indexOf(other) > at, other)
  assert.ok(ROOM_FS.includes('rim*=uGleam;')); assert.ok(!WORK_FS.includes('uGleam'))
})
test('the packer keeps the shares with the room', () => {
  assert.equal(gleamsOf({ a: {}, b: { gleam: 1 } }), undefined); assert.deepEqual(gleamsOf({ a: { gleam: 0.01 }, b: {}, c: { gleam: 0 } }), { a: 0.01, c: 0 })
  assert.throws(() => gleamsOf({ a: { gleam: 1.5 } }), /from 0 to 1: a/)
  assert.match(readFileSync('src/metal/engine/house.ts', 'utf8'), /gleam: s\.info\.gleams\?\.\[name\] \?\? 1/); assert.match(readFileSync('scripts/rooms/pack.mjs', 'utf8'), /gleams: gleamsOf\(room\.skins\)/)
})

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { ROOM_FS, roomMaterial, type Cover } from '../../src/metal/engine/metal'
import { POSTS, postOf, SLOWS, softOf } from '../../src/metal/engine/soft'

// Beside the small lamps between the Sky and the Lamp the wall had flat pale discs with a hard edge: the stored light went on rising there, and what was shown of it stopped at three times the light of the room.
const none = { value: null }, cover = (soft?: boolean): Cover => ({ colour: null, normal: null, orm: none, rm: true, metres: [1, 1], normalScale: 1, tint: [1, 1, 1], rough: 0.5, metal: 1, f0: 0.04, cut: 0, glow: null, glowAll: null, twoSided: false, soft })
const made = (soft?: boolean) => roomMaterial({} as never, { uBeam: none } as never, none, cover(soft), none)
test('only the walls of the two flights between the Sky and the Lamp', () => {
  assert.ok(softOf('sky-up-west', 'stair-sky-wall') && softOf('sky-up-east', 'stair-sky-wall-east@far')); for (const [room, skin] of [['sky-up-west', 'stair-brass'], ['body-up-west', 'stair-sky-wall'], ['sky', 'vault'], ['', '']]) assert.ok(!softOf(room, skin))
  assert.match(readFileSync('src/metal/engine/house.ts', 'utf8'), /soft: softOf\(s\.id, name\)/); assert.ok('SOFT' in made(true).defines); for (const m of [made(false), made()]) assert.ok(!('SOFT' in m.defines))
})
test('each of the two flights has such a wall by the name its packed room gives it', () => {
  const { rooms } = JSON.parse(readFileSync('public/rooms/index.json', 'utf8')); for (const id of ['sky-up-west', 'sky-up-east']) assert.equal(Object.keys(rooms[id].skins).filter((skin) => softOf(id, skin)).length, 1, id)
})
test('the glow rises to the end without a step or a stop, and is the stored light itself below that of the room', () => {
  assert.ok(ROOM_FS.includes(`here<1.?max(here,0.):1.+${SLOWS}*log(1.+(here-1.)/${SLOWS})`)); const shown = (x: number) => (x < 1 ? Math.max(x, 0) : 1 + SLOWS * Math.log(1 + (x - 1) / SLOWS))
  assert.equal(shown(0.4), 0.4); assert.ok(Math.abs(shown(1.001) - shown(0.999) - 0.002) < 1e-5, 'no kink'); for (let x = 1; x < 60; x += 0.5) assert.ok(shown(x + 0.5) > shown(x) && shown(x + 0.5) - shown(x) < 0.5)
})
test('the lamps are left out before the small flames and the rest are added', () => { const at = ROOM_FS.indexOf('#ifdef SOFT\n  F=vec3(0.);straight=vec3(0.);turned=1.;'); assert.ok(at > 0 && at < ROOM_FS.indexOf('F*=uGleam;') && at < ROOM_FS.indexOf('vec4 fire=texture(uNear')) })
test('the brass of the two lamps on the posts at the Mouth gives back less, and nothing else does', () => {
  const { rooms } = JSON.parse(readFileSync('public/rooms/index.json', 'utf8')); for (const skin of POSTS.skins) assert.ok(skin in rooms[POSTS.room].skins && postOf('round', skin) && postOf('round-far', `${skin}@far`), skin)
  for (const [room, skin] of [['brass', 'cast'], ['round', 'plaster'], ['', '']]) assert.ok(!postOf(room, skin)); assert.match(readFileSync('src/metal/engine/house.ts', 'utf8'), /post: postOf\(s\.id, name\)/)
  const of = (post?: boolean) => roomMaterial({} as never, { uBeam: none } as never, none, { ...cover(), post }, none).defines; assert.ok('POST' in of(true)); assert.ok(!('POST' in of()))
  assert.ok(ROOM_FS.includes('#else\n  const float post=0.;'), 'elsewhere the numbers are the old ones'); for (const part of [`mix(1.,${POSTS.lamps},post)`, `mix(3.,${POSTS.mirrors},post)`, `mix(3.,${POSTS.flame},post)`]) assert.equal(ROOM_FS.split(part).length, 2, part)
})

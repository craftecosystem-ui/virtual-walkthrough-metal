import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { shownAt, SHARED, AIR, Hours, MOON_AT, NIGHT, type Turning } from '../../src/metal/engine/hours'
import { HAZE } from '../../src/metal/engine/glsl'
import { FS } from '../../src/metal/engine/sky'
import type { Uniforms } from '../../src/metal/engine/glsl'
import { readContent } from '../../src/metal/content/load'
import { bundledContent } from '../../src/metal/content/seed'
import { opensAt } from '../../src/metal/sky/sun'

const house = (o: Partial<Turning> & { asked: string[] }): Turning => ({ begun: true, ready: true, turn: (h) => { o.asked.push(h) }, turned: () => { o.asked.push('shown') }, ...o })

test('by evening nothing of another hour is reckoned: every line of it waits for its weight', () => {
  assert.match(AIR, /if\(uHours\.x>0\.\)a=mix/); assert.match(FS, /\nif\(uHours\.x>0\.\)c=mix\(c,nightAt\(d,uSkyOn\),uHours\.x\);\n/); assert.match(FS, /\nif\(uHours\.y>0\.\)c=mix\(c,dayAt\(d,uSkyOn\),uHours\.y\);\n/); assert.match(AIR, /if\(uHours\.y>0\.\)a=mix/)
  assert.ok(HAZE.includes('mix(vec3(.105,.118,.178),vec3(.50,.285,.185),s)'), 'the evening air has its own colours'); assert.equal(new Hours({} as Uniforms, 'low').at.length(), 0)
})
test('the moon stands where the program draws it, above the horizon and beside the great bell', () => {
  const m = new THREE.Vector3(...MOON_AT); assert.ok(Math.abs(m.length() - 1) < 1e-6); assert.ok(m.y > 0.4); assert.ok(NIGHT.includes(`const vec3 MOON=vec3(${MOON_AT.map((x) => String(+x.toFixed(6))).join(',')})`))
})
test('another hour is shown only when all of it is here, behind a closed eye', () => {
  const u: Uniforms = {}, h = new Hours(u, 'low'), asked: string[] = [], o = house({ asked }) as { -readonly [k in keyof Turning]: Turning[k] }; h.step('gold', 0.05, o); assert.equal(asked.length, 0); assert.ok(h.settled('gold')); assert.ok(!h.settled('day'), 'an hour just asked for is not here before the next picture')
  o.ready = false; for (let i = 0; i < 100; i++) h.step('day', 0.05, o); assert.deepEqual(asked, ['day']); assert.equal(h.lid, 1); assert.ok(!h.settled('day')); assert.equal((u.uHours.value as THREE.Vector2).y, 0)
  o.ready = true; let least = 1; for (let i = 0; i < 40; i++) { h.step('day', 0.05, o); least = Math.min(least, h.lid); if ((u.uHours.value as THREE.Vector2).y && !asked.includes('shown')) assert.fail('shown too early') } assert.deepEqual(asked, ['day', 'shown']); assert.equal(least, 0); assert.ok(h.settled('day')); assert.equal((u.uHours.value as THREE.Vector2).y, 1)
})
test('a file that never comes does not hold the hour for ever, and one may turn back before it', () => {
  const h = new Hours({}, 'low'), asked: string[] = [], o = house({ asked, ready: false }); for (let i = 0; i < 400; i++) h.step('day', 0.05, o); assert.ok(h.settled('day'))
  for (let i = 0; i < 5; i++) h.step('night', 0.05, o); h.step('day', 0.05, o); assert.deepEqual(asked, ['day', 'shown', 'night', 'day']); assert.ok(h.settled('day'))
})
test('the lamp in the hand is reckoned only while it is carried', () => {
  const s = readFileSync('src/metal/engine/metal.ts', 'utf8'); assert.equal(s.split('uTorch.w>0.').length, 3); assert.equal(s.split('uTorch').length - 1, s.split('if(uTorch.w>0.)').length - 1 + 5)
})
test('a visit begins in the evening as made, at the hour the curators set, and before both at the hour of a link', () => {
  assert.equal(bundledContent().opening, 'gold'); assert.equal(opensAt(), 'gold'); assert.equal(opensAt(null, bundledContent().opening), 'gold')
  assert.equal(opensAt(undefined, 'day'), 'day'); assert.equal(opensAt('night'), 'night'); assert.equal(opensAt('night', 'day'), 'night'); assert.equal(opensAt('gold', 'local'), 'gold')
  assert.equal(opensAt(null, 'local'), null) // openDaylight takes null for the visitor's own clock
  const pieces = bundledContent().pieces.slice(0, 1), read = (opening: unknown) => readContent({ release: 1, pieces, film: [], opening })?.opening
  assert.equal(read('local'), 'local'); assert.equal(read('night'), 'night'); assert.equal(read(undefined), 'gold'); assert.equal(read('noon'), 'gold')
  assert.match(readFileSync('src/metal/ui/StoneApp.tsx', 'utf8'), /openDaylight\(e, back \? 'keep' : opensAt\(readLink\(\)\.hour, content\.opening\)\)/)
})
test('the dial and its words say the hour that is on, also when nobody has chosen one', () => {
  const s = readFileSync('src/metal/ui/daylight.ts', 'utf8')
  assert.match(s, /AT: Record<Hour, number> = \{ day: 13, gold: 17\.25, night: 21\.5 \}/)
  assert.match(s, /\{ live: !fixed, fixed, hours: fixed \? AT\[fixed\] : hoursOf\(new Date\(\)\), place \}/); assert.match(s, /\{ live: false, fixed: h, hours: AT\[h\] \}/)
  // "a time you chose" is said only of a time that was set on the dial by hand
  assert.match(s, /\{ live: false, fixed: null, hours: Math\.min/); assert.match(readFileSync('src/metal/ui/Menus.tsx', 'utf8'), /t\(d\.fixed \? `hour\.\$\{d\.fixed\}` : 'hour\.chosen'\)/)
})

test('by day the leaves of the crown show less of their light, by night the deck of the Lip more; by evening the exposure is the number it was', () => {
  const from = { value: 1.4142135 }, at = { x: 0, y: 0 }, of = (place: string, skin?: string) => shownAt(from, place, () => at, skin), crown = of('crown'), brass = of('crown', 'brass'), deck = of('lip-west', 'deck@f3'), near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`)
  for (const u of [crown, brass, deck]) assert.equal(u.value, from.value)
  assert.equal(of('outside'), from); assert.equal(of('lip-east', 'bell@x2'), from); from.value = 1
  at.y = 1; near(crown.value, 0.84); near(brass.value, 0.37); near(deck.value, 1); for (const back of ['gold', 'silver', 'iron']) near(of('crown', back).value, 0.84)
  at.y = 0; at.x = 1; near(crown.value, 1); near(brass.value, 1); near(deck.value, 2.5); near(of('lip-east', 'deck').value, 2.5); at.x = 0.5; near(deck.value, 1.75)
  const rooms = new Set((JSON.parse(readFileSync('src/metal/world/drawn.json', 'utf8')) as { rooms: { id: string }[] }).rooms.map((r) => r.id)); for (const place of SHARED) assert.ok(rooms.has(place), `the plan has no place ${place}`)
})

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { evenOf } from '../../src/metal/engine/beams'
import { freshOf } from '../../src/metal/engine/fresh'
import { recipe } from '../../src/metal/engine/keys/warm'
import { ROOM_FS, roomMaterial, type Cover } from '../../src/metal/engine/metal'

// Where all lamps share one highlight, the cast gold of the Fire had dark patches: its smooth spots missed the highlight that the rough ones beside them caught.
const none = { value: null }, cover = (even?: Cover['even']): Cover => ({ colour: null, normal: null, orm: none, rm: true, metres: [1, 1], normalScale: 1, tint: [1, 1, 1], rough: 0.2, metal: 1, f0: 0.04, cut: 0, glow: null, glowAll: null, twoSided: false, ...(even && { even }) })
const shared = { uCalm: { value: 0 }, uWide: { value: 0 } }, light = { uBeam: none, uCap2: none } as never
const made = (u: object, even?: Cover['even']) => roomMaterial(u as never, light, none, cover(even), none), gold = evenOf('fire', 'castgold')!

test('only the cast gold of the Fire is evened, on every part that wears it', () => {
  assert.ok(gold); assert.equal(evenOf('fire', 'castgold@t3'), gold); for (const [room, skin] of [['fire', 'brick'], ['fire', 'castgoldleaf'], ['crown', 'castgold'], ['', '']]) assert.equal(evenOf(room, skin), undefined)
  assert.match(readFileSync('src/metal/engine/house.ts', 'utf8'), /even: evenOf\(s\.id, name\)/)
})
test('High keeps its program and its values, and so does every other skin on Low and Medium', () => {
  for (const [a, b] of [[made({}, gold), made({})], [made(shared, [0.3, 1]), made(shared)]]) { assert.deepEqual(a.defines, b.defines); assert.equal(a.fragmentShader, b.fragmentShader); assert.deepEqual(Object.keys(a.uniforms).sort(), Object.keys(b.uniforms).sort()) }
  assert.ok(!('EVEN' in made(shared).defines)); assert.ok(!('EVEN' in made({}, gold).defines))
  const without = ROOM_FS.replace(/#ifdef EVEN\n[^#]*#endif\n/g, ''); assert.equal(ROOM_FS.split('#ifdef EVEN\n').length, 3); assert.ok(!without.includes('EVEN') && !without.includes('uEven'), 'all of it stands inside its own marks')
})
test('on Low and Medium the gold has its own program, made and drawn once with its room before that is shown', () => {
  const m = made(shared, gold), other = made(shared); assert.ok('EVEN' in m.defines); assert.deepEqual((m.uniforms.uEven.value as THREE.Vector2).toArray(), [...gold]); assert.notEqual(recipe(m), recipe(other))
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), m), root = new THREE.Group(); root.add(new THREE.Mesh(new THREE.BufferGeometry(), other), mesh)
  assert.deepEqual(freshOf([root], new Set([recipe(other)])), [mesh])
})
test('the roughness is drawn together before anything reads it', () => {
  const at = ROOM_FS.indexOf('orm.g=uEven.x+(orm.g-uEven.x)*uEven.y;'), read = ROOM_FS.indexOf('float rough=clamp(orm.g,.04,1.)'); assert.ok(at > 0 && at < read && ROOM_FS.slice(at, read).trim().endsWith('#endif'))
  const [middle, part] = gold; assert.ok(part > 0 && part < 1 && middle > 0.2 && middle < 0.5)
})

import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { ballsOf } from '../../scripts/rooms/balls.mjs'
import { FIRE_FROM, ownLight } from '../../src/metal/engine/flames'
import { EDGE, roomMaterial, type Cover } from '../../src/metal/engine/metal'

const shape = (skin: string, g: THREE.BufferGeometry, x = 0) => { g.translate(x, 2, 0); return { skin, at: g.getAttribute('position').array as Float32Array, index: g.getIndex()!.array } }
test('a skin on balls alone is told a ball, and nothing else is', () => {
  const r = ballsOf([shape('globe', new THREE.SphereGeometry(0.06, 16, 10)), shape('globe', new THREE.SphereGeometry(0.06, 16, 10), 1), shape('mounted', new THREE.SphereGeometry(0.06, 24, 16, 0, Math.PI * 2, 0.5)), shape('tube', new THREE.CylinderGeometry(0.05, 0.05, 0.1, 24)), shape('mixed', new THREE.SphereGeometry(0.06, 16, 10)), shape('mixed', new THREE.BoxGeometry(0.1, 0.1, 0.1, 3, 3, 3), 1), shape('egg', new THREE.SphereGeometry(0.06, 16, 10).scale(1, 1.6, 1))])
  assert.deepEqual(r, ['globe', 'mounted'])
})
test('a ball keeps its mean brightness over the disc, colour by colour', () => {
  for (const a of EDGE) { let sum = 0, all = 0; for (let r = 0.005; r < 1; r += 0.01) { sum += r * (a + 1.5 * (1 - a) * Math.sqrt(1 - r * r)); all += r } assert.ok(Math.abs(sum / all - 1) < 0.002) }
  assert.ok(EDGE[0] > EDGE[1] && EDGE[1] > EDGE[2])
})
test('only a glowing skin that says so gets the program of a ball', () => {
  const none = { value: null }, cover: Cover = { colour: null, normal: null, orm: null, rm: false, metres: [1, 1], normalScale: 1, tint: [1, 1, 1], rough: 0.5, metal: 0, f0: 0.04, cut: 0, glow: null, glowAll: [3, 2, 1], twoSided: false }, on = (c: Partial<Cover>) => 'BALL' in (roomMaterial({}, {} as never, none, { ...cover, ...c }, none).defines ?? {})
  assert.equal(on({}), false); assert.equal(on({ ball: true }), true); assert.equal(on({ ball: true, glowAll: null }), false)
})
test('flames look the same in the picture at every exposure of their room', () => {
  assert.equal(ownLight(), 1); assert.equal(ownLight(0.5), 1); for (const e of [0, 0.6, 1.35]) assert.ok(Math.abs(ownLight(e) * 2 ** e - 2 ** 0.5) < 1e-12); assert.ok(FIRE_FROM > 0)
})

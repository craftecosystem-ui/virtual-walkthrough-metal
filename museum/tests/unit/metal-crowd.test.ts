import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { atLeast, litUnder } from '../../scripts/rooms/people.mjs'
import { steps, type Crowd, type Person } from '../../src/metal/world/crowd'

const one = (x: number, z: number): Person => ({ who: 'a', at: [x, 0, z], look: 0, size: 1, lit: [1, 1, 1] }), all = () => true, eye = { x: 0, y: 1.62, z: 0 }

test('people come nearer in finer steps, and nobody is drawn where the visitor stands', () => {
  assert.deepEqual(steps([one(0, 2), one(0, 6), one(0, 20), one(0, 60)], [12, 28], 2.5, eye, 1, [], all), [-1, 0, 1, 2])
  assert.deepEqual(steps([one(0, 6)], [12, 28], 2.5, eye, 1, [], () => false), [-1])
  assert.deepEqual(steps([one(0, 1)], [12, 28], 2.5, { x: 0, y: 40, z: 0 }, 1, [], all), [2], 'from far above they are there')
  assert.deepEqual(steps([one(0, 12.1)], [12, 28], 2.5, eye, 1, [0], all), [0], 'no flutter at the border')
})

test('a person takes the light of the floor below, not of the ceiling and not of the storey under it', () => {
  const quad = (y: number, up: boolean, u: number) => ({ at: [-1, y, -1, 1, y, -1, 1, y, 1, -1, y, 1], uv: [u, 0.5, u, 0.5, u, 0.5, u, 0.5], index: up ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3] }), map = { w: 4, h: 1, data: [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4] }
  assert.deepEqual(litUnder([{ at: [0.2, 0, 0.3] }, { at: [5, 0, 0] }], [quad(-3, true, 0.1), quad(0, true, 0.4), quad(0.01, false, 0.9)], map), [[2, 2, 2], null])
})

test('a person faces the bearing told: the figure looks along +z, bearing 0 is north, 90 is east', () => {
  for (const [look, x, z] of [[0, 0, -1], [90, 1, 0], [180, 0, 1]]) { const v = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI - (look * Math.PI) / 180); assert.ok(Math.hypot(v.x - x, v.z - z) < 1e-9, String(look)) }
})
test('who stands on a flat floor has a soft dark under the feet, who climbs a stair has none', () => {
  const { crowd } = (JSON.parse(readFileSync('public/rooms/index.json', 'utf8')) as { rooms: { outside: { crowd: Crowd } } }).rooms.outside; assert.ok(crowd.shade && crowd.shade.dark < 0.7 && crowd.shade.lift < 0.02); assert.ok(crowd.people.some((p) => p.shade) && crowd.people.some((p) => p.shade === false))
})

test('nobody stands black in a dark patch, and who is lit well enough keeps the light of the floor', () => {
  const [r, g, b] = atLeast([0.05, 0.01, 0], 0.11); assert.ok(Math.abs(r * 0.2126 + g * 0.7152 + b * 0.0722 - 0.11) < 1e-3 && r > g && g > b)
  assert.deepEqual(atLeast([0.4, 0.3, 0.2], 0.11), [0.4, 0.3, 0.2]); assert.deepEqual(atLeast([0.01, 0.01, 0.01]), [0.01, 0.01, 0.01])
})

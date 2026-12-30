import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { House } from '../../src/metal/engine/house'
import { moment, renew } from '../../src/metal/engine/moment'
import { Works } from '../../src/metal/engine/works'

const MB = 1048576
interface Kept { id: string; solid: number; state: string }
interface Rooms { suites: Kept[]; held: number; clear(s: Kept): void; makeRoom: () => boolean; roomFor(bytes: number): void }
const house = (n: number, most: number, tier = 'medium') => {
  const h = Object.create(House.prototype) as Rooms, suites = Array.from({ length: n }, (_, i) => ({ id: `r${i}`, solid: 100 * MB, state: 'here', places: [], grids: [], pictures: [] })); let asked = 0
  Object.assign(h, { suites, pictures: { weight: 0, packed: 0 }, next: { weight: 0 }, e: { tier, works: { get weight() { asked++; return 0 } }, post: { weight: 0 } } }); Object.defineProperty(h, 'most', { value: most }); h.makeRoom = () => { const s = h.suites.find((q) => q.state === 'here'); if (s) h.clear(s); return !!s }
  return { h, asked: () => asked }
}
test('in one picture it is reckoned once what is held, and anew as soon as a room was given back', () => {
  const { h, asked } = house(5, 0); moment(() => { assert.equal(h.held, 500 * MB); assert.equal(h.held, 500 * MB); assert.equal(asked(), 1); h.clear(h.suites[0]); assert.equal(h.held, 400 * MB) })
})
test('to make room no more goes than has to', () => {
  const { h } = house(6, 500 * MB); moment(() => { assert.equal(h.held, 600 * MB); h.roomFor(100 * MB) }); assert.equal(h.suites.filter((s) => s.state === 'here').length, 4)
})
test('which works may have their finest file is asked once a moment, and anew after a step', () => {
  const camera = new THREE.PerspectiveCamera(50, 1.6, 0.1, 100), w = Object.create(Works.prototype) as { placed: Map<string, object>; due(): (q: object) => string }; let asked = 0
  Object.assign(w, { e: { tier: 'medium', get held() { asked++; return null }, camera, canvas: { height: 1600 }, post: { scene: { height: 1600 } }, house: { need: { spare: 0, lead: 0 } } }, placed: new Map(), large: new Map() })
  for (const [i, x] of [0, 0.3, 0.6, 0.9].entries()) w.placed.set(`w${i}`, { piece: { id: `w${i}` }, slot: { x, y: 0, z: 0 }, root: { name: `w${i}` }, full: null, radius: 0, tall: 0, fine: [9, 5, 0.01] })
  const full = () => { const due = w.due(); return [...w.placed.values()].map((q) => due(q) === 'full') }
  moment(() => { assert.deepEqual(full(), [true, true, false, false]); const n = asked; w.due(); assert.equal(asked, n, 'not reckoned twice'); camera.position.x = 0.9; renew(); assert.deepEqual(full(), [false, false, true, true]) })
})

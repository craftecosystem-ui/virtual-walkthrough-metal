import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { House } from '../../src/metal/engine/house'
import { Pit } from '../../src/metal/engine/pit'
import { look } from '../../src/metal/engine/sight'
import * as P from '../../src/metal/world/plan'

/* Whoever is set down before the gong does not look through its open gate into an empty pit. */
interface Inside { needed(s: object, zone: P.ZoneId, sight: unknown, all?: boolean, tube?: boolean): boolean }
const made = (unseen: boolean, x: number, y: number, z: number) => {
  const camera = new THREE.PerspectiveCamera(60, 16 / 9), sight = look({ x, y: y + P.EYE, z }); camera.position.set(x, y + P.EYE, z); const zone = P.zoneIn(x, y + 0.2, z)
  const s = { id: 'gong', state: 'away', box: new THREE.Box3(), info: { covers: ['gong'], glb: '' }, places: [{ zones: new Set(['gong']), covers: ['gong'], root: new THREE.Group(), light: { uFrame: { value: new THREE.Matrix4() } } }] } as { gave?: boolean }
  const h = Object.create(House.prototype) as Inside; Object.assign(h, { suites: [s], raw: new Set(), e: { unseen, hidden: unseen, sight, camera } }); return { s, waits: (tube = true) => h.needed(s, zone, sight, zone === 'gong', tube) }
}
test('the cover over a start or a jump waits for the gong wherever it stands behind an open gate in sight, and for no gong elsewhere', () => {
  P.THE_GONG.set('mouth'); for (const id of ['round', 'treasury', 'drawers'] as const) { const q = P.ZONES.find((r) => r.id === id)!, m = made(true, q.arrive[0], q.floor, q.arrive[1]); assert.ok(m.waits(), id); m.s.gave = true; assert.ok(!m.waits(), `${id}: one that will not come holds nobody`) }
  for (const id of ['chain', 'copper', 'thread', 'house', 'lamps', 'hold'] as const) { const q = P.ZONES.find((r) => r.id === id)!; assert.ok(!made(true, q.arrive[0], q.floor, q.arrive[1]).waits(), id) }
  P.THE_GONG.set('lamp'); const q = P.ZONES.find((r) => r.id === 'round')!; assert.ok(!made(true, q.arrive[0], q.floor, q.arrive[1]).waits(), 'the gong is elsewhere, and its gate is up'); P.THE_GONG.set('mouth')
})
test('on foot nothing grows dark for it', () => { P.THE_GONG.set('mouth'); const q = P.ZONES.find((r) => r.id === 'round')!; for (const tube of [true, false]) assert.ok(!made(false, q.arrive[0], q.floor, q.arrive[1]).waits(tube)) })
test('on foot the gate before a missing gong stays up and stops the feet; it goes down softly when the gong is here, and at once under a cover', () => {
  const g = new Pit(P.THE_GONG), at = (z: number, x = 0, y = 0) => g.shove({ x, y, z }, 0.3, 1.7, 0.3); assert.equal(at(11), null)
  g.stands(false, 0.1); assert.equal(g.ready, 0); for (const z of [11, -11]) { const q = at(z)!; assert.equal(Math.sign(q.z), Math.sign(z), 'away from the pit'); assert.equal(at(z + q.z * q.dep), null, 'and no farther') } for (const [z, x, y] of [[7.4, 0, 0], [14, 0, 0], [11, 3, 0], [11, 0, 4]]) assert.equal(at(z, x, y), null, `${z} ${x} ${y}`)
  g.stands(true, 0.5); assert.ok(g.ready > 0 && g.ready < 1); g.stands(true, 1); assert.equal(g.ready, 1); assert.equal(at(11), null); g.stands(false, 0.1); g.stands(true, 0, true); assert.equal(g.ready, 1)
})

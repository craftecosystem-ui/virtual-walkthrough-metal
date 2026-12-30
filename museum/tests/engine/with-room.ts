import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { House } from '../../src/metal/engine/house'
import { Works, type Placed } from '../../src/metal/engine/works'
import { PLAN } from '../../src/metal/world/plan'
import type { Slot, ZoneId } from '../../src/metal/world/plan'
import type { Engine } from '../../src/metal/engine/engine'

test('a work is never seen without its room: not while the room is on its way, not after it was given back', () => {
  const at = PLAN.stands.find((s) => s.room === 'round')!, zone = 'round' as ZoneId, slot = { ...at, y: 0, zone } as unknown as Slot, camera = new THREE.PerspectiveCamera(60); camera.position.set(at.x, 1.6, at.z + 9)
  let here = false, packed = true; const e = { tier: 'medium', held: null, camera, canvas: { height: 900 }, film: { playing: false }, visitor: { pos: camera.position }, house: { shows: () => packed, ready: () => here } } as unknown as Engine
  const works = new Works(e), far = new THREE.Object3D(), root = new THREE.Group(), q = { piece: { id: 'some', model: 'some' }, slot, root, far, near: null, full: null, rest: null, state: 1, radius: 0.4, height: 1, tall: 1, fine: [0, 0, 0], used: 0, lost: -1, fade: 1 } as unknown as Placed; works.placed.set('some', q)
  const seen = () => { works.show([zone]); return root.visible }
  assert.equal(seen(), false, 'its room is on its way'); assert.ok(!q.hid, 'the floor does not mirror it either')
  here = true; assert.equal(seen(), true, 'its room is there'); here = false; assert.equal(seen(), false, 'its room was given back')
  ;(e as unknown as { held: unknown }).held = q; assert.equal(seen(), true, 'one in the hand stays'); (e as unknown as { held: unknown }).held = null; packed = false; assert.equal(seen(), true, 'a room that is not packed at all is drawn by its plain shapes')
})

test('a work is in the mirror of a floor only if the house says that its room is, and is seen again after it', () => {
  const at = PLAN.stands.find((s) => s.room === 'round')!, zone = 'round' as ZoneId, slot = { ...at, y: 0, zone } as unknown as Slot, camera = new THREE.PerspectiveCamera(60); camera.position.set(at.x, 1.6, at.z + 9)
  let there = true; const e = { tier: 'high', held: null, camera, canvas: { height: 900 }, film: { playing: false }, visitor: { pos: camera.position }, house: { shows: () => true, ready: () => true, reflects: () => there } } as unknown as Engine
  const works = new Works(e), root = new THREE.Group(), q = { piece: { id: 'some', model: 'some' }, slot, root, far: new THREE.Object3D(), near: null, full: null, rest: null, state: 1, radius: 0.4, height: 1, tall: 1, fine: [0, 0, 0], used: 0, lost: -1, fade: 1 } as unknown as Placed; works.placed.set('some', q)
  const mirror = () => { works.mirrored(true); const seen = root.visible; works.mirrored(false); return seen }
  works.show([zone]); assert.equal(mirror(), true); assert.equal(root.visible, true); there = false; assert.equal(mirror(), false, 'its walls are not there'); assert.equal(root.visible, true, 'the visitor sees it as before')
  works.show([]); assert.equal(mirror(), false); assert.equal(root.visible, false, 'what is not shown does not come back by the mirror')
  q.hid = true; assert.equal(mirror(), false); assert.equal(root.visible, false); there = true; assert.equal(mirror(), true, 'what only the core hides is mirrored'); assert.equal(root.visible, false)
})

test('a work behind walls is not drawn, stays in the mirror unless that does not show it either, and keeps its shade on the floor', () => {
  const at = PLAN.stands.find((s) => s.room === 'round')!, zone = 'round' as ZoneId, slot = { ...at, y: 0, zone } as unknown as Slot, camera = new THREE.PerspectiveCamera(60); camera.position.set(at.x, 1.6, at.z + 3)
  let veil: 'eye' | 'all' | null = null, stand = true; const e = { tier: 'high', held: null, camera, canvas: { height: 900 }, film: { playing: false }, visitor: { pos: camera.position }, house: { shows: () => true, ready: () => true, reflects: () => true, buries: () => veil, holdsStand: () => stand } } as unknown as Engine
  const works = new Works(e), root = new THREE.Group(), shade = new THREE.Mesh(), q = { piece: { id: 'some', model: 'some' }, slot, root, far: new THREE.Object3D(), near: null, full: null, rest: null, state: 1, radius: 0.4, height: 1, tall: 1, fine: [0, 0, 0], used: 0, lost: -1, fade: 1, foot_: { mesh: shade, tries: 9, next: 1e12 } } as unknown as Placed; works.placed.set('some', q)
  const drawn = () => { works.show([zone]); works.stand(); const eye = root.visible; works.mirrored(true); const floor = root.visible; works.mirrored(false); assert.equal(root.visible, eye, 'after the mirror as before it'); return [eye, floor, shade.visible] }
  assert.deepEqual(drawn(), [true, true, true]); veil = 'eye'; assert.deepEqual(drawn(), [false, true, true]); veil = 'all'; assert.deepEqual(drawn(), [false, false, true])
  veil = 'eye'; stand = false; assert.deepEqual(drawn(), [false, false, false], 'without its stand it is nowhere'); stand = true; veil = null; assert.deepEqual(drawn(), [true, true, true])
  ;(e as unknown as { held: unknown }).held = q; veil = 'all'; works.show([zone]); assert.equal(root.visible, true, 'one in the hand is always drawn')
})

test('the floor of the open air mirrors a work only together with its room; the floors of the rooms mirror all as before', () => {
  type Suite = { id: string; state: string; places: object[]; info: { polished?: object } }
  const suite = (id: string, polished?: object, state = 'here') => { const p = { root: { visible: true }, zones: new Set([id]) }; return { id, state, places: [p], info: { polished } } as Suite }, floor = { skins: ['floor'], y: 0 }
  const suites = [suite('outside', { ...floor, from: 'high' }), suite('silver'), suite('brass', floor), suite('later', { ...floor, from: 'high' }), suite('lift', { ...floor, rides: true })], e = { tier: 'high' }
  const house = Object.assign(Object.create(House.prototype), { e, suites, bySpace: new Map(suites.map((s) => [s.id, s.places[0]])) }) as House, from = (zone: string) => { const f = house.floorAt(zone as ZoneId); return [f !== null, ...['outside', 'silver', 'brass', 'later', 'lift', 'plain'].map((room) => house.reflects({ room } as Slot))] }
  assert.deepEqual(from('outside'), [true, true, false, true, true, false, true], 'out: a room without a polished floor, and what rides; in: the open air, polished rooms, rooms of plain shapes')
  assert.deepEqual(from('brass'), [true, true, true, true, true, true, true]); assert.deepEqual(from('silver'), [false, true, true, true, true, true, true], 'no floor, nothing left out')
  e.tier = 'medium'; assert.equal(from('outside')[0], false, 'the open air has its mirror on the highest step only'); assert.deepEqual(from('brass'), [true, true, true, true, true, true, true])
})

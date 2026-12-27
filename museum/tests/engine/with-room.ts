import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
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

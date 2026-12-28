import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { House, ringsOf } from '../../src/metal/engine/house'
import { set } from '../../src/metal/engine/state'
import type { ZoneId } from '../../src/metal/world/plan'

interface Inside { raw: Set<string>; suites: object[]; seen(s: object, p: object, sees: string[], sight: object | null): boolean; aim(): void; round: number; rank(s: object, p: object, sees: string[], sight: object | null, here: string): number }
const air = { covers: ['chain'], zones: new Set(['chain']) }, outside = { id: 'outside', info: {}, places: [air] }, round = { covers: [] as string[], zones: air.zones }, rings = { id: 'outside-rings', info: {}, of: outside, places: [round] }, sight = (...rooms: string[]) => ({ rooms: new Set(rooms), zones: [], low: 0, high: 0 })
const house = () => { const h = Object.create(House.prototype) as Inside; Object.assign(h, { raw: new Set(['gold']), suites: [outside, rings], round: 1 }); return h }

test('who stands in the crown sees the great rings pass over it, and nothing else of the open air', () => {
  const h = house(); Object.defineProperty(h, 'outdoors', { value: false }); set({ zone: 'dancer' as ZoneId })
  assert.ok(h.seen(rings, round, ['dancer'], sight('crown'))); assert.ok(!h.seen(outside, air, ['dancer'], sight('crown')), 'the open air itself is not fetched for the crown')
  set({ zone: 'steps' as ZoneId }); assert.ok(h.seen(rings, round, ['dancer'], null), 'whoever is on the way to the crown waits for them'); assert.ok(!h.seen(rings, round, ['steps'], sight('mouth-south')))
})
test('in the crown the open air is not fetched in advance, its rings are', () => {
  const h = house(); Object.assign(h, { away: () => 0 }); Object.defineProperty(h, 'outdoors', { value: false }); set({ zone: 'dancer' as ZoneId })
  assert.equal(h.rank(outside, air, ['dancer'], sight('crown'), 'dancer'), Infinity); assert.ok(h.rank(rings, round, ['dancer'], sight('crown'), 'dancer') < 1); assert.ok(h.rank(outside, air, ['dancer', 'chain'], sight('crown', 'chain'), 'dancer') < 1, 'should it be seen after all, it comes')
  set({ zone: 'link' as ZoneId }); assert.ok(h.rank(outside, air, [], sight('round'), 'link') < 1030, 'elsewhere it comes as before')
})
test('everywhere else the rings come and go with the open air', () => {
  for (const out of [true, false]) { const h = house(); Object.defineProperty(h, 'outdoors', { value: out }); set({ zone: 'chain' as ZoneId }); for (const l of [sight('chain'), sight('round')]) assert.equal(h.seen(rings, round, [], l), h.seen(outside, air, [], l)); assert.ok(h.seen(rings, round, [], sight('chain'))) }
})
test('the rings take their shapes and their light from their own piece, and everything else from the open air', () => {
  const o = { covers: ['chain'], glb: 'a', light: 'b', skins: { x: 'x' }, captures: [], beams: [], sky: { file: 's', size: 1 }, polished: { skins: ['deck'], y: 0 }, moves: { gong: 'gong' }, lamps: [{ at: [0, 0, 0] }], crowd: {}, flames: {}, lists: { files: ['a'], cells: {} } } as unknown as Parameters<typeof ringsOf>[0]
  const r = ringsOf(o, { glb: 'c', light: 'd', lists: { files: ['c'], cells: {} }, turns: {} }); assert.deepEqual([r.glb, r.light, r.lists!.files, r.covers], ['c', 'd', ['c'], []]); assert.equal(r.sky, o.sky); assert.equal(r.beams, o.beams); assert.deepEqual(r.polished!.skins, [], 'they are mirrored by the deck and have no floor themselves')
  for (const k of ['moves', 'lamps', 'crowd', 'flames'] as const) assert.equal(r[k], undefined, k)
})
test('a picture that the open air and its rings share is as fine as the one that wants it finest', () => {
  const h = house(), sky = { want: 0, near: 0, round: 0 }, cam = new THREE.PerspectiveCamera(60), one = (of: object | undefined, on: boolean) => ({ of, id: 'x', info: {}, state: 'here', sky, light: null, pictures: [sky], points: [], places: [{ zones: air.zones, root: { visible: on }, cubes: [] }] })
  Object.assign(h, { pictures: {}, e: { tier: 'medium', camera: cam, post: { scene: { height: 720 } } }, reserve: { low: 0, medium: 0, high: 0 }, need: { spare: 0, lead: 0 }, wasAt: { p: new THREE.Vector3(), t: 0 } }); const want = (a: boolean, b: boolean) => { const o = one(undefined, a); h.suites = [o, one(o, b)]; h.aim(); return sky.want }
  assert.equal(want(true, true), 0); assert.equal(want(false, true), 1); assert.equal(want(false, false), 99)
})
test('the cover over an arrival on the gong waits for the storey round it, the clock of whoever rides or walks does not', () => {
  const h = house() as Inside & { there(z: ZoneId, s: object | null, all?: boolean): boolean; awaits(z: ZoneId, s: object | null, all?: boolean): string[] }, box = new THREE.Box3(new THREE.Vector3(-30, 0, -30), new THREE.Vector3(30, 8, 30)), one = (id: string, zone: string, state: string) => ({ id, state, box, places: [{ zones: new Set([zone]), covers: [id] }] })
  Object.defineProperty(h, 'outdoors', { value: false }); set({ zone: 'gong' as ZoneId }); const s = { rooms: new Set(['gong', 'round']), zones: ['gong', 'round'], low: -10, high: 10 }
  Object.assign(h, { suites: [one('gong', 'gong', 'here'), one('round', 'round', 'coming'), one('field', 'field', 'away')] })
  assert.equal(h.there('gong' as ZoneId, s), true); assert.equal(h.there('gong' as ZoneId, s, true), false, 'or one would look into the open sky'); assert.deepEqual(h.awaits('gong' as ZoneId, s, true), ['round'], 'and for nothing out of sight')
})
test('under the cover on the gong a room further off comes as fine as it is seen from there, and its door sizes follow', () => {
  const h = house() as unknown as { aim(): void }, cam = new THREE.PerspectiveCamera(60), pic = () => ({ want: 99, near: 1e9, round: 0, gate: 99, gateRound: 0, door: 99, known: true, w: 4096, h: 4096, files: null as object | null, plain: 0, soon: 0 }), wall = pic(), light = { ...pic(), fit: null as unknown }, e = { hidden: true, tier: 'medium', camera: cam, post: { scene: { height: 1080 } } }
  const s = { id: 'round', info: { door: true }, state: 'coming', grain: 0.6, box: new THREE.Box3(), light, lightMetres: 0.02, pictures: [wall], points: [{ colour: [wall], metres: [2, 2], at: new Float32Array([0, 0, -40]), door: 1 }], places: [{ covers: ['round'], zones: new Set(['round']), root: { visible: false }, cubes: [], light: { uFrame: { value: new THREE.Matrix4() } } }] }
  Object.assign(h, { suites: [s], pictures: {}, e, reserve: { low: 0, medium: 0, high: 0 }, need: { spare: 0, lead: 0 }, wasAt: { p: new THREE.Vector3(), t: 0 }, partFor: () => null })
  set({ zone: 'gong' as ZoneId }); h.aim(); const far = wall.want; assert.ok(far >= 4, `from 40 m ${far}`); assert.equal(wall.gate, 99, 'the cover waits for no finer one'); assert.ok(wall.door < far); assert.equal(typeof light.fit, 'function')
  s.state = 'here'; e.hidden = false; h.aim(); assert.equal(wall.want, wall.door, 'afterwards its door sizes')
  Object.assign(wall, pic()); s.state = 'coming'; e.hidden = true; set({ zone: 'round' as ZoneId }); h.aim(); assert.ok(wall.gate < far, 'whoever begins in the room itself waits for them as before')
})

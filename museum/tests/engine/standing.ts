import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import * as THREE from 'three'
import { House } from '../../src/metal/engine/house'
import { SOON, entersIn } from '../../src/metal/engine/hold'
import { Picture, Pictures } from '../../src/metal/engine/light'
import { cornerOf } from '../../src/metal/engine/sizes'
import { set } from '../../src/metal/engine/state'
import { SEES, type ZoneId } from '../../src/metal/world/plan'
import type { Seen } from '../../src/metal/world/sight'

const MB = 1048576, ZONE = 'copper' as ZoneId, NEXT = SEES[ZONE].find((z) => z !== ZONE)!, SIGHT = { rooms: new Set(['own']), zones: [ZONE], low: -99, high: 99 } as unknown as Seen
interface Part { id: string; state: string; size: number; seen: number; out?: unknown; places: object[] }
interface Inside { stream(z: readonly ZoneId[], s: Seen | null): void; way: [number, number] | null; most: number }
/** A visitor in a room of `own` MB; rooms of the next zone, none of them in sight, stand so many metres off. */
function museum(c: TestContext, own: number, rooms: readonly (readonly [string, number, number])[], limit = 1000) {
  let t = 1e6; c.mock.method(performance, 'now', () => t); set({ zone: ZONE })
  const part = (id: string, zone: ZoneId, away: number, size: number, state: string): Part => ({ id, state, size: size * MB, seen: t, info: { glb: id, covers: [id] }, freed: 0, lost: -1e9, got: 0, solid: 0, pictures: [], box: new THREE.Box3(new THREE.Vector3(away, 0, -5), new THREE.Vector3(away + 10, 5, 5)), places: [{ zones: new Set([zone]), covers: [id], root: new THREE.Group(), light: { uFrame: { value: new THREE.Matrix4() } } }] }) as unknown as Part
  const l = [part('own', ZONE, -5, own, 'here'), ...rooms.map(([id, away, size]) => part(id, NEXT, away, size, 'away'))], begun: [string, number][] = [], thrown: string[] = [], camera = new THREE.PerspectiveCamera(60), h = Object.assign(Object.create(House.prototype), { doors: { asks: '', before: () => null, bell: () => true, shut: () => false } }) as Inside
  Object.assign(h, { raw: new Set(), going: new THREE.Vector3(), suites: l, awaited: new Map(), calls: 0, way: null, goal: null, e: { hidden: false, unseen: false, tier: 'medium', camera, plain: null, post: { fade: 1 } }, pictures: { stream: () => {}, trim: () => {}, weight: 0 }, next: { want: () => {} }, stands: () => {}, clear: (s: Part) => { thrown.push(s.id); s.state = 'away' }, bring: (s: Part) => { begun.push([s.id, t]); s.state = 'coming' } })
  for (const [k, get] of [['held', () => l.reduce((n, s) => n + (s.state === 'here' ? s.size : 0), 0)], ['most', () => limit * MB], ['outdoors', () => false], ['small', () => false], ['count', () => l.filter((s) => s.state === 'coming').length]] as const) Object.defineProperty(h, k, { get, configurable: true })
  const stand = (seconds: number) => { for (let i = 0; i < seconds * 10; i++) { t += 100; l[0].seen = t; h.stream(SEES[ZONE], SIGHT); if (i % 10 === 9) for (const s of l) if (s.state === 'coming') { s.state = 'here'; s.seen = t } } }
  return { h, l, begun, thrown, camera, stand, now: () => t }
}

test('standing still, nothing is fetched after rest, however much is held: no room is thrown out and asked for again from the same place', (c) => {
  for (let own = 400; own <= 1000; own += 20) for (const rooms of [[['a', 40, 100]], [['a', 40, 100], ['b', 45, 60], ['c', 50, 140]], [['a', 12, 100], ['b', 25, 80], ['c', 60, 120]]] as const) {
    const m = museum(c, own, rooms); m.stand(100); const n = m.begun.length; m.stand(240); assert.equal(m.begun.length, n, `${own} MB of its own, ${rooms.length} rooms: ${m.begun.slice(n, n + 6).map(([id]) => id).join(' ')} came again`)
    for (const [id] of rooms) assert.ok(m.begun.filter(([k]) => k === id).length <= 1, `${own} MB of its own: ${id} came more than once`)
  }
})
test('there is place enough: every room of the next zone still comes ahead of the visitor', (c) => { const m = museum(c, 400, [['a', 12, 100], ['b', 40, 100], ['c', 60, 100]]); m.stand(60); assert.deepEqual(m.begun.map(([id]) => id), ['a', 'b', 'c']); assert.deepEqual(m.thrown, []) })
test('the room next to the visitor comes ahead as before, and one passed long ago makes place for it', (c) => {
  const m = museum(c, 760, [['passed', 60, 100], ['next', 8, 80]]); m.l[1].state = 'here'; m.stand(40); assert.ok(m.begun.some(([id]) => id === 'next')); m.stand(200); assert.equal(m.l[2].state, 'here'); assert.deepEqual(m.thrown, ['passed']); assert.equal(m.begun.length, 1)
})
test('one that was thrown out comes again ahead once the visitor has gone some steps and it fits, at once when it is seen, and for a ride', (c) => {
  const start = () => { const m = museum(c, 860, [['a', 40, 100]]); m.l[1].state = 'here'; m.stand(60); assert.equal(m.l[1].state, 'away'); m.stand(60); assert.deepEqual(m.begun, []); return m }
  { const m = start(); m.l[0].size = 500 * MB; m.stand(30); assert.deepEqual(m.begun, [], 'from the same place it is not asked for'); m.camera.position.x = 6; m.stand(5); assert.equal(m.begun.length, 1) }
  { const m = start(); (SIGHT.rooms as Set<string>).add('a'); m.stand(2); (SIGHT.rooms as Set<string>).delete('a'); assert.equal(m.begun.length, 1, 'seen') }
  { const m = start(); m.l[0].size = 500 * MB; Object.assign(m.h, { way: [0, 1], goal: 'a' }); (m.l[1] as unknown as { info: { covers: string[] } }).info.covers = ['a-hall-south']; m.stand(2); assert.equal(m.begun.length, 1, 'the goal of a ride') }
})
test('on Low the reserve for the corners of the screen is given up once and does not come back while one stands still', (c) => {
  const run = (spare: number) => {
    let t = 1e6, turns = 0; c.mock.method(performance, 'now', () => t); const camera = new THREE.PerspectiveCamera(60, 16 / 9), h = Object.assign(Object.create(House.prototype), { doors: { asks: '', before: () => null, bell: () => true, shut: () => false } }) as { pace(): void; need: { spare: number }; now: number }, most = 2900 * MB, rest = 2100 * MB
    Object.assign(h, { e: { tier: 'low', camera, u: null }, small: false, reserve: { low: 1, medium: 1, high: 1 }, now: rest, roomy: 1, need: { spare: 0, lead: 0, works: 0 }, wasAt: { p: new THREE.Vector3(), t }, going: new THREE.Vector3() }); Object.defineProperty(h, 'most', { value: most }); let was = -1
    const go = (n: number) => { for (let i = 0; i < n; i++) { t += 160; h.pace(); if (was >= 0 && (h.need.spare > 0) !== was > 0) turns++; was = h.need.spare; h.now += Math.sign((h.need.spare > 0 ? rest + spare * MB : rest) - h.now) * 5 * MB } }
    go(8000); const stood = turns; camera.position.x = 6; go(400); return { stood, moved: turns - stood }
  }
  assert.ok(cornerOf(60, 16 / 9) > 0); assert.equal(run(400).stood, 0, 'there is place for it'); assert.equal(run(900).stood, 1); assert.ok(run(900).moved >= 1, 'after some steps it is tried again')
})
test('the room the visitor walks into next does not wait behind one that is slow to come; standing still it does, for four seconds', (c) => {
  const start = () => { const m = museum(c, 400, [['slow', 11, 100], ['ahead', 14, 100], ['aside', 15, 100]]); Object.assign(m.l[1], { state: 'coming', since: m.now() }); Object.assign(m.l[1].places[0], { light: { uFrame: { value: new THREE.Matrix4().makeRotationY(Math.PI) } } }); Object.assign(m.l[3].places[0], { light: { uFrame: { value: new THREE.Matrix4().makeRotationY(Math.PI / 2) } } }); return m }
  { const m = start(); (m.h as unknown as { going: THREE.Vector3 }).going.set(1.5, 0, 0); m.stand(0.5); assert.deepEqual(m.begun.map(([id]) => id), ['ahead'], 'walking') }
  { const m = start(); m.stand(0.5); assert.deepEqual(m.begun, [], 'standing') }
  { const m = start(); Object.assign(m.l[1], { since: m.now() - SOON.long }); m.stand(0.5); assert.deepEqual(m.begun.map(([id]) => id), ['ahead'], 'one that takes long does not hold up the next, and only one more begins') }
  assert.equal(entersIn(10, 1.5, 1) < SOON.begins, true); assert.equal(entersIn(10, 1.5, 0), Infinity); assert.equal(entersIn(10, 0, 1), Infinity); assert.equal(entersIn(10, 1.5, -1), Infinity)
})
test('the first pictures of the room ahead go before a finer size beside the visitor, but never before what is plainly blurred there', () => {
  const p = (more: object) => Object.assign(new Picture('/x.ktx2', 'skin', new THREE.Texture()), { w: 1024, h: 1024, levels: [{}, {}, {}, {}, {}], near: 1, want: 0, shown: true }, more), beside = p({ top: 1 }), blurred = p({ top: 2 }), first = p({ top: 99, near: 14 })
  assert.ok(beside.beside && beside.rank < first.rank); Object.assign(first, { ahead: true, urgent: true }); assert.ok(first.short && first.rank < beside.rank); assert.ok(blurred.blurred && !beside.blurred && blurred.rank < first.rank); Object.assign(first, { top: 0 }); assert.ok(first.rank > beside.rank)
})
test('what is blurred at the feet comes first, then the room ahead, then what will be blurred within the next steps, then the room behind the first; none holds up another', () => {
  const p = (more: object) => Object.assign(new Picture('/x.ktx2', 'skin', new THREE.Texture()), { w: 1024, h: 1024, levels: [{}, {}, {}, {}, {}], near: 5, want: 0, plain: 2, soon: 0, shown: true }, more), feet = p({ top: 2, near: 1, plain: 0 }), floor = p({ top: 2, way: 2.4 }), door = p({ top: 99, near: 14, plain: 0, ahead: true, urgent: true }), second = p({ top: 99, near: 20, plain: 0, urgent: true })
  assert.ok(floor.blurs && !floor.blurred && !floor.beside && !floor.behind); assert.ok(!p({ top: 2, way: 0 }).blurs, 'standing still nothing changes'); assert.ok(!p({ top: 1, way: 2.4 }).blurs, 'one size is no blur'); assert.ok(feet.rank < door.rank && door.rank < floor.rank && floor.rank < second.rank)
  const asked: Picture[] = [], q = Object.create(Pictures.prototype) as Pictures; Object.assign(q, { all: new Map([second, floor, door, feet].map((x, i) => [String(i), x])), busy: 4, quick_: false, helpers: null, walks: true, bring: (x: Picture) => { asked.push(x) } }); q.stream(); assert.deepEqual(asked, [feet, door, floor, second])
})
test('only the first room on the way goes before the floor at the feet: seen before the door of the Bronze Bell, where the one behind it took its place', (c) => {
  const m = museum(c, 400, [['bronze', 9, 100], ['brass', 13, 100]]), h = m.h as unknown as { going: THREE.Vector3; hasten(): void }, [, bronze, brass] = m.l, p = { bronze: { urgent: false, ahead: false }, brass: { urgent: false, ahead: false } }; Object.assign(bronze, { state: 'coming', pictures: [p.bronze] }); Object.assign(brass, { state: 'coming', pictures: [p.brass] }); h.going.set(3, 0, 0)
  h.hasten(); assert.deepEqual(p, { bronze: { urgent: true, ahead: true }, brass: { urgent: true, ahead: false } }, 'both on their way')
  bronze.state = 'here'; h.hasten(); assert.deepEqual(p.brass, { urgent: true, ahead: false }, 'the first is here, the visitor still before its door')
  m.camera.position.x = 10; h.hasten(); assert.deepEqual(p.brass, { urgent: true, ahead: true }, 'in the first: now the next is the one ahead'); h.going.set(0, 0, 0); h.hasten(); assert.deepEqual(p.brass, { urgent: false, ahead: false }, 'standing')
})
test('seven rooms out of sight, the museum once over its limit: seen on a graphics card, they went and came one after the other, sixty in a minute, for as long as one stood there', (c) => {
  for (const own of [2010, 2040]) {
    const m = museum(c, own, ['silver', 'bidri', 'bronze', 'brass', 'hold-out', 'hold-east', 'hold-west'].map((id, i) => [id, 24 + i, 100] as const), 2900); for (const s of m.l) s.state = 'here'
    m.l[0].size += 300 * MB; m.stand(3); m.l[0].size -= 300 * MB; m.stand(120); assert.deepEqual(m.begun, [], `${own} MB of its own`); assert.equal(m.thrown.length, 1)
  }
})

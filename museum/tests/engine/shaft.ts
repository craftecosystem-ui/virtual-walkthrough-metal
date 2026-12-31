import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { coverOf } from '../../src/metal/engine/cover'
import { ceilingOf, topOf } from '../../src/metal/engine/pit'
import { HALL, hallGates, Held, sillGates, STOREY, storeyGates } from '../../src/metal/engine/held'
import { acrossAir, farOf, House } from '../../src/metal/engine/house'
import { Plain, theRough } from '../../src/metal/engine/plain'
import { look } from '../../src/metal/engine/sight'
import { set } from '../../src/metal/engine/state'
import { bedGoes, wallless } from '../../src/metal/engine/until'
import { Patience } from '../../src/metal/engine/without'
import { LAYOUT, PLAN, THE_GONG, zoneIn, ZONES, SEES, SIGHT, type ZoneId } from '../../src/metal/world/plan'
import type { Seen } from '../../src/metal/world/sight'

/* The storeys as high as each reaches, each with its light far form beside it, and the rooms one arrives in. */
const HIGH: Record<string, [number, number]> = { mouth: [-10.63, 7.89], house: [7.89, 15.09], market: [14.78, 20.49], field: [20.18, 29.49], voice: [29.18, 40.29], body: [39.78, 45.84], sky: [45.69, 55.44], lamp: [54.69, 64.8] }
interface Part { id: string; state: string; gave?: boolean; far?: Part; seen: number; places: { root: THREE.Object3D }[] }
interface Inside { there(z: ZoneId, s: Seen | null, all?: boolean, tube?: boolean): boolean; awaits(z: ZoneId, s: Seen | null, all?: boolean, tube?: boolean): string[]; share(z: ZoneId, s: Seen | null, all?: boolean, tube?: boolean): number; stream(z: readonly ZoneId[], s: Seen | null): void; seen(s: Part, p: object, z: readonly ZoneId[], q: Seen | null): boolean; stands(s: Part, p: object, on: boolean): void; makeRoom(held: number, now: number): void }
const part = (id: string, zone: string, covers: string[], y: [number, number], state = 'away', far?: Part): Part => ({ id, far, state, seen: 0, info: { glb: `/rooms/${id}.glb`, covers }, freed: 0, lost: -1e9, got: 0, pictures: [], box: new THREE.Box3(new THREE.Vector3(-11, y[0], -11), new THREE.Vector3(11, y[1], 11)), places: [{ zones: new Set([zone]), covers: far ? [] : covers, root: new THREE.Group(), light: { uFrame: { value: new THREE.Matrix4() } } }] }) as unknown as Part
const museum = () => {
  const plain = new Plain(new THREE.Scene(), { uExpo: { value: 1 } }, theRough()), e = { hidden: true, unseen: true, tier: 'low', plain, camera: new THREE.PerspectiveCamera(60), post: { fade: 0 } }, l: Part[] = [part('lamp-halls', 'lamps', ['lamp-hall-south', 'lamp-hall-north'], [56, 60]), part('round', 'round', ['round'], [0, 9]), part('gong', 'gong', ['gong'], [-1, 4])]
  for (const [k, y] of Object.entries(HIGH)) { const s = part(`shaft-${k}`, 'gong', ['shaft'], y); l.push(s, part(`shaft-${k}-far`, 'gong', ['shaft'], y, 'away', s)) }
  const h = Object.assign(Object.create(House.prototype), { doors: { asks: '', before: () => null, bell: () => true, shut: () => false } }) as Inside, begun: string[] = [], held = new Set<string>(), by = (id: string) => l.find((q) => q.id === id)!
  Object.assign(h, { raw: new Set(), going: new THREE.Vector3(), suites: l, e, awaited: new Map(), calls: 0, pictures: { stream: () => {}, trim: () => {}, weight: 0 }, next: { want: () => {} }, clear: (s: Part) => { s.state = 'away' }, bring: (s: Part) => { begun.push(s.id); s.state = 'coming' } })
  for (const [k, v] of [['held', 0], ['most', 1e9], ['outdoors', false], ['small', false]] as const) Object.defineProperty(h, k, { value: v, configurable: true }); Object.defineProperty(h, 'count', { get: () => l.filter((s) => s.state === 'coming').length })
  const come = () => { const s = l.find((q) => q.state === 'coming' && !held.has(q.id)); if (s) { s.state = 'here'; h.stands(s, s.places[0], true) } }, run = (z: ZoneId, s: Seen, n = 600) => { for (let i = 0; i < n; i++) { h.stream(SEES[z], s); if (i % 20 === 19) come() } }
  return { h, e, l, by, begun, held, plain, run }
}
/** What one sees where a jump to a zone sets one down, the gong lying at a stop. */
const arrive = (z: ZoneId, stop = 'mouth') => { THE_GONG.set(stop); const { arrive: [x, q], floor } = ZONES.find((r) => r.id === z)!, eye = new THREE.Vector3(x, floor + 1.62, q); set({ zone: z }); return { eye, sight: SIGHT.look(eye)! } }

test('a jump into the Lamp: its gate is closed, so the cover waits for the hall alone; the storeys in sight and the gong come behind the closed gate, in their light forms, and only then it opens', (c) => {
  c.after(() => THE_GONG.set('mouth'));
  const { h, e, by, begun, held, run } = museum(), { eye, sight } = arrive('lamps'); e.camera.position.copy(eye); for (const k of Object.keys(HIGH)) held.add(`shaft-${k}`) // the storeys themselves are held back
  assert.deepEqual(h.awaits('lamps', sight, false, true), ['lamp-halls']); run('lamps', sight, 20); assert.deepEqual(begun, ['lamp-halls'], 'nothing behind the closed gate begins under the cover'); assert.equal(h.there('lamps', sight, false, true), true)
  THE_GONG.set('lamp'); const lies = SIGHT.look(eye)!, doors = new Held(), inner = Object.assign(h, { doors }) as unknown as { opens(id: string): boolean; holdDoors(t: number, l: () => boolean): void }; let t = 0; const step = () => inner.holdDoors((t += 100), () => false); step(); assert.equal(h.there('lamps', lies, false, true), true, 'nor for the gong, which lies at this storey'); assert.ok(doors.shut('shaft-lamp') && !inner.opens('shaft-lamp'))
  for (const id of ['shaft-lamp-far', 'gong', 'shaft-sky-far'] /* from the sill one looks down on the storey below as well */) { assert.ok(!inner.opens('shaft-lamp'), `it opens without ${id}`); by(id).state = 'here'; step() } assert.ok(inner.opens('shaft-lamp') && !doors.shut('shaft-lamp'), 'it never opens'); by('gong').state = 'away'; step(); assert.ok(inner.opens('shaft-lamp'), 'an open one closes no more'); by('shaft-sky-far').state = 'away'; assert.deepEqual(h.awaits('lamps', lies, false, true).sort(), ['gong', 'shaft-sky-far'], 'through an open gate a cover waits for all that one sees')
  assert.ok(h.seen(by('shaft-lamp-far'), by('shaft-lamp-far').places[0], SEES.lamps, sight), 'it is what one sees')
})
test('through every gate, on every storey and wherever the gong lies, one walks from the hall onto the gong without a dark picture, from a cold start', (c) => {
  c.after(() => THE_GONG.set('mouth')); let walks = 0
  for (const g of storeyGates(LAYOUT.doors)) for (const stop of [g.to.slice(6), 'mouth', 'lamp']) {
    const { h, e, l, by } = museum(), hall = g.way!.from, zone = LAYOUT.rooms.find((r) => r.id === hall)!.zone as ZoneId, side = Math.sign(g.at[1]), eye = (r: number) => new THREE.Vector3(0, g.floor + 1.62, side * r), at = (r: number) => { const p = eye(r), z = zoneIn(p.x, p.y - 0.62, p.z) as ZoneId; e.camera.position.copy(p); set({ zone: z }); return [z, look(p)] as const }
    THE_GONG.set(stop); Object.assign(e, { hidden: false, unseen: false }); e.post.fade = 1; if (!l.some((s) => s.places[0] && (s as unknown as { info: { covers: string[] } }).info.covers.includes(hall))) l.push(part(`${zone}-halls`, zone, [hall], [g.floor, g.floor + 4])); const own = l.find((s) => (s as unknown as { info: { covers: string[] } }).info.covers.includes(hall))!; own.state = 'here'
    const doors = new Held(), inner = Object.assign(h, { doors }) as unknown as { opens(id: string): boolean; keepsShut(id: string): Part[]; holdDoors(t: number, l: () => boolean): void; way: null }; inner.way = null; let t = 0; const step = () => inner.holdDoors((t += 100), () => false); at(17.6); step(); assert.ok(doors.shut(g.to), `${hall}: closed at first`)
    for (let n = 0; !inner.opens(g.to); n++) { assert.ok(n < 12, `${hall}, the gong at ${stop}: it never opens`); const next = inner.keepsShut(g.to).find((s) => s.state !== 'here'); assert.ok(next, `${hall}, the gong at ${stop}: closed, and nothing is said to be waited for`); next.state = 'here'; step() }
    for (let r = 17.6; r > -10.4; r -= 0.4) { const [z, sight] = at(r); if (z !== 'gong') continue; assert.deepEqual(h.awaits(z, sight), [], `${hall}, the gong at ${stop}, ${r.toFixed(1)} m from the middle`); assert.equal(by('gong').state === 'here' || stop !== g.to.slice(6), true) } walks++
  }
  assert.equal(walks, 14 * 3)
})
test('the Round and the Fire lie open towards the gong: the feet are held before the step onto it until all is here that one sees from it, with the words, and never whoever comes back or finds the gong gone', (c) => {
  c.after(() => THE_GONG.set('mouth')); const gates = sillGates(LAYOUT.doors); assert.deepEqual(gates.map((g) => g.to).sort(), ['sill fire', 'sill fire', 'sill mouth', 'sill mouth'])
  for (const g of gates) {
    const id = g.to.slice(5), { h, e, l, by } = museum(), zone = (id === 'fire' ? 'fire' : 'round') as ZoneId, side = Math.sign(g.at[1]); THE_GONG.set(id); if (id === 'fire') l.push(part('fire', zone, ['fire-hall-north', 'fire-hall-south', 'fire-east', 'fire-west'], [-9, -1]))
    const at = (r: number) => { const p = new THREE.Vector3(0, g.floor + 1.62, side * r), z = zoneIn(0, g.floor + 1, side * r) as ZoneId; e.camera.position.copy(p); set({ zone: z }); return [z, look(p)] as const }, feet = (r: number) => ({ x: 0, y: g.floor, z: side * r })
    Object.assign(e, { hidden: false, unseen: false, post: { shut: 1, fade: 1 } }); by(id === 'fire' ? 'fire' : 'round').state = 'here'; set({ phase: 'walk' })
    const doors = new Held(), inner = Object.assign(h, { doors, stall: null, way: null }) as unknown as { gateWaits: number | null; gateTo: string; keepsShut(id: string): Part[]; holdDoors(t: number, l: () => boolean): void }; doors.on = true; let t = 0; const step = () => inner.holdDoors((t += 100), () => false)
    const [, before] = at(Math.abs(g.at[1]) + 0.3); step(); assert.ok(doors.shut(g.to), g.to); assert.ok(doors.shove(feet(Math.abs(g.at[1])), 0.3, 1.7, 0.3), 'the feet are held'); assert.equal(doors.shove(feet(9.6), 0.3, 1.7, 0.3), null, 'whoever stands on the gong is free'); assert.equal(typeof inner.gateWaits, 'number', 'there are words'); assert.equal(inner.gateTo, 'gong'); assert.deepEqual(h.awaits(zone, before), [], 'and light')
    for (let n = 0; doors.shut(g.to); n++) { assert.ok(n < 14, `${g.to}: it never frees the feet`); const next = inner.keepsShut(g.to)[0]; assert.ok(next, `${g.to}: held for nothing`); next.state = 'here'; step() }
    assert.equal(doors.shove(feet(Math.abs(g.at[1])), 0.3, 1.7, 0.3), null, 'free at once'); at(12); assert.equal(inner.gateWaits, null); for (let r = 13; r > -10.4; r -= 0.4) { const [z, sight] = at(r); if (z === 'gong') assert.deepEqual(h.awaits(z, sight), [], `${g.to}, ${r.toFixed(1)} m from the middle`) }
    at(12); for (const s of l) if (/^shaft/.test(s.id)) s.state = 'away'; THE_GONG.set('lamp'); step(); assert.ok(!doors.shut(g.to), 'where the gong does not lie there is no step onto it')
  }
})
test('on foot from the door of the Fire to its gong while only the lowest storey of the shaft has not come: the whole way is free and light, the feet stop before the gong until that storey is here in one of its forms, and then go on without a dark picture', (c) => {
  c.after(() => THE_GONG.set('mouth')); const gates = sillGates(LAYOUT.doors).filter((g) => g.to === 'sill fire'); assert.equal(gates.length, 2)
  for (const g of gates) for (const form of ['shaft-mouth-far', 'shaft-mouth']) {
    const { h, e, l, by } = museum(), side = Math.sign(g.at[1]), hold = Math.abs(g.at[1]), feet = (r: number) => ({ x: 0, y: g.floor, z: side * r }), name = `${side < 0 ? 'north' : 'south'}, ${form}`; THE_GONG.set('fire'); l.push(part('fire', 'fire', ['fire-hall-north', 'fire-hall-south', 'fire-east', 'fire-west'], [-9, -1]))
    for (const s of l) s.state = /^shaft-mouth/.test(s.id) ? 'away' : 'here'; Object.assign(e, { hidden: false, unseen: false, post: { shut: 1, fade: 1 } }); set({ phase: 'walk' })
    const doors = new Held(), inner = Object.assign(h, { doors, stall: null, way: null }) as unknown as { gateWaits: number | null; keepsShut(id: string): Part[]; holdDoors(t: number, l: () => boolean): void }; doors.on = true; let t = 0
    const at = (r: number) => { const p = new THREE.Vector3(0, g.floor + 1.62, side * r), z = zoneIn(0, g.floor + 1, side * r) as ZoneId; e.camera.position.copy(p); set({ zone: z }); inner.holdDoors((t += 100), () => false); return [z, look(p)] as const }
    let r = 21, steps = 0; for (; r > hold + 1; r -= 0.2, steps++) { const [z, sight] = at(r); assert.equal(z, 'fire'); assert.equal(doors.shove(feet(r), 0.3, 1.7, 0.3), null, `${name}: free ${r.toFixed(1)} m from the middle`); assert.deepEqual(h.awaits(z, sight), [], `${name}: light ${r.toFixed(1)} m from the middle`) } assert.ok(steps > 20, `${steps}`)
    const [z, sight] = at(hold + 0.3); assert.ok(doors.shove(feet(hold), 0.3, 1.7, 0.3), `${name}: the feet are held`); assert.deepEqual(h.awaits(z, sight), [], `${name}: light where they are held`); assert.equal(typeof inner.gateWaits, 'number', 'and words'); assert.deepEqual(inner.keepsShut(g.to).map((s) => s.id), ['shaft-mouth-far'], 'its light form is enough and is waited for')
    by(form).state = 'here'; at(hold + 0.3); assert.ok(!doors.shut(g.to)); assert.equal(doors.shove(feet(hold), 0.3, 1.7, 0.3), null, `${name}: free at once`); for (let q = hold + 0.3; q > -10.4; q -= 0.2) { const [z, sight] = at(q); if (z === 'gong') assert.deepEqual(h.awaits(z, sight), [], `${name}: ${q.toFixed(1)} m from the middle`) }
  }
})
test('from the Fire nobody waits for the storeys over its closed ceiling, only for the Fire and the piece of the shaft that reaches down into it, wherever the gong lies', (c) => {
  c.after(() => THE_GONG.set('mouth')); SIGHT.pit(['fire-hall-north', 'fire-hall-south', 'fire-east', 'fire-west'], -1, ['round']); const order = ['mouth', 'house', 'market', 'field', 'voice', 'body', 'sky', 'lamp']
  for (const z of ['ironworks', 'fire'] as const) for (const stop of ['mouth', 'house', 'field', 'fire']) {
    const { h, e, l } = museum(), { eye, sight } = arrive(z, stop); e.camera.position.copy(eye); l.push(part('fire', z, ['fire-hall-north', 'fire-hall-south', 'fire-east', 'fire-west'], [-9, -1])); const hidden = order.slice(1).map((k) => `shaft-${k}`)
    const waits = [...h.awaits(z, sight, false, true), ...h.awaits(z, sight, true, true), ...(h as unknown as { missing(eye: object): Part[] }).missing(eye).map((s) => s.id)]; for (const k of hidden) assert.ok(!waits.includes(k) && !waits.includes(`${k}-far`), `${z}, the gong at ${stop}: ${k}`)
    assert.ok(waits.includes('shaft-mouth-far') && waits.includes('fire'), `${z}, the gong at ${stop}: ${waits}`); assert.ok(topOf({ r: Math.hypot(eye.x, eye.z), y: eye.y }, true, false), `${z}: the ceiling closes what is not waited for`)
  }
})
test('whatever is loaded is what the cover waits for: from every place one can jump to it lifts, whatever stop the gong is at', () => {
  for (const { id } of ZONES) for (const stop of ['mouth', 'lamp']) { if (id === 'gong') continue; const { h, e, l, held, run } = museum(), { eye, sight } = arrive(id, stop); e.camera.position.copy(eye); for (const s of l) if (s.far) held.add(s.far.id); run(id, sight); assert.deepEqual(h.awaits(id, sight, false, true).filter((q) => q.startsWith('shaft')), [], `${id}, the gong at ${stop}`) }
})
test('one clock and one limit: a stand-in that never comes holds the cover no longer than anything else, one that failed not at all', async (c) => {
  globalThis.requestAnimationFrame ??= (() => 0) as never; const { Engine } = await import('../../src/metal/engine/engine'); let t = 0; c.mock.method(performance, 'now', () => t); c.mock.method(console, 'warn', () => {})
  const { h, by } = museum(), { eye, sight } = arrive('lamps'); by('lamp-halls').state = by('shaft-lamp-far').state = 'here' /* its gate stands open */; const e = Object.create(Engine.prototype) as { coverEnded(ms: number): boolean; readonly fitToSee: boolean }
  Object.assign(e, { film: { playing: false }, flight: null, visitor: { pos: { x: eye.x, y: eye.y - 1.62, z: eye.z } }, cover: new Patience(), lifted: false, sight, sees: () => ['lamps'], house: h, works: { lacks: () => false, get settled() { return Math.floor(Math.min(t, 180000) / 3000) } }, stands: () => true })
  assert.equal(e.fitToSee, false, 'the engine asks for the shaft as well'); while (coverOf(e.fitToSee, t, e.coverEnded(t)).stays) { t += 1000; assert.ok(t < 300000, 'for ever') } assert.equal(t, 211000)
  for (const k of ['sky', 'lamp']) by(`shaft-${k}-far`).gave = true; assert.equal(e.fitToSee, true)
})
test('whoever walks or rides is never put into the dark for a storey, and on the gong the cover waits for the storeys themselves as before', () => {
  const { h, by, l } = museum(), lamps = arrive('lamps').sight; by('lamp-halls').state = 'here'; assert.equal(h.there('lamps', lamps), true)
  const gong = arrive('gong').sight; for (const s of l) if (!s.far) s.state = 'here'; assert.equal(h.there('gong', gong, true, true), true, 'no far form is waited for'); by('shaft-house').state = 'coming'; assert.deepEqual(h.awaits('gong', gong, true, true), ['shaft-house'], 'nor is it enough there')
  Object.assign(by('shaft-house'), { state: 'away', gave: true }); assert.deepEqual(h.awaits('gong', gong, true, true), ['shaft-house-far'], 'only for a storey that will not come')
})
test('under the cover on the gong no far form begins, and all of them come once it has lifted', () => {
  const { e, l, begun, run } = museum(), { eye, sight } = arrive('gong'); e.camera.position.copy(eye); run('gong', sight); assert.ok(begun.length > 3); assert.deepEqual(begun.filter((id) => id.endsWith('-far')), [])
  e.hidden = false; run('gong', sight, 1500); assert.ok(l.filter((s) => s.far).every((s) => s.state === 'here'))
})
test('whoever is set down on the gong gets the storey round about first, at every stop', () => {
  for (const { id, y } of THE_GONG.stops) { if (!HIGH[id]) continue; const { e, begun, run } = museum(); THE_GONG.set(id); const eye = new THREE.Vector3(4.6, y + 1.62, 7.6); set({ zone: 'gong' }); e.camera.position.copy(eye); run('gong', SIGHT.look(eye)!); assert.equal(begun[0], `shaft-${id}`, `${id}: ${begun}`) }
  THE_GONG.set('mouth')
})
test('a storey thrown out while its gate is in sight: its far form stands there in the same picture, never both and never neither, and nothing plain', () => {
  const { h, e, l, by, plain } = museum(), { eye, sight } = arrive('lamps'); e.hidden = false; e.camera.position.copy(eye); const now = performance.now(), own = by('shaft-lamp'), far = by('shaft-lamp-far'), shown = (s: Part) => s.state === 'here' && h.seen(s, s.places[0], SEES.lamps, sight), leaf = (y: number) => (plain as unknown as { tube: { holds(y: number): boolean } }).tube.holds(y)
  for (const s of l) { if (s.far) continue; s.state = 'here'; s.seen = now; h.stands(s, s.places[0], true) }
  own.seen = now - 60000; h.makeRoom(1e9, now); assert.equal(own.state, 'here', 'it does not go before its far form is here'); assert.ok(shown(own))
  far.state = 'here'; h.stands(far, far.places[0], true); far.seen = now; assert.ok(shown(own) && !shown(far), 'the storey itself comes first')
  e.camera.position.set(0, -200, 0); own.seen = now - 60000; h.makeRoom(1e9, now); e.camera.position.copy(eye); assert.equal(own.state, 'away'); assert.ok(shown(far) && !shown(own)); assert.ok(leaf(56.5), 'its height stays free of plain walls and plain leaves')
  own.state = 'coming'; assert.ok(shown(far)); own.state = 'here'; h.stands(own, own.places[0], true); assert.ok(shown(own) && !shown(far))
  h.stands(own, own.places[0], false); own.state = 'away'; h.stands(far, far.places[0], false); far.state = 'away'; assert.ok(!leaf(56.5)); plain.dim(true); const m = (plain as unknown as { gates: { mesh: THREE.Mesh; id: string | null }[] }).gates.filter((g) => g.id === 'lamp'); assert.equal(m.length, 2); assert.ok(m.every((g) => (g.mesh.material as THREE.RawShaderMaterial).uniforms.uNight.value === 1), 'if both are missing the gate is closed and dark, no sky behind it')
})
test('the far form is the same place: its light, its lamps and its gates, and one shape instead of three', () => {
  const o = { covers: ['shaft'], glb: 'a', distant: 'b', far: 'c', from: { distant: 1.2 }, light: 'l', skins: { x: 'x' }, captures: [], beams: [], flames: { file: 'f', count: 1 }, moves: { 'leaf-north': 'gate:field' }, named: 'n', apart: true } as unknown as Parameters<typeof farOf>[0], f = farOf(o)
  assert.deepEqual([f.glb, f.distant, f.far, f.from, f.named, f.apart], ['c', undefined, undefined, undefined, undefined, undefined]); for (const k of ['light', 'skins', 'captures', 'beams', 'flames', 'moves', 'covers'] as const) assert.equal(f[k], o[k], k)
})
test('who strikes the gong right after a start waits once, before it leaves: every storey on the way is fetched first, two or three side by side, and it does not go dark on the ride', () => {
  for (const [from, to, on] of [['lamp', 'fire', ['mouth', 'house', 'market', 'field', 'voice', 'body', 'sky', 'lamp']], ['mouth', 'market', ['mouth', 'house', 'market', 'field']], ['sky', 'body', ['body', 'sky']]] as const) {
    const { h, e, by, l, begun, run } = museum(), g = THE_GONG, q = h as unknown as { way: [number, number] | null; wayThere: boolean }, rider = { aboard: true, between: false }; g.set(from); set({ zone: 'gong' }); e.hidden = e.unseen = false; e.post.fade = 1; by('gong').state = 'here'
    const here = () => SIGHT.look({ x: 0, y: g.y + 1.62, z: 7.6 })!, step = () => { e.camera.position.set(0, g.y + 1.62, 7.6); q.way = g.way; g.step(0.1, { ...rider, holds: !!q.way && !q.wayThere }) }; for (const s of l) if (!s.far && h.seen(s, s.places[0], SEES.gong, here())) s.state = 'here'
    assert.equal(g.way, null); assert.ok(g.send(to)); let n = 0, side = 0; for (step(); g.waits && n < 2000; n++, step()) { assert.ok(g.isOpen(from), 'it stands with open gates'); run('gong', here(), 1); side = Math.max(side, l.filter((s) => s.state === 'coming').length); if (n % 20 === 19) { const s = l.find((k) => k.state === 'coming'); if (s) { s.state = 'here'; h.stands(s, s.places[0], true) } } }
    assert.ok(n < 2000, `${from} to ${to}: it never leaves`); for (const k of on) assert.equal(by(`shaft-${k}`).state, 'here', `${from} to ${to}: ${k}`); if (from === 'lamp') { assert.ok(n > 20); assert.ok(side >= 2); assert.ok(begun.slice(0, 5).every((id) => /^shaft-[a-z]+$/.test(id)), begun.join(' ')) }
    let rode = 0; for (let i = 0; i < 4000 && !g.isOpen(to); i++) { step(); if (g.state === 'moving') rode++; assert.ok(h.there('gong', here()), `${from} to ${to}: dark at ${g.y}`) } assert.ok(rode > 30 && g.isOpen(to)); step(); assert.equal(q.way, null)
  }
})
test('a storey that will not come holds no ride, and what the way needs is not thrown out before it', () => {
  const { h, by } = museum(), q = h as unknown as { way: [number, number] | null; wayThere: boolean }; q.way = [-9, 20]; for (const k of ['mouth', 'house', 'market']) by(`shaft-${k}`).state = 'here'; by('round').state = 'here'; by('shaft-field').state = 'away'; assert.equal(q.wayThere, false); by('shaft-field').gave = true; assert.equal(q.wayThere, true)
  by('shaft-mouth').seen = 0; h.stream(SEES.gong, arrive('gong').sight); assert.ok(by('shaft-mouth').seen > 0)
})

/* On the plate, wherever it is just now, with every storey of the shaft here and the rooms behind the open ones not. */
const riding = () => {
  const m = museum(), fire = part('fire', 'fire', ['fire-hall-north', 'fire-hall-south', 'fire-east', 'fire-west'], [-9, -1]); Object.assign((fire as unknown as { info: object }).info, { pit: -1 }); m.l.push(fire); for (const s of m.l) if (s.id !== 'round' && s.id !== 'fire') s.state = 'here'
  const at = (y: number) => { THE_GONG.y = y; const eye = new THREE.Vector3(0, y + 1.62, 7.4); m.e.camera.position.copy(eye); set({ zone: 'gong' }); return SIGHT.look(eye)! }; return { ...m, fire, at }
}
test('who rides waits for the room behind a storey that has no wall, as for the storey itself, and only where the plate is at its height', (c) => {
  c.after(() => THE_GONG.set('mouth')); SIGHT.pit(['fire-hall-north', 'fire-hall-south', 'fire-east', 'fire-west'], -1, ['round']); const { h, by, fire, at } = riding(), waits = (y: number) => h.awaits('gong', at(y))
  for (const y of [56, 15.4, 8.6]) assert.deepEqual(waits(y), [], `at ${y} m its wall stands between`); assert.deepEqual(waits(6), ['round'], 'without the Round its works hang before the sky'); assert.equal(h.there('gong', at(6)), false); assert.ok(h.share('gong', at(6)) < 1)
  by('round').state = 'here'; for (const y of [6, 0, -2]) assert.deepEqual(waits(y), [], `at ${y} m nobody looks into the Fire yet`); assert.deepEqual(waits(-4), ['fire']); assert.deepEqual(waits(-9), ['fire']); fire.state = 'coming'; assert.equal(h.there('gong', at(-9)), false); fire.state = 'here'; assert.equal(h.there('gong', at(-9)), true)
  fire.state = 'away'; const { sight } = arrive('lamps'); assert.deepEqual(h.awaits('lamps', sight), [], 'elsewhere nothing changes')
})
test('a hall that never comes holds the rider no longer than anything else, and then no embers lie over the plate', (c) => {
  c.after(() => THE_GONG.set('mouth')); const { h, by, fire, at } = riding(), p = new Patience(); by('round').state = 'here'; const sight = at(-9); let t = 0; while (!p.ended(!h.there('gong', sight), 'gong', h.share('gong', sight), 0, t)) { t += 1000; assert.ok(t < 200000, 'for ever') } assert.equal(t, 31000)
  fire.gave = true; assert.equal(h.there('gong', sight), true, 'one that failed is not waited for'); assert.equal(bedGoes({ x: 0, y: -7.38, z: 7.4 }, false), true); assert.equal(bedGoes({ x: 0, y: 1.62, z: 7.4 }, false), false, 'above it nothing changes'); assert.equal(bedGoes({ x: 0, y: -7.38, z: 40 }, false), false, 'nor for who looks from outside')
})
test('only two storeys have no wall: the Round by its petals, and the Fire as high as its room tells', () => { const round = { covers: ['round'] }, fire = { covers: ['fire-hall-north'], pit: -1 }; assert.deepEqual([12, 9.9, 1.62, -0.5].map((y) => wallless(round, y)), [false, true, true, false]); assert.deepEqual([1.62, -0.9, -1.1, -7.38].map((y) => wallless(fire, y)), [false, false, true, true]); assert.equal(wallless({ covers: ['house-hall-north'] }, 10.2), false) })
test('on a ride the museum gives back while rooms load: what was passed goes, what the ride needs stays, nothing out of sight is fetched above the limit, and the count comes down under it', () => {
  const { h, e, l, begun } = museum(), g = THE_GONG, MB = 1048576, q = h as unknown as { way: [number, number] | null; goal: string | null; over: boolean; wayThere: boolean }; g.set('lamp'); set({ zone: 'gong' }); e.hidden = e.unseen = false; e.post.fade = 1
  const fire = part('fire', 'fire', ['fire-hall-north', 'fire-hall-south'], [-9, -1]); Object.assign((fire as unknown as { info: object }).info, { pit: -1 }); l.push(fire); for (const n of ['voice', 'body', 'sky', 'crown']) l.push(part(n, n, [`${n}-hall-south`], [58, 66], 'here'))
  const weight = () => l.reduce((n, s) => n + (s.state === 'here' ? (s.far ? 5 : 100) * MB : 0), 0); Object.defineProperty(h, 'held', { get: weight }); Object.defineProperty(h, 'most', { value: 1000 * MB }); for (const s of l) Object.assign(s, { solid: 0 })
  const now = performance.now(); for (const s of l) if (!s.far && s.id !== 'fire') { s.state = 'here'; s.seen = now - 7000 } else if (s.far) { s.state = 'here'; s.seen = now }
  l.push(Object.assign(part('elsewhere', 'house', ['house-hall-south'], [9, 14], 'coming'), { solid: 0 })); assert.ok(weight() > 1000 * MB); const sight = (y: number) => SIGHT.look({ x: 0, y: y + 1.62, z: 7.6 })!, low = () => { e.camera.position.set(0, 1.62 + 8.6, 7.6); q.way = [-9, 8.6]; q.goal = 'fire' }
  low(); for (let i = 0; i < 400; i++) h.stream(SEES.gong, sight(8.6)); assert.ok(weight() < 1000 * MB, `${weight() / MB}`); const here = (id: string) => l.find((s) => s.id === id)!.state; for (const id of ['round', 'shaft-mouth', 'shaft-house']) assert.equal(here(id), 'here', id); assert.notEqual(here('shaft-lamp'), 'here'); assert.ok(begun.includes('fire') || weight() > 850 * MB)
})
test('no room the gong will pass or stop at goes from the choice of the goal to the arrival, however full it is', () => {
  const { h, e, l } = museum(), q = h as unknown as { way: [number, number] | null; goal: string | null }; set({ zone: 'gong' }); e.hidden = e.unseen = false; e.post.fade = 1; const fire = part('fire', 'fire', ['fire-hall-north'], [-9, -1], 'here'), field = part('field', 'field', ['field-hall-south'], [20, 28], 'here'); Object.assign((fire as unknown as { info: object }).info, { pit: -1 }); l.push(fire, field)
  Object.defineProperty(h, 'held', { value: 9e9 }); Object.defineProperty(h, 'most', { value: 1e9 }); const old = performance.now() - 90000; for (const s of l) Object.assign(s, { state: 'here', seen: old, solid: 0 }); const at = (y: number) => { THE_GONG.set('mouth'); e.camera.position.set(0, y + 1.62, 7.6); return SIGHT.look({ x: 0, y: y + 1.62, z: 7.6 })! }
  for (const [y, way, goal, keep] of [[56, [-9, 56], 'fire', ['fire', 'round', 'shaft-mouth', 'shaft-house', 'shaft-market', 'shaft-field', 'shaft-voice', 'shaft-body', 'shaft-sky', 'shaft-lamp']], [20, [-9, 20], 'fire', ['fire', 'round', 'shaft-mouth', 'shaft-house', 'shaft-market']], [0, [0, 20.8], 'field', ['field', 'round', 'shaft-mouth', 'shaft-house', 'shaft-market', 'shaft-field']]] as const) {
    for (const s of l) Object.assign(s, { state: 'here', seen: old }); q.way = [...way]; q.goal = goal; for (let i = 0; i < 60; i++) { h.stream(SEES.gong, at(y)); for (const s of l) if (s.state === 'here' && !keep.includes(s.id as never)) s.seen = old } for (const id of keep) assert.equal(l.find((s) => s.id === id)!.state, 'here', `${id}, at ${y} m bound for ${goal}`)
  }
  q.way = null; q.goal = null; for (const s of l) Object.assign(s, { state: 'here', seen: old }); for (let i = 0; i < 60; i++) h.stream(SEES.gong, at(56)); assert.notEqual(fire.state, 'here', 'without an order it may go')
})
test('the hall at the goal and the rooms the shaft is open to are asked for as soon as the visitor has chosen, and the gong waits for the open ones', () => {
  const { h, e, l, by, begun } = museum(), q = h as unknown as { way: [number, number] | null; goal: string | null; wayThere: boolean }; THE_GONG.set('lamp'); set({ zone: 'gong' }); e.hidden = e.unseen = false; e.post.fade = 1; e.camera.position.set(0, 57.62, 7.6)
  const fire = part('fire', 'fire', ['fire-hall-north'], [-9, -1]), field = part('field', 'field', ['field-hall-south'], [20, 28]); Object.assign((fire as unknown as { info: object }).info, { pit: -1 }); l.push(fire, field); for (const s of l) if (!['round', 'fire', 'field'].includes(s.id)) s.state = 'here'; const s = SIGHT.look({ x: 0, y: 57.62, z: 7.6 })!
  h.stream(SEES.gong, s); assert.ok(!begun.includes('fire'), 'before the order nobody needs it so early'); by('round').state = 'away'; begun.length = 0; for (const x of l) if (x.state === 'coming') x.state = 'away'
  q.way = [20.8, 56]; q.goal = 'field'; assert.equal(q.wayThere, true, 'no wait for the hall at the goal'); h.stream(SEES.gong, s); assert.equal(begun[0], 'field'); for (const x of l) if (x.state === 'coming') x.state = 'here'; begun.length = 0
  q.way = [-9, 56]; q.goal = 'fire'; assert.equal(q.wayThere, false); for (let i = 0; i < 3; i++) { h.stream(SEES.gong, s); for (const x of l) if (x.state === 'coming') x.state = 'here' } assert.deepEqual([...begun].sort(), ['fire', 'round']); assert.equal(q.wayThere, true)
})
/** The gates of the halls round the shaft over the ground floor, north and south. */
/* the Fire has none: the way onto the gong is a gap in its railing */ const GATES = storeyGates(LAYOUT.doors), roomOf = (g: (typeof GATES)[number]) => LAYOUT.rooms.find((r) => r.id === g.way!.from)!, before = (g: (typeof GATES)[number], back: number) => new THREE.Vector3(g.at[0] - g.out[0] * back, g.floor + 1.62, g.at[1] - g.out[1] * back)
test('whoever comes up to a gate gets the storey behind it first, in its light form, beside all that is on its way: before far bells and storeys far below, at every gate, and already from the stairs', () => {
  assert.equal(GATES.length, 14); const walk = (zone: ZoneId, eye: THREE.Vector3) => { const m = museum(); set({ zone }); m.e.camera.position.copy(eye); Object.assign(m.e, { hidden: false, unseen: false, post: { shut: 1, fade: 1 } }); m.by('lamp-halls').state = 'here'; m.by('round').state = 'coming'; for (const id of ['silver', 'bidri', 'thread', 'iron']) { const s = part(id, id, [id], [-3, 3]); m.l.push(s, part(`${id}-far`, id, [id], [-3, 3], 'coming', s)) } return m }
  for (const g of GATES) for (const back of [4, 9]) {
    const eye = before(g, back), m = walk(roomOf(g).zone as ZoneId, eye), s = SIGHT.look(eye); for (let i = 0; i < 3; i++) m.h.stream(SEES[roomOf(g).zone as ZoneId], s); assert.equal(m.begun[0], `${g.to}-far`, `${g.way!.from}, ${back} m before its gate: ${m.begun}`)
    assert.deepEqual(m.h.awaits(roomOf(g).zone as ZoneId, s).filter((q) => q.startsWith('shaft')), [], 'the hall is not dark for it: its gate is closed')
  }
  { const eye = new THREE.Vector3(24.2, 52, 0), m = walk('treasury', eye), s = SIGHT.look(eye); for (let i = 0; i < 3; i++) m.h.stream(SEES.treasury, s); assert.deepEqual(m.begun.filter((id) => id.startsWith('shaft')), [], 'a bell in sight from the stairs goes before what is seen only at their top'); for (const q of m.l) if (q.state === 'coming') q.state = 'here'; m.begun.length = 0; for (let i = 0; i < 40; i++) m.h.stream(SEES.treasury, s); assert.ok(m.begun.slice(0, 2).includes('shaft-lamp-far') || m.begun[0] === 'shaft-sky-far', `on the way up to the Lamp: ${m.begun}`) }
})
test('a gate never opens before its storey stands, itself or in its light form: with that file held back it stays closed at every hall, for as long as it takes, and also when the file is given up', () => {
  const held = new Held(), late = new Set(GATES.map((g) => g.to)), step = (t: number) => held.step(t, (id) => late.has(id), () => false, () => 0, 0, false, (id) => STOREY.test(id)), h = Object.assign(Object.create(House.prototype), { doors: held }) as { opens(id: string): boolean; suites: Part[] }
  held.on = true; for (let t = 1000; t < 1200000; t += 5000) step(t) // twenty minutes
  for (const g of GATES) {
    const at = (k: number) => ({ x: g.at[0] + g.out[0] * k, y: g.floor, z: g.at[1] + g.out[1] * k }); assert.ok(held.shut(g.to), g.to); assert.ok(held.shove(at(0), 0.3, 1.7, 0.3), `${g.way!.from}: the feet are stopped`); assert.equal(held.asks, g.to); assert.equal(held.lets(at(-1), at(3)), false, 'no leap either')
    assert.equal(held.shove(at(0.6), 0.3, 1.7, 0.3), null, 'whoever stands behind it is not held'); assert.equal(held.storey(before(g, 3)), g.to, 'it is told what is waited for'); assert.equal(held.storey(before(g, 12)), null); assert.equal(held.before(before(g, 2)), null, 'it is no door of the Hold')
    const s = part(g.to, 'gong', ['shaft'], [g.floor, g.floor + 6]), f = part(`${g.to}-far`, 'gong', ['shaft'], [g.floor, g.floor + 6], 'away', s); h.suites = [s, f]; assert.equal(h.opens(g.to), false); f.gave = s.gave = true; assert.equal(h.opens(g.to), false, 'given up is not here: no open sky'); f.state = 'here'; assert.equal(h.opens(g.to), true); f.state = 'away'; s.state = 'here'; assert.equal(h.opens(g.to), true)
  }
  late.delete('shaft-lamp'); step(1300000); step(1310000); const g = GATES.find((q) => q.to === 'shaft-lamp')!; assert.ok(!held.shut('shaft-lamp')); assert.equal(held.shove({ x: g.at[0], y: g.floor, z: g.at[1] }, 0.3, 1.7, 0.3), null, 'the way is free once it is here'); assert.equal(held.storey(before(g, 3)), null)
  /* on another floor at the same place nobody is held */ assert.ok(held.lets({ x: 0, y: 56, z: 13 }, { x: 0, y: 56, z: 9 })); assert.ok(!held.lets({ x: 0, y: 15.4, z: 13 }, { x: 0, y: 15.4, z: 9 }))
})
/** A stop of the gong at another storey than that of this gate. */
const elsewhere = (g: (typeof GATES)[number]) => (g.to === 'shaft-lamp' ? 'house' : 'lamp')
test('a storey that did not come is asked for again and then opens its gate; meanwhile the stairs are free, and so is the way out of the shaft into every hall', () => {
  for (const g of GATES) {
    const zone = roomOf(g).zone as ZoneId, eye = before(g, 4), m = museum(), s = SIGHT.look(eye), far = m.by(`${g.to}-far`) as Part & { lost: number }; set({ zone }); m.e.camera.position.copy(eye); Object.assign(m.e, { hidden: false, unseen: false, post: { shut: 1, fade: 1 } }); m.by('lamp-halls').state = 'here'
    far.gave = true; far.lost = performance.now(); m.h.stream(SEES[zone], s); assert.ok(!m.begun.includes(far.id), 'not at once'); m.begun.length = 0; for (const q of m.l) if (q.state === 'coming') q.state = 'away'; far.lost = -1e9; m.h.stream(SEES[zone], s); assert.equal(m.begun[0], far.id, `${g.way!.from}: asked for again, before all else: ${m.begun}`)
    const held = new Held(), house = Object.assign(Object.create(House.prototype), { doors: held, suites: m.l, e: m.e }) as { opens(id: string): boolean; beyond(id: string): Part[] }; held.on = true; held.step(1000, (id) => STOREY.test(id), () => false, () => 0, 0, false, (id) => STOREY.test(id)); assert.equal(house.opens(g.to), false); far.state = 'here'; far.gave = false; for (const q of m.l) if (q !== far && /^shaft-.*-far$/.test(q.id)) q.state = 'here'
    /* where the gong lies the gate waits for it too, or it would open onto its pit; a gong at another storey keeps the gate closed only where one would see from the sill or from the shaft that it is missing */ THE_GONG.set(elsewhere(g)); assert.equal(m.by('gong').state === 'here', false); { const y = g.floor + 1.62, asks = [-10.6, -8, -4, 0, 4, 8, 10.6].some((z) => zoneIn(0, g.floor + 1, z) === 'gong' && !!SIGHT.look({ x: 0, y, z })?.rooms.has('gong')); assert.equal(house.opens(g.to), !asks, `${g.to}: a gong that lies elsewhere, ${asks}`) } THE_GONG.set(g.to.slice(6)); assert.equal(house.opens(g.to), false, `${g.to}: it opens onto the pit of the gong`); m.by('gong').state = 'here'; assert.equal(house.opens(g.to), true, 'and then it opens'); THE_GONG.set('lamp')
    /* every gate is closed: whoever is in the shaft walks out through his own, step by step, and no leap out is refused */ for (let k = 3; k > -2; k -= 0.01) { const out = held.shove({ x: g.at[0] + g.out[0] * k, y: g.floor, z: g.at[1] + g.out[1] * k }, 0.3, 1.7, 0.3); if (out) assert.ok(out.x * g.out[0] + out.z * g.out[1] < 0, `${g.way!.from}, ${k.toFixed(2)}: pushed back into the shaft`); if (k > 0.25) assert.equal(out, null) }
    const at = (k: number) => ({ x: g.at[0] + g.out[0] * k, y: g.floor, z: g.at[1] + g.out[1] * k }); assert.ok(held.lets(at(3), at(-2)), `${g.way!.from}: out of the shaft`)
  }
  const held = new Held(); held.on = true; held.step(1000, (id) => STOREY.test(id), () => false, () => 0, 0, false, (id) => STOREY.test(id)); let n = 0
  for (const r of LAYOUT.rooms) if (/-up-(?:east|west)$|-(?:east|west)$/.test(r.id) && !r.id.startsWith('hold')) for (const y of [8.6, 15.4, 20.8, 29.8, 40.4, 46.4, 56]) for (let a = 0; a < 360; a += 5) { const x = 24 * Math.sin((a * Math.PI) / 180), z = 24 * Math.cos((a * Math.PI) / 180); n++; assert.equal(held.shove({ x, y, z }, 0.3, 1.7, 0.3), null, 'nothing is closed on the stairs') }
  assert.ok(n > 1000)
})
test('a closed gate waits for the storey over its own as well, closes no open one for it, and the two seen above it come right after its own', () => {
  const stops = [...new Set(GATES.map((g) => g.to))]; for (const g of GATES) {
    const zone = roomOf(g).zone as ZoneId, eye = before(g, 4), m = museum(), s = SIGHT.look(eye), at = stops.indexOf(g.to), over = stops[at + 1], own = m.by(`${g.to}-far`); set({ zone }); m.e.camera.position.copy(eye); Object.assign(m.e, { hidden: false, unseen: false, post: { shut: 1, fade: 1 } }); m.by('lamp-halls').state = 'here'; THE_GONG.set(g.to.slice(6))
    const held = new Held(), h = Object.assign(m.h, { doors: held }) as unknown as { opens(id: string): boolean; holdDoors(t: number, lacks: (id: string) => boolean): void; keepsShut(id: string): Part[] }, step = (t: number) => h.holdDoors(t, () => false); step(1000); assert.ok(held.shut(g.to)); own.state = 'here'; step(2000)
    /* and what else one sees from the gong itself, the storeys below too */ const others: Part[] = [], rest = () => { for (const k of h.keepsShut(g.to)) { k.state = 'here'; others.push(k) } }
    if (!over) { assert.ok(held.shut(g.to) && !h.opens(g.to), `${g.to} opened without the gong`); m.by('gong').state = 'here'; step(4000); rest(); step(4100); assert.ok(!held.shut(g.to) && h.opens(g.to), g.to); continue } assert.ok(held.shut(g.to) && !h.opens(g.to), `${g.to} opened under a black hole`); const up = m.by(`${over}-far`); up.state = 'here'; step(3000); assert.ok(held.shut(g.to) && !h.opens(g.to), `${g.to} opened without the gong`); m.by('gong').state = 'here'; step(4000); rest(); step(4100); assert.ok(!held.shut(g.to) && h.opens(g.to), g.to); up.state = 'away'; step(9000); assert.ok(!held.shut(g.to) && h.opens(g.to), `${g.to} closed again`)
    own.state = 'away'; step(10000); own.state = 'here'; up.gave = true; step(11000); assert.ok(!held.shut(g.to), 'one that will not come holds nobody'); up.gave = false; THE_GONG.set('lamp'); for (const k of others) k.state = 'away'
    own.state = 'away'; m.begun.length = 0; for (let i = 0; i < 40; i++) { m.h.stream(SEES[zone], s); const q = m.l.find((r) => r.state === 'coming' && r.id.startsWith('shaft')); if (q) q.state = 'here' } assert.deepEqual(m.begun.filter((id) => /^shaft-.*-far$/.test(id)).slice(0, Math.min(3, stops.length - at)), stops.slice(at, at + 3).map((id) => `${id}-far`), `${g.to}: ${m.begun}`)
  }
})
test('once it is said before a closed gate, it stays through every new try until the visitor has walked away; what comes for other rooms puts it off by nothing, and what comes for the storey itself by two minutes at most', async () => {
  const { bytes, lastByte } = await import('../../src/metal/engine/again'), get = (async () => new Response(new Uint8Array(4))) as unknown as typeof fetch, g = GATES[0], zone = roomOf(g).zone as ZoneId, eye = before(g, 4), light = `${g.to}-far`
  const stand = () => { const m = museum(), held = new Held(); set({ zone }); m.e.camera.position.copy(eye); Object.assign(m.e, { hidden: false, unseen: false, post: { shut: 1, fade: 1 } }); const h = Object.assign(m.h, { doors: held, stall: null }) as unknown as { gateStalls(t: number, share: number | null): boolean; tryGate(t?: number): void; holdDoors(t: number, lacks: (id: string) => boolean): void }; h.holdDoors(1000, () => false); for (const s of m.l) Object.assign(s, { state: 'away', gave: false }); m.by(light).state = 'coming'; return { h, light: m.by(light), T: Math.floor(performance.now()) /* whole milliseconds: with fractions 120 s after it could be a hair more than 120 s */ } }
  { const { h, light, T } = stand(); assert.equal(h.gateStalls(T, 0.5), false); await bytes('/rooms/round/room.glb', { get }); assert.equal(h.gateStalls(T + 30500, 0.5), true, 'other rooms put nothing off')
    for (let i = 0; i < 80; i++) { Object.assign(light, { state: i % 2 ? 'coming' : 'away', gave: i % 3 === 0, lost: i > 40 ? Infinity : -1e9 }); if (i === 20) h.tryGate(T + 31000 + i * 5000); assert.equal(h.gateStalls(T + 31000 + i * 5000, i % 2 ? 0.5 + i / 400 : 0), true, `try ${i}`) }
    const end = T + 500000; h.gateStalls(end - 74000, 0.5); assert.equal(h.gateStalls(end - 73000, null), false, 'the gate is open'); assert.equal(h.gateStalls(end - 72000, 0.5), true, 'a moment without the gate in the picture is no leaving'); h.gateStalls(end - 71000, null); h.gateStalls(end - 60000, null); assert.equal(h.gateStalls(end, 0.5), false, 'whoever comes back waits anew') }
  { const { h, T } = stand(); for (let t = 0; t <= 120; t += 10) assert.equal(h.gateStalls(T + t * 1000, t / 200), false, `it comes in, ${t} s`); assert.equal(h.gateStalls(T + 121000, 0.61), true, 'two minutes are enough, though it still comes in') }
  { const { h, T } = stand(); assert.equal(h.gateStalls(T - 31000, 0), false); await bytes(`/rooms/${g.to}/far.glb`, { get }); assert.equal(h.gateStalls(lastByte(), 0), false, 'its own bytes count, before the first file is whole') }
})
test('before a gate that stays closed it is said after half a minute that its storey cannot be fetched, and the button asks at once for all that keeps the gate closed', async () => {
  const stops = [...new Set(GATES.map((g) => g.to))]; for (const g of GATES) for (const lies of [true, false]) {
    const zone = roomOf(g).zone as ZoneId, eye = before(g, 4), m = museum(), over = stops[stops.indexOf(g.to) + 1], held = new Held(), own = m.by(g.to), light = m.by(`${g.to}-far`); set({ zone }); m.e.camera.position.copy(eye); Object.assign(m.e, { hidden: false, unseen: false, post: { shut: 1, fade: 1 } }); THE_GONG.set(lies ? g.to.slice(6) : elsewhere(g))
    const h = Object.assign(m.h, { doors: held, stall: null }) as unknown as { gateStalls(t: number, share: number | null): boolean; tryGate(t?: number): void; holdDoors(t: number, lacks: (id: string) => boolean): void }; h.holdDoors(1000, () => false); assert.ok(held.shut(g.to)); for (const s of m.l) Object.assign(s, { state: 'away', gave: false }); m.begun.length = 0; const keeps = (h as unknown as { keepsShut(id: string): Part[] }).keepsShut(g.to).map((s) => s.id)
    assert.equal(h.gateStalls(1e6, 0), false); assert.equal(h.gateStalls(1e6 + 29000, 0), false, 'not before'); assert.equal(h.gateStalls(1e6 + 31000, 0), true, g.to); assert.equal(h.gateStalls(1e6 + 32000, 0.1), true, 'once said it stays')
    h.tryGate(1e6 + 64000); const asked = [light, own, ...(over ? [m.by(`${over}-far`), m.by(over)] : []), ...(lies ? [m.by('gong')] : []) /* only the gong that lies at this storey */].map((s) => s.id); assert.deepEqual([...m.begun].sort(), [...keeps].sort(), `${g.to}: ${m.begun}`); assert.deepEqual(asked.filter((id) => !keeps.includes(id)), [], g.to); assert.equal(m.begun[0], light.id, 'the light form first'); h.tryGate(1e6 + 64100); assert.equal(m.begun.length, new Set(m.begun).size, 'not twice while it is on its way'); assert.equal(h.gateStalls(1e6 + 65000, 0.1), true, 'the words stay when the button was pressed')
    for (const s of m.l) Object.assign(s, { state: 'away', lost: Infinity, gave: true }); m.begun.length = 0; assert.equal(h.gateStalls(1e6 + 66000, 0.1), true, 'given up'); assert.equal(m.begun.length, 0); h.gateStalls(1e6 + 125000, 0.1); assert.ok(m.begun.includes(light.id), 'what is gone for good is asked for again too, here')
    assert.equal(h.gateStalls(1e6 + 126000, null), false, 'the gate is open, or one has turned back'); h.gateStalls(1e6 + 130000, null); for (const s of m.l) Object.assign(s, { state: 'away', lost: -1e9, gave: false }); assert.equal(h.gateStalls(1e6 + 131000, 0), false, 'the half minute begins anew'); m.e.camera.position.set(0, eye.y, 0); assert.equal(h.gateStalls(1e6 + 170000, 0), false)
  } THE_GONG.set('lamp')
  const { readFileSync } = await import('node:fs'), ui = readFileSync('src/metal/ui/StoneApp.tsx', 'utf8'), card = ui.slice(ui.indexOf('function Bringing'), ui.indexOf('type Handle')); assert.match(card, /: fails \? t\(gate \? 'gate\.waits' : 'trouble\.load\.text'\) : slow \? t\('room\.share'/); assert.match(card, /fails = useStone\(\(s\) => s\.fails\) && stalled/); assert.match(card, /\{stalled && <button/); assert.match(card, /preventDefault\(\)[^}]*\} onClick=\{\(\) => current\(\)\?\.house\.tryGate\(\)\}/); assert.ok(!/autoFocus|\.focus\(|onKey|aria-modal/.test(card), 'it takes no keys and no focus'); assert.match(card, /s\.stalled && !!s\.behind/)
})
test('before a closed gate the first skins of what keeps it closed go before all else, the storey above its own too, and nothing finer begins meanwhile', () => {
  const stops = [...new Set(GATES.map((g) => g.to))]; for (const g of GATES) {
    const zone = roomOf(g).zone as ZoneId, eye = before(g, 4), m = museum(), over = stops[stops.indexOf(g.to) + 1], held = new Held(); set({ zone }); m.e.camera.position.copy(eye); Object.assign(m.e, { hidden: false, unseen: false, post: { shut: 1, fade: 1 } }); const h = Object.assign(m.h, { doors: held }) as unknown as { hasten(): void; holding(): Part[]; pictures: { only: string | null }; holdDoors(t: number, lacks: (id: string) => boolean): void }; h.holdDoors(1000, () => false); assert.ok(held.shut(g.to))
    for (const s of m.l) Object.assign(s, { state: 'here', pictures: [{ urgent: false, ahead: false }] }); const own = [m.by(g.to), m.by(`${g.to}-far`)], up = over ? [m.by(over), m.by(`${over}-far`)] : []; for (const s of [...own, ...up]) s.state = 'coming'; const ids = [own[1], ...(over ? [up[1]] : [])].map((s) => s.id).sort(); assert.deepEqual(h.holding().map((s) => s.id).sort(), ids, g.to)
    h.hasten(); for (const id of ids) assert.deepEqual((m.by(id) as unknown as { pictures: object[] }).pictures, [{ urgent: true, ahead: true }], `${g.to}: ${id}`); m.h.stream(SEES[zone], null); assert.equal(h.pictures.only, 'way', g.to); for (const s of [...own, ...up]) s.state = 'here'; assert.deepEqual(h.holding(), []); m.h.stream(SEES[zone], null); assert.ok(!h.pictures.only, `${g.to}: ${h.pictures.only}`)
  }
})
test('the shaft has a ceiling under the first storey that is not drawn yet, so that nobody looks up into the black', () => {
  const l = THE_GONG.stops, low = (id: string) => l.find((s) => s.id === id)!.y - 0.6, is = (floor: number, not: string[]) => ceilingOf(floor, l, (id) => !not.includes(id), low), y = (id: string) => l.find((s) => s.id === id)!.y
  assert.equal(is(y('market'), []), null); assert.equal(is(y('market'), ['voice', 'sky']), low('voice')); assert.equal(is(y('market'), ['house']), null, 'what is below has its floor'); assert.equal(is(y('market'), ['market']), null, 'the gate is closed'); assert.equal(is(y('fire'), ['house']), null); assert.equal(ceilingOf(y('sky'), l, (id) => id === 'sky', () => null), null, 'what does not exist is not missing')
})
/** The museum with a hall of its own on every storey that has gates, and its gates. */
const halls = () => {
  const m = museum(), held = new Held(), gates = hallGates(LAYOUT.doors), own = (id: string) => m.l.find((s) => !s.far && (s as unknown as { places: { covers: string[] }[] }).places[0].covers.includes(id))!; held.on = true
  for (const g of gates) if (!own(g.to)) m.l.push(part(g.to, LAYOUT.rooms.find((r) => r.id === g.to)!.zone, [g.to], [g.floor, g.floor + 4])); for (const s of m.l) if (/^shaft/.test(s.id)) s.state = 'here'
  const h = Object.assign(m.h, { doors: held, stall: null }) as unknown as { opens(id: string): boolean; holdDoors(t: number, lacks: (id: string) => boolean): void; gateWaits: number | null; gateTo: string; gateStalls(t: number, share: number | null): boolean; tryGate(t?: number): void; allFrom?: () => boolean }; set({ zone: 'gong' }); Object.assign(m.e, { hidden: false, unseen: false, post: { shut: 1, fade: 1 } }); return { ...m, h, held, gates, own }
}
/** A place so far from the middle of the gong, on the way to this gate. */
const out = (g: { at: readonly number[]; floor: number }, r: number) => { const k = r / Math.hypot(g.at[0], g.at[1]); return { x: g.at[0] * k, y: g.floor, z: g.at[1] * k } }
test('whoever steps off the gong is stopped in the light before the closed leaves of a hall that is not here, at every storey; the way back is free, nobody is held between the leaves, and the gate opens by itself', () => {
  const m = halls(), { h, held, gates } = m, step = (t: number) => h.holdDoors(t, () => false); assert.equal(gates.length, 16, 'the Fire has no doors, and the feet stay on the gong there too'); assert.ok(gates.every((g) => HALL.test(g.to)))
  for (let t = 1000; t < 1200000; t += 5000) step(t) // twenty minutes
  for (const g of gates) {
    const own = m.own(g.to), radius = (p: { x: number; z: number }) => Math.hypot(p.x, p.z), walk = (from: number, to: number) => { const p = out(g, from), by = Math.sign(to - from) * 0.05; for (let i = 0; i < Math.abs(to - from) / 0.05; i++) { const u = out(g, 1); p.x += u.x * by; p.z += u.z * by; const s = held.shove(p, 0.3, 1.7, 0.3); if (s) { p.x += s.x * s.dep; p.z += s.z * s.dep } if (from < 10 && held.shut(g.to)) assert.equal(zoneIn(p.x, g.floor + 0.2, p.z), 'gong', `${g.to}: in the dark at ${radius(p)}`) } return radius(p) }
    assert.ok(held.shut(g.to) && !h.opens(g.to), g.to); const at = walk(8, 13); assert.ok(at > 9.6 && at < 10.25, `${g.to}: stopped at ${at}`); assert.equal(held.asks, g.to, 'its hall comes first now'); assert.ok(walk(at, 7) < 7.1, 'back onto the gong')
    for (let r = 9.2; r < 13; r += 0.05) { const p = out(g, r), s = held.shove(p, 0.3, 1.7, 0.3); if (!s) continue; const to = radius({ x: p.x + s.x * s.dep, z: p.z + s.z * s.dep }); assert.ok(r < 10.8 && to < 10.25 && to > 9.6, `${g.to}: from ${r} to ${to}`) }
    assert.ok(walk(12.9, 8) < 8.1, 'whoever is behind it comes out'); assert.equal(held.shove({ ...out(g, 10.3), y: g.floor + 3.5 }, 0.3, 1.7, 0.3), null, 'above it'); assert.equal(held.lets(out(g, 8), out(g, 12.5)), false, 'no leap either'); assert.ok(held.lets(out(g, 12.5), out(g, 8)), 'and out one may leap')
    assert.equal(held.before({ ...out(g, 9.8), y: g.floor + 1.62 }), null, 'it is no door of the Hold')
    own.gave = true; step(1300000); assert.ok(held.shut(g.to) && !h.opens(g.to), 'given up is not here'); own.gave = false; own.state = 'here'; step(1301000); step(1303000); assert.ok(!held.shut(g.to) && h.opens(g.to), g.to); assert.ok(walk(8, 12.5) > 12.4, 'the way is free'); assert.ok(held.lets(out(g, 8), out(g, 12.5))); own.state = 'away'; step(1304000)
  }
})
test('a hall that is here but whose leaves wait for its works stops the feet as long as they are closed, half a minute at most', (c) => {
  let now = 1e6; c.mock.method(performance, 'now', () => now); const m = halls(), { h, held } = m, g = m.gates.find((q) => q.to === 'house-hall-south')!, way = storeyGates(LAYOUT.doors).find((q) => q.way!.from === g.to)!.way!, leaf = new THREE.Object3D(); for (const s of m.l) if (HALL.test(s.id)) s.state = 'here'
  Object.assign(leaf.userData, { dusk: g.to, leaf: { way: { ...way, from: 'gong', to: g.to }, level: g.floor } }); Object.assign(m.by('shaft-house').places[0], { steps: [leaf] }); let all = false; h.allFrom = () => all; const eye = out(g, 9.6); m.e.camera.position.set(eye.x, g.floor + 1.62, eye.z)
  h.holdDoors(now, () => false); assert.ok(held.shut(g.to)); assert.ok(!held.shut('house-hall-north')); assert.equal(typeof h.gateWaits, 'number', 'whoever is stopped is told so, for the works too'); assert.equal(h.gateTo, LAYOUT.rooms.find((r) => r.id === g.to)!.zone); all = true; now += 1000; h.holdDoors(now, () => false); assert.ok(!held.shut(g.to)); all = false; leaf.userData.near = 0; now += 1000; h.holdDoors(now, () => false); assert.ok(held.shut(g.to)); now += 31000; h.holdDoors(now, () => false); assert.ok(!held.shut(g.to), 'no longer than half a minute')
})
test('on the sill it is said which hall is waited for, after half a minute that it cannot be fetched, and the button asks for it; on a ride past it nothing is said', () => {
  for (const g of hallGates(LAYOUT.doors)) {
    const m = halls(), { h } = m, own = m.own(g.to), room = LAYOUT.rooms.find((r) => r.id === g.to)!, stop = THE_GONG.stops.find((s) => Math.abs(s.y - g.floor) < 0.01)!; THE_GONG.set(stop.id); const eye = out(g, 9.8); m.e.camera.position.set(eye.x, g.floor + 1.62, eye.z); h.holdDoors(1000, () => false)
    assert.equal(typeof h.gateWaits, 'number', g.to); assert.equal(h.gateTo, room.zone); assert.equal(h.gateStalls(1e6, 0), false); assert.equal(h.gateStalls(1e6 + 29000, 0), false); assert.equal(h.gateStalls(1e6 + 31000, 0), true); m.begun.length = 0; h.tryGate(1e6 + 32000); assert.deepEqual(m.begun, [own.id]); assert.equal(h.gateStalls(1e6 + 33000, 0.1), true, 'the words stay')
    THE_GONG.state = 'moving'; assert.equal(h.gateWaits, null, 'on a ride'); THE_GONG.state = 'open'; m.e.camera.position.set(0, g.floor + 1.62, 0); assert.equal(h.gateWaits, null, 'in the middle of the gong'); m.e.camera.position.set(eye.x, g.floor + 1.62, eye.z); own.state = 'here'; h.holdDoors(1e6 + 40000, () => false); assert.equal(h.gateWaits, null, 'it is here'); assert.equal(h.gateTo, 'gong')
  } THE_GONG.set('mouth')
})
test('while the film plays each small bell that is loaded is drawn, in one form only; without the film the table of sights decides as before', () => {
  const bells = PLAN.bells.map((b) => b.id), { h, l, e } = museum(); l.length = 0; for (const b of bells) { const s = part(b, b, [b], [0, 9]); l.push(s, part(`${b}-far`, b, [b], [0, 9], 'here', s)) }
  const flown = (id: string) => { const s = l.find((q) => q.id === id)!; return (h as unknown as { flown(s: Part, p: unknown): boolean }).flown(s, s.places[0]) }, film = (playing: boolean) => Object.assign(e, { film: { playing } }); assert.equal(bells.length, 8)
  film(true); for (const b of bells) assert.ok(flown(`${b}-far`), b); film(false); for (const b of bells) assert.ok(!flown(`${b}-far`) && !flown(b), b)
  film(true); l.find((q) => q.id === 'gold')!.state = 'here'; assert.ok(flown('gold-far') && !flown('gold'), 'the light form stays for the whole flight, the true one does not take its place'); const lost = l.find((q) => q.id === 'gold-far') as unknown as { gave: boolean }; lost.gave = true; assert.ok(flown('gold'), 'where the light one will not come the true one stands'); lost.gave = false; l.push(part('round', 'round', ['round'], [0, 9], 'here')); assert.ok(!flown('round'))
  Object.assign(h, { raw: new Set(['iron']) }); assert.ok(!flown('iron-far') && !flown('iron'), 'one nobody has accepted stays away')
})
test('after a jump into a hall that is open to the shaft, the Fire or the Round, the cover never lifts while a storey in sight has no form; its light form is enough', async (c) => {
  globalThis.requestAnimationFrame ??= (() => 0) as never; const { Engine } = await import('../../src/metal/engine/engine'), { readFileSync } = await import('node:fs'), rooms = JSON.parse(readFileSync('public/rooms/index.json', 'utf8')).rooms as Record<string, { covers: string[]; pit?: number; sees?: string[]; bounds: { min: number[]; max: number[] } }>
  let t = 1e7; c.mock.method(performance, 'now', () => t); c.mock.method(console, 'warn', () => {}); SIGHT.pit(rooms.fire.covers, rooms.fire.pit!, rooms.fire.sees); const named: Record<string, string[]> = {}
  for (const { id } of ZONES) {
    if (id === 'gong') continue; const m = museum(), { h, e, l, begun } = m, { eye, sight } = arrive(id, id === 'fire' || id === 'treasury' ? 'fire' : 'mouth'); l.length = 0; e.camera.position.copy(eye)
    for (const [k, r] of Object.entries(rooms)) { if (k === 'gong') continue; const s = part(k, k.startsWith('shaft-') ? 'gong' : (LAYOUT.rooms.find((q) => r.covers.includes(q.id))?.zone ?? 'hold'), r.covers, [r.bounds.min[1], r.bounds.max[1]], 'here'); Object.assign((s as unknown as { info: object }).info, { pit: r.pit }); l.push(s); if (k.startsWith('shaft-')) l.push(part(`${k}-far`, 'gong', r.covers, [r.bounds.min[1], r.bounds.max[1]], 'here', s)) }
    const missing = () => (h as unknown as { missing(eye: object): Part[] }).missing(eye).map((s) => s.id), all = l.filter((s) => s.far); assert.deepEqual(missing(), [])
    for (const far of all) { far.state = far.far!.state = 'away'; const lacks = missing(); far.state = far.far!.state = 'here'; if (lacks.length) { assert.deepEqual(lacks, [far.id]); (named[id] ??= []).push(far.far!.id) } }
    for (const k of named[id] ?? []) for (const way of ['late', 'given up', 'gone for good'] as const) {
      const far = m.by(`${k}-far`) as Part & { lost: number }, near = m.by(k) as Part & { lost: number }, away = (s: typeof far) => Object.assign(s, way === 'late' ? { state: 'coming' } : { state: 'away', gave: true, lost: way === 'given up' ? t : Infinity }); away(far); away(near); Object.assign(h, { askedAgain: -1e9 })
      const x = Object.assign(Object.create(Engine.prototype), { film: { playing: false }, flight: null, visitor: { pos: { x: eye.x, y: eye.y - 1.62, z: eye.z } }, cover: new Patience(), lifted: false, coverHeld: false, post: { shut: 0, fade: 0 }, stocked: true, eyes: false, sight, house: h, works: { lacks: () => false, settled: 0 }, stands: () => true }) as { coverEnded(ms: number): boolean; readonly fitToSee: boolean; coverHeld: boolean }
      const from = t, stays = () => coverOf(x.fitToSee, t - from, x.coverEnded(t - from)).stays; let said = 0, asks = 0
      for (; t - from < 300000; t += 1000) { assert.ok(stays(), `${id} without ${k}, ${way}: it lifts on the black after ${t - from} ms`); if (x.coverHeld) said ||= t - from; if (way !== 'late' && far.state === 'coming' && t % 5000 === 0) { asks++; away(far) } }
      assert.ok(said > 0 && said <= 121000, `${id} without ${k}, ${way}: said after ${said}`); if (way !== 'late') assert.ok(asks >= 4, `${id} without ${k}: asked ${asks} times`)
      if (way !== 'late') { away(far); begun.length = 0; (h as unknown as { tryGate(t?: number): void }).tryGate(t); assert.deepEqual(begun, [far.id], 'at once') }
      Object.assign(far, { state: 'here', gave: false }); assert.ok(!stays() && !x.coverHeld, `${id}, ${k}: its light form is enough`); Object.assign(near, { state: 'here', gave: false }); t += 1e6
    }
  }
  THE_GONG.set('mouth'); assert.ok(named.fire?.includes('shaft-mouth') && named.fire.includes('shaft-fire'), `the Fire: ${named.fire}`); assert.ok(named.round?.includes('shaft-mouth'), `the Round: ${named.round}`); c.diagnostic(JSON.stringify(named))
  for (const id of ['house', 'market', 'field', 'voice', 'body', 'sky', 'lamps']) assert.equal(named[id], undefined, `${id}: a closed gate stands there`)
})
test('nor does it lift for whoever is set down on the gong while the storey round it has no form, or the hall where that has no wall', async () => {
  const { readFileSync } = await import('node:fs'), rooms = JSON.parse(readFileSync('public/rooms/index.json', 'utf8')).rooms as Record<string, { covers: string[]; pit?: number; bounds: { min: number[]; max: number[] } }>, m = museum(), { h, l } = m; l.length = 0
  for (const [k, r] of Object.entries(rooms)) { const s = part(k, 'gong', r.covers, [r.bounds.min[1], r.bounds.max[1]]); Object.assign((s as unknown as { info: object }).info, { pit: r.pit }); l.push(s); if (k.startsWith('shaft-')) l.push(part(`${k}-far`, 'gong', r.covers, [r.bounds.min[1], r.bounds.max[1]], 'away', s)) }
  const missing = (y: number) => (h as unknown as { missing(eye: object): Part[] }).missing({ x: 4.6, y: y + 1.62, z: 7.6 }).map((s) => s.id).sort()
  for (const { id, y } of THE_GONG.stops) { const own = id === 'fire' ? 'mouth' : id, hall = id === 'fire' ? ['fire'] : id === 'mouth' ? ['round'] : []; assert.deepEqual(missing(y), [...hall, `shaft-${own}-far`].sort(), id); m.by(`shaft-${own}-far`).state = 'here'; for (const k of hall) m.by(k).state = 'here'; assert.deepEqual(missing(y), [], `${id}: its light form is enough`); m.by(`shaft-${own}-far`).state = 'away' }
})
test('after a jump the hall of the place holds the cover without end, the ways between the bells only where one stands on them or their floor reaches in, and nowhere nothing', async () => {
  const { readFileSync } = await import('node:fs'), rooms = JSON.parse(readFileSync('public/rooms/index.json', 'utf8')).rooms as Record<string, { covers: string[] }>, zone = new Map(LAYOUT.rooms.map((r) => [r.id, r.zone])), m = museum(), { h, l } = m; l.length = 0
  for (const [k, r] of Object.entries(rooms)) if (k !== 'gong' && !k.startsWith('shaft-')) l.push(Object.assign(part(k, 'hold', r.covers, [0, 1]), { places: [{ ...part(k, 'hold', r.covers, [0, 1]).places[0], covers: r.covers, zones: new Set(r.covers.map((c) => zone.get(c) ?? 'hold')) }] }))
  const lacks = (x: number, y: number, z: number) => (m.e.camera.position.set(x, y, z), h as unknown as { missing(e: { x: number; y: number; z: number }): Part[] }).missing({ x, y, z }).map((s) => s.id), bells = ['copper', 'bronze', 'brass', 'thread', 'iron', 'bidri', 'silver', 'gold'], met = new Set<string>()
  for (const { id, arrive: [x, z], floor } of ZONES) if (id !== 'gong') { const w = lacks(x, floor + 1.62, z); assert.ok(w.length, `${id}: it lifts on nothing`); assert.ok(!w.includes('crossings') || id === 'round' || SIGHT.standing({ x, y: floor + 1.62, z }).some((q) => q.startsWith('cross-')), `${id}: ${w}`) }
  for (let x = -60; x <= 60; x += 0.5) for (let z = -60; z <= 60; z += 0.5) {
    const on = SIGHT.standing({ x, y: 1.62, z }); if (!on.length || on.every((q) => q === 'shaft' || q === 'gong') || Math.hypot(x, z) < 12) continue
    const w = lacks(x, 1.62, z), at = zoneIn(x, 1, z); assert.ok(w.length, `${x}, ${z}: it lifts on nothing, on ${on}`)
    if (bells.includes(at) && on.includes(at)) { const reach = on.some((q) => q.startsWith('cross-')); assert.deepEqual(w.filter((q) => q !== 'outside') /* the wall of the great Bell, where one sees out */.sort(), reach ? [at, 'crossings'].sort() : [at], `${x}, ${z}`); if (reach) met.add(at) }
  }
  assert.deepEqual([...met].sort(), [...bells].sort(), 'at the door of each the ways reach in')
  l.find((s) => s.id === 'crossings')!.state = 'here'; for (const s of l) if (s.id !== 'crossings') s.state = 'away'; assert.ok(lacks(-4.2, 1.62, -30.66).includes('thread'), 'the hall itself is still waited for')
})
/** The museum as it is packed, all but the storeys of the shaft and the gong, each room with the light form the engine makes for it. */
const packed = async (state = 'here') => {
  const { readFileSync } = await import('node:fs'), rooms = JSON.parse(readFileSync('public/rooms/index.json', 'utf8')).rooms as Record<string, { covers: string[]; far?: unknown; outer?: unknown }>, zone = new Map(LAYOUT.rooms.map((r) => [r.id, r.zone])), m = museum(); m.l.length = 0
  for (const [k, r] of Object.entries(rooms)) if (k !== 'gong' && !k.startsWith('shaft-')) { const made = (id: string, far?: Part) => { const s = part(id, 'hold', r.covers, [0, 1], state, far); return Object.assign(s, { places: [{ ...s.places[0], covers: far ? [] : r.covers, zones: new Set(r.covers.map((c) => zone.get(c) ?? 'hold')) }] }) }, s = made(k); m.l.push(s); if (r.far && acrossAir(r as unknown as Parameters<typeof acrossAir>[0], r.covers)) m.l.push(made(`${k}-far`, s)) }
  return m
}
const BY_DOOR = [['iron', 5.308, -31.127], ['thread', -4.204, -30.655]] as const

test('by the door of a small bell the cover never lifts on the open sky: it waits for the wall of the great Bell, given up or not', async () => {
  for (const [id, x, z] of BY_DOOR) for (const gave of [false, true]) {
    const { h, e, by } = await packed(), lacks = () => (h as unknown as { missing(e: { x: number; y: number; z: number }): Part[] }).missing({ x, y: 1.62, z }).map((s) => s.id); set({ zone: id }); e.camera.position.set(x, 1.62, z); assert.deepEqual(lacks(), [], id)
    Object.assign(by('outside'), { state: gave ? 'away' : 'coming', gave }); assert.deepEqual(lacks(), ['outside'], `${id}, given up: ${gave}`); by('outside').state = 'here'; assert.deepEqual(lacks(), [], id)
  }
})

test('under the cover the light form of the ways that reach in at a bell comes right after the bell, before all that stands farther off, and is enough for the cover and for the dark', async () => {
  for (const [id, x, z] of BY_DOOR) {
    const { h, e, by, begun, run } = await packed('away'), eye = new THREE.Vector3(x, 1.62, z), sight = SIGHT.look(eye)!; set({ zone: id }); e.camera.position.copy(eye); run(id, sight, 2000)
    const at = (k: string) => begun.indexOf(k), ways = at('crossings-far'), far = begun.filter((k) => k !== 'crossings-far' && (k.endsWith('-far') || k === 'outside')); assert.ok(at(id) >= 0 && ways > at(id), `${id}: ${begun}`); for (const k of far) assert.ok(at(k) > ways, `${id}: ${k} goes before the ways, ${begun}`)
    const waits = () => h.awaits(id, sight, false, true).filter((k) => k.startsWith('crossings')), dark = () => h.awaits(id, sight).filter((k) => k.startsWith('crossings'))
    by('crossings').state = 'away'; by('crossings-far').state = 'coming'; assert.deepEqual(waits(), ['crossings-far'], id); assert.deepEqual(dark(), ['crossings'], id)
    by('crossings-far').state = 'here'; assert.deepEqual([waits(), dark()], [[], []], `${id}: the light form is enough for both`)
    by('crossings-far').state = 'away'; by('crossings-far').gave = true; assert.deepEqual(waits(), ['crossings'], `${id}: without the light one the finished one`); by('crossings').state = 'here'; assert.deepEqual([waits(), dark()], [[], []])
  }
})

test('the cover never lifts while the dark would close behind it for want of a room, or the wall of the great Bell is missing where one sees it: when nothing more comes it says so and offers to ask again', async (c) => {
  globalThis.requestAnimationFrame ??= (() => 0) as never; const { Engine } = await import('../../src/metal/engine/engine'); let t = 1e7, shut = 0, wall = 0; c.mock.method(performance, 'now', () => t); c.mock.method(console, 'warn', () => {})
  const spots = [...BY_DOOR.map(([id, x, z]) => [id, x, 1.62, z] as const), ...ZONES.filter((q) => q.id !== 'gong').map((q) => { const { eye } = arrive(q.id); return [q.id, eye.x, eye.y, eye.z] as const })]
  for (const [id, x, y, z] of spots) {
    const m = await packed(), { h, e, l } = m, zone = zoneIn(x, y - 0.62, z), eye = new THREE.Vector3(x, y, z), sight = SIGHT.look(eye)!; set({ zone }); e.camera.position.copy(eye); Object.assign(h, { askedAgain: -1e9 })
    const engine = Object.assign(Object.create(Engine.prototype), { film: { playing: false }, flight: null, visitor: { pos: { x, y: y - 1.62, z } }, cover: new Patience(), lifted: false, coverHeld: false, post: { shut: 0, fade: 0 }, stocked: true, eyes: false, sight, house: h, works: { lacks: () => false, settled: 0 }, stands: () => true }) as { coverEnded(ms: number): boolean; readonly fitToSee: boolean; coverHeld: boolean }
    const closes = () => { let n = 0; for (let k = 0; k < 8 && !n; k++) { e.camera.rotation.set(0, (k * Math.PI) / 4, 0); e.camera.updateMatrixWorld(true); n += h.there(zone, sight) ? 0 : 1 } e.camera.rotation.set(0, 0, 0); e.camera.updateMatrixWorld(true); return n > 0 }
    for (const own of l.filter((s) => !s.id.endsWith('-far'))) {
      const forms = l.filter((s) => s === own || s.far === own); for (const s of forms) s.state = 'coming'
      const why = closes() ? 'the dark would close' : own.id === 'outside' && (h as unknown as { overhead(s: Part, z: ZoneId, q: Seen): boolean }).overhead(own, zone, sight) ? 'no wall' : null
      if (why) { if (own.id === 'outside') wall++; else shut++; assert.ok(!engine.fitToSee, `${id}, without ${own.id}: ${why}, and the cover takes it for whole`); const from = t; let lifts = false; for (; t - from < 160000; t += 9000) lifts ||= coverOf(engine.fitToSee, t - from, engine.coverEnded(t - from)).stays === false; assert.ok(!lifts, `${id}, without ${own.id}: ${why}, and it lifts`); assert.ok(engine.coverHeld, `${id}, without ${own.id}: it does not say so`) }
      for (const s of forms) s.state = 'here'; engine.coverHeld = false; Object.assign(engine, { cover: new Patience(), lifted: false }); t += 1e6
    }
  }
  assert.ok(shut >= 30 && wall >= 2, `${shut} and ${wall} cases`)
})

test('in the small rooms before the hall the cover and the dark ask only for what no closed leaf hides, and the leaf to a bridge opens only when no bell is lacking behind it', async () => {
  globalThis.requestAnimationFrame ??= (() => 0) as never; const { Engine } = await import('../../src/metal/engine/engine')
  for (const [id, room, way, own] of [['treasury', 'mouth-south', 'cross-4', 'mouth-up-west'], ['drawers', 'mouth-north', 'cross-0', 'mouth-up-east']] as const) {
    const m = await packed('away'), { h, e, l, by, begun, run } = m, { eye, sight } = arrive(id), zone = zoneIn(eye.x, eye.y - 0.62, eye.z), engine = Object.assign(Object.create(Engine.prototype), { film: { playing: false }, flight: null, visitor: { pos: { x: eye.x, y: eye.y - 1.62, z: eye.z } }, house: h, sight, works: { lacks: () => false } }) as { readonly fitToSee: boolean }
    assert.ok(SIGHT.standing(eye).includes(room), id); set({ zone }); e.camera.position.copy(eye); e.camera.updateMatrixWorld(true)
    Object.assign((h as unknown as { doors: object }).doors, { waited: () => false }); const inner = h as unknown as { missing(e: object): Part[]; leafOpen(m: object): boolean; waitedIn(r: ReadonlySet<string>, z: ZoneId, s: Seen): ReadonlySet<string> }, lacks = () => inner.missing(eye).map((s) => s.id), stair = [...l].find((s) => s.id === own)!, dark = () => { const n = new Set<string>(); for (let k = 0; k < 8; k++) { e.camera.rotation.set(0, (k * Math.PI) / 4, 0); e.camera.updateMatrixWorld(true); for (const q of h.awaits(zone, sight)) n.add(q) } return [...n] }
    assert.deepEqual(lacks(), [own], id); assert.deepEqual(dark(), [own], id); run(zone, sight, 19); assert.equal(begun[0], own, `${id}: the stair one stands on comes first, ${begun}`)
    /* it comes with its leaves closed */ stair.state = 'here'; const leaf = (to: string, air: boolean) => ({ userData: { dusk: to, air, leaf: { way: { from: room, to, at: [0, eye.z + 90], out: [0, 1], wide: 2.4 }, level: 0 } }, material: { uniforms: { uDusk: { value: 1 } } } }), leaves = P_WAYS.filter(([a]) => a === room).map(([, to]) => leaf(to, to.startsWith('cross-'))), out = leaves.find((q) => q.userData.dusk === way)!; Object.assign(stair.places[0], { steps: leaves }); for (const s of l) if (s !== stair) s.state = 'away'
    assert.ok(engine.fitToSee, `${id}: behind closed leaves only the stair is waited for, not ${lacks()}`); assert.deepEqual([lacks(), dark()], [[], []], id); const seen = inner.waitedIn(sight.rooms, zone, sight); assert.ok(seen.has(room) && !seen.has('round') && ![...seen].some((q) => q.startsWith('cross-') || q === 'iron'), `${id}: works behind the leaves do not count, ${[...seen]}`)
    { const w = out.userData.leaf.way as { at: number[]; out: number[] }, was = w.at; w.at = [eye.x, eye.z - 1]; w.out = [0, 1]; assert.ok(lacks().includes('outside'), `${id}: who stands past the leaf has the open air before him`); w.at = was }
    for (const s of l) s.state = 'here'; assert.ok(inner.leafOpen(out), id); for (const [far, near] of [['iron-far', 'iron'], ['gold-far', 'gold']]) { by(far).state = by(near).state = 'away'; assert.ok(!inner.leafOpen(out), `${id}: without ${near} one would see the sky there`); by(far).state = 'here'; assert.ok(inner.leafOpen(out), `${id}: its light form is enough`); by(far).state = 'away'; by(far).gave = true; assert.ok(inner.leafOpen(out), `${id}: one that will not come holds nobody`); by(far).gave = false; by(near).state = by(far).state = 'here' }
    /* once the leaf stands open the rules of an open door hold again */ out.material.uniforms.uDusk.value = 0; for (const s of l) if (s.id === 'outside') s.state = 'away'; assert.ok(lacks().includes('outside'), `${id}: through the open leaf the wall of the great Bell counts`); assert.ok(!engine.fitToSee, id)
  }
})
const P_WAYS = LAYOUT.doors.flatMap(({ a, b }) => [[a, b], [b, a]] as [string, string][]).filter(([a, b]) => /^mouth-(north|south)$/.test(a) && !b.startsWith('mouth-up-'))

test('after a jump to any hall that is held back or given up the cover never lifts: it says so, asks again once a minute and at once when wanted, and lifts by itself when the hall is here', async (c) => {
  globalThis.requestAnimationFrame ??= (() => 0) as never; const { Engine } = await import('../../src/metal/engine/engine'), { readFileSync } = await import('node:fs'), rooms = JSON.parse(readFileSync('public/rooms/index.json', 'utf8')).rooms as Record<string, { covers: string[] }>
  let t = 1e7, n = 0; c.mock.method(performance, 'now', () => t); c.mock.method(console, 'warn', () => {})
  for (const { id } of ZONES) for (const way of ['late', 'given up', 'gone for good'] as const) {
    if (id === 'gong') continue; const m = museum(), { h, e, l, begun } = m, { eye, sight } = arrive(id); l.length = 0; e.camera.position.copy(eye)
    for (const [k, r] of Object.entries(rooms)) if (k !== 'gong' && !k.startsWith('shaft-')) { const s = part(k, 'hold', r.covers, [0, 1], 'here'); Object.assign(s.places[0], { zones: new Set(r.covers.map((c) => LAYOUT.rooms.find((q) => q.id === c)?.zone ?? 'hold' /* its upper deck is no room of the plan */)) }); l.push(s) }
    const on = SIGHT.standing(eye), at = zoneIn(eye.x, eye.y - 0.62, eye.z), hall = l.filter((s) => rooms[s.id].covers.some((q) => on.includes(q)) && (s.places[0] as unknown as { zones: Set<string> }).zones.has(at)) /* not the ways between the bells, whose floor reaches in at two landings */; assert.ok(hall.length, `${id}: nobody asks for its hall`); n++; Object.assign(h, { askedAgain: -1e9 })
    const own = hall[0] as Part & { lost: number }, away = () => Object.assign(own, way === 'late' ? { state: 'coming' } : { state: 'away', gave: true, lost: way === 'given up' ? t : Infinity }); away()
    const x = Object.assign(Object.create(Engine.prototype), { film: { playing: false }, flight: null, visitor: { pos: { x: eye.x, y: eye.y - 1.62, z: eye.z } }, cover: new Patience(), lifted: false, coverHeld: false, post: { shut: 0, fade: 0 }, stocked: true, eyes: false, sight, house: h, works: { lacks: () => false, hereOf: () => 1, settled: 0 }, stands: () => true }) as { coverEnded(ms: number): boolean; readonly fitToSee: boolean; readonly share: number; coverHeld: boolean; lifted: boolean }
    const from = t, stays = () => coverOf(x.fitToSee, t - from, x.coverEnded(t - from)).stays; let said = 0, asks = 0
    for (; t - from < 400000; t += 1000) { assert.ok(stays(), `${id}, ${way}: it lifts on a bare hall after ${t - from} ms`); assert.ok(x.share < 1 && !x.lifted, id); if (x.coverHeld) said ||= t - from; else assert.equal(said, 0, 'once said it stays said'); if (way !== 'late' && own.state === 'coming' && t % 5000 === 0) { asks++; away() } }
    assert.ok(said > 0 && said <= 121000, `${id}, ${way}: said after ${said}`); if (way !== 'late') assert.ok(asks >= 6 && asks <= 8, `${id}: asked ${asks} times`)
    if (way !== 'late') { away(); begun.length = 0; const g = h as unknown as { tryGate(t?: number): void }; g.tryGate(t); g.tryGate(t); assert.deepEqual(begun, [own.id], 'at once, and not twice') }
    Object.assign(own, { state: 'here', gave: false }); assert.ok(!stays() && !x.coverHeld && x.fitToSee, `${id}, ${way}: it does not lift though the hall is here`); t += 1e6
  }
  assert.ok(n >= 100, `${n} jumps`)
  const s = readFileSync('src/metal/ui/session.ts', 'utf8'); assert.match(s, /stalled: e\.coverHeld/); assert.match(s, /e\.lacksHall\.length\) \{ e\.post\.fade = 0; cut\(/, 'nor does the end of a film show it')
})

test('on the ground floor the plain ceiling of the shaft never rises storey by storey: it goes once, when all of them are here, unseen or softly', () => {
  const ups = THE_GONG.stops.filter((s) => s.y > 0.5), make = (z: number, pitch: number) => {
    const camera = new THREE.PerspectiveCamera(60, 16 / 9); camera.position.set(0, 1.62, z); camera.rotation.set(pitch, 0, 0, 'YXZ'); camera.updateMatrixWorld(); const l = THE_GONG.stops.map((s) => ({ id: `shaft-${s.id}`, state: s.y > 0.5 ? 'away' : 'here', gave: false, places: [] }))
    const h = Object.assign(Object.create(House.prototype), { suites: l, e: { camera }, lidAt: null, lidDone: 0 }) as { way?: object; lidHeld(above: number | null, sight: unknown, now: number): { y: number; k: number } | null }, sight = SIGHT.look({ x: 0, y: 1.62, z })
    const above = () => { const s = ups.find((q) => l.find((x) => x.id === `shaft-${q.id}`)!.state !== 'here'); return s ? s.y - 0.7 : null }; return { h, l, camera, held: (now: number) => h.lidHeld(above(), sight, now), come: (id: string) => { l.find((x) => x.id === `shaft-${id}`)!.state = 'here' } }
  }, low = ups[0].y - 0.7
  { const m = make(11.5, 0.9); assert.deepEqual(m.held(0), { y: low, k: 1 }); for (const [i, s] of ups.entries()) { assert.deepEqual(m.held(i), { y: low, k: 1 }, `it rises before ${s.id}`); m.come(s.id) } assert.deepEqual(m.held(100), { y: low, k: 1 }, 'it goes before one who looks at it'); assert.deepEqual(m.held(10000), { y: low, k: 1 }); const k = m.held(10600)!.k; assert.ok(k > 0.4 && k < 0.6, `${k}`); assert.equal(m.held(11200), null); assert.equal(m.held(11300), null) }
  { const m = make(11.5, 0.9); m.held(0); for (const s of ups) m.come(s.id); assert.ok(m.held(50)); m.camera.rotation.set(-0.9, 0, 0, 'YXZ'); m.camera.updateMatrixWorld(); assert.equal(m.held(60), null, 'nobody looks at it') }
  { const m = make(20, 0.3); m.held(0); for (const s of ups) m.come(s.id); assert.equal(m.held(50), null, 'from the threshold nobody sees it') }
  { const m = make(8, 0.9); m.held(0); for (const s of ups) m.come(s.id); m.held(50); m.h.way = {}; const k = m.held(60)!.k; assert.ok(k <= 1 && k > 0.9); assert.equal(m.held(12000), null, 'the gong leaves') }
})

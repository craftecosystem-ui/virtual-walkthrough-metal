import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { Held, holdGates, northGate, NORTH } from '../../src/metal/engine/held'
import { House } from '../../src/metal/engine/house'
import { set } from '../../src/metal/engine/state'
import { look } from '../../src/metal/engine/sight'
import * as P from '../../src/metal/world/plan'

/* Whoever goes from a crossing into the Hold before its bridge is here stops before the closed door, and what lies behind it comes before all that is only in sight. */
interface Part { id: string; state: string; gave?: boolean; far?: Part; seen: number }
interface Inside { seen(s: Part, p: unknown, z: readonly P.ZoneId[], sight: unknown): boolean; lone(s: Part): boolean; standIn(s: Part): boolean; needed(s: Part, z: P.ZoneId, sight: unknown): boolean; doors: Held; stream(z: readonly P.ZoneId[], s: null): void; holdDoors(now: number, lacks: (id: string) => boolean): void; opens(id: string): boolean; makeRoom(held: number, now: number, sight: null): boolean }
const PACKED: Record<string, string[]> = { crossings: [0, 1, 2, 3, 4, 5, 6, 7].map((k) => `cross-${k}`), 'hold-bridge': ['hold-bridge'], 'hold-west': ['hold-west', 'hold-bridge-west'], 'hold-east': ['hold-east', 'hold-bridge-east'], 'hold-engine': ['hold-engine'], 'hold-water': ['hold-water'], 'hold-steam': ['hold-steam'], 'hold-quiet': ['hold-quiet'], 'hold-hand': ['hold-hand'], silver: ['silver'], outside: ['chain'] }
const GATES = holdGates(P.LAYOUT.doors), HOME = new Map(P.LAYOUT.rooms.map((r) => [r.id as string, r.zone as string])), sees = P.SEES.round
const museum = () => {
  const l: Part[] = [], begun: string[] = [], thrown: string[] = [], camera = new THREE.PerspectiveCamera(60, 16 / 9), e = { hidden: false, unseen: false, tier: 'low', sight: null, camera, post: { fade: 1, shut: 1 } }
  const one = (id: string, covers: string[], zone: string, box: THREE.Box3, far?: Part) => { const s = { id, far, state: 'away', seen: 0, freed: 1, lost: -1e9, got: 0, solid: 0, pictures: [], box, info: { covers, glb: '' }, places: [{ zones: new Set([zone]), covers: far ? [] : covers, root: new THREE.Group(), light: { uFrame: { value: new THREE.Matrix4() } } }] } as unknown as Part; l.push(s); return s }
  for (const [id, covers] of Object.entries(PACKED)) one(id, covers, HOME.get(covers[0])!, new THREE.Box3())
  for (const [id, y] of [['mouth', 0], ['house', 8], ['market', 15], ['field', 20], ['voice', 30], ['body', 40], ['sky', 46], ['lamp', 55]] as const) { const box = new THREE.Box3(new THREE.Vector3(-11, y, -11), new THREE.Vector3(11, y + 8, 11)); one(`shaft-${id}-far`, ['shaft'], 'gong', box, one(`shaft-${id}`, ['shaft'], 'gong', box)) }
  one('hold-out-far', ['hold-out'], 'hold', new THREE.Box3(), one('hold-out', ['hold-out'], 'hold', new THREE.Box3()))
  const h = Object.create(House.prototype) as Inside; Object.assign(h, { doors: new Held(), raw: new Set(), suites: l, e, awaited: new Map(), calls: 0, going: new THREE.Vector3(), pictures: { stream: () => {}, trim: () => {}, weight: 0 }, next: { want: () => {} }, way: null, goal: null, stands: () => {}, clear: (s: Part) => { thrown.push(s.id); s.state = 'away' }, bring: (s: Part) => { begun.push(s.id); s.state = 'coming' } })
  for (const [k, v] of [['held', 1e9], ['most', 3e9], ['small', false]] as const) Object.defineProperty(h, k, { value: v, configurable: true }); Object.defineProperty(h, 'count', { get: () => l.filter((s) => s.state === 'coming').length })
  const by = (id: string) => l.find((s) => s.id === id)!; for (const id of ['crossings', 'outside', 'hold-out-far']) by(id).state = 'here'; set({ zone: 'round' })
  const stand = (g: (typeof GATES)[number], back: number) => camera.position.set(g.at[0] - g.out[0] * back, P.EYE, g.at[1] - g.out[1] * back), none = () => false
  const look_ = (z: number, zone: P.ZoneId) => { set({ zone }); camera.position.set(0, P.EYE, z); e.sight = look({ x: 0, y: P.EYE, z }) as never }
  return { e, look_, h, l, by, begun, thrown, stand, step: (t: number) => h.holdDoors(t, none), turn: () => { h.stream(sees, null) } }
}

test('the Hold has a door on each of its three bridges, and the feet stop on the crossing, well before it', () => {
  assert.deepEqual(GATES.map((g) => g.to).sort(), ['hold-bridge', 'hold-bridge-east', 'hold-bridge-west'])
  for (const g of GATES) { assert.equal(g.zone, 'hold'); for (let k = -3; k <= 0.5; k += 0.05) assert.notEqual(P.zoneIn(g.at[0] + g.out[0] * k, 0.2, g.at[1] + g.out[1] * k), 'hold', `${g.to} ${k}`); assert.equal(P.zoneIn(g.at[0] + g.out[0] * 1.1, 0.2, g.at[1] + g.out[1] * 1.1), 'hold') }
})
test('standing before the closed door is enough: its bridge and what one sees from there begin before the far storeys of the shaft, without a step or a push', () => {
  for (const g of GATES) for (const back of [0.6, 3]) {
    const m = museum(); m.stand(g, back); m.step(0); assert.ok(m.h.doors.shut(g.to)); assert.equal(m.h.doors.before(m.l.length ? { x: g.at[0] - g.out[0] * back, y: P.EYE, z: g.at[1] - g.out[1] * back } : { x: 0, y: 0, z: 0 }), g.to)
    m.turn(); m.turn(); const own = Object.entries(PACKED).find(([, c]) => c.includes(g.to))![0]; assert.equal(m.begun.find((id) => !id.startsWith('shaft')), own, `${g.to}: ${m.begun}`); assert.ok(m.begun.filter((id) => id.startsWith('hold')).length >= 2, `${m.begun}`); assert.ok(m.begun.findIndex((id) => id.startsWith('shaft')) < 0 || m.begun.findIndex((id) => id.startsWith('shaft')) > m.begun.indexOf(own), `${m.begun}`)
  }
})
test('from farther off, and from inside, nothing changes: the door asks for nothing', () => {
  const m = museum(), [g] = GATES; m.step(0); for (const back of [8.2, 12, -1, -3]) assert.equal(m.h.doors.before({ x: g.at[0] - g.out[0] * back, y: P.EYE, z: g.at[1] - g.out[1] * back }), null, `${back}`); assert.equal(m.h.doors.before({ x: g.at[0], y: 14, z: g.at[1] }), null, 'on another storey')
})
test('whoever walks into the hall passes the closed doors of two bells, and they hold back nothing that the hall needs', () => {
  const m = museum(), d = m.h.doors, bells = P.PLAN.bells.map((b) => b.id as string); d.step(0, (id) => bells.includes(id), () => false, () => 0, 0); for (const id of ['copper', 'gold']) assert.ok(d.shut(id)); let near = 0
  for (let z = 60; z > 20; z -= 0.25) { assert.equal(d.before({ x: 0, y: P.EYE, z }), null, `${z}`); if (d.gates.some((g) => bells.includes(g.to) && Math.hypot(g.at[0], g.at[1] - z) < 4)) near++ } assert.ok(near > 8, 'close by')
  const h = m.h as unknown as { doorAt: string | null; hallAhead: boolean }; m.by('shaft-mouth').state = 'away'; m.look_(30, 'round'); const was = h.hallAhead; assert.equal(h.doorAt, null); d.on = true; const g = d.gates.find((q) => q.to === 'copper' && Math.hypot(q.at[0], q.at[1] - 30) < 4)!; assert.ok(d.shove({ x: g.at[0], y: 0, z: g.at[1] }, 0.3, 1.7, 0.3)); assert.equal(d.asks, 'copper'); assert.equal(h.doorAt, null, 'the rule for bells is the old one'); assert.ok(was); assert.equal(h.hallAhead, was)
})
test('of two closed doors close together the nearest is the one that is asked for', () => {
  const m = museum(), d = m.h.doors, bells = new Set(P.PLAN.bells.map((b) => b.id as string)), g = GATES.find((q) => q.to === 'hold-bridge')!; d.on = true; d.step(0, () => true, () => false, () => 0, 0); const p = { x: g.at[0], y: 0, z: g.at[1] + 0.36 }
  assert.ok(d.gates.some((q) => bells.has(q.to) && Math.hypot(p.x - q.at[0], p.z - q.at[1]) < 3), 'a bell is near too'); assert.ok(d.shove(p, 0.3, 1.7, 0.3)); assert.equal(d.asks, 'hold-bridge'); assert.equal(d.before({ x: 0, y: P.EYE, z: -23.6 }), NORTH); d.step(1, (id) => id !== NORTH, () => false, () => 0, 0); assert.equal(d.before({ x: 0, y: P.EYE, z: -23.6 }), 'hold-bridge', 'from the landing on')
})
test('what the door hides begins beside rooms that are still on their way, three at a time', () => {
  const m = museum(), g = GATES.find((q) => q.to === 'hold-bridge')!; m.stand(g, 1); m.step(0); for (const s of m.l.filter((q) => q.id.startsWith('shaft')).slice(0, 4)) s.state = 'coming'; for (let i = 0; i < 40; i++) m.turn()
  assert.equal(m.begun[0], 'hold-bridge'); assert.equal(m.begun.filter((id) => id.startsWith('hold')).length, 3, `${m.begun}`); m.by('hold-bridge').state = 'here'; for (let i = 0; i < 40; i++) m.turn(); assert.equal(m.begun.filter((id) => id.startsWith('hold')).length, 4)
})
test('the door stays closed until the bridge and all one sees from it is here, and opens then; none of these rooms closes an open one', () => {
  const m = museum(), g = GATES.find((q) => q.to === 'hold-bridge')!; m.stand(g, 1); m.step(0); m.by('hold-bridge').state = 'here'; m.step(100); assert.ok(m.h.doors.shut('hold-bridge')); assert.ok(!m.h.opens('hold-bridge'))
  for (const id of ['hold-west', 'hold-east', 'hold-engine', 'hold-water', 'hold-steam']) { assert.ok(m.h.doors.shut('hold-bridge'), id); m.by(id).state = 'here'; m.step(200) } assert.ok(!m.h.doors.shut('hold-bridge')); assert.ok(m.h.opens('hold-bridge')); m.by('hold-engine').state = 'away'; m.step(300); assert.ok(!m.h.doors.shut('hold-bridge')); assert.ok(m.h.opens('hold-bridge'))
})
test('what is given up holds nobody back, and whoever is in the Hold already finds the way out open', () => {
  const m = museum(); m.step(0); for (const id of ['hold-bridge', 'hold-west', 'hold-east', 'hold-engine', 'hold-water']) m.by(id).state = 'here'; m.by('hold-steam').gave = true; m.step(100); assert.ok(!m.h.doors.shut('hold-bridge'))
  const n = museum(); n.step(0); n.by('hold-bridge').state = 'here'; set({ zone: 'hold' }); n.step(100); assert.ok(!n.h.doors.shut('hold-bridge')); set({ zone: 'round' })
})
test('no waiting opens the door while there is no floor behind it; with the bridge here it does, and nobody waits a second time in the dark', () => {
  const m = museum(), g = GATES.find((q) => q.to === 'hold-bridge')!, d = m.h.doors; d.on = true; let t = 0; m.step(t); const push = () => d.shove({ x: g.at[0], y: 0, z: g.at[1] }, 0.3, 1.7, 0.3); assert.ok(push())
  for (; t < 200000; t += 500) m.step(t); assert.ok(!d.waited('hold-bridge') && d.shut('hold-bridge')); assert.ok(push(), 'the feet still stop'); m.by('hold-bridge').state = 'here'; for (const end = t + 200000; t < end && !d.waited('hold'); t += 500) m.step(t); assert.ok(d.waited('hold') && d.waited('hold-bridge')); assert.ok(m.h.opens('hold-bridge')); m.step(t); m.step(t + 1000); assert.equal(push(), null); assert.ok(d.waited('hold')); for (const id of ['hold-west', 'hold-east', 'hold-engine', 'hold-water', 'hold-steam']) m.by(id).state = 'here'; m.step(t + 2000); assert.ok(!d.waited('hold'))
})
test('what lies behind the door before which somebody stands is not given back for want of memory', () => {
  const m = museum(), g = GATES.find((q) => q.to === 'hold-bridge')!; m.stand(g, 1); m.step(0); for (const id of ['hold-engine', 'silver']) m.by(id).state = 'here'; Object.assign(m.h, { over: true, away: () => 100 }); m.h.makeRoom(3e9, 1e6, null); m.h.makeRoom(3e9, 1e6, null); assert.ok(m.thrown.includes('silver') && !m.thrown.includes('hold-engine'), `${m.thrown}`)
})

const NORTHERN = northGate(P.LAYOUT.doors)[0]
test('the north door of the hall stays closed until the open air and the hull of the Hold are here, and the feet stop before it; whoever comes in is not stopped', () => {
  for (const id of ['outside', 'hold-out-far', 'crossings']) { const m = museum(); m.by(id).state = 'away'; m.step(0); assert.ok(m.h.doors.shut(NORTH), id); assert.ok(!m.h.opens(NORTH), id); m.by(id).state = 'here'; m.step(10); assert.ok(!m.h.doors.shut(NORTH), id); assert.ok(m.h.opens(NORTH), id) }
  const m = museum(), d = m.h.doors; m.by('hold-out-far').state = 'away'; m.step(0); d.on = true; const at = (k: number) => ({ x: 0, y: 0, z: NORTHERN.at[1] - k }); assert.equal(P.zoneIn(0, 0.2, NORTHERN.at[1]), 'treasury'); assert.deepEqual([d.shove(at(-0.2), 0.3, 1.7, 0.3)?.z], [1]); assert.equal(d.asks, NORTH); for (const k of [0.4, 0.7]) assert.equal(d.shove(at(k), 0.3, 1.7, 0.3), null, `${k}`)
  assert.ok(!d.lets(at(-1.5), at(2))); assert.ok(d.lets(at(2), at(-1.5))); assert.ok(d.lets(at(-1.5), at(-8)), 'back into the hall')
  const n = museum(); n.by('hold-out-far').state = 'away'; Object.assign(n.by('hold-out-far'), { gave: true }); Object.assign(n.by('hold-out'), { gave: true }); n.step(0); assert.ok(!n.h.doors.shut(NORTH), 'what is given up holds nobody')
})
test('nobody waits for ever before the north door: with a floor behind it, it opens after the same time as every wait', () => {
  const m = museum(), d = m.h.doors; m.by('hold-out-far').state = 'away'; d.on = true; let t = 0; m.step(t); assert.ok(d.shove({ x: 0, y: 0, z: NORTHERN.at[1] + 0.2 }, 0.3, 1.7, 0.3)); for (; t <= 121000 && !d.waited(NORTH); t += 500) m.step(t); assert.ok(d.waited(NORTH), `${t}`); assert.ok(m.h.opens(NORTH)); assert.ok(!d.waited('round') && !d.waited('treasury'))
  const n = museum(); n.by('crossings').state = 'away'; n.h.doors.on = true; n.step(0); n.h.doors.shove({ x: 0, y: 0, z: NORTHERN.at[1] + 0.2 }, 0.3, 1.7, 0.3); for (t = 0; t < 200000; t += 500) n.step(t); assert.ok(!n.h.doors.waited(NORTH), 'no floor')
})
test('wherever the bridge is in sight from the hall, the gong, the landing or a crossing, the hull of the Hold is in sight, asked for before the far storeys, and never darkens the view', () => {
  for (const [z, zone] of [[14, 'round'], [3, 'dancer'], [3, 'gong'], [-19, 'round'], [-22.5, 'treasury'], [-24, 'treasury'], [-28, 'round'], [28, 'round']] as const) {
    const m = museum(); m.look_(z, zone); m.step(0); const near = m.by('hold-out'), far = m.by('hold-out-far'), place = (s: Part) => (s as unknown as { places: unknown[] }).places[0], sight = m.e.sight; assert.ok((sight as unknown as { rooms: Set<string> }).rooms.has('hold-bridge'), `${z}`)
    assert.ok(m.h.seen(far, place(far), P.SEES[zone], sight), `far ${z}`); far.state = 'away'; m.step(1); if (z > -26 && z < 25) assert.ok(!m.h.needed(near, zone, sight) && !m.h.needed(far, zone, sight), `dark ${z}`)
    m.h.stream(P.SEES[zone], sight as never); const k = m.begun.indexOf('hold-out-far'), s = m.begun.findIndex((id) => id.startsWith('shaft')); if (m.h.standIn(far)) assert.ok(k >= 0 && (s < 0 || k < s), `${z}: ${m.begun}`); else assert.ok(z > -20, `only a hall that is not here yet goes first ${z}`)
    const ready = museum(); ready.look_(z, zone); for (const q of ready.l) q.state = q.id.startsWith('hold-out') ? 'away' : 'here'; ready.step(1); ready.h.stream(P.SEES[zone], ready.e.sight as never); assert.equal(ready.begun[0], 'hold-out-far', `with the hall here ${z}: ${ready.begun}`)
    near.state = 'here'; assert.ok(m.h.seen(near, place(near), P.SEES[zone], sight), `near ${z}`)
  }
})
test('the bridge is never drawn without the hull at its end, except for whoever stands in the Hold or in the open valley', () => {
  const m = museum(), b = m.by('hold-bridge'); m.look_(-24, 'treasury'); b.state = 'here'; assert.ok(!m.h.lone(b)); m.by('hold-out-far').state = 'away'; assert.ok(m.h.lone(b)); m.step(0); assert.ok(m.h.doors.shut('hold-bridge')); m.by('hold-out').state = 'here'; assert.ok(!m.h.lone(b)); m.by('hold-out').state = 'away'; for (const zone of ['hold', 'chain'] as const) { set({ zone }); assert.ok(!m.h.lone(b), zone) } set({ zone: 'round' })
})

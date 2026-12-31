import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { isLanding, Held, holdGates, landingGates, northGate, NORTH } from '../../src/metal/engine/held'
import { House } from '../../src/metal/engine/house'
import { ahead, onward } from '../../src/metal/engine/onward'
import { set } from '../../src/metal/engine/state'
import { look } from '../../src/metal/engine/sight'
import { ends } from '../../src/metal/engine/shut'
import { outline } from '../../src/metal/world/outline'
import * as P from '../../src/metal/world/plan'

/* Whoever goes from a crossing into the Hold before its bridge is here stops before the closed door, and what lies behind it comes before all that is only in sight. */
interface Part { id: string; state: string; gave?: boolean; far?: Part; seen: number; places: { steps?: THREE.Object3D[] }[] }
interface Inside { seen(s: Part, p: unknown, z: readonly P.ZoneId[], sight: unknown): boolean; lone(s: Part): boolean; standIn(s: Part): boolean; needed(s: Part, z: P.ZoneId, sight: unknown): boolean; doors: Held; stream(z: readonly P.ZoneId[], s: null): void; holdDoors(now: number, lacks: (id: string) => boolean): void; opens(id: string): boolean; makeRoom(held: number, now: number, sight: null): boolean }
const PACKED: Record<string, string[]> = { crossings: [0, 1, 2, 3, 4, 5, 6, 7].map((k) => `cross-${k}`), 'hold-bridge': ['hold-bridge'], 'hold-west': ['hold-west', 'hold-bridge-west'], 'hold-east': ['hold-east', 'hold-bridge-east'], 'hold-engine': ['hold-engine'], 'hold-water': ['hold-water'], 'hold-steam': ['hold-steam'], 'hold-quiet': ['hold-quiet'], 'hold-hand': ['hold-hand'], silver: ['silver'], outside: ['chain'] }
const GATES = holdGates(P.LAYOUT.doors), HOME = new Map(P.LAYOUT.rooms.map((r) => [r.id as string, r.zone as string])), sees = P.SEES.round
const museum = () => {
  const l: Part[] = [], begun: string[] = [], thrown: string[] = [], camera = new THREE.PerspectiveCamera(60, 16 / 9), e = { hidden: false, unseen: false, tier: 'low', sight: null, camera, post: { fade: 1, shut: 1 } }
  const one = (id: string, covers: string[], zone: string, box: THREE.Box3, far?: Part) => { const s = { id, far, state: 'away', seen: 0, freed: 1, lost: -1e9, got: 0, solid: 0, pictures: [], box, info: { covers, glb: '' }, places: [{ zones: new Set([zone]), covers: far ? [] : covers, root: new THREE.Group(), steps: [], light: { uFrame: { value: new THREE.Matrix4() } } }] } as unknown as Part; l.push(s); return s }
  for (const [id, covers] of Object.entries(PACKED)) one(id, covers, HOME.get(covers[0])!, new THREE.Box3())
  for (const [id, y] of [['mouth', 0], ['house', 8], ['market', 15], ['field', 20], ['voice', 30], ['body', 40], ['sky', 46], ['lamp', 55]] as const) { const box = new THREE.Box3(new THREE.Vector3(-11, y, -11), new THREE.Vector3(11, y + 8, 11)); one(`shaft-${id}-far`, ['shaft'], 'gong', box, one(`shaft-${id}`, ['shaft'], 'gong', box)) }
  one('hold-out-far', ['hold-out'], 'hold', new THREE.Box3(), one('hold-out', ['hold-out'], 'hold', new THREE.Box3()))
  const h = Object.create(House.prototype) as Inside; Object.assign(h, { doors: new Held(), raw: new Set(), suites: l, e, awaited: new Map(), calls: 0, going: new THREE.Vector3(), pictures: { stream: () => {}, trim: () => {}, weight: 0 }, next: { want: () => {} }, way: null, goal: null, stands: () => {}, clear: (s: Part) => { thrown.push(s.id); s.state = 'away' }, bring: (s: Part) => { begun.push(s.id); s.state = 'coming' } })
  for (const [k, v] of [['held', 1e9], ['most', 3e9], ['small', false]] as const) Object.defineProperty(h, k, { value: v, configurable: true }); Object.defineProperty(h, 'count', { get: () => l.filter((s) => s.state === 'coming').length })
  const by = (id: string) => l.find((s) => s.id === id)!; for (const id of ['crossings', 'outside', 'hold-out-far']) by(id).state = 'here'; set({ zone: 'round' })
  const stand = (g: (typeof GATES)[number], back: number) => camera.position.set(g.at[0] - g.out[0] * back, P.EYE, g.at[1] - g.out[1] * back), none = () => false
  const look_ = (z: number, zone: P.ZoneId) => { set({ zone }); camera.position.set(0, P.EYE, z); e.sight = look({ x: 0, y: P.EYE, z }) as never }
  return { e, one, look_, h, l, by, begun, thrown, stand, step: (t: number) => h.holdDoors(t, none), turn: () => { h.stream(sees, null) } }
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
test('under the cover of a jump to a work whose eye stands in the open air, no storey of the shaft is waited for or begun, and the rooms of the Hold are', () => {
  const ask = (open: string | null) => { const m = museum(); for (const s of m.l) s.state = s.id.startsWith('hold') || s.id.startsWith('shaft') ? 'away' : 'here'; set({ zone: 'hold', open }); m.e.camera.position.set(-29.95, 3.96, -26.73); Object.assign(m.e, { hidden: true, unseen: true, sight: null, post: { shut: 0, fade: 0 } }); const h = m.h as unknown as { awaits(z: string, s: null, all: boolean, tube: boolean): string[] }, l = h.awaits('hold', null, false, true); for (let i = 0; i < 40; i++) m.h.stream(P.SEES.hold, null); return { l, begun: m.begun } }
  const without = ask(null), open = ask('d6a39f45'); set({ open: null, zone: 'round' }); assert.ok(without.l.some((id) => id.startsWith('shaft')), 'so this test can fail'); assert.deepEqual(open.l.filter((id) => id.startsWith('shaft')), []); assert.ok(open.l.some((id) => id.startsWith('hold-')), `${open.l}`); assert.deepEqual(open.begun.filter((id) => id.startsWith('shaft')), [], `${open.begun}`); assert.ok(open.begun.some((id) => id.startsWith('hold-')))
})
test('what a better place before an opened work needs comes when nothing else is on its way, and only where there is room for it', () => {
  let quiet = 0; for (const id of Object.keys(PACKED)) {
    const make = (held = 1e9) => { const m = museum(); m.look_(30, 'round'); for (const s of m.l) s.state = 'here'; m.by(id).state = 'away'; Object.defineProperty(m.h, 'held', { value: held, configurable: true }); Object.defineProperty(m.h, 'rank', { value: () => 5000 }) /* nothing about asks for it */; return m }, turns = (m: ReturnType<typeof museum>) => { for (let i = 0; i < 60; i++) m.turn(); return m.begun.includes(id) }, wish = (m: ReturnType<typeof museum>) => { Object.assign(m.h, { beside: new Set([id]) }); return m }
    if (turns(make())) continue; quiet++; assert.ok(turns(wish(make())), id); assert.ok(!turns(wish(make(2.99e9))), `${id}: nothing goes for it`)
    const m = wish(make()), other = m.l.find((s) => s.id !== id && s.id.startsWith('shaft') && !s.far)!; other.state = 'coming'; assert.ok(!turns(m), `${id}: behind all else`)
  }
  assert.ok(quiet > 0, `${quiet}`)
})
test('of two closed doors close together the nearest is the one that is asked for', () => {
  const m = museum(), d = m.h.doors, bells = new Set(P.PLAN.bells.map((b) => b.id as string)), g = GATES.find((q) => q.to === 'hold-bridge')!; d.on = true; d.step(0, (id) => !isLanding(id) /* the hall is here */, () => false, () => 0, 0); const p = { x: g.at[0], y: 0, z: g.at[1] + 0.36 }
  assert.ok(d.gates.some((q) => bells.has(q.to) && Math.hypot(p.x - q.at[0], p.z - q.at[1]) < 3), 'a bell is near too'); assert.ok(d.shove(p, 0.3, 1.7, 0.3)); assert.equal(d.asks, 'hold-bridge'); assert.equal(d.before({ x: 0, y: P.EYE, z: -23.6 }), NORTH); d.step(1, (id) => id !== NORTH && !isLanding(id), () => false, () => 0, 0); assert.equal(d.before({ x: 0, y: P.EYE, z: -23.6 }), 'hold-bridge', 'from the landing on')
  d.step(2, () => true, () => false, () => 0, 0); assert.equal(d.before({ x: 0, y: P.EYE, z: -23.3 }), 'round ahead', 'with the hall missing too, its own door is the nearest here'); assert.equal(d.before({ x: 0, y: P.EYE, z: -24.6 }), NORTH)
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

/** Somewhere in the storeys: the rooms named here are built besides, and the eye stands on the floor `y`. */
const above = (at: readonly [number, number, number], zone: P.ZoneId, rooms: Record<string, readonly string[]>) => {
  const m = museum(); for (const s of m.l) s.state = 'here'; for (const [id, covers] of Object.entries(rooms)) m.one(id, [...covers], HOME.get(covers[0])!, new THREE.Box3()); set({ zone }); m.e.camera.position.set(at[0], at[1] + P.EYE, at[2]); m.e.sight = look({ x: at[0], y: at[1] + P.EYE, z: at[2] }) as never; m.step(0)
  return { ...m, go: (n = 40) => { for (let i = 0; i < n; i++) m.h.stream(P.SEES[zone], m.e.sight) } }
}
test('on a landing of the storeys the stair one is about to step on comes before the far hull of the Hold, which waits half a minute for it at the most', () => {
  const make = () => { const m = above([0, 15.4, -23.9], 'treasury', { 'house-up-west': ['house-up-west', 'house-south'], 'market-up-east': ['market-up-east', 'market-north'] }); assert.ok((m.e.sight as unknown as { rooms: Set<string> }).rooms.has('hold-bridge')); m.by('market-up-east').state = 'here'; for (const id of ['hold-out', 'hold-out-far']) m.by(id).state = 'away'; return m }
  const m = make(); m.go(1); assert.deepEqual(m.begun, ['house-up-west']); m.go(); assert.ok(!m.begun.includes('hold-out-far'), `${m.begun}`); m.by('house-up-west').state = 'here'; m.go(); assert.ok(m.begun.includes('hold-out-far'), `${m.begun}`)
  const n = make(); n.by('house-up-west').state = 'coming'; assert.ok(!n.h.standIn(n.by('hold-out-far'))); const h = n.h as unknown as { stepsSince: number }; assert.ok(h.stepsSince > 0); h.stepsSince = performance.now() - 31000; assert.ok(n.h.standIn(n.by('hold-out-far')), 'one that does not come keeps it back for ever')
})
test('in a hall of the storeys the landings come before the bells behind the windows, and have the line for themselves; on a flight the hall at its end does', () => {
  const m = above([0, 15.4, 16], 'counter', { copper: ['copper'], 'market-up-west': ['market-up-west', 'market-south'] }); assert.ok(m.h.seen(m.by('copper'), (m.by('copper') as unknown as { places: unknown[] }).places[0], P.SEES.counter, m.e.sight)); m.go(1); assert.deepEqual(m.begun, ['market-up-west'])
  const s = m.by('market-up-west') as Part & { since: number }; s.since = performance.now() - 8000; m.go(); assert.deepEqual(m.begun, ['market-up-west'], 'eight seconds on a slow line'); s.since = performance.now() - 21000; m.go(); assert.ok(m.begun.includes('copper'), 'one that takes long no longer holds up the rest')
  const n = above([-23.9, 12.5, 2], 'treasury', { copper: ['copper'], 'mouth-up-east': ['mouth-up-east'], house: ['house-hall-north', 'house-hall-south'] }); n.go(1); assert.deepEqual(n.begun, ['house'])
})
test('on the ground floor and on the bridges the order is the old one', () => {
  for (const on of [['mouth-north'], ['mouth-south'], ['round'], ['cross-7'], ['hold-bridge'], ['gong'], []]) for (const r of P.LAYOUT.rooms) assert.equal(onward(on, [r.id]), null, `${on} ${r.id}`)
  assert.equal(onward(['market-north'], ['house-up-west']), 1); assert.equal(onward(['house-up-west'], ['house-hall-south']), 1.5); assert.equal(onward(['house-up-west'], ['mouth-up-east']), 2); assert.equal(onward(['house-up-west'], ['house-up-west']), null); assert.equal(onward(['house-up-west'], ['copper']), null)
})
test('whoever goes along a flight, over a landing or out of a hall comes to one room next, and the hall behind it after that; whoever turns round comes to the other', () => {
  const at = (x: number, y: number, z: number, wx: number, wz: number) => { const eye = { x, y: y + P.EYE, z }; return Object.fromEntries(ahead(P.SIGHT.standing(eye), eye, { x: wx, y: 0, z: wz })) }
  let n = 0; for (const d of P.LAYOUT.doors as unknown as { a: string; b: string; p: number[]; y?: number[] }[]) {
    if (!/^(?:fire|mouth|house|market|field|voice|body|sky)-up-(?:east|west)$/.test(d.a) || !/-(?:north|south)$/.test(d.b)) continue // the door at the top of each flight
    const top = d.y![1], hall = d.b.replace('-', '-hall-'), foot = (P.LAYOUT.doors as unknown as { a: string; b: string; p: number[] }[]).find((q) => q.b === d.a)!, side = Math.sign(foot.p[0] * d.p[1] - foot.p[1] * d.p[0]) || 1, r = Math.hypot(d.p[0], d.p[1]); void side
    for (let a = 0.15; a < 1; a += 0.2) { const u = Math.atan2(d.p[0], -d.p[1]), v = -0.35 * Math.sign(Math.sin(u - Math.atan2(foot.p[0], -foot.p[1]))) * a, x = Math.sin(u + v) * r, z = -Math.cos(u + v) * r, t = [Math.cos(u + v) * -Math.sign(v), Math.sin(u + v) * -Math.sign(v)], on = P.SIGHT.standing({ x, y: top - 0.6 * a + P.EYE, z }); if (on.join() !== d.a) continue
      n++; const up = at(x, top - 0.6 * a, z, t[0], t[1]), down = at(x, top - 0.6 * a, z, -t[0], -t[1]); assert.equal(up[d.b], 0, `${d.a} up: ${JSON.stringify(up)}`); if (P.LAYOUT.rooms.some((q) => q.id === hall)) assert.equal(up[hall], 0.5, `${d.a}: the hall behind the landing`); assert.equal(down[foot.a], 0, `${d.a} down: ${JSON.stringify(down)}`) }
  }
  assert.ok(n >= 16, `${n} places on the flights`)
  assert.deepEqual(at(0, 0, 22.5, 1, 0.2), { 'fire-up-east': 0, 'fire-north': 0.75 }); assert.deepEqual(at(0, 0, 22.5, 0, 1), {}, 'the bridges have their own order'); assert.equal(at(0, 15.4, 18, 0, 1)['market-south'], 0); assert.deepEqual(at(30, 0, 0, -1, 0), {})
})
test('the next room begins at once beside whatever is on its way, and until it is here no far bell and no far storey begins: down to the Fire, up to the Market and to the Lamp', () => {
  const bells = { silver: ['silver'], bidri: ['bidri'], gold: ['gold'] }
  for (const [name, spot, way, rooms, want] of [
    ['the Fire', [0, 0, 22.5], [1, 0, 0.2], { 'fire-up-east': ['fire-up-east', 'fire-north'], fire: ['fire-hall-north', 'fire-hall-south'] }, ['fire-up-east']],
    ['the Fire, on the flight', [16.97, -4.5, 16.97], [1, 0, -1], { fire: ['fire-hall-north', 'fire-hall-south'] }, ['fire']],
    ['the Market', [-16.97, 12, -16.97], [1, 0, -1], { 'market-up-east': ['market-up-east', 'market-north'], market: ['market-hall-north', 'market-hall-south'] }, ['market-up-east', 'market']],
    ['the Lamp', [16.97, 52, 16.97], [-1, 0, 1], { 'last-steps': ['lamp-north', 'lamp-south'], lamp: ['lamp-hall-north', 'lamp-hall-south'] }, ['last-steps', 'lamp']]
  ] as unknown as [string, [number, number, number], [number, number, number], Record<string, string[]>, string[]][]) {
    const m = above(spot, 'treasury', { ...bells, ...rooms }); set({ phase: 'walk' }); try {
      const h = m.h as unknown as { going: THREE.Vector3; waySince: number }; h.going.set(...way).multiplyScalar(1.4); m.by('silver').state = 'coming'; m.by('gold').state = 'coming'; for (const q of m.l) if (/^shaft-.*-far$/.test(q.id)) { q.state = 'away'; m.by(q.id.slice(0, -4)).state = 'away' }
      m.go(); assert.deepEqual(m.begun.filter((id) => !rooms[id]), [], `${name}: ${m.begun}`); assert.deepEqual(m.begun.slice(0, want.length), want, name)
      for (const id of [...Object.keys(rooms), 'silver', 'gold']) m.by(id).state = 'here'; m.go(); assert.ok(m.begun.length > want.length, `${name}: when it is here the rest follows`)
      m.begun.length = 0; for (const q of m.l) q.state = 'here'; const [late] = Object.keys(rooms); Object.assign(m.by(late), { state: 'coming', since: performance.now() - 31000 }); m.by('bidri').state = 'away'; h.waySince = performance.now() - 31000; m.go(); assert.ok(m.begun.some((id) => !rooms[id]), `${name}: a room that never comes keeps nothing back for ever`)
    } finally { set({ phase: 'loading' }) }
  }
})
test('at every door the view waits from the closed leaf on, not from the border behind it, and only for whoever walks into the leaf', () => {
  const shapes = new Map(P.LAYOUT.rooms.map((r) => [r.id as string, outline(r.shape)])), bells = new Set(P.PLAN.bells.map((b) => b.id as string)), level = (id: string, at: readonly number[]) => { const y = (P.LAYOUT.rooms.find((r) => r.id === id) as { y?: unknown }).y ?? 0; return typeof y === 'function' ? (y as (x: number, z: number) => number)(at[0], at[1]) : (y as number) }
  interface Walks { passes(eye: THREE.Vector3 | null): void; past: { leaf: unknown } | null; hides(leaf: unknown, s: Part): boolean }
  let n = 0, gap = 0; set({ phase: 'walk' }); try {
    for (const d of P.LAYOUT.doors as unknown as { a: string; b: string; p: [number, number]; q: [number, number]; w: number }[]) for (const from of [d.a, d.b]) {
      const way = ends([d], new Set([from]), () => false, (id, x, z) => !!shapes.get(id)?.holds(x, z))[0]; if (!way || [way.to, from].some((id) => bells.has(id) || id === 'gong')) continue; n++
      const floor = level(from, way.at), name = `${from} to ${way.to}`, m = museum(), a = m.one('near', [from], HOME.get(from)!, new THREE.Box3()), b = m.one('next', [way.to], HOME.get(way.to)!, new THREE.Box3()), leaf = new THREE.Object3D(); leaf.userData = { dusk: way.to, leaf: { way, level: floor } }; for (const s of m.l) if (s !== a) s.places.length = s === b ? 1 : 0; a.places[0].steps = [leaf]; for (const s of m.l) s.state = 'here'; b.state = 'away'
      const h = m.h as unknown as Walks, at = (k: number) => { const x = way.at[0] + way.out[0] * k, z = way.at[1] + way.out[1] * k; return new THREE.Vector3(x, P.groundY(x, z, floor) + P.EYE, z) }, zone = P.zoneIn(at(-0.6).x, floor + 0.2, at(-0.6).z), waits = () => !!h.past && h.hides(h.past.leaf, b) && m.h.needed(b, zone, null)
      const border = (() => { for (let k = 0; k < 3; k += 0.02) { const e = at(k); if (P.zoneIn(e.x, e.y - P.EYE + 0.2, e.z) !== zone) return k } return 0 })(); gap = Math.max(gap, border)
      h.passes(null); for (let k = -1.2; k < Math.max(border, 1.2); k += 0.11) { h.passes(at(k)); if (k < -0.1) assert.ok(!waits(), `${name}: too early, ${k}`); else if (k > -0.07) assert.ok(waits(), `${name}: in the air ${k} m behind the end of the way`) }
      h.passes(at(1)); b.state = 'here'; assert.ok(!waits(), name); h.passes(at(1)); b.state = 'away'; h.passes(at(1)); assert.ok(!waits(), `${name}: who is through is not called back`)
      h.passes(null); for (let k = 1.2; k > -1; k -= 0.11) { h.passes(at(k)); assert.ok(!waits(), `${name}: who comes from behind`) } h.passes(at(0.2)); assert.ok(waits(), name); Object.assign(b, { gave: true }); h.passes(at(0.3)); assert.ok(!waits(), `${name}: given up`); h.passes(null)
    }
  } finally { set({ phase: 'loading' }) }
  assert.ok(n > 200, `${n} doors`); assert.ok(gap > 0.5 && gap < 2.4, `${gap}`)
})
test('a leaf stays closed for the works in sight behind it, for half a minute at the most, an open one is never closed again for them, and whoever walks into it waits there', () => {
  set({ phase: 'walk', zone: 'treasury' }); try {
    const way = { from: 'market-north', to: 'market-hall-north', at: [0, -20], out: [0, 1], wide: 2 }, m = museum(), a = m.one('near', ['market-north'], 'treasury', new THREE.Box3()), b = m.one('next', ['market-hall-north'], 'counter', new THREE.Box3()), leaf = new THREE.Object3D(); for (const s of m.l) { s.state = 'here'; if (s !== a) s.places.length = s === b ? 1 : 0 } a.places[0].steps = [leaf]; leaf.userData = { dusk: way.to, leaf: { way, level: 15.4 } }
    const h = m.h as unknown as { wanted: { zone: string; eye: { z: number } } | null; allFrom: (e: { x: number; y: number; z: number }, z: P.ZoneId) => boolean; leafOpen(m: THREE.Object3D): boolean; halts: boolean; passes(e: THREE.Vector3 | null): void }, eye = m.e.camera.position, all = { are: false }, asked: [number, string][] = [], again = () => { leaf.userData.bare = undefined }; h.allFrom = (e, z) => { asked.push([e.z, z]); return all.are }; const wants = () => h.wanted as { zone: string; eye: { z: number } } | null
    eye.set(0, 15.4 + P.EYE, -40); assert.equal(h.leafOpen(leaf), false); assert.deepEqual(asked[0], [-19, 'counter'], 'looked at from behind the door'); assert.ok(!leaf.userData.near, 'the half minute begins when somebody is near'); assert.ok(!wants())
    eye.z = -22; assert.equal(h.leafOpen(leaf), false); assert.ok(leaf.userData.near); h.passes(eye.clone()); assert.ok(!h.halts); assert.deepEqual([wants()?.zone, wants()?.eye.z], ['counter', -19], 'its works are fetched for the place behind it, not before it'); eye.z = -19.8; h.passes(eye.clone()); assert.ok(h.halts, 'who walks into it waits'); all.are = true; again(); assert.ok(!h.halts); h.passes(eye.clone()); assert.equal(h.leafOpen(leaf), true)
    all.are = false; again(); assert.equal(h.leafOpen(leaf), true, 'open is open'); b.state = 'away'; assert.equal(h.leafOpen(leaf), false); assert.ok(!h.halts, 'that is the room, not its works'); b.state = 'here'; again(); assert.equal(h.leafOpen(leaf), false); leaf.userData.near = performance.now() - 31000; assert.equal(h.leafOpen(leaf), true, 'not for ever')
  } finally { set({ phase: 'loading' }) }
})
test('files of other rooms that are still on their way are broken off for the next room, each twice at the most, and never those of the room itself', () => {
  const rooms = { 'fire-up-east': ['fire-up-east', 'fire-north'], silver: ['silver'], bidri: ['bidri'] }, m = above([0, 0, 22.5], 'treasury', rooms); set({ phase: 'walk' }); try {
    (m.h as unknown as { going: THREE.Vector3 }).going.set(1.4, 0, 0.3); const cuts = { silver: 0, bidri: 0, 'fire-up-east': 0 } as Record<string, number>, begin = (id: string) => { const s = m.by(id) as unknown as { state: string; stop: AbortController | null }; s.state = 'coming'; s.stop = new AbortController(); s.stop.signal.addEventListener('abort', () => { cuts[id]++; s.state = 'away'; s.stop = null }) }
    begin('silver'); (m.by('bidri') as unknown as { state: string }).state = 'coming'; m.go(1); assert.deepEqual(cuts, { silver: 1, bidri: 0, 'fire-up-east': 0 }, 'bidri has its files and goes on'); begin('fire-up-east'); for (let i = 0; i < 4; i++) { begin('silver'); m.go() } assert.deepEqual(cuts, { silver: 2, bidri: 0, 'fire-up-east': 0 })
    m.by('fire-up-east').state = 'here'; Object.assign(m.by('silver'), { cuts: 0 }); begin('silver'); m.go(); assert.equal(cuts.silver, 2, 'the way is free again')
  } finally { set({ phase: 'loading' }) }
})
test('light forms that are held back for another take no place in the row: the one that is waited for begins beside four of them', () => {
  const names = ['bidri', 'brass', 'bronze', 'copper', 'gold'], m = above([0, 15.4, -23.9], 'treasury', {}), pic = (o: object) => ({ short: true, top: 99, want: 0, urgent: false, ahead: false, failed: 0, stop: null, bytes: 0, ...o }), far = names.map((id) => m.one(`${id}-far`, [id], HOME.get(id)!, new THREE.Box3(), m.one(id, [id], HOME.get(id)!, new THREE.Box3()))), h = m.h as unknown as { stuck(s: Part): boolean; pictures: { bound: boolean } }
  Object.assign(m.e, { hidden: true, post: { fade: 1, shut: 0 } }); const gold = far[4]; for (const f of far.slice(0, 4)) Object.assign(f, { state: 'coming', pictures: [pic({})] }); Object.defineProperty(m.h, 'needed', { value: (s: Part) => s === gold }); m.go(); assert.ok(h.pictures.bound); assert.ok(far.slice(0, 4).every((f) => h.stuck(f))); assert.ok(m.begun.includes('gold-far'), `${m.begun}`)
  const n = above([0, 15.4, -23.9], 'treasury', {}), l = [...names, 'iron'].map((id) => n.one(`${id}-far`, [id], HOME.get(id)!, new THREE.Box3(), n.one(id, [id], HOME.get(id)!, new THREE.Box3()))); Object.assign(n.e, { hidden: true, post: { fade: 1, shut: 0 } }); for (const f of l.slice(0, 4)) Object.assign(f, { state: 'coming', pictures: [pic({})] }); Object.defineProperty(n.h, 'needed', { value: (s: Part) => s === l[4] }); Object.defineProperty(n.h, 'early', { value: (s: Part) => (s === l[5] ? 10 : null) }); n.go(); assert.deepEqual(n.begun, ['gold-far'], 'and nobody else has these places, though he may come in the dark')
  for (const o of [{ urgent: true }, { ahead: true }, { stop: {} }, { short: false, top: 1 }]) { Object.assign(far[0], { pictures: [pic(o)] }); assert.ok(!h.stuck(far[0]), JSON.stringify(o)) } h.pictures.bound = false; Object.assign(far[0], { pictures: [pic({})] }); assert.ok(!h.stuck(far[0]))
})
test('while the leaf waits for the works behind it they are fetched, though the dark keeps the line for the zone before it', async () => {
  const { Engine } = await import('../../src/metal/engine/engine'), { Works } = await import('../../src/metal/engine/works'), asked: string[] = [], work = (id: string, zone: string, z: number) => ({ id, far: null, near: null, full: null, lost: -1e9, state: 0, radius: 0.5, slot: { room: zone, zone, x: 0, y: 15.4, z } }), here = work('on the landing', 'treasury', -23), there = work('in the hall', 'counter', -17), all = [here, there]
  const w = Object.create(Works.prototype) as { stream(s: readonly string[], most: number, v: object | null): void; lacks(e: object, z: string[], r: null): boolean }; Object.assign(w, { busy: 0, placed: new Map(all.map((q) => [q.id, q])), large: new Map(), e: { house: { hallFirst: false }, camera: { position: { x: 0, y: 17, z: -20 }, matrixWorld: { elements: [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1] } } } /* it looks at the leaf */, tidy: () => {}, due: () => () => 'far', folded: () => false, apart: (q: { slot: { z: number } }) => Math.abs(q.slot.z + 20), fetch: (q: { id: string; state: number }) => { asked.push(q.id); q.state = 3 } })
  const eye = { x: 0, y: 17, z: -19 }, house = { wanted: { eye, zone: 'counter' } as object | null, halts: true, keeps: true, waitedIn: () => null }, e = Object.create(Engine.prototype) as { behindLeaf(z: string): { zones: string[] } | null }, own = { are: true }; Object.assign(e, { house, own: () => own.are })
  const before = { eye: { ...eye, z: -21 }, zones: ['treasury'], rooms: null, only: 'treasury' }; Object.assign(here, { far: {} }); assert.ok(w.lacks(eye, ['counter'], null)); w.stream(['treasury', 'counter'], 12, before); assert.deepEqual(asked, [], 'that was the idle line'); w.stream(['treasury', 'counter'], 12, e.behindLeaf('treasury')); assert.deepEqual(asked, ['in the hall'])
  house.halts = false; assert.deepEqual(e.behindLeaf('treasury')?.zones, ['counter'], 'on the way to the leaf already'); own.are = false; assert.equal(e.behindLeaf('treasury'), null, 'but after those where one stands'); own.are = true; house.keeps = false; assert.equal(e.behindLeaf('treasury'), null); house.wanted = null; house.halts = true; assert.equal(e.behindLeaf('treasury'), null)
})
test('in the dark before the stairs the skins of a storey that is only on its way do not go before those of the stairs', () => {
  const m = above([0.94, 0, 23.94], 'treasury', { 'fire-up-east': ['fire-up-east', 'fire-north'] }), pic = () => ({ urgent: false, ahead: false }), stairs = m.by('fire-up-east'), field = m.by('shaft-field-far'), voice = m.by('shaft-voice-far'), h = m.h as unknown as { hasten(): void }; for (const s of [stairs, field, voice]) Object.assign(s, { state: 'coming', pictures: [pic()] }); const marks = (s: Part) => { const [p] = (s as unknown as { pictures: { urgent: boolean; ahead: boolean }[] }).pictures; return [p.urgent, p.ahead] }
  Object.defineProperty(m.h, 'early', { value: (s: Part) => (s === field ? 40 : s === voice ? 50 : null) }); const need = new Set([stairs]); Object.defineProperty(m.h, 'needed', { value: (s: Part) => need.has(s) }); Object.assign(m.e, { hidden: true, post: { fade: 1, shut: 0 } })
  h.hasten(); assert.deepEqual(marks(stairs), [true, true]); assert.deepEqual([marks(field), marks(voice)], [[true, false], [true, false]], 'they fill the line behind it'); need.add(field.far!); h.hasten(); assert.deepEqual(marks(field), [true, true], 'the light form of one that ends the dark'); assert.deepEqual(marks(voice), [true, false])
})
test('while something is waited for in the dark the line is never idle: after a moment without a byte what held it back is let go, and what is waited for begins first', () => {
  type Net = { darkSince: number; freed_: number; pictures: { only: string | null; bound: boolean }; stuck(s: Part): boolean }; const pic = () => ({ short: true, top: 99, want: 0, urgent: false, ahead: false, failed: 0, stop: null, bytes: 0 }), rooms = { copper: ['copper'], silver: ['silver'], iron: ['iron'], brass: ['brass'], bidri: ['bidri'], bronze: ['bronze'], market: ['market-hall-south'] }
  for (const post of [{ fade: 1, shut: 0 }, { fade: 0, shut: 0 }]) for (const zone of ['counter', 'treasury'] as const) {
    const m = above(zone === 'counter' ? [0, 15.4, 16] : [0, 15.4, 23.9], zone, rooms), h = m.h as unknown as Net, want = m.by('market'), others = ['copper', 'silver', 'iron', 'brass', 'bidri', 'bronze'].map((id) => m.by(id)), say = `${zone} ${post.fade}`; Object.defineProperty(m.h, 'needed', { value: (s: Part) => s === want && s.state !== 'here' }); Object.assign(m.e, { hidden: true, unseen: true, post }); h.stuck = () => false
    for (const s of others) Object.assign(s, { state: 'coming', pictures: [pic()] }); m.go(); assert.ok(h.pictures.bound, say); assert.equal(h.pictures.only, 'dark'); assert.ok(h.darkSince > 0); m.begun.length = 0; want.state = 'away'; h.darkSince = performance.now() - 1600; m.go(12); assert.equal(m.begun[0], 'market', `${say}: ${m.begun}`); assert.ok(!h.pictures.bound); assert.equal(h.pictures.only, null)
    h.darkSince = performance.now(); h.freed_ = performance.now() - 5100; m.go(1); assert.ok(h.pictures.bound, `${say}: the order holds again`); want.state = 'here'; m.go(1); assert.equal(h.darkSince, 0, 'nothing is waited for')
  }
})
test('the picture is dark with an open card as well as without one', async () => {
  const { Engine } = await import('../../src/metal/engine/engine'), e = Object.create(Engine.prototype) as { hidden: boolean }, is = (o: object) => { for (const [k, value] of Object.entries({ eyes: null, stocked: true, inspect: null, post: { shut: 1, fade: 1 }, ...o })) Object.defineProperty(e, k, { value, configurable: true }); return e.hidden }
  for (const inspect of [null, {}]) { assert.equal(is({ inspect }), false); assert.equal(is({ inspect, post: { shut: 0, fade: 1 } }), true); assert.equal(is({ inspect, post: { shut: 1, fade: 0 } }), true); assert.equal(is({ inspect, stocked: false, post: { shut: 0, fade: 1 } }), false) }
})
test('under the cover of a jump the line carries only what the cover waits for: nothing is sharpened and no other room comes until that is here', () => {
  const m = above([0, 15.4, 16], 'counter', { 'market-far-end': ['market-hall-north'], market: ['market-hall-south'], copper: ['copper'], silver: ['silver'] }), pictures = (m.h as unknown as { pictures: { only: string | null; bound: boolean } }).pictures, copper = m.by('copper') as unknown as { state: string; stop: AbortController | null }; Object.assign(m.e, { hidden: true, unseen: true, post: { fade: 0, shut: 0 } }); copper.state = 'coming'; copper.stop = new AbortController()
  assert.ok(m.h.needed(m.by('market'), 'counter', m.e.sight)); m.go(); assert.deepEqual([pictures.only, pictures.bound], ['dark', true]); assert.ok(copper.stop.signal.aborted, 'what was on its way for another room'); assert.ok(m.begun.includes('market'), `${m.begun}`); assert.ok(!m.begun.includes('silver'), `${m.begun}`)
  for (const s of m.l) if (s.id !== 'silver') s.state = 'here'; m.go(); assert.deepEqual([pictures.only, pictures.bound], [null, false])
})
test('skins of far bells on their way are broken off for the next room too, those it waits for never', async () => {
  const { Pictures } = await import('../../src/metal/engine/light'), pic = (o: object) => ({ short: true, want: 0, stop: new AbortController(), cuts: 0, turning: false, ...o }), own = pic({ ahead: true }), far = pic({}), fine = pic({ short: false }), feet = pic({ short: false, blurred: true }), p = Object.create(Pictures.prototype) as { only: string | null; bound: boolean; all: Map<string, object>; cut(waited: boolean): void }
  const cut = () => [own, far, fine, feet].map((q) => q.stop.signal.aborted); Object.assign(p, { all: new Map([own, far, fine, feet].map((q, i) => [`${i}`, q])), only: 'way', bound: false }); p.cut(true); assert.deepEqual(cut(), [false, false, false, false], 'its shapes are here, and the rest goes on'); p.bound = true; p.cut(false); assert.deepEqual(cut(), [false, true, true, false])
  for (const q of [far, fine]) q.stop = new AbortController(); p.cut(false); for (const q of [far, fine]) q.stop = new AbortController(); p.cut(false); assert.deepEqual(cut(), [false, false, false, false], 'twice at the most')
})
test('forty files that wait for a place ask for their turn, and the rooms are looked at once for all of them; whoever has gone to another hall has it reckoned anew', () => {
  const m = museum(); m.by('crossings').state = 'away'; set({ zone: 'round' }); let n = 0; const h = m.h as unknown as { waitedFor(u: string): boolean; needed(s: Part): boolean }, own = h.needed.bind(m.h) as (...a: unknown[]) => boolean; m.l.forEach((s, i) => Object.assign((s as unknown as { info: { glb: string } }).info, { glb: `/rooms/${i}.glb` })); Object.assign(m.h, { needed: (...a: unknown[]) => { n++; return own(...a) } })
  const said = m.l.map((_, i) => h.waitedFor(`/rooms/${i}.glb`)); const once = n; for (let k = 0; k < 40; k++) h.waitedFor(`/rooms/${k}.glb`); assert.equal(n, once); assert.ok(once <= m.l.length * 2, `${once}`); assert.ok(said.some(Boolean)); set({ zone: 'hold' }); h.waitedFor('/rooms/0.glb'); assert.ok(n > once); set({ zone: 'round' })
})
test('a door one is set down before opens under the cover: what it hides is waited for and fetched, and the time that ends the wait on foot does not run', () => {
  const m = museum(), way = { from: 'market-north', to: 'market-hall-north', at: [0, -20], out: [0, 1], wide: 2 }, a = m.one('near', ['market-north'], 'treasury', new THREE.Box3()), b = m.one('next', ['market-hall-north'], 'counter', new THREE.Box3()), y = 15.4, dark = { value: 1 }, leaf = Object.assign(new THREE.Object3D(), { material: { uniforms: { uDusk: dark } } })
  for (const s of m.l) { s.state = 'here'; if (s !== a) s.places.length = s === b ? 1 : 0 } a.places[0].steps = [leaf]; leaf.userData = { dusk: way.to, leaf: { way, level: y } }; b.state = 'away'
  const h = m.h as unknown as { shutAhead: boolean; ahead_: null; allFrom(): boolean; needed(s: Part, z: P.ZoneId, sight: null, all: boolean, tube: boolean): boolean }, visitor = { pos: { x: 0, y, z: -24 }, yaw: Math.PI }, asks = () => { h.ahead_ = null; return h.shutAhead }; let works = false; h.allFrom = () => works
  Object.assign(m.e, { hidden: true, unseen: true, visitor, post: { fade: 0, shut: 1 } }); m.e.camera.position.set(0, y + P.EYE, -24); set({ phase: 'walk', zone: 'treasury' }); try {
    assert.equal(asks(), true); assert.ok(h.needed(b, 'treasury', null, false, true), 'the cover waits for the hall behind it'); visitor.yaw = 0; assert.equal(asks(), false, 'who looks the other way does not'); visitor.yaw = Math.PI
    b.state = 'here'; assert.equal(asks(), true, 'its works are not here'); leaf.userData.near = performance.now() - 60000; leaf.userData.bare = undefined; assert.equal(asks(), true, 'under the cover the time does not run'); set({ eager: true }); assert.equal(asks(), false, 'who would not wait does not'); set({ eager: false })
    works = true; leaf.userData.bare = undefined; assert.equal(asks(), true, 'it is still drawn shut'); dark.value = 0; assert.equal(asks(), false)
    b.state = 'away'; leaf.userData.went = false; Object.assign(b, { gave: true }); assert.equal(asks(), false, 'a hall that will not come holds nobody')
  } finally { set({ phase: 'loading', zone: 'round', eager: false }) }
})
test('when the hall is whole under the cover and only works are lacking, they have the line for themselves: nothing is sharpened and no other hall comes', () => {
  const m = museum(), pictures = (m.h as unknown as { pictures: { only: string | null; bound: boolean } }).pictures, h = m.h as unknown as { workless: boolean }; for (const s of m.l) s.state = s.id === 'silver' ? 'away' : 'here'; Object.assign(m.e, { hidden: true, unseen: true, post: { fade: 0, shut: 1 } })
  h.workless = true; for (let i = 0; i < 40; i++) m.turn(); assert.deepEqual([pictures.only, pictures.bound], ['dark', true]); assert.deepEqual(m.begun, []); h.workless = false; m.turn(); assert.deepEqual([pictures.only, pictures.bound], [null, false])
})
test('under the cover over the view from the air only what is seen from there is asked for, as in the dark of the engine', () => {
  const m = museum(), h = m.h as unknown as { dim: boolean; covered: boolean }; Object.assign(m.e, { hidden: true, flight: null, post: { fade: 0, shut: 1 } }); assert.deepEqual([h.dim, h.covered], [false, true]); Object.assign(m.e, { flight: 'chain' }); assert.deepEqual([h.dim, h.covered], [true, false]); Object.assign(m.e, { hidden: false }); assert.equal(h.dim, false)
})
test('what lies behind each of the two porch doors is reckoned once while nothing changes, though both are asked for in every picture, and is the same as when it is reckoned anew', () => {
  type Dark = { darkBehind(id: string): Part[]; needed(...a: unknown[]): boolean }; const DOORS = ['mouth-south', 'mouth-north'], here = (m: ReturnType<typeof museum>, l: readonly string[]) => { m.e.camera.position.set(0, P.EYE, 100); set({ zone: 'link' }); for (const s of m.l) s.state = l.includes(s.id) ? 'here' : 'away' }
  const anew = (l: readonly string[], id: string) => { const m = museum(); here(m, l); return (m.h as unknown as Dark).darkBehind(id).map((s) => s.id) }
  const m = museum(), h = m.h as unknown as Dark, own = h.needed.bind(m.h); let n = 0; Object.assign(m.h, { needed: (...a: unknown[]) => { n++; return own(...a) } }); const some = m.l.filter((_, i) => i % 3 === 0).map((s) => s.id), all = m.l.map((s) => s.id); let found = 0
  for (const l of [[], ['outside'], some, all, ['outside']]) { here(m, l); n = 0; const said = DOORS.map((id) => h.darkBehind(id)), once = n; for (let k = 0; k < 5; k++) for (const [i, id] of DOORS.entries()) assert.equal(h.darkBehind(id), said[i]); assert.equal(n, once, 'nothing is reckoned a second time'); DOORS.forEach((id, i) => assert.deepEqual(said[i].map((s) => s.id), anew(l, id), `${id}: ${l}`)); if (once) found++ }
  assert.ok(found >= 4, `${found}: so this test can fail`); set({ zone: 'round' })
})
test('the doors from the hall below to the bridges stay shut, feet and leaf alike, until the last bell one sees through them is here: nobody walks into a shut leaf and stands in the black; all of it is fetched side by side, and the words count one whole', () => {
  const SOUTH = landingGates(P.LAYOUT.doors).find((g) => g.to.startsWith('cross-'))!
  for (const [gate, room, zone] of [[NORTHERN, 'mouth-north', 'drawers'], [SOUTH, 'mouth-south', 'treasury']] as const) {
    const m = museum(), to = gate.to.replace(' ahead', ''), way = { from: room, to, at: [gate.at[0] + gate.out[0] * 0.3, gate.at[1] + gate.out[1] * 0.3], out: gate.out, wide: gate.wide }, leaf = new THREE.Object3D(); leaf.userData = { dusk: to, air: true, leaf: { way, level: 0 } }
    m.one(`stairs ${room}`, [room], zone, new THREE.Box3()).places[0].steps = [leaf]; for (const b of ['bidri', 'copper']) m.one(`${b}-far`, [b], b, new THREE.Box3(), m.one(b, [b], b, new THREE.Box3()))
    const h = m.h as unknown as { leafOpen(m: THREE.Object3D): boolean; passes(e: THREE.Vector3 | null): void; past: unknown; gateWaits: number | null; gateTo: string }, eye = m.e.camera.position, d = m.h.doors; d.on = true
    /** Walks straight on for three metres: where the feet end, and whether the eye was behind a shut leaf. */
    const walk = () => { let dark = false; for (let k = -1.5; k < 1.5; k += 0.05) { const p = { x: gate.at[0] + gate.out[0] * k, y: 0, z: gate.at[1] + gate.out[1] * k }; if (d.shove(p, 0.3, 1.7, 0.3)) return { k, dark }; eye.set(p.x, P.EYE, p.z); h.passes(eye.clone()); dark ||= !!h.past } return { k: Infinity, dark } }
    set({ phase: 'walk', zone }); try {
      for (const s of m.l) if (!/^(?:bidri|copper)/.test(s.id)) s.state = 'here'
      m.e.camera.lookAt(0, 0, 0); eye.set(gate.at[0] - gate.out[0] * 1.5, P.EYE, gate.at[1] - gate.out[1] * 1.5); m.e.camera.rotation.set(0, Math.atan2(-gate.out[0], -gate.out[1]), 0); m.e.camera.updateMatrixWorld(); const said: [string, number | null][] = []
      m.step(0); h.passes(null); h.passes(eye.clone()); assert.equal(h.leafOpen(leaf), false, `${room}: without the bells the leaf is shut`); let w = walk(); assert.ok(w.k < 1.5 && !w.dark, `${room}: the feet stop before the shut leaf, at ${w.k}, dark: ${w.dark}`); said.push([h.gateTo, h.gateWaits])
      m.begun.length = 0; m.by('crossings').state = m.by('outside').state = 'coming'; m.step(10); eye.set(gate.at[0] - gate.out[0], P.EYE, gate.at[1] - gate.out[1]); m.turn(); assert.ok(['bidri-far', 'copper-far'].every((id) => m.begun.includes(id)), `${room}: both bells begin beside the bridge: ${m.begun}`)
      for (const s of m.l) if (!/^(?:bidri|copper)/.test(s.id)) s.state = 'here'
      for (const id of ['bidri-far', 'copper-far']) { m.step(1000); assert.equal(h.leafOpen(leaf), false, `${room}: ${id} is lacking`); w = walk(); assert.ok(w.k < 1.5 && !w.dark, `${room}: ${id}`); m.by(id).state = 'here'; m.step(2000); if (id === 'bidri-far') said.push([h.gateTo, h.gateWaits]) }
      assert.equal(new Set(said.map(([z]) => z)).size, 1, `one name: ${JSON.stringify(said)}`); assert.ok(said.every(([, k]) => k !== null && k < 1) && said[1][1]! > said[0][1]!, `one whole that grows: ${JSON.stringify(said)}`)
      assert.equal(h.leafOpen(leaf), true, `${room}: all is here`); m.step(4000); eye.set(gate.at[0] - gate.out[0] * 1.5, P.EYE, gate.at[1] - gate.out[1] * 1.5); h.passes(null); h.passes(eye.clone()); assert.deepEqual(walk(), { k: Infinity, dark: false }, `${room}: and one walks out in the light`)
      const n = m.by('copper-far'); n.state = 'away'; n.gave = true; m.step(6000); assert.ok(!d.shut(gate.to), `${room}: a bell that will not come holds nobody`)
    } finally { set({ phase: 'loading', zone: 'round' }) }
  }
})
test('a floor under which the sky is mirrored shows the shut leaves that stand before that sky', async () => {
  const { readFileSync } = await import('node:fs'), rooms = (JSON.parse(readFileSync('public/rooms/index.json', 'utf8')) as { rooms: Record<string, { polished?: { open?: number[] }; covers: string[]; bounds: { min: number[]; max: number[] } }> }).rooms, LAYER = 5; let seen = 0
  for (const id of ['bidri', 'brass', 'copper']) {
    const m = museum(), s = m.one(id, [id], id, new THREE.Box3()) as Part & { info: object; shapes?: unknown }, p = s.places[0] as unknown as { shapes: THREE.Object3D[]; steps: THREE.Mesh[]; turn: THREE.Matrix4; covers: string[] }; Object.assign(s.info, rooms[id]); Object.assign(p, { id, turn: new THREE.Matrix4(), shapes: [new THREE.Group()] }); m.e.tier = 'medium'
    const h = m.h as unknown as { given(p: object): object; close(s: object, p: object, c: Map<string, object>): void }; h.given = () => ({ uExpo: { value: 1 } }); h.close(s, p, new Map())
    const leaves = p.steps.filter((q) => q.userData.leaf || q.userData.mouth); assert.ok(leaves.length >= 2, `${id}: ${p.steps.map((q) => q.name)}`); for (const q of leaves) { seen++; assert.equal((q.layers.mask & (1 << LAYER)) !== 0, !!rooms[id].polished?.open, `${id}: ${q.name}`) }
  }
  assert.ok(seen >= 6)
})
test('the floors of Bidri and Brass show the bells beside them too, in the form the eye has of them, and no other floor does', () => {
  const m = museum(), mesh = () => new THREE.Mesh(new THREE.BoxGeometry()), light = mesh(), whole = mesh(), own = mesh(), inner = mesh(), near = m.one('silver', ['silver'], 'silver', new THREE.Box3()), iron = m.one('iron', ['iron'], 'iron', new THREE.Box3()), far = m.one('iron-far', ['iron'], 'iron', new THREE.Box3(), iron), bidri = m.one('bidri', ['bidri'], 'bidri', new THREE.Box3()), sees = (o: THREE.Mesh) => (o.layers.mask & (1 << 5)) !== 0
  const h = m.h as unknown as { walled(open: boolean): void; hulls: WeakMap<object, unknown> }; h.hulls = new WeakMap(); m.l.splice(0, m.l.length, near, iron, far, bidri); for (const s of [near, far, bidri]) s.state = 'here'
  Object.assign(far.places[0], { shapes: [light], outer: [] }); Object.assign(near.places[0], { shapes: [inner], outer: [whole] }); Object.assign(bidri.places[0], { shapes: [], outer: [own] }); set({ zone: 'bidri' }); try {
    h.walled(true); assert.deepEqual([light, whole, own, inner].map(sees), [true, true, false, false]); assert.ok([light, whole].every((o) => o.layers.isEnabled(0)), 'the eye sees them as before')
    const again = mesh(); Object.assign(far.places[0], { shapes: [again] }); h.walled(true); assert.ok(sees(again), 'a form that came anew'); h.walled(false); assert.ok(![again, whole, own].some(sees))
  } finally { set({ zone: 'round' }) }
})

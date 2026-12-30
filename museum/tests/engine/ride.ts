import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { BOARD, onSill, overSill, WAIT } from '../../src/metal/engine/sill'
import { Held } from '../../src/metal/engine/held'
import { peopled } from '../../src/metal/engine/folk'
import { get, set } from '../../src/metal/engine/state'
import { Body, REST } from '../../src/metal/world/body'
import { colliderOf, roughOf } from '../../src/metal/world/rough'
import { dockFor, FLOORS, LAYOUT, MUSEUM, SHAFT, THE_GONG, ZONES } from '../../src/metal/world/plan'
import { Stroll, Way, type Spot } from '../../src/metal/world/way'
import { atGate, onGong, toGong } from '../../src/metal/ui/onGong'
import { setPrefs } from '../../src/metal/ui/prefs'

/* a page without a browser: pictures come when the test asks for them */
const real = performance.now.bind(performance), began = real(); let now = 0; const due: ((t: number) => void)[] = [], on = new Map<string, ((e: unknown) => void)[]>(), target = { addEventListener: (k: string, f: (e: unknown) => void) => void on.set(k, [...(on.get(k) ?? []), f]), removeEventListener: (k: string, f: (e: unknown) => void) => void on.set(k, (on.get(k) ?? []).filter((x) => x !== f)) }
Object.defineProperty(performance, 'now', { value: () => now + real() - began, configurable: true })
Object.assign(globalThis, { window: Object.assign(target, { setTimeout: () => 0, clearTimeout: () => {} }), document: { hidden: true }, requestAnimationFrame: (f: (t: number) => void) => due.push(f), cancelAnimationFrame: (n: number) => { if (due[n - 1]) due[n - 1] = () => {} /* one that was shown already is no more, as in a browser */ }, location: { search: '', hash: '' }, matchMedia: () => ({ matches: false }) })
const { attach, canGoBack, cut, goBack } = await import('../../src/metal/ui/session'), { climbFrom, endRide, rideTo, riding, stepOn } = await import('../../src/metal/ui/ride')

const c = colliderOf(roughOf(MUSEUM, { r: SHAFT.r, wall: SHAFT.wall, low: FLOORS.fire - 1, high: FLOORS.crown - 0.4, gong: THE_GONG, stops: THE_GONG.stops.map((s) => ({ ...s })) })); c.movers = [THE_GONG]
const b = new Body(c); let went = '', walk: Stroll | null = null, sets = 0, gate: Held | null = null, shut = false
const visitor = { pos: b.p, body: b, yaw: 0, pitch: 0, stick: { x: 0, y: 0 }, halt: () => { walk = null }, goTo: (z: string) => { went = z }, walkTo: (s: Spot) => { walk = new Stroll([s], b.p, walk?.time ?? 0) }, look: () => {} }
const e = { canvas: target, visitor, film: { update: () => {}, playing: false }, house: { pit: { ready: 1 }, doors: { stops: false } as { stops: boolean } }, post: { fade: 1 }, fitToSee: true, gong: THE_GONG, stoodWhole: null as number[] | null, closePiece: () => {}, coverEnded: () => true, teleport: (x: number, z: number, _a: number, _p: number, y: number) => { sets++; dockFor(x, y, z); walk = null; b.place(x, y, z) } }
attach(e as never); set({ phase: 'walk' })
/** One picture of the page and of the museum. */
function frame(dt = 1 / 30) {
  now += dt * 1000; for (const f of due.splice(0)) f(now)
  THE_GONG.step(dt, { aboard: THE_GONG.aboard(b.p), between: THE_GONG.between(b.p) }); const ask = { ...REST }; if (walk && walk.step(b, dt, ask) !== 'go') walk = null; gate?.step(performance.now(), () => shut, () => false, () => 0, 0, false, () => true); if (gate) gate.on = true; b.step(dt, ask); if (gate) gate.on = false; assert.equal(b.lost, 0, `fell at ${b.lostAt.toArray()}`)
}
const run = (most = 120) => { const steps: string[] = []; for (let t = 0; t < most && riding(); t += 1 / 30) { const s = riding()!.step; if (steps.at(-1) !== s) steps.push(s); frame() } assert.equal(riding(), null, `still ${JSON.stringify(riding())} after ${most} s at ${b.p.toArray().map((q) => q.toFixed(1))}, ${steps}`); return steps }
const at = (x: number, y: number, z: number, gong: string) => { endRide(); THE_GONG.set(gong); b.place(x, y, z); walk = null; sets = 0; for (let k = 0; k < 6; k++) frame() }
const stands = () => THE_GONG.stops[THE_GONG.at].id

test('from every floor to every other: to the gate, onto it, and there one arrives, on foot and without a cover', () => {
  setPrefs({ fade: false }); const S = THE_GONG.stops
  for (const [i, s] of S.entries()) for (const side of [1, -1]) { const to = S[(i + 3) % S.length].id, waits = S[(i + 5) % S.length].id; at(3, s.y, side * 18, side > 0 ? s.id : waits); assert.equal(rideTo(to as never), 'gone'); const steps = run(); assert.equal(stands(), to, `${s.id}, ${steps}`); assert.ok(onGong(b.p), `${s.id} to ${to}: ${steps}, at ${b.p.toArray()}`); assert.equal(sets, 0, `${s.id}: ${steps}`); assert.ok(steps.includes('ride')) }
})
test('before the closed gate of a hall, whose storey is not here yet, the ride waits as long as it takes, and then goes on by itself', () => {
  gate = new Held([1, -1].map((side) => ({ at: [0, side * 11.9] as const, out: [0, -side] as const, wide: 1.9, floor: FLOORS.house, pit: true, to: 'shaft-house', zone: 'gong', inward: true }))); c.movers = [THE_GONG, gate]; e.house.doors = gate
  try { for (const [side, stood] of [[1, 'house'], [-1, 'house'], [1, 'sky']] as const) {
    shut = true; at(1, FLOORS.house, side * 18, stood); rideTo('voice'); for (let t = 0; t < 40; t += 1 / 30) frame()
    assert.equal(riding()?.step, 'board', `${b.p.toArray()}`); assert.ok(Math.abs(b.p.z) > 11.8, `through the closed gate: ${b.p.toArray()}`); shut = false; assert.deepEqual(run(), ['board', 'ride']); assert.equal(sets, 0); assert.equal(stands(), 'voice'); assert.ok(onGong(b.p))
  } } finally { gate = null; shut = false; c.movers = [THE_GONG]; e.house.doors = { stops: false } }
})
test('from far away one is set down on it under the cover, and rides', () => {
  at(0, 0, 100, 'sky'); assert.equal(rideTo('body'), 'gone'); const steps = run(); assert.deepEqual(steps, ['dark', 'ride']); assert.equal(sets, 1); assert.equal(stands(), 'body'); assert.ok(onGong(b.p))
})
test('without the ride one comes up on the other floor at once, from the hall and from the gong', () => {
  setPrefs({ fade: true }); at(0, 0, 18, 'sky'); rideTo('voice'); assert.equal(riding(), null); assert.equal(stands(), 'voice'); assert.ok(onGong(b.p)); rideTo('house'); assert.equal(stands(), 'house'); assert.ok(onGong(b.p)); setPrefs({ fade: null, still: true }); rideTo('lamp'); assert.equal(stands(), 'lamp'); assert.ok(onGong(b.p)); setPrefs({ fade: false, still: false })
})
test('to the Crown the gong goes as far as the Lamp, and the last steps are walked', () => {
  at(0, FLOORS.sky, 18, 'sky'); assert.equal(rideTo('crown'), 'gone'); const steps = run(260), z = ZONES.find((q) => q.id === 'dancer')!; assert.deepEqual(steps.slice(-2), ['ride', 'climb']); assert.ok(Math.abs(b.p.y - FLOORS.crown) < 0.3 && Math.hypot(b.p.x - z.arrive[0], b.p.z - z.arrive[1]) < 1, `${b.p.toArray()}, ${steps}`); assert.equal(sets, 0)
})
test('from anywhere on the plate the way round the post to the last steps is free, and needs no search', () => {
  THE_GONG.set('lamp'); const w = new Way(c); for (let a = 0; a < 360; a += 15) for (const r of [5.2, 7.4, 9.4]) { const q = (a * Math.PI) / 180, from = { x: r * Math.sin(q), y: FLOORS.lamp, z: -r * Math.cos(q) }, l = climbFrom(from); for (const [i, p] of l.slice(0, -26).entries()) assert.ok(w.clear(i ? l[i - 1] : from, p), `${a} degrees, ${r} m, ${i}`) }
})
test('from the Crown one is set down on the gong in the Lamp and goes down from there', () => {
  const z = ZONES.find((q) => q.id === 'dancer')!; endRide(); e.teleport(z.arrive[0], z.arrive[1], 0, 0, z.floor); assert.equal(rideTo('market'), 'gone'); run(); assert.equal(stands(), 'market'); assert.ok(onGong(b.p))
})
test('a walking key, Escape, a click elsewhere, the stick and the button end it; the pointer that only turns the view does not', () => {
  const press = (code: string) => on.get('keydown')!.forEach((f) => f({ code, target: null })), start = () => { at(0, 0, 24, 'mouth'); rideTo('sky'); for (let k = 0; k < 20; k++) frame(); assert.equal(riding()?.step, 'walk') }
  for (const code of ['KeyW', 'ArrowLeft', 'Space', 'Escape']) { start(); press(code); assert.equal(riding(), null, code) } start(); press('KeyM'); assert.ok(riding())
  start(); on.get('pointerdown')!.forEach((f) => f({ clientX: 10, clientY: 10 })); on.get('pointerup')!.forEach((f) => f({ clientX: 200, clientY: 10 })); assert.ok(riding()); on.get('pointerdown')!.forEach((f) => f({ clientX: 10, clientY: 10 })); on.get('pointerup')!.forEach((f) => f({ clientX: 11, clientY: 10 })); assert.equal(riding(), null)
  start(); visitor.stick.y = -1; frame(); assert.equal(riding(), null); visitor.stick.y = 0; start(); endRide(); for (let k = 0; k < 60; k++) frame(); assert.equal(stands(), 'mouth'); assert.ok(!onGong(b.p)); assert.equal([...on.entries()].filter(([k]) => k.startsWith('pointer') || k === 'keydown').flatMap(([, l]) => l).length, 0, 'nothing listens any more')
})
test('a second order on the way, one during the ride, and an opened work', () => {
  at(0, 0, 18, 'mouth'); rideTo('sky'); for (let k = 0; k < 20; k++) frame(); rideTo('house'); run(); assert.equal(stands(), 'house')
  rideTo('voice'); for (let k = 0; k < 150; k++) frame(); assert.equal(THE_GONG.state, 'moving'); rideTo('market'); run(); assert.equal(stands(), 'market'); assert.ok(onGong(b.p))
  at(0, 0, 24, 'mouth'); rideTo('sky'); frame(); set({ phase: 'inspect' }); frame(); assert.equal(riding(), null); set({ phase: 'walk' }); assert.equal(get().phase, 'walk')
})
test('on the sill one is not on the gong: the hint shows, and it leads on', () => {
  for (const s of THE_GONG.stops) for (const side of [1, -1]) for (const r of [10.2, 10.6, 11, 11.5]) { at(0, s.y, side * r, s.id); assert.ok(!onGong(b.p)); assert.equal(atGate(b.p)?.id, s.id); assert.ok(onSill(b.p)); stepOn(); run(8); assert.ok(onGong(b.p) && Math.hypot(b.p.x, b.p.z) < 8, `${s.id} ${r}: ${b.p.toArray()}`); assert.equal(stands(), s.id) }
})
test('a click on the sill goes through the gate, from both sides, and nowhere else', () => {
  THE_GONG.set('mouth'); const hall = { x: 0, y: 0, z: 16 }, plate = { x: 0, y: 0, z: 7 }
  for (const r of [9.7, 10.2, 11, 11.6]) assert.deepEqual(overSill({ x: 0.5, y: 0, z: r }, hall), { x: 0.3, y: 0, z: BOARD }); assert.deepEqual(overSill({ x: 0, y: 0, z: 11 }, plate), { x: 0, y: 0, z: WAIT })
  for (const p of [{ x: 0, y: 0, z: 13 }, { x: 3, y: 0, z: 11 }, { x: 0, y: 0, z: 8 }]) assert.equal(overSill(p, hall), p); const edge = { x: 0, y: 0, z: 9.8 }; assert.equal(overSill(edge, plate), edge, 'on the plate one walks to its edge'); THE_GONG.set('sky'); const p = { x: 0, y: 0, z: 11 }; assert.equal(overSill(p, hall), p, 'the gong is elsewhere')
})
test('the compass points to the middle of the shaft, says how far the plate is, and is gone on it', () => {
  THE_GONG.set('mouth'); const near = (a: number, q: number) => assert.ok(Math.abs(Math.atan2(Math.sin(a - q), Math.cos(a - q))) < 1e-6, `${a} ${q}`)
  const s = toGong({ x: 0, y: 0, z: 30 }, 0)!; assert.equal(s.metres, 20); near(s.turn, 0); near(toGong({ x: 0, y: 0, z: 30 }, Math.PI / 2)!.turn, -Math.PI / 2); near(toGong({ x: -30, y: 0, z: 0 }, 0)!.turn, Math.PI / 2); near(toGong({ x: 0, y: 0, z: -30 }, Math.PI)!.turn, 0)
  assert.equal(toGong({ x: 0, y: 0, z: 10.4 }, 0)!.metres, 1); assert.equal(toGong({ x: 0, y: 0, z: 8 }, 0), null); assert.equal(toGong({ x: 0, y: 0, z: 120 }, 0), null); assert.equal(toGong({ x: 0, y: FLOORS.crown, z: 6 }, 0), null); assert.equal(toGong({ x: 20, y: 4, z: 0 }, 0), null, 'between two floors')
})
test('the figures outside the bell stay out of the list unless the museum wants them', () => {
  const { rooms } = JSON.parse(readFileSync('public/rooms/index.json', 'utf8')) as { rooms: Record<string, { crowd?: never; glb: string }> }, has = (l: typeof rooms) => Object.keys(l).filter((k) => l[k].crowd); assert.deepEqual(has(rooms), ['outside']); assert.deepEqual(has(peopled(rooms)), []); assert.deepEqual(has(peopled(rooms, true)), ['outside']); assert.ok(!JSON.stringify(peopled(rooms)).includes('/people.')); assert.ok(LAYOUT.rooms.length)
})
test('the title of the museum page is the name alone', () => assert.match(readFileSync('app/gallery/page.tsx', 'utf8'), /page: \{ absolute: SITE\.shortName \}/))
test('the way back from the dark leads to the last place that was seen, and to the entrance if there was none', () => {
  endRide(); set({ phase: 'walk' }); const seen = [1, 20, 0, 0, 0]
  try {
    e.fitToSee = false; e.stoodWhole = seen; cut(() => {}); assert.ok(canGoBack(), 'one dark led into another'); e.stoodWhole = null; b.place(5, 0, 30); went = ''; sets = 0; e.fitToSee = true; goBack(); assert.deepEqual([sets, went], [1, '']); assert.ok(Math.hypot(b.p.x - seen[0], b.p.z - seen[1]) < 0.01, `${b.p.toArray()}`); for (let k = 0; k < 60; k++) frame()
    assert.ok(!canGoBack()); goBack(); assert.equal(went, '', 'nothing is dark: nothing happens'); set({ slow: true }); goBack(); assert.deepEqual([sets, went], [1, 'link'])
  } finally { e.fitToSee = true; e.stoodWhole = null; set({ slow: false }); for (let k = 0; k < 60; k++) frame() }
})

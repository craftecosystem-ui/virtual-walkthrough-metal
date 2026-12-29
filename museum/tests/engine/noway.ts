import assert from 'node:assert/strict'
import { test } from 'node:test'

type Route = { path: { x: number; y: number; z: number }[]; whole: boolean } | null
/** Somebody at 0, 0 who presses on the floor 10 m ahead, and what the finder of ways answers. */
const press = async (way: Route, o: Record<string, unknown> = {}) => {
  const { Visitor } = await import('../../src/metal/engine/visitor'), { onMoment } = await import('../../src/metal/engine/events')
  const said: unknown[] = [], v = Object.create(Visitor.prototype) as { travel(t: unknown, dt: number, ask: unknown): void }, off = onMoment((m) => { if ((m.k as string) === 'noway') said.push((m as unknown as { nearer: boolean }).nearer) })
  const t = { to: { x: 0, y: 0, z: 10 }, hit: null, n: null, walk: null, search: { next: () => ({ done: true, value: way }) }, blind: false, face: null, then: null, id: '', tries: 0, quiet: false, told: false, ...o }
  Object.assign(v, { body: { wet: 'dry', onFloor: true, jammed: 0, p: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 }, c: { floor: () => 0 } }, trip: t, marks: null, yaw: 0, pitch: 0, to: { yaw: 0, pitch: 0 } }); try { v.travel(t, 1 / 60, { x: 0, z: 0, pitch: 0 }) } finally { off() } return { said, goes: (v as unknown as { trip: unknown }).trip !== null }
}
const to = (z: number, whole: boolean): Route => ({ path: [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z }], whole })

test('a press on a place no way leads to is answered in words, once, and says whether one comes nearer', async () => {
  assert.deepEqual(await press(null), { said: [true], goes: true }, 'no way is found: one walks straight on')
  assert.deepEqual(await press(to(6, false)), { said: [true], goes: true }, 'the way ends before it: as near as it leads')
  assert.deepEqual(await press(to(0.4, false)), { said: [false], goes: false }, 'it would not come nearer: one stays')
})
test('no words where the way is whole, was looked for again, was told already, or nobody pressed', async () => {
  assert.deepEqual((await press(to(10, true))).said, []); assert.deepEqual((await press(to(6, false), { tries: 1 })).said, [])
  for (const way of [null, to(6, false)]) for (const o of [{ told: true }, { quiet: true }]) assert.deepEqual((await press(way, o)).said, [])
})
test('who is held before a closed door for twelve seconds goes on by himself to where he pressed, also to a work beyond it; one held up by anything else gives up', async () => {
  const { Visitor } = await import('../../src/metal/engine/visitor'), { Held, landingGates, northGate, storeyGates } = await import('../../src/metal/engine/held'), { Body, REST } = await import('../../src/metal/world/body'), { colliderOf, roughOf } = await import('../../src/metal/world/rough'), { FLOORS, LAYOUT, MUSEUM, SHAFT, THE_GONG } = await import('../../src/metal/world/plan'), { Way } = await import('../../src/metal/world/way')
  const c = colliderOf(roughOf(MUSEUM, { r: SHAFT.r, wall: SHAFT.wall, low: FLOORS.fire - 1, high: FLOORS.crown - 0.4, gong: THE_GONG, stops: THE_GONG.stops.map((s) => ({ ...s })) })), way = new Way(c), gate = (to: string) => [...landingGates(LAYOUT.doors), ...northGate(LAYOUT.doors), ...storeyGates(LAYOUT.doors)].find((g) => g.to === to)!
  const walk = (g: ReturnType<typeof gate>, stops: boolean, face: object | null) => {
    const held = new Held([g]), b = new Body(c), side = (k: number) => ({ x: g.at[0] + g.out[0] * k, y: g.floor, z: g.at[1] + g.out[1] * k }), from = side(-1.8), end = side(g.to.startsWith('shaft') ? 1.2 : 3); c.movers = [THE_GONG, held]; THE_GONG.set('house'); b.place(from.x, from.y, from.z); let arrived = false
    const v = Object.create(Visitor.prototype) as { travel(t: unknown, dt: number, ask: unknown): void; trip: unknown }, t = { to: end, hit: null, n: null, walk: null, search: null, blind: false, face, then: () => { arrived = true }, id: '', tries: 0, quiet: false, told: false }; Object.assign(v, { body: b, pos: b.p, way, trip: t, marks: null, yaw: 0, pitch: 0, to: { yaw: 0, pitch: 0 }, e: { house: { doors: stops ? held : { stops: false } } } })
    let least = Infinity; for (let i = 0; i < 20 * 30 && v.trip; i++) { const now = 1e6 + (i * 1000) / 30, shut = i < 12 * 30; held.step(now, () => shut, () => false, () => 0, now, true, () => true); const ask = { ...REST }; v.travel(t, 1 / 30, ask); held.on = true; b.step(1 / 30, ask); held.on = false; if (shut) least = Math.min(least, Math.hypot(b.p.x - end.x, b.p.z - end.z)) }
    return { arrived, off: Math.hypot(b.p.x - end.x, b.p.z - end.z), least }
  }
  for (const to of ['round ahead', 'cross-4 ahead', 'cross-0', 'shaft-house']) for (const face of [null, { yaw: 0, pitch: 0 }]) { const w = walk(gate(to), true, face); assert.ok(w.least > 0.9, `${to}: held, ${w.least}`); assert.ok(w.arrived && w.off < 0.5, `${to}${face ? ', a work' : ''}: ends ${w.off.toFixed(2)} m away`) }
  assert.equal(walk(gate('round ahead'), false, null).arrived, false, 'without the word of the door the walk is dropped')
})
test('what was pressed on a stand opens from where one stands when no way leads there, and nothing is said of a way', async () => {
  let opened = 0; const o = { else: () => { opened++ } }; assert.deepEqual(await press(to(0.4, false), o), { said: [], goes: false }); assert.equal(opened, 1)
  assert.equal((await press(to(6, false), o)).goes, true); assert.equal((await press(to(10, true), o)).goes, true); assert.equal(opened, 1, 'as long as one comes nearer one walks')
})

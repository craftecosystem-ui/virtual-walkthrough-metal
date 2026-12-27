import assert from 'node:assert/strict'
import test from 'node:test'
import { flood, type Place } from '../../src/metal/world/layout'
import { FIRST, FLOORS, GONG, PLAN, WHOLE, layoutOf, gongOf, ringDone, type ZoneId } from '../../src/metal/world/plan'
import { outline } from '../../src/metal/world/outline'
import { robot, say } from './metal-robot'

const START: Place = { x: 0, y: 0, z: 148 }
const discs = (part: typeof WHOLE) => PLAN.stands.filter((s) => part(s.room)).map((s) => ({ x: s.x, z: s.z, r: s.r, y0: s.floor - 0.2, y1: s.floor + 2.4 }))

for (const [name, part] of [['the whole plan', WHOLE], ['the first part', FIRST]] as const) {
  const r = robot(part), g = r.g, rooms = g.layout.rooms.filter((q) => q.id !== 'gong'), obstacles = discs(part)
  test(`${name}: every room is reached on foot, without the gong`, () => {
    const t = performance.now(), f = flood(g, [START], 0.5, obstacles), had = new Set<string>()
    for (const q of rooms) { const o = outline(q.shape); if (f.places.some((p) => o.holds(p.x, p.z) && Math.abs((typeof q.y === 'function' ? q.y(p.x, p.z) : q.y ?? 0) - p.y) < 0.6)) had.add(q.id) }
    console.log(`${name}: ${rooms.length} rooms, ${f.places.length} places, ${(performance.now() - t).toFixed(0)} ms`)
    assert.deepEqual(rooms.filter((q) => !had.has(q.id)).map((q) => q.id), [])
    // on a table or terrace with two rows one stands before the first of them: a little further off, and well within the reach of a click (2.6 m)
    const shut = PLAN.stands.filter((s) => part(s.room) && s.level !== 'lip' && !f.near(s.x, s.z, s.r + ('on' in s ? 1.3 : 1.1), s.floor)).map((s) => s.id)
    assert.deepEqual(shut, [])
  })
}

const r = robot(FIRST), mid = (id: string): Place => { const q = r.g.layout.rooms.find((k) => k.id === id)!; if (q.line) { const p = q.line[q.line.length >> 1]; return p } const b = outline(q.shape).box, x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2; return { x, y: q.y as number, z } }
r.c.posts = discs(FIRST).map((d) => ({ ...d }))
const put = (p: Place) => { r.b.place(p.x, p.y, p.z); r.b.lost = r.b.fell = 0 }

test('from the last link over the bridge and through the gate into the Round', () => { put(START); assert.equal(r.go({ x: 0, y: 0, z: 19 }), ''); assert.ok(Math.abs(r.b.p.y) < 0.05) })
test('through all eight bells and back to the Round', () => {
  const bad: string[] = []; for (const b of PLAN.bells) { const u = Math.sin((b.az * Math.PI) / 180), v = -Math.cos((b.az * Math.PI) / 180), to = { x: b.centre[0] + u * 6.8, y: 0, z: b.centre[1] + v * 6.8 }, e = r.go(to); if (e) { bad.push(`${b.id}: ${e}`); put({ x: 0, y: 0, z: 19 }) } }
  const back = r.go({ x: 0, y: 0, z: -19 }); if (back) bad.push(back); assert.deepEqual(bad, [])
})
test('up the inside of the wall to the lamps, by either way, and on to the crown', () => {
  for (const [from, to, side] of [['mouth-south', 'lamp-north', 'west'], ['mouth-north', 'lamp-south', 'east']] as const) {
    put({ ...mid(from), y: 0 }); r.metres = 0; r.high = -1; const t = performance.now(), e = r.go({ ...mid(to), y: FLOORS.lamp }); console.log(`${side}: ${r.metres.toFixed(0)} m up to ${r.b.p.y.toFixed(1)} m, ${(performance.now() - t).toFixed(0)} ms`); assert.equal(e, ''); assert.ok(Math.abs(r.b.p.y - FLOORS.lamp) < 0.1)
  }
  for (const z of [6, -6]) { put({ x: 0, y: FLOORS.lamp, z: 16 }); assert.equal(r.go({ x: 0.4, y: FLOORS.crown, z }), ''); assert.equal(r.go({ x: 0, y: FLOORS.lamp, z: -16 }), '') }
})
test('the lamps and the images are joined round the shaft', () => { put({ x: 0, y: FLOORS.lamp, z: 16 }); for (const id of ['lamp-east', 'lamp-west']) { const q = r.g.layout.rooms.find((k) => k.id === id)!, s = id.endsWith('east') ? 1 : -1; assert.equal(r.go({ x: s * 16.4, y: q.y as number, z: 0.8 }), ''); assert.equal(r.go({ x: 0, y: FLOORS.lamp, z: s * 16 }), '') } })

test('the gong takes one from the Round to the lamps, and nobody falls', () => {
  r.gong.set('mouth'); put({ x: 0, y: 0, z: 16 }); assert.equal(r.go({ x: 0, y: 0, z: 7.4 }), ''); assert.ok(r.gong.aboard(r.b.p))
  assert.ok(r.gong.send('lamp')); let t = 0, most = 0, was = r.b.p.y; while (!(r.gong.still && r.gong.stops[r.gong.at].id === 'lamp') && t < 60) { r.tick({}, 1 / 60); t += 1 / 60; most = Math.max(most, Math.abs(r.b.p.y - r.gong.y)); assert.ok(r.b.p.y >= was - 0.02); was = r.b.p.y }
  console.log(`up in ${t.toFixed(1)} s, feet never more than ${(most * 1000).toFixed(1)} mm off its floor`); assert.ok(t < 60); assert.ok(most < 0.05); assert.equal(r.b.lost, 0)
  assert.equal(r.go({ x: 0, y: FLOORS.lamp, z: 16 }), '')
  assert.equal(r.go({ x: 0, y: FLOORS.lamp, z: 7.4 }), ''); assert.ok(r.gong.send('mouth')); for (t = 0; !(r.gong.still && r.gong.y === 0) && t < 60; t += 1 / 60) r.tick({}, 1 / 60)
  assert.ok(Math.abs(r.b.p.y) < 0.05); assert.equal(r.b.lost, 0); assert.equal(r.go({ x: 0, y: 0, z: -16 }), '')
})
test('nobody walks off it while it moves, whichever way they push', () => {
  r.gong.set('mouth'); put({ x: 0, y: 0, z: 7.4 }); r.gong.send('lamp'); let out = 0, seen = 0, k = 0
  for (let t = 0; !(r.gong.still && r.gong.stops[r.gong.at].id === 'lamp') && t < 60; t += 1 / 60) { const a = Math.floor(t / 1.3) * 2.1; r.tick({ x: Math.sin(a), z: Math.cos(a), run: true, jump: Math.floor(t * 2) % 3 === 0 }, 1 / 60); const q = Math.hypot(r.b.p.x, r.b.p.z); if (r.gong.state === 'moving') { k++; out = Math.max(out, q); seen = Math.min(seen || 9, q) } }
  console.log(`pushed about for ${k} steps, between ${seen.toFixed(2)} and ${out.toFixed(2)} m from the post`); assert.ok(out < GONG.walkTo); assert.ok(seen > GONG.table); assert.equal(r.b.lost, 0); assert.ok(Math.abs(r.b.p.y - r.gong.y) < 1.3)
})
test('whoever jumps on it all the way stays as near above it as a jump goes, up and down', () => {
  for (const [from, to] of [['mouth', 'lamp'], ['lamp', 'mouth']] as const) {
    r.gong.set(from); put({ x: 0, y: FLOORS[from], z: 7.4 }); r.gong.send(to); let high = 0, low = 0, jumps = 0, was = true
    for (let t = 0; !(r.gong.still && r.gong.stops[r.gong.at].id === to) && t < 60; t += 1 / 60) { r.tick({ jump: Math.floor(t * 4) % 2 === 0 }, 1 / 60); const d = r.b.p.y - r.gong.y; high = Math.max(high, d); low = Math.min(low, d); if (was && !r.b.onFloor) jumps++; was = r.b.onFloor }
    console.log(`${from} to ${to}: ${jumps} jumps, between ${low.toFixed(2)} and ${high.toFixed(2)} m above it`); assert.ok(jumps > 10); assert.ok(high < 1.15, `${high}`); assert.ok(low > -0.05, `${low}`); assert.equal(r.b.lost, 0)
  }
})
test('where it is not, the gates are shut', () => {
  r.gong.set('mouth'); for (const [x, z] of [[0, 14], [0.8, 14], [-1.1, -14]]) { put({ x, y: FLOORS.lamp, z }); for (let t = 0; t < 4; t += 1 / 60) r.tick({ z: -Math.sign(z), run: true, jump: t > 1 }, 1 / 60); assert.ok(Math.hypot(r.b.p.x, r.b.p.z) > 10.9, say(r.b.p)); assert.ok(Math.abs(r.b.p.y - FLOORS.lamp) < 1.2, say(r.b.p)) }
  const e = r.go({ x: 0, y: FLOORS.lamp, z: -7.4 }); assert.ok(e, 'no way onto a gong that is elsewhere')
})
test('the last metres it goes only when nobody is on it, and it waits for whoever stands in the gate', () => {
  r.gong.set('lamp'); put({ x: 0, y: FLOORS.lamp, z: 7.4 }); r.gong.send('dock'); for (let t = 0; t < 12; t += 1 / 60) r.tick({}, 1 / 60); assert.equal(r.gong.y, FLOORS.lamp)
  assert.equal(r.go({ x: 0, y: FLOORS.lamp, z: 16 }), ''); r.gong.send('dock'); for (let t = 0; t < 30; t += 1 / 60) r.tick({}, 1 / 60); assert.ok(r.gong.aloft); assert.equal(r.gong.y, GONG.dock)
  r.gong.send('lamp'); for (let t = 0; t < 30; t += 1 / 60) r.tick({}, 1 / 60); assert.equal(r.gong.y, FLOORS.lamp)
  assert.equal(r.go({ x: 0, y: FLOORS.lamp, z: 10.4 }), ''); r.gong.send('mouth'); for (let t = 0; t < 6; t += 1 / 60) r.tick({}, 1 / 60); assert.equal(r.gong.y, FLOORS.lamp, 'it waits'); assert.equal(r.go({ x: 0, y: FLOORS.lamp, z: 15 }), ''); for (let t = 0; t < 40; t += 1 / 60) r.tick({}, 1 / 60); assert.equal(r.gong.y, 0)
})
test('the gong stops wherever the plan has a gate for it', () => { assert.deepEqual(gongOf(WHOLE).stops.map((s) => s.id), PLAN.order.filter((l) => l !== 'crown')); assert.deepEqual(gongOf(FIRST).stops.map((s) => s.id), PLAN.order.filter((l) => l === 'mouth' || l === 'lamp' || (l !== 'crown' && ringDone(l, PLAN)))) })
test('every room of the plan has a name the museum knows', () => { const z = new Set<ZoneId>(layoutOf(WHOLE, gongOf(WHOLE)).rooms.map((q) => q.zone)); assert.ok(z.size > 30) })

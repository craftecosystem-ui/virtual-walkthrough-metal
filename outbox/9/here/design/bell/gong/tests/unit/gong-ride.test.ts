import assert from 'node:assert/strict'
import test from 'node:test'
import { FLOORS, GONG, PLAN, WHOLE, gongOf } from '../../src/metal/world/plan'
import { EMPTY, course, heightAt, passes, speedAt, type Course } from '../../src/metal/world/ride'
import { Gong, HUSH, PATIENCE, RING, SILL } from '../../src/metal/world/gong'
import { footOf, inShaft } from '../../src/metal/live-visitors/inShaft'

const STOPS = gongOf(WHOLE).stops, DT = 1 / 120
function faults(c: Course, height = heightAt): string[] {
  const bad: string[] = [], up = Math.sign(c.to - c.from); let y = height(c, 0), v = 0, a = 0
  if (Math.abs(y - c.from) > 1e-9) bad.push('start')
  for (let t = DT; t < c.seconds + 0.5; t += DT) {
    const y1 = height(c, t), v1 = (y1 - y) / DT, a1 = (v1 - v) / DT
    if (up * (y1 - y) < -1e-9) bad.push(`back at ${t.toFixed(2)}`)
    if (Math.abs(a1) > 0.8) bad.push(`push ${a1.toFixed(2)} at ${t.toFixed(2)}`)
    if (t > 3 * DT && Math.abs(a1 - a) / DT > 1) bad.push(`jerk ${((a1 - a) / DT).toFixed(2)} at ${t.toFixed(2)}`)
    y = y1; v = v1; a = a1
  }
  if (Math.abs(y - c.to) > 1e-9) bad.push('end'); return bad
}
test('from the Round to ring 7 in 24 seconds, without a jolt', () => {
  const c = course(0, FLOORS.lamp); assert.ok(Math.abs(c.seconds - 24) < 1e-9); assert.deepEqual(faults(c), [])
  assert.ok(Math.abs(speedAt(c, 12) - 56 / 17) < 1e-9); assert.equal(speedAt(c, 24), 0)
})
test('every way between two stops is as soft', () => { for (const a of STOPS) for (const b of STOPS) if (a !== b) assert.deepEqual(faults(course(a.y, b.y)), [], `${a.id} to ${b.id}`) })
test('broken: a ride at even speed is found out', () => { const c = course(0, 56); assert.ok(faults(c, (q, t) => q.from + (q.to - q.from) * Math.min(1, t / q.seconds)).length > 0) })
test('it passes six rings, in order', () => { const p = passes(course(0, FLOORS.lamp), STOPS); console.log(p.map((q) => `${q.id} ${q.at.toFixed(1)} s`).join(', ')); assert.deepEqual(p.map((q) => q.id), ['house', 'market', 'field', 'voice', 'body', 'sky']); assert.ok(p.every((q, i) => !i || q.at > p[i - 1].at)) })

type P = { x: number; y: number; z: number; walks?: number }
const make = () => new Gong(STOPS, GONG, STOPS.findIndex((s) => s.id === 'mouth'), GONG.dock)
const watch = (g: Gong, people: P[]): string[] => {
  const bad: string[] = [], open = STOPS.filter((s) => g.gateAt(s.id) > 0)
  if (open.length > 1) bad.push('two gates open'); for (const s of open) if (g.y !== s.y) bad.push(`${s.id} open, gong at ${g.y}`)
  if ((g.state === 'moving' || g.state === 'hush') && open.length) bad.push('open while it leaves'); if (g.state === 'moving' && g.dy && people.some((p) => g.between(p) && Math.abs(p.y - g.y) > 0.7)) bad.push('someone in the gate')
  return bad
}
function crowd(seed: number, many: number, minutes: number, g = make()): { bad: string[]; trips: number; still: number } {
  let s = seed; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, bad = new Set<string>(); let trips = 0, longest = 0, wait = 0
  const people: P[] = Array.from({ length: many }, (_, i) => ({ x: 0, y: i % 3 ? 0 : FLOORS.lamp, z: 13 })), dt = 1 / 30
  for (let t = 0; t < minutes * 60; t += dt) {
    for (const p of people) {
      const q = Math.abs(p.z)
      if (R() < 0.02) p.walks = [-1.2, 0, 0, 1.2][Math.floor(R() * 4)]
      const next = { ...p, z: Math.max(6, Math.min(18, q + (p.walks ?? 0) * dt)) }, wall = g.shove({ ...next, y: next.y }, 0, 1.78, 0.27); if (!wall || wall.dep <= 0.001) p.z = next.z
    }
    if (R() < 0.01) { const to = STOPS[Math.floor(R() * STOPS.length)].id; if (g.still && g.send(R() < 0.1 ? 'dock' : to)) trips++ }
    const aboard = people.filter((p) => g.aboard(p) && Math.abs(p.y - g.y) < 0.1 && g.holds(p.x, p.z)); g.step(dt, g.who(people)); for (const p of aboard) p.y = g.y
    for (const b of watch(g, people)) bad.add(b); for (const p of people) if (!STOPS.some((k) => k.y === p.y) && !(g.state === 'moving' && g.holds(p.x, p.z))) bad.add(`somebody hangs at ${p.y.toFixed(1)}`)
    wait = g.still ? 0 : wait + dt; longest = Math.max(longest, wait)
  }
  return { bad: [...bad], trips, still: longest }
}
test('gates open only where it stands, with one visitor and with twelve', () => {
  for (const many of [1, 4, 12]) for (const seed of [3, 11, 29]) { const r = crowd(seed, many, 20); assert.deepEqual(r.bad, []); assert.ok(r.trips > 5); assert.ok(r.still < 70, `${r.still.toFixed(0)} s without rest`) }
})
test('broken: a gate that opens before it has stopped is found out', () => { class Hasty extends Gong { override gateAt(id: string) { return this.stops[this.to]?.id === id ? 1 : 0 } } assert.ok(crowd(3, 4, 5, new Hasty(STOPS, GONG, 1, GONG.dock)).bad.length > 0) })
test('first the tone, then the silence, then it moves', () => {
  const g = make(), me = { aboard: true, between: false }, at: Record<string, number> = {}; g.send('lamp', { hard: 1, place: 0, side: 1 }); for (let t = 0; !g.still && t < 60; t += DT) { g.step(DT, me); at[g.state] ??= t }
  assert.ok(Math.abs(at.hush - RING) < 0.03); assert.ok(Math.abs(at.moving - RING - HUSH) < 0.05); assert.ok(Math.abs(at.opening - at.moving - 24) < 0.05); assert.equal(g.y, FLOORS.lamp); assert.ok(!g.send('nowhere'))
})
test('who stays in the gate stops the trip and nobody is pushed or kept', () => {
  const g = make(); g.send('lamp'); let t = 0; for (; t < PATIENCE + 5 && !(t > 1 && g.still); t += DT) g.step(DT, { aboard: true, between: true }); assert.ok(t < PATIENCE + 3); assert.equal(g.y, 0); assert.ok(g.isOpen('mouth'))
})
test('called without anybody on it, it comes in half the time', () => { const g = make(); g.set('lamp'); g.send('mouth'); let t = 0; for (; !g.still && t < 60; t += DT) g.step(DT, { aboard: false, between: false }); assert.ok(t < 24 * EMPTY + 4, String(t)) })
test('nobody aboard is taken to where only the empty gong goes', () => { const g = make(); g.set('lamp'); g.send('dock'); for (let t = 0; t < 20; t += DT) g.step(DT, { aboard: true, between: false }); assert.equal(g.y, FLOORS.lamp) })
test('from every stop it can be called to every other', () => { for (const a of STOPS) for (const b of STOPS) { const g = make(); g.set(a.id); assert.ok(g.send(b.id)); for (let t = 0; !g.still && t < 60; t += DT) g.step(DT, { aboard: true, between: false }); assert.ok(g.isOpen(b.id)) } })
test('others who ride elsewhere do not stand on my gong', () => {
  const own = { y: 0, edge: GONG.edge }, ground = () => 0
  assert.equal(inShaft({ x: 0, y: 0.1, z: 7 }, own), 'on'); assert.equal(inShaft({ x: 0, y: 30, z: 7 }, own), 'alone'); assert.equal(inShaft({ x: 0, y: 56, z: SILL.to + 1 }, own), 'floor'); assert.equal(footOf({ x: 0, y: 30, z: 7 }, own, ground), 30)
})
test('the plan still names the edge the bosses sit on', () => { assert.ok(PLAN.gong.walkTo < 9.985 - 0.23 && 9.985 + 0.23 > PLAN.gong.edge) })

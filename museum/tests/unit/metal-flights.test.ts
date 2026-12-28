import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { FLIGHTS, later } from '../../src/metal/engine/hold'
import { EYE, LAYOUT, PLAN, SIGHT, groundY, zoneIn, zoneOfRoom } from '../../src/metal/world/plan'

interface Part { id: string; covers: string[]; at: [number, number, number] }
const flights = PLAN.rooms.filter((r) => r.ramp), middle = (r: (typeof flights)[number]): [number, number, number] => { const n = r.p.length, from = PLAN.floors[r.ramp!.from as keyof typeof PLAN.floors], to = PLAN.floors[r.ramp!.to as keyof typeof PLAN.floors]; return [r.p.reduce((s, q) => s + q[0], 0) / n, (from + to) / 2, r.p.reduce((s, q) => s + q[1], 0) / n] }
const parts: Part[] = flights.map((r) => ({ id: r.id, covers: [r.id], at: middle(r) })), halls: Part[] = PLAN.rooms.filter((r) => !r.ramp).map((r) => ({ id: r.id, covers: [r.id], at: [r.p[0][0], 0, r.p[0][1]] }))
const all = [...parts, ...halls], away = (eye: readonly number[]) => (q: Part) => Math.hypot(q.at[0] - eye[0], q.at[1] - eye[1], q.at[2] - eye[2]), covers = (q: Part) => q.covers

test('wherever one stands, two flights come ahead of time, the nearest, and no hall waits', () => {
  assert.ok(parts.length >= 16)
  for (const f of parts) { const eye = [f.at[0], f.at[1] + 1, f.at[2]], l = later(all, covers, away(eye), () => false), come = parts.filter((q) => !l.has(q)); assert.equal(come.length, FLIGHTS); assert.ok(come.includes(f), f.id); assert.ok(halls.every((q) => !l.has(q))) }
})
test('a flight that can be seen is never left out', () => { const l = later(all, covers, away([0, 30, 0]), (q) => q.id.startsWith('voice-')); assert.ok(parts.filter((q) => q.id.startsWith('voice-')).every((q) => !l.has(q))); assert.equal(later(all, covers, away([0, 30, 0]), () => true).size, 0) })
test('an archive that holds a hall as well as its stairs is no flight', () => assert.equal(later([1, 2, 3, 4], () => ['house-east', 'house-up-east'], (q) => q, () => false).size, 0))
test('the house asks this before it fetches a room', () => assert.match(readFileSync('src/metal/engine/house.ts', 'utf8'), /!wait\.has\(s\) && !given\(s\) && now - s\.lost > \(s\.gave \? 60000 : 15000\) && \(this\.standIn\(s\) \|\| mayFetch\(/))
test('a flight comes with the landings at its ends, as the archives have it, and is still a flight', () => {
  const l = [['voice-up-west', 'voice-south'], ['sky-up-east', 'sky-north', 'lamp-north'], ['mouth-up-east', 'mouth-north'], ['voice-east', 'voice-west'], ['house-east', 'house-north']]
  assert.deepEqual([...later(l.map((_, i) => i), (i) => l[i], (i) => i, () => false)], [2]); for (const c of l.flat()) assert.ok(PLAN.rooms.some((r) => r.id === c), c)
})
test('the clock waits for nothing that the house leaves for later: both ask with the same sight', () => {
  const read = (f: string) => readFileSync(new URL(`../../src/metal/engine/${f}.ts`, import.meta.url), 'utf8'), house = read('house'), engine = read('engine')
  assert.match(house, /private needed\(.*this\.seen\(s, p, \[zone\], sight\)/); assert.match(house, /there\(zone: P\.ZoneId, sight.*!this\.needed\(s, zone, sight, all, tube\)/); // that this holds on the gong too, where the cover asks for all that is in sight, is tried on the house itself in tests/engine/aloft.ts
  assert.match(engine, /this\.house\.stream\(sees, this\.sight\)/)
  assert.equal((engine.match(/house\.(there|share)\(/g) ?? []).length, (engine.match(/house\.(there|share)\((?:\.\.\.this\.round\(|[^;]*?this\.sightIn\()/g) ?? []).length)
})
test('wherever one stands, whatever the clock waits for is among what is fetched', () => {
  const rooms = LAYOUT.rooms.filter((r) => r.id !== 'gong' && PLAN.rooms.some((q) => q.id === r.id)), wanted = (eye: readonly number[], asks: (q: Part, zone: string, seen: ReadonlySet<string>) => boolean) => {
    const [x, y, z] = eye, zone = zoneIn(x, y - EYE + 0.2, z), sight = SIGHT.look({ x, y, z }); if (!sight) return []
    const seen = (q: Part) => q.covers.some((c) => sight.rooms.has(c)), wait = later(all, covers, away(eye), seen); return all.filter((q) => asks(q, zone, sight.rooms) && wait.has(q)).map((q) => q.id)
  }
  const at = rooms.flatMap((r) => { const l = r.line ?? [], p = PLAN.rooms.find((q) => q.id === r.id)!; return l.length ? l.filter((_, i) => i % 10 === 5).map((q) => [q.x, q.y + EYE, q.z]) : p.way ? [[p.p.reduce((s, q) => s + q[0], 0) / p.p.length, 0, p.p.reduce((s, q) => s + q[1], 0) / p.p.length]].map(([x, , z]) => [x, groundY(x, z, p.y + 1) + EYE, z]) : [] })
  const inZone = (q: Part, zone: string) => q.covers.some((c) => zoneOfRoom(c) === zone); assert.ok(at.length > 60)
  for (const eye of at) assert.deepEqual(wanted(eye, (q, zone, seen) => inZone(q, zone) && q.covers.some((c) => seen.has(c))), [], `at ${eye.map((v) => v.toFixed(1))}`)
  // the trial sees the old rule, which waited for the whole zone and stood still on nearly every flight
  assert.ok(at.filter((eye) => wanted(eye, inZone).length).length > 40)
})

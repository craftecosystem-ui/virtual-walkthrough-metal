import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { gatesOf, Held } from '../../src/metal/engine/held'
import { GAP, GOLD, underRim } from '../../src/metal/engine/dusk'
import { skirt } from '../../src/metal/engine/skirt'
import { MOST } from '../../src/metal/engine/without'
import { outline } from '../../src/metal/world/outline'
import { LAYOUT, PART, PLAN, zoneIn } from '../../src/metal/world/plan'
import { robot } from './metal-robot'

const NO = () => false, NOTHING = () => 0, bells = PLAN.bells.map((b) => b.id as string), gates = gatesOf(LAYOUT.doors, bells)
const along = (q: (typeof gates)[number], p: { x: number; z: number }) => (p.x - q.at[0]) * q.out[0] + (p.z - q.at[1]) * q.out[1]
/** How far it is from the bar to the outline of the bell, where the closed door stands. */
const door = (q: (typeof gates)[number]) => { const o = outline(LAYOUT.rooms.find((r) => r.id === q.to)!.shape); let k = -1; while (k < 5 && !o.holds(q.at[0] + q.out[0] * k, q.at[1] + q.out[1] * k)) k += 0.02; return k }

test('every bell has a closed door on each of its two ways', () => { assert.equal(bells.length, 8); for (const id of bells) assert.equal(gates.filter((g) => g.to === id).length, 2, id) })
test('while a bell is missing nobody comes into it, walking, running or jumping, straight or at a slant, and nobody stands in the dark; when it is here the way is free', () => {
  const r = robot(PART), held = new Held(gates), free = r.c.movers; r.c.movers = [...free, held]; held.on = true
  for (const q of gates) {
    const side = [-q.out[1], q.out[0]], end = door(q); assert.ok(end > 0.5 && end < 2.2, `${q.to}: the door stands ${end} behind the bar`)
    const go = (off: number, slant: number, how: string, dt: number) => {
      r.b.place(q.at[0] - q.out[0] * 2 + side[0] * off, 0, q.at[1] - q.out[1] * 2 + side[1] * off); let far = -9, into = false; const lost = r.b.lost
      for (let t = 0; t < 2.5; t += dt) { r.tick({ x: (q.out[0] * Math.cos(slant) + side[0] * Math.sin(slant)) * 1, z: (q.out[1] * Math.cos(slant) + side[1] * Math.sin(slant)) * 1, run: how !== 'walks', jump: how === 'jumps' && Math.floor(t * 4) % 2 === 0 }, dt); into ||= zoneIn(r.b.p.x, r.b.p.y + 0.2, r.b.p.z) === q.to; /* beside some doors another bridge passes: who goes on there is not meant */ if (into || r.b.p.y < -0.5 || r.b.lost > lost || Math.abs((r.b.p.x - q.at[0]) * side[0] + (r.b.p.z - q.at[1]) * side[1]) > 1.4) break; far = Math.max(far, along(q, r.b.p)) }
      return { far, into }
    }
    held.step(1000, (id) => id === q.to, NO, NOTHING, 1000)
    for (const how of ['walks', 'runs', 'jumps']) for (const off of [-0.8, 0, 0.8]) for (const slant of [-0.7, 0, 0.7]) for (const dt of how === 'runs' ? [1 / 60, 1 / 20] : [1 / 20]) { const w = go(off, slant, how, dt), told = `${q.to}, ${how}, ${off} beside the middle, slant ${slant}, step ${dt.toFixed(3)}: ${w.far.toFixed(2)}`; assert.ok(!w.into && w.far < 0 && end + GAP.back - w.far > 1.1, told) }
    held.step(2000, NO, NO, NOTHING, 2000); assert.ok(go(0, 0, 'walks', 1 / 30).far < 0, `${q.to}: the door is still opening`)
    held.step(2800, NO, NO, NOTHING, 2800); const w = go(0, 0, 'walks', 1 / 30); assert.ok(w.into, `${q.to}: ${w.far}`)
  }
})
test('whoever looks for a way finds it through the closed door', () => {
  const held = new Held(gates), [q] = gates, p = { x: q.at[0], y: 0, z: q.at[1] }; held.step(1000, () => true, NO, NOTHING, 1000); assert.equal(held.shove(p, 0.3, 1.7, 0.3), null); held.on = true; assert.ok(held.shove(p, 0.3, 1.7, 0.3)); assert.ok(held.stops); held.step(1600, () => true, NO, NOTHING, 1600); assert.ok(!held.stops)
})
test('a bell without the works one sees through its door keeps the door closed, but none of them closes an open one', () => {
  const held = new Held(gates); held.step(0, NO, () => true, NOTHING, 0); assert.ok(!held.shut('gold')); assert.equal(held.bars.length, 0)
  held.step(10, (id) => id === 'gold', NO, NOTHING, 10); assert.ok(held.shut('gold') && !held.shut('iron')); held.step(20, NO, () => true, NOTHING, 20); assert.ok(held.shut('gold')); held.step(30, NO, NO, NOTHING, 30); assert.ok(!held.shut('gold')); assert.equal(held.bars.length, 2, 'it opens'); held.step(740, NO, () => true, NOTHING, 740); assert.equal(held.bars.length, 0); assert.ok(!held.shut('gold'))
})
test('nobody waits before a closed door for ever: half a minute after the last byte, two minutes at the most, and not once more in the dark behind it', () => {
  const run = (heard: (t: number) => number) => { const held = new Held(gates), q = gates.find((g) => g.to === 'gold')!, gone = (id: string) => id === 'gold'; held.on = true; let t = 1000; held.step(t, gone, NO, NOTHING, heard(t)); for (let i = 0; i < 600; i++) { t += 100; held.step(t, gone, NO, NOTHING, heard(t)) } assert.ok(!held.waited('gold'), 'nobody stood before it'); const t0 = t; held.shove({ x: q.at[0], y: 0, z: q.at[1] }, 0.3, 1.7, 0.3); while (!held.waited('gold') && t < t0 + 1e6) { t += 100; held.step(t, gone, NO, NOTHING, heard(t)) } held.step(t, gone, NO, NOTHING, heard(t)); assert.ok(held.shut('gold')); assert.ok(!held.bars.some((b) => b.to === 'gold')); held.step(t + 100, NO, NO, NOTHING, t); assert.ok(!held.waited('gold'), 'and it counts anew'); return t - t0 }
  const silent = run(() => 0), slow = run((t) => t); assert.ok(silent >= 30000 && silent < 31000, `${silent}`); assert.ok(slow >= MOST && slow < MOST + 1000, `${slow}`)
})
test('who moves without feet does not get behind a closed door either: the leap with a headset, the place before a work, the film; and to have asked begins the waiting', () => {
  for (const q of gates) {
    const held = new Held(gates), at = (k: number) => ({ x: q.at[0] + q.out[0] * k, y: 0, z: q.at[1] + q.out[1] * k }); assert.ok(held.lets(at(-1), at(6)), 'an open door')
    held.step(0, (id) => id === q.to, NO, NOTHING, 0); assert.ok(held.lets(at(-3), at(-1)), 'on the bridge'); assert.ok(!held.lets(at(-1), at(6)), q.to); assert.ok(held.lets(at(5), at(6)), 'whoever is in it already moves freely'); assert.ok(held.lets(at(6), at(-1)), 'and out')
    let t = 0; while (!held.waited(q.to) && t < 1e6) { t += 100; held.step(t, (id) => id === q.to, NO, NOTHING, 0) } assert.ok(t >= 30000 && t < 31000, `${t}`); assert.ok(held.lets(at(-1), at(6)), 'then it opens')
  }
  const src = (f: string) => readFileSync(`src/metal/${f}`, 'utf8'); assert.match(src('xr/rig.ts'), /go = \(to: V3\) => \{ if \(open\(to\)\)/); assert.match(src('xr/rig.ts'), /found\.land && !open\(found\.land\)/); assert.match(src('engine/film.ts'), /doors\.lets\(c\.position, next\)/); assert.match(src('engine/visitor.ts'), /doors\.lets\(this\.pos/)
  assert.match(src('engine/visitor.ts'), /is === 'stuck' && this\.e\.house\.doors\.stops/, 'a walk by a click waits and goes on by itself'); assert.match(src('tour/guide.ts'), /stuck \+= e\.house\.doors\.stops \? 0 : dt/, 'and so does the guided tour')
})
test('the closed door fills the way under the rim between the railings and nothing more', () => {
  for (const q of gates) { const { half } = q.to === 'gold' ? GOLD : GAP, c = underRim({ from: '', to: q.to, at: [q.at[0], q.at[1]], out: [q.out[0], q.out[1]], wide: q.wide }, 0), xs = [0, 1, 2, 3].map((i) => (c[i * 3] - q.at[0]) * -q.out[1] + (c[i * 3 + 2] - q.at[1]) * q.out[0]), ys = [0, 1, 2, 3].map((i) => c[i * 3 + 1]); assert.ok(Math.abs(Math.max(...xs) - half) < 1e-6 && Math.abs(Math.min(...xs) + half) < 1e-6); assert.ok(Math.min(...ys) > -0.05 && Math.max(...ys) < 2.3) }
})
test('the band as the museum builds it is closed all round every bell, and no railing comes through it at a corner', async () => {
  const { atBell, House } = await import('../../src/metal/engine/house'), { ends } = await import('../../src/metal/engine/shut'), shapes = new Map(LAYOUT.rooms.map((r) => [r.id as string, outline(r.shape)])), holds = (id: string, x: number, z: number) => !!shapes.get(id)?.holds(x, z), h = Object.create(House.prototype) as { closedRound(w: object, floor: number, rise?: number): { band: { position: number[]; index: number[] }; depth: [number, number] } }
  for (const { id, centre } of PLAN.bells) {
    const doors: number[][] = [], band_: number[][] = []; for (const d of LAYOUT.doors) { const from = d.a === id ? d.b : d.b === id ? d.a : null; if (!from) continue; const way = atBell(ends([d], new Set([from]), () => false, holds)[0], holds), { band, depth } = h.closedRound(way, 0, 1.2), c = underRim(way, 0, depth, 1.2); doors.push([c[0], c[2], c[3], c[5]]); for (let i = 0; i < band.index.length; i += 6) band_.push([band.index[i], band.index[i + 1]].flatMap((k) => [band.position[k * 3], band.position[k * 3 + 2]])) }
    const walls = [...doors, ...band_]; for (let a = 0; a < 720; a++) { const u = Math.sin((a * Math.PI) / 360), w = Math.cos((a * Math.PI) / 360); assert.ok(walls.some(([x0, z0, x1, z1]) => { const ax = x0 - centre[0], az = z0 - centre[1], ex = x1 - x0, ez = z1 - z0, D = u * ez - w * ex, k = (ax * ez - az * ex) / D, m = (ax * w - az * u) / D; return k > 0 && m > -1e-3 && m < 1.001 }), `${id}: open at ${a / 2} degrees`) }
    const o = shapes.get(id)!; for (const [x0, z0, x1, z1] of band_) for (const k of [0, 0.5, 1]) { const x = x0 + (x1 - x0) * k, z = z0 + (z1 - z0) * k; assert.ok(o.depth(x, z) > 0.36, `${id}: ${o.depth(x, z)} from the edge`) }
  }
})
test('the band closes the mouth of the bell all round: from one edge of each door to the next door, just inside the railing, and the door sits in it without a gap', () => {
  for (const id of bells) {
    const room = LAYOUT.rooms.find((r) => r.id === id)!, o = outline(room.shape), ring = o.rings()[0], centre = PLAN.bells.find((b) => b.id === id)!.centre, own = gates.filter((q) => q.to === id), ends: string[] = []; let long = 0, triangles = 0
    const ways = own.map((q) => { const k = door(q); return { from: '', to: id, at: [q.at[0] + q.out[0] * k, q.at[1] + q.out[1] * k] as [number, number], out: [q.out[0], q.out[1]] as [number, number], wide: q.wide } })
    ways.forEach((w, i) => {
      const { band, depth } = skirt(w, 0, ring, centre, ways[1 - i].at), plate = underRim(w, 0, depth), { half, high } = id === 'gold' ? GOLD : GAP, V = band.position.length / 3; triangles += band.index.length / 3; for (const d of depth) assert.ok(d > -0.2 && d < 1.6, `${id}: ${depth}`)
      for (let v = 0; v < V; v++) { const [x, y, z] = band.position.slice(v * 3, v * 3 + 3); assert.ok(y === -0.02 || y === high); assert.ok(o.holds(x, z) && o.depth(x, z) > 0.28 && o.depth(x, z) < 0.7, `${id}: ${o.depth(x, z)} inside the edge`); assert.ok(Math.abs((x - w.at[0]) * -w.out[1] + (z - w.at[1]) * w.out[0]) > half - 1e-6 || Math.hypot(x - w.at[0], z - w.at[1]) > 5, `${id}: a leaf before the door`) }
      const starts = [...Array(V).keys()].filter((v) => v % 2 === 0 && band.across[v * 2] === 0).map((v) => [band.position[v * 3], band.position[v * 3 + 2]]); assert.equal(starts.length, 2); for (const [x, z] of starts) assert.ok([0, 3].some((k) => Math.hypot(plate[k] - x, plate[k + 2] - z) < 1e-6), `${id}: a gap beside the door`)
      let last = 0; for (let v = 0; v < V; v += 2) { if (v && band.across[v * 2] === 0) { ends.push(`${band.position[(v - 2) * 3].toFixed(3)} ${band.position[(v - 2) * 3 + 2].toFixed(3)}`); long += last } last = band.across[v * 2]; const n = [band.normal[v * 3], band.normal[v * 3 + 2]]; assert.ok(n[0] * (band.position[v * 3] - centre[0]) + n[1] * (band.position[v * 3 + 2] - centre[1]) > 0) } ends.push(`${band.position[(V - 2) * 3].toFixed(3)} ${band.position[(V - 2) * 3 + 2].toFixed(3)}`); long += last
    })
    assert.equal(new Set(ends).size, 2, `${id}: the halves meet: ${ends}`); const round = ring.reduce((n, p, i) => { const q = ring[(i + 1) % ring.length]; return n + Math.hypot(q[0] - p[0], q[1] - p[1]) }, 0); assert.ok(long > round - 10 && long < round, `${id}: ${long} of ${round}`); assert.ok(triangles < 700, `${triangles}`)
  }
})

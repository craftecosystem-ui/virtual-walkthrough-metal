import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { ends, inAir, REACH } from '../../src/metal/engine/shut'
import { BARS, Barred, EARLY, inBar } from '../../src/metal/world/barred'
import { outline } from '../../src/metal/world/outline'
import { BEYOND, LAYOUT, PART } from '../../src/metal/world/plan'
import { robot } from './metal-robot'

const ROOMS = LAYOUT.rooms.map((r) => { const out = outline(r.shape), y = r.y ?? 0; return { id: r.id, zone: r.zone, high: r.h ?? 0, holds: (x: number, z: number) => out.holds(x, z), floor: (x: number, z: number) => (typeof y === 'function' ? y(x, z) : y) } }), byId = new Map(ROOMS.map((r) => [r.id, r]))
const { rooms } = JSON.parse(readFileSync('public/rooms/index.json', 'utf8')) as { rooms: Record<string, { covers: string[]; moves?: Record<string, { at?: [number, number, number] } | string> }> }, today = Object.values(rooms).flatMap((r) => r.covers), landings = ['mouth-up-west', 'mouth-south', 'mouth-up-east', 'mouth-north']
const LISTS: [string, ReadonlySet<string>][] = [
  ['today', new Set(today)],
  ['with both landings of the Mouth', new Set([...today, ...landings, 'round'])],
  ['with the House and all that lies below it', new Set([...today, ...landings, 'round', ...ROOMS.filter((r) => /^house/.test(r.id)).map((r) => r.id)])],
  ['without Gold', new Set([...today, ...landings, 'round'].filter((id) => id !== 'gold'))],
]
/** The rooms whose floor is under a place, and whether one of them is built; null where there is none. */
const under = (own: ReadonlySet<string>, x: number, z: number, y: number) => { const l = ROOMS.filter((r) => r.holds(x, z) && Math.abs(r.floor(x, z) - y) < 0.7); return l.length ? l.some((r) => own.has(r.id)) : null }

for (const [name, own] of LISTS) test(`every shut door stops the feet before its leaves, on both sides, however one comes: ${name}`, () => {
  const bars = ends([...LAYOUT.doors, ...BEYOND], own, (id) => byId.has(id) && own.has(id), (id, x, z) => !!byId.get(id)?.holds(x, z)).filter((q) => byId.has(q.from)).map((q) => ({ ...q, floor: byId.get(q.from)!.floor(...q.at), pit: inAir(q.to), early: !byId.has(q.to) })), r = robot(PART), b = r.b, bar = new Barred(); bar.bars = bars; r.c.movers = [...r.c.movers, bar]; assert.ok(bars.length)
  for (const q of bars) {
    const w = q.wide / 2, side: [number, number] = [-q.out[1], q.out[0]], from = byId.get(q.from)!, leaves = q.pit ? 0 : q.early ? EARLY.from : REACH, wayOut = q.pit ? 0.5 : BARS.to, bridge = from.high < 2 || [q.from, q.to].some((id) => id.startsWith('cross-'))
    const go = (k: number, s: number, slant: number, how: string, dt: number) => {
      const x = q.at[0] + q.out[0] * k + side[0] * s, z = q.at[1] + q.out[1] * k + side[1] * s, back = k > 0, d = back ? -1 : 1, dx = q.out[0] * Math.cos(slant) * d + side[0] * Math.sin(slant), dz = q.out[1] * Math.cos(slant) * d + side[1] * Math.sin(slant), told = `${q.from} to ${q.to}, ${how}, from ${k} ${s.toFixed(1)}, slant ${slant}, step ${dt.toFixed(3)}`
      b.place(x, back ? q.floor : from.floor(x, z), z); const fell = b.lost; let air = false
      for (let t = 0; t < 2.5; t += dt) {
        r.tick({ x: dx * (how === 'walks' ? 0.5 : 1), z: dz * (how === 'walks' ? 0.5 : 1), run: how !== 'walks', jump: how === 'jumps' && Math.floor(t * 4) % 2 === 0 }, dt); const at = (b.p.x - q.at[0]) * q.out[0] + (b.p.z - q.at[1]) * q.out[1], off = Math.abs((b.p.x - q.at[0]) * side[0] + (b.p.z - q.at[1]) * side[1])
        if (bridge && b.p.y < q.floor - 0.5) { air = true; break } // over the railing of a bridge in the open air, beside the door: that is a fall, and one is set back
        if (off < w + BARS.spare && Math.abs(b.p.y - q.floor) < 3) assert.ok(back ? at > wayOut : at < leaves - 0.2, `${told}: at ${at.toFixed(2)}`)
        if (!back && b.onFloor) assert.notEqual(under(own, b.p.x, b.p.z, b.p.y), false, `${told}: stands in a room that is not built`)
      }
      if (!back && !air) assert.ok(b.lost === fell && b.p.y > q.floor - 2, `${told}: fell out of the room`)
    }
    for (const how of ['walks', 'runs', 'jumps']) for (const s of [0, w - 0.35, 0.35 - w]) for (const slant of [0, 0.4, -0.4, 0.9, -0.9, 1.3, -1.3]) for (const k of [-0.4, -1.4]) go(k, s, slant, how, 1 / 30)
    for (const dt of [1 / 10, 1 / 20, 1 / 144]) for (const how of ['runs', 'jumps']) for (const slant of [0, 0.6, -0.6]) go(-1.2, 0, slant, how, dt)
    if (!q.pit && q.to !== 'gong') for (const how of ['walks', 'runs', 'jumps']) go(BARS.to + 0.5, 0, 0, how, 1 / 30)
  }
})

for (const [name, own] of LISTS) test(`every way between two built rooms stays free beside the shut ones: ${name}`, () => {
  const holds = (id: string, x: number, z: number) => !!byId.get(id)?.holds(x, z), bars = ends([...LAYOUT.doors, ...BEYOND], own, (id) => byId.has(id) && own.has(id), holds).filter((q) => byId.has(q.from)).map((q) => ({ ...q, floor: byId.get(q.from)!.floor(...q.at), pit: inAir(q.to), early: !byId.has(q.to) })), r = robot(PART), bar = new Barred(); r.c.movers = [...r.c.movers, bar]; let n = 0
  for (const d of LAYOUT.doors) {
    if (!own.has(d.a) || !own.has(d.b) || d.open) continue; const l = Math.hypot(d.q[0] - d.p[0], d.q[1] - d.p[1]), u = [(d.q[0] - d.p[0]) / l, (d.q[1] - d.p[1]) / l], from = byId.get(d.a)!, to = byId.get(d.b)!
    const far = (list: typeof bars, way: number) => { bar.bars = list; const [s, room] = way > 0 ? [d.p, from] : [d.q, to]; r.b.place(s[0], room.floor(...s), s[1]); for (let t = 0; t < 1.5 + l / 1.5; t += 1 / 30) r.tick({ x: u[0] * way * 0.8, z: u[1] * way * 0.8 }); return ((r.b.p.x - s[0]) * u[0] + (r.b.p.z - s[1]) * u[1]) * way }
    for (const way of [1, -1]) { const free = far([], way), with_ = far(bars, way); assert.ok(with_ > Math.min(free, l) - 0.1, `${d.a} and ${d.b}: ${with_.toFixed(2)} of ${free.toFixed(2)}`); n++ }
  }
  assert.ok(n > 4)
})

test('the leaves of a door stay shut while nothing is built behind it, and open as soon as it is', () => {
  const holds = (id: string, x: number, z: number) => !!byId.get(id)?.holds(x, z), bars = (own: ReadonlySet<string>) => ends(LAYOUT.doors, own, (id) => own.has(id), holds).map((q) => ({ ...q, floor: byId.get(q.from)!.floor(...q.at) })), hinges = (k: RegExp) => Object.entries(rooms.crown.moves!).flatMap(([n, m]): [number, number, number][] => (k.test(n) && typeof m === 'object' && m.at ? [m.at] : []))
  const own = new Set(today.filter((id) => !/^crown-/.test(id))), doors = hinges(/^door/), leaves = hinges(/^leaf/); assert.equal(doors.length, 4)
  assert.ok(doors.every((h) => inBar(bars(own), ...h)) && !leaves.some((h) => inBar(bars(own), ...h)))
  const north = bars(new Set([...own, 'crown-north'])), open = doors.filter((h) => !inBar(north, ...h)); assert.equal(open.length, 2); assert.ok(open.every((h) => h[2] < 0))
})
test('a stair that leaves the opened part of the plan is barred at its end', () => { assert.deepEqual(BEYOND.map((d) => [d.a, d.b].filter((id) => !byId.has(id)).length), BEYOND.map(() => 1)); for (const s of ['west', 'east']) if (!byId.has(`landing-${s}`) && byId.has(`stair-${s}`)) assert.ok(BEYOND.some((d) => [d.a, d.b].includes(`stair-${s}`) && [d.a, d.b].includes(`landing-${s}`)), s) })

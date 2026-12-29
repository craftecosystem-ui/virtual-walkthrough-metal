import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { ends, inAir, unbuilt } from '../../src/metal/engine/shut'
import { anyClosed, bellsAbsent, closed, notBuilt, roomsShown, stationsShown } from '../../src/metal/sutradhar/shown'
import { BARS, Barred, BRINK, type Bar } from '../../src/metal/world/barred'
import { outline } from '../../src/metal/world/outline'
import { gongOf, LAYOUT, layoutOf, openOf, PART, PLAN, ZONES } from '../../src/metal/world/plan'
import { robot } from './metal-robot'

const ROOMS = LAYOUT.rooms.map((r) => { const out = outline(r.shape), y = r.y ?? 0; return { id: r.id, zone: r.zone, holds: (x: number, z: number) => out.holds(x, z), floor: (x: number, z: number) => (typeof y === 'function' ? y(x, z) : y) } }), byId = new Map(ROOMS.map((r) => [r.id, r]))
const covers = (...without: string[]) => { const { rooms } = JSON.parse(readFileSync('public/rooms/index.json', 'utf8')) as { rooms: Record<string, { covers: string[]; turned?: { covers: string | string[] }[] }> }; return new Set(Object.entries(rooms).flatMap(([id, r]) => (without.includes(id) ? [] : [...r.covers, ...(r.turned ?? []).flatMap((t) => t.covers)]))) }
const barsOf = (own: ReadonlySet<string>): (Bar & { from: string; to: string })[] => ends(LAYOUT.doors, own, (id) => own.has(id), (id, x, z) => !!byId.get(id)?.holds(x, z)).map((q) => ({ ...q, floor: byId.get(q.from)!.floor(...q.at) }))
const along = (q: Bar, p: { x: number; z: number }) => (p.x - q.at[0]) * q.out[0] + (p.z - q.at[1]) * q.out[1]

for (const [name, own] of [['without Gold', covers('gold')], ['only Copper and Gold', new Set(['copper', 'gold'])]] as const) test(`nobody walks, runs or jumps through a closed way from either side: ${name}`, () => {
  const bars = barsOf(own), r = robot(PART), b = r.b, free = r.c.movers; assert.ok(bars.length); let open = 0
  const go = (q: Bar, from: number, way: number, jump: boolean) => { b.place(q.at[0] + q.out[0] * from, q.floor, q.at[1] + q.out[1] * from); let far = from; for (let t = 0; t < 5; t += 1 / 30) { r.tick({ x: q.out[0] * way * 4, z: q.out[1] * way * 4, run: true, jump: jump && Math.floor(t * 2) % 2 === 0 }); far = way > 0 ? Math.max(far, along(q, b.p)) : Math.min(far, along(q, b.p)) } return far }
  for (const q of bars) {
    r.c.movers = free; const out = go(q, -0.6, 1, false); if (out > BARS.to + 0.5) open++
    const bar = new Barred(); bar.bars = bars; r.c.movers = [...free, bar]
    for (const jump of [false, true]) { assert.ok(go(q, -0.6, 1, jump) < BARS.from, `out of ${q.from} to ${q.to}`); if (out > BARS.to + 0.5) assert.ok(go(q, BARS.to + 0.6, -1, jump) > BARS.to, `back from ${q.to} to ${q.from}`) }
  }
  assert.ok(open > bars.length / 2, `only ${open} of ${bars.length} ways are open without the bars, so the walk proves little`)
})
test('nobody runs or jumps from The Fire into the pit while the gong is not built', () => {
  const part = openOf({ ...PLAN, finished: ['fire'] }), l = layoutOf(part, gongOf(part)), form = new Map(l.rooms.map((r) => [r.id, outline(r.shape)])), own = new Set(l.rooms.filter((r) => /^fire-(hall|east|west)/.test(r.id)).map((r) => r.id)), bars = ends(l.doors, own, (id) => own.has(id), (id, x, z) => !!form.get(id)?.holds(x, z)).filter((q) => q.to === 'gong').map((q) => ({ ...q, floor: -9, pit: true })); assert.equal(bars.length, 2)
  for (const q of bars) for (const jump of [false, true]) {
    const go = (own: Barred[]) => { const r = robot(part); r.c.movers = own; r.b.place(q.at[0] - q.out[0] * 2, q.floor, q.at[1] - q.out[1] * 2); let far = -2; for (let t = 0; t < 5; t += 1 / 30) { r.tick({ x: q.out[0] * 4, z: q.out[1] * 4, run: true, jump: jump && Math.floor(t * 2) % 2 === 0 }); far = Math.max(far, along(q, r.b.p)) } return far }
    const bar = new Barred(), free = go([]); bar.bars = bars; assert.ok(free > BRINK.to, `the gap itself is not open: ${free}`); const far = go([bar]); assert.ok(far < BRINK.from && far > -1, `${q.from} ${far}`)
  }
})
test('a room that is not built is offered nowhere, a built one stays offered', () => {
  const own = covers('gold'), l = unbuilt(ZONES, ROOMS, (id) => own.has(id)); assert.ok(l.includes('gold') && !l.includes('copper') && !l.includes('link'), l.join()); assert.deepEqual(unbuilt(ZONES, ROOMS, () => false), []); assert.deepEqual(unbuilt(ZONES, ROOMS, () => true), [])
  assert.ok(!closed('gold') && !anyClosed()); const all = stationsShown().length
  try { notBuilt(l); assert.ok(closed('gold') && anyClosed() && !closed('copper')); assert.ok(roomsShown().every((z) => !l.includes(z.id))); assert.ok(stationsShown().every((s) => !l.includes(s.zone)) && stationsShown().length <= all) } finally { notBuilt([]) }
})
test('the engine puts up the bars and names what is not built', () => { const h = readFileSync('src/metal/engine/house.ts', 'utf8'); assert.match(h, /this\.barred\.bars = this\.ways\(/); assert.match(h, /notBuilt\(unbuilt\(P\.ZONES/); assert.match(readFileSync('src/metal/engine/engine.ts', 'utf8'), /collider\.movers = \[this\.gong, this\.house\.barred, this\.house\.doors, this\.house\.pit\]/) })
test('a bell that is not built has no door in the open air, and whoever walks against a closed way is told its name', () => {
  assert.ok(PLAN.bells.length === 8 && PLAN.bells.every((b) => inAir(b.id)) && !inAir('mouth-north') && !inAir('gong'))
  const h = readFileSync('src/metal/engine/house.ts', 'utf8'); assert.match(h, /pit: inAir\(q\.to\) \|\|/); assert.match(h, /touched = \(to\) => tell\(\{ k: 'shut'/)
  const own = covers('bronze'), l = barsOf(own).filter((q) => q.to === 'bronze').map((q) => ({ ...q, pit: true })), told: string[] = []; assert.ok(l.length)
  const bar = new Barred(); bar.bars = l; bar.touched = (to) => told.push(to)
  const [q] = l, r = robot(PART); r.c.movers = [bar]; r.b.place(q.at[0] - q.out[0] * 1.5, q.floor, q.at[1] - q.out[1] * 1.5); let far = -9; for (let t = 0; t < 3; t += 1 / 30) { r.tick({ x: q.out[0] * 4, z: q.out[1] * 4, run: true }); far = Math.max(far, along(q, r.b.p)) }
  assert.ok(far < BRINK.from, `${far}`); assert.deepEqual(told, ['bronze'])
})
test('the name board of a bell that is not there does not hang in the air', () => {
  const text = readFileSync('src/metal/ui/Signs.ts', 'utf8'); assert.match(text, /on: b\.air && 'room' in b\.says && PLAN\.bells\.some/); assert.match(text, /list\.includes\(b\.zone\) && !\(b\.on && without\.has\(b\.on\)\)/)
  try { notBuilt([], ['bronze']); assert.ok(bellsAbsent().has('bronze') && !bellsAbsent().has('gold')) } finally { notBuilt([]) } assert.equal(bellsAbsent().size, 0)
})

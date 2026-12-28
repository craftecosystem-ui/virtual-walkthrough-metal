import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { builtAt, ends, unbuilt } from '../../src/metal/engine/shut'
import { arriveAt, closed, notBuilt, settled, shutAt } from '../../src/metal/sutradhar/shown'
import { STOPS } from '../../src/metal/tour/stops'
import { PLACES } from '../../src/metal/ui/plan2d'
import type { Pose } from '../../src/metal/world/before'
import { MOMENTS } from '../../src/metal/world/moments'
import { BARS, behindBar, type Bar } from '../../src/metal/world/barred'
import { outline } from '../../src/metal/world/outline'
import { BEYOND, LAYOUT, PLAN, ZONES, zoneAt } from '../../src/metal/world/plan'

const ROOMS = LAYOUT.rooms.map((r) => { const out = outline(r.shape), y = r.y ?? 0; return { id: r.id, zone: r.zone, high: r.h ?? 0, holds: (x: number, z: number) => out.holds(x, z), floor: (x: number, z: number) => (typeof y === 'function' ? y(x, z) : y) } }), byId = new Map(ROOMS.map((r) => [r.id, r]))
const { rooms } = JSON.parse(readFileSync('public/rooms/index.json', 'utf8')) as { rooms: Record<string, { covers: string[] }> }, today = Object.values(rooms).flatMap((r) => r.covers), landings = ['mouth-up-west', 'mouth-south', 'mouth-up-east', 'mouth-north']
const LISTS: [string, ReadonlySet<string>][] = [
  ['today', new Set(today)],
  ['with both landings of the Mouth', new Set([...today, ...landings, 'round'])],
  ['with the House and all that lies below it', new Set([...today, ...landings, 'round', ...ROOMS.filter((r) => /^house/.test(r.id)).map((r) => r.id)])],
  ['without Gold', new Set([...today, ...landings, 'round'].filter((id) => id !== 'gold'))],
]
/** The closed ways of these rooms, as house.ts finds them. */
const barsOf = (own: ReadonlySet<string>) => ends([...LAYOUT.doors, ...BEYOND], own, (id) => own.has(id), (id, x, z) => !!byId.get(id)?.holds(x, z)).filter((q) => byId.has(q.from)).map((q): Bar & { from: string } => ({ ...q, floor: byId.get(q.from)!.floor(...q.at), early: !byId.has(q.to) }))
const builtIn = (own: ReadonlySet<string>, bars = barsOf(own)) => (x: number, z: number, y: number) => (behindBar(bars, x, y, z, (u, v, w) => !!under(own, u, w, v)) ? false : builtAt(ROOMS, (id) => own.has(id), x, z, y))
/** The rooms whose floor is under a place, and whether one of them is built; null where there is none. */
const under = (own: ReadonlySet<string>, x: number, z: number, y: number) => { const l = ROOMS.filter((r) => r.holds(x, z) && Math.abs(r.floor(x, z) - y) < 0.7); return l.length ? l.some((r) => own.has(r.id)) : null }
const withList = (own: ReadonlySet<string>, then: () => void) => { try { notBuilt(unbuilt(ZONES, ROOMS, (id) => own.has(id)), [], builtIn(own)); then() } finally { notBuilt([]) } }

for (const [name, own] of LISTS) test(`nobody is set down where no room is built: ${name}`, () => withList(own, () => {
  const all: [string, Pose][] = [...Object.entries(PLACES).flatMap(([f, l]) => l.flatMap((p): [string, Pose][] => (p.pose ? [[`map ${f} ${p.id}`, p.pose]] : []))), ...ZONES.map((z): [string, Pose] => [`room ${z.id}`, arriveAt(z.id)]), ...MOMENTS.flatMap((m): [string, Pose][] => (m.at ? [[`moment ${m.id}`, m.at]] : [])), ...STOPS.map((s): [string, Pose] => [`tour ${s.id}`, [s.at[0], s.at[1], 0, 0, s.at[2]]])]
  for (const r of ROOMS) if (r.id !== 'gong') for (let x = -66; x <= 66; x += 1.5) for (let z = -66; z <= 66; z += 1.5) if (r.holds(x, z)) all.push([`link into ${r.id}`, [x, z, 0, 0, r.floor(x, z)]])
  assert.ok(all.length > 500); let moved = 0
  for (const [what, at] of all) {
    if (what === 'room gong') continue; const [x, z, , , y] = settled(at), is = under(own, x, z, y); assert.notEqual(is, false, `${what} leads to ${[x, y, z].map((v) => v.toFixed(1))}`)
    if (under(own, at[0], at[1], at[4])) { assert.ok(!shutAt(at[0], at[1], at[4]), `${what} is built and is called shut`); assert.deepEqual([x, z, y], [at[0], at[1], at[4]]) } else moved++
  }
  assert.ok(moved > 0)
}))
for (const [name, own] of LISTS) test(`nobody is set down inside a closed way, behind the end of its room: ${name}`, () => withList(own, () => {
  const bars = barsOf(own); assert.ok(bars.length); let n = 0; const seen = new Set<string>()
  for (const b of bars) for (const k of [0.3, 0.8, 1.2, 1.5, 2]) { const at: Pose = [b.at[0] + b.out[0] * k, b.at[1] + b.out[1] * k, 0, 0, b.floor], q = settled(at); if (under(own, at[0], at[1], at[4])) continue; assert.notDeepEqual(q, at, `${b.from} to ${b.to}, ${k} m`); assert.equal(under(own, q[0], q[1], q[4]), true, `${b.from} to ${b.to}, ${k} m`); n++; if (k === 1.2) seen.add(`${b.from} to ${b.to}: ${zoneAt(q[0], q[1], q[4])}`) }
  assert.ok(n > bars.length * 3); for (const to of ['crown-north', 'crown-south']) if (!own.has(to)) assert.ok(seen.has(`crown to ${to}: dancer`), to)
  for (const b of bars) { const k = b.early ? -0.5 : BARS.from - 0.3, at: Pose = [b.at[0] + b.out[0] * k, b.at[1] + b.out[1] * k, 0, 0, b.floor]; assert.ok(!behindBar(bars, at[0], at[4], at[1], () => false), `whoever stands before the closed door of ${b.from} stays there`) }
}))
test('a landing opens on the map as soon as it is built, and not with another storey of its name', () => {
  const row = (f: string) => PLACES[f as keyof typeof PLACES].filter((p) => p.pose), shut = (f: string) => row(f).map((p) => shutAt(p.pose![0], p.pose![1], p.pose![4]))
  const low = new Set([...LISTS[1][1]].filter((id) => !/^(house|market|field|voice|body|sky|lamp)-/.test(id))), house = new Set([...low, ...ROOMS.filter((r) => /^house/.test(r.id)).map((r) => r.id)])
  withList(low, () => { assert.ok(!closed('treasury')); for (const f of ['house', 'market', 'field', 'voice', 'body', 'sky', 'lamp']) assert.ok(row(f).length && shut(f).every(Boolean), f) })
  withList(house, () => { assert.ok(shut('house').every((s) => !s)); assert.ok(shut('market').every(Boolean)) })
})
test('a crossing that is built is entered though the Round is not', () => { const own = new Set(today.filter((id) => id !== 'round')); withList(own, () => { const c = byId.get('cross-0')!; let n = 0; for (let x = -40; x <= 40; x += 0.5) for (let z = -40; z <= 40; z += 0.5) if (c.holds(x, z)) { n++; assert.equal(zoneAt(x, z, 0), 'round'); assert.ok(!shutAt(x, z, c.floor(x, z))) } assert.ok(n) }) })
test('with nothing told every place is open', () => { notBuilt([]); assert.ok(!shutAt(0.6, -23.9, 8.6)); assert.deepEqual(settled([0.6, -23.9, 90, 0, 8.6]), [0.6, -23.9, 90, 0, 8.6]); assert.ok(PLAN.links.length) })
test('the engine asks the same question as these tests, with nothing before it', () => assert.match(readFileSync('src/metal/engine/house.ts', 'utf8'), /\(x, z, y\) => \(behindBar\(this\.barred\.bars, x, y, z, \(u, v, w\) => this\.floored\(u, v, w\)\) \? false : builtAt\(ROOM\.values\(\), \(id\) => this\.built\(id\), x, z, y\)\)/))
test('a link into the air beside the Bell leads to the nearest place that is built', () => withList(LISTS[1][1], () => { for (const at of [[-38, 43, 0, 0, 15.4], [38, 43, 0, 0, 15.4], [0, 66, 0, 0, 15.4], [0, 27, 0, 0, 30]] as Pose[]) { const q = settled(at); assert.equal(under(LISTS[1][1], q[0], q[1], q[4]), true, String(at)) } }))
test('the doorway between the two halves of the Lip holds whoever is set down in it, and leads elsewhere while the Lip is not built', () => {
  const at: Pose = [0, 61, 0, 0, 15.4], all = LISTS[1][1], less = new Set([...all].filter((id) => !/^(lip|span|landing)-/.test(id))); assert.ok(all.has('lip-east') && all.has('lip-west'))
  withList(all, () => assert.deepEqual(settled(at), at)); withList(less, () => { const q = settled(at); assert.notDeepEqual(q, at); assert.equal(under(less, q[0], q[1], q[4]), true) })
})

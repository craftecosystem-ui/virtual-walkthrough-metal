import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import type { Pose } from '../../src/metal/world/before'
import { arriveAt } from '../../src/metal/sutradhar/shown'
import { STOPS } from '../../src/metal/tour/stops'
import { PLACES } from '../../src/metal/ui/plan2d'
import { MOMENTS } from '../../src/metal/world/moments'
import { lay } from '../../src/metal/world/layout'
import { outline } from '../../src/metal/world/outline'
import { FLOORS, GONG, PLAN, WHOLE, ZONES, dockFor, gongOf, layoutOf, raiseFor, zoneIn } from '../../src/metal/world/plan'
import { sightOf } from '../../src/metal/world/sight'

type G = ReturnType<typeof gongOf>
const [cx, cz, , , cy] = arriveAt('dancer'), run = (g: G, s: number) => { for (let t = 0; t < s; t += 1 / 30) g.step(1 / 30, { aboard: false, between: false }) }
/** The gong of the whole museum, in every state in which a jump may find it. */
const met = (): [string, G][] => ['below', 'under way', 'opening its gates', 'with a second order', 'just struck', 'closing its gates', 'aloft'].map((how) => {
  const g = gongOf(WHOLE); if (how === 'aloft') g.lift(); else if (how !== 'below') { g.send('market'); run(g, how === 'just struck' ? 0 : how === 'closing its gates' ? 0.5 : 4) }
  if (how === 'opening its gates') while (g.state !== 'opening') g.step(1 / 30, { aboard: false, between: false }); if (how === 'with a second order') g.send('sky'); return [how, g]
})
const crown = (x: number, y: number, z: number) => ['dancer', 'steps'].includes(zoneIn(x, y + 0.2, z)), STOREYS = gongOf(WHOLE).stops, storey = (y: number) => STOREYS.filter((s) => s.y <= y + 0.9).sort((a, b) => b.y - a.y)[0] ?? STOREYS[0]
const look = (g: G, x: number, y: number, z: number) => { const l = layoutOf(WHOLE, g); return sightOf(lay(l), () => false, { r: PLAN.shaft.r, out: PLAN.shaft.r + PLAN.shaft.wall, top: PLAN.floors.crown, leaf: 1, opening: 2.6, gong: g }).look({ x, y: y + 1.6, z }) }

/** The gates that go along with the gong are 1.38 m high, as they are drawn: whether they end below the floor of the Crown. */
const under = (g: G) => g.leaf === 1 || g.y + 1.38 * (1 - g.leaf) < FLOORS.crown

test('who is set down in the Crown finds the gong there and no hole in its floor, by a jump or by a step', () => {
  assert.equal(zoneIn(cx, cy + 0.2, cz), 'dancer'); assert.ok(!look(gongOf(WHOLE), cx, cy, cz)?.rooms.has('gong'), 'so it was: the gong far below, the hole open')
  for (const by of [raiseFor, dockFor]) for (const [how, g] of met()) {
    by(cx, cy, cz, g); assert.ok(g.aloft && g.still, how); assert.equal(g.y, GONG.dock); assert.equal(g.after, null); run(g, 3); assert.ok(g.aloft && g.still, `${how}: it stays`)
    const seen = look(g, cx, cy, cz)!; assert.ok(seen.rooms.has('gong') && seen.rooms.has('shaft'), how); assert.ok(g.send('mouth')); run(g, 90); assert.ok(g.isOpen('mouth'), 'and it can be called down')
  }
})
test('every way of arriving, on every storey, ends with the gong docked there and its gate open, wherever it was before', () => {
  const all: [string, Pose][] = [...Object.entries(PLACES).flatMap(([f, l]) => l.flatMap((p): [string, Pose][] => (p.pose ? [[`map ${f} ${p.id}`, p.pose]] : []))), ...ZONES.map((z): [string, Pose] => [`room ${z.id}`, arriveAt(z.id)]), ...MOMENTS.flatMap((m): [string, Pose][] => (m.at ? [[`moment ${m.id}`, m.at]] : [])), ...STOPS.map((s): [string, Pose] => [`tour ${s.id}`, [s.at[0], s.at[1], 0, 0, s.at[2]]])]
  for (const r of layoutOf(WHOLE, gongOf(WHOLE)).rooms) if (r.id !== 'gong') { const o = outline(r.shape), b = o.box; for (let i = 1; i < 8; i++) for (let j = 1; j < 8; j++) { const x = b.x0 + ((b.x1 - b.x0) * i) / 8, z = b.z0 + ((b.z1 - b.z0) * j) / 8; if (o.holds(x, z)) all.push([`link into ${r.id}`, [x, z, 0, 0, typeof r.y === 'function' ? r.y(x, z) : (r.y ?? 0)]]) } }
  const reached = new Set<string>(); assert.ok(all.length > 800)
  for (const [what, [x, z, , , y]] of all) for (const [how, g] of met()) {
    dockFor(x, y, z, g); assert.ok(g.still && g.after === null && g.dy === 0 && g.v === 0, `${what}, the gong ${how}`)
    if (crown(x, y, z)) { assert.ok(g.aloft, what); assert.ok(under(g), `${what}: a gate stands on the floor of the Crown`); reached.add('crown') } else { const s = storey(y); assert.ok(g.isOpen(s.id), `${what}, the gong ${how}: it stands at ${g.y}`); reached.add(s.id) }
  }
  { const g = gongOf(WHOLE); g.set('house'); g.send('sky'); dockFor(0, FLOORS.house, 16, g); run(g, 5); assert.ok(g.isOpen('house'), 'one just struck does not leave from before the visitor') }
  assert.deepEqual([...reached].sort(), [...STOREYS.map((s) => s.id), 'crown'].sort())
})
test('through the open gate one steps onto the gong and not into the shaft, and it is in sight with the shaft', () => {
  for (const s of STOREYS) for (const side of [1, -1]) for (const [how, g] of met()) {
    dockFor(0, s.y, side * 14.6, g); assert.equal(g.y, s.y, how); for (let r = GONG.table + 0.4; r < GONG.edge; r += 0.2) assert.ok(g.holds(0, side * r))
    const seen = look(g, 0, s.y, side * 14.6)!; assert.ok(seen.rooms.has('gong') && seen.rooms.has('shaft'), `${s.id}, the gong ${how}`)
  }
})
test('who stands on the gong keeps it, also half way', () => {
  const g = gongOf(WHOLE); g.send('lamp'); run(g, 9); assert.equal(g.state, 'moving'); const y = g.y; assert.ok(STOREYS.every((s) => Math.abs(s.y - y) > 0.6)); dockFor(0, y, 7.6, g); assert.equal(g.y, y); assert.equal(g.state, 'moving'); g.set('field'); dockFor(0, FLOORS.field, 7.6, g); assert.ok(g.isOpen('field'))
})
test('every jump goes that way, and nothing sounds: the gong is set, not sent', () => {
  const visitor = readFileSync('src/metal/engine/visitor.ts', 'utf8'), engine = readFileSync('src/metal/engine/engine.ts', 'utf8'); assert.match(visitor, /jump\(\.\.\.pose: Pose\) \{ this\.land\(pose, dockFor\) \}/); assert.match(visitor, /goTo\(z: ZoneId\).*this\.jump\(/); assert.match(engine, /teleport\([^)]*\) \{\s+this\.film\.stop\(\); this\.visitor\.jump\(/); assert.match(engine, /this\.bound >= 0 && !this\.gong\.still\) tell/)
})

test('under the Crown its own gates lie in the floor, and on the way they go up and down without a leap; anywhere else they stand while it moves', () => {
  const g = gongOf(WHOLE), idle = { aboard: false, between: false }; g.set('lamp'); assert.equal(g.leaf, 1); g.send('dock'); let was = g.leaf, low = 1, leap = 0; const go = () => { for (let i = 0; i < 3000 && !(g.still && i > 2); i++) { g.step(1 / 60, idle); leap = Math.max(leap, Math.abs(g.leaf - was)); was = g.leaf; low = Math.min(low, was); assert.ok(under(g), `at ${g.y} a gate stands above the floor of the Crown`) } }
  go(); assert.ok(g.aloft); assert.equal(g.leaf, 1); assert.equal(low, 0); assert.ok(leap < 0.06, `${leap}`); low = 1; g.send('sky'); go(); assert.ok(!g.aloft && g.leaf === 1); assert.equal(low, 0); assert.ok(leap < 0.06, `${leap}`); g.lift(); assert.equal(g.leaf, 1); for (const at of STOREYS) for (const [how, q] of met()) { q.set(at.id); q.send('dock'); for (let i = 0; i < 3000; i++) { q.step(1 / 30, idle); assert.ok(under(q), `${at.id}, ${how}`) } assert.ok(q.aloft); q.send(at.id); for (let i = 0; i < 1200; i++) { q.step(1 / 30, idle); assert.ok(under(q), `down to ${at.id}`) } }
  g.set('sky'); g.send('field'); let seen = 0; for (let i = 0; i < 3000 && !(g.still && i > 2); i++) { g.step(1 / 60, idle); if (g.state === 'moving') { seen++; assert.equal(g.leaf, 0) } } assert.ok(seen > 100)
})
test('a link made on the gong leads back to its storey, though the gong of a page just opened lies on the ground floor', async () => {
  const { readPose, written } = await import('../../src/metal/world/before'), { THE_GONG, groundY, walkable } = await import('../../src/metal/world/plan'), { shutAt } = await import('../../src/metal/sutradhar/shown'), was = THE_GONG.at
  try {
    for (const { id, y } of THE_GONG.stops) for (const [x, z] of [[4.6, 7.6], [0, 5], [-5, -1]]) {
      THE_GONG.set(id); const link = written([x, z, 329, -4, y]); assert.ok(walkable(x, z, y), `${id} ${x} ${z}`); THE_GONG.set('mouth')
      const at = readPose(link)!; assert.ok(at, `${id}: a place`); assert.ok(Math.abs(at[4] - y) < 0.01, `${id}: ${at[4]}, not ${y}`); assert.equal(shutAt(at[0], at[1], at[4]), false, id)
      dockFor(at[0], at[4], at[1]); assert.ok(THE_GONG.isOpen(id), `the gong waits at ${id}`); assert.ok(Math.abs(groundY(at[0], at[1], at[4]) - y) < 0.01, `one stands on it at ${id}`)
    }
    THE_GONG.set('mouth'); const field = THE_GONG.stops.find((s) => s.id === 'field')!, up = readPose([4.6, 7.6, 0, 0, field.y - 1])!; assert.equal(up[4], field.y, 'made under way it leads to the nearest stop'); assert.ok(Math.abs(readPose([4.6, 7.6, 0, 0])![4]) < 1, 'without a height it is the ground floor')
  } finally { THE_GONG.set(THE_GONG.stops[was]?.id ?? 'mouth') }
})

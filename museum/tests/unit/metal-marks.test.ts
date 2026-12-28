import assert from 'node:assert/strict'
import test from 'node:test'
import { bn } from '../../src/metal/i18n/bn'
import { en } from '../../src/metal/i18n/en'
import { hi } from '../../src/metal/i18n/hi'
import { machinesShown } from '../../src/metal/sutradhar/shown'
import { HIGH, MARKS, REACH, WIDE } from '../../src/metal/world/marks'
import { outline } from '../../src/metal/world/outline'
import { FIRST, groundY, LAYOUT, PLAN, SLOTS, STATIONS, walkable, zoneIn } from '../../src/metal/world/plan'
import { robot, say } from './metal-robot'

/** On a floor; a sign on a wall that leans back looks up only a little. */
const flat = (m: (typeof MARKS)[number]) => m.n[1] > 0.9
/** How far before its middle one can stand. */
const lead = (m: (typeof MARKS)[number]) => (m.n[1] ? 1.6 : 0.8)
const foot = (m: (typeof MARKS)[number]) => groundY(m.at[0] + m.n[0] * lead(m), m.at[2] + m.n[2] * lead(m), m.at[1] - (flat(m) ? 0 : HIGH))
/** Where one stands before a sign on a wall, or on one on the floor. */
const before = (m: (typeof MARKS)[number]) => { const k = flat(m) ? 0 : lead(m), x = m.at[0] + m.n[0] * k, z = m.at[2] + m.n[2] * k; return { x, y: groundY(x, z, foot(m)), z } }

test('twelve founders’ marks of twelve shapes over at least eight storeys, each with a clue of its own', () => {
  assert.equal(MARKS.length, 12); assert.equal(new Set(MARKS.map((m) => m.id)).size, 12); assert.equal(new Set(MARKS.map((m) => JSON.stringify(m.lines))).size, 12)
  const level = (m: (typeof MARKS)[number]) => PLAN.rooms.find((r) => r.id === m.room)!.level; assert.ok(new Set(MARKS.map(level)).size >= 8)
  for (const [l, w] of Object.entries({ en: en as object, hi: hi.text as object, bn: bn.text as object }) as [string, Record<string, string>][]) { const said = MARKS.map((m) => w[`mark.${m.id}`]); assert.ok(said.every(Boolean), l); assert.equal(new Set(said).size, 12, l) }
  for (const m of MARKS) { assert.ok(m.lines.length > 0 && m.lines.length <= 6, m.id); for (const p of m.lines) assert.ok(Math.hypot(p[0], p[1]) <= 1.1 && Math.hypot(p[2], p[3]) <= 1.1, `${m.id}: inside its ring`); assert.ok(Math.abs(m.n[0] * m.up[0] + m.n[1] * m.up[1] + m.n[2] * m.up[2]) < 1e-9, m.id) }
})
test('each lies on the floor or on the wall of its room, and at least a metre from every work, game and machine', () => {
  for (const m of MARKS) {
    const q = LAYOUT.rooms.find((r) => r.id === m.room)!, o = outline(q.shape), p = before(m); assert.ok(o.holds(p.x, p.z), m.id); assert.equal(zoneIn(p.x, p.y + 0.2, p.z), m.zone, m.id); assert.equal(q.zone, m.zone); assert.ok(walkable(p.x, p.z, p.y), `${m.id}: one can stand there`)
    if (flat(m)) { assert.ok(Math.abs(m.at[1] - p.y) < 0.01, m.id); assert.ok(o.depth(m.at[0], m.at[2]) > WIDE + 0.1, `${m.id}: whole on the floor`) } else { const d = o.depth(m.at[0], m.at[2]); /* the wall may stand back from the line of the plan: in a bay, or because it leans */ assert.ok(d < 0.12 && d > (m.n[1] ? -0.8 : -0.35), `${m.id}: on the wall`); assert.ok(m.at[1] - p.y > WIDE + 0.3 && m.at[1] - p.y < 1.6, `${m.id}: at the height of a hand or of the eyes`) }
    for (const s of [...SLOTS, ...STATIONS, ...machinesShown()]) if (Math.abs(groundY(s.x, s.z, s.y) - foot(m)) < 3) assert.ok(Math.hypot(s.x - m.at[0], s.z - m.at[2]) - s.r - WIDE > 1, `${m.id} is at ${s.id}`)
  }
})
test('each is reached on foot from the last link', () => {
  const r = robot(FIRST); r.c.posts = PLAN.stands.filter((s) => FIRST(s.room)).map((s) => ({ x: s.x, z: s.z, r: s.r, y0: s.floor - 0.2, y1: s.floor + 2.4 })); r.b.place(0, 0, 148); r.b.lost = r.b.fell = 0
  const bad: string[] = []; for (const m of MARKS) { const e = r.go(before(m), 900); if (e) { bad.push(`${m.id}: ${e}`); const p = before(m); r.b.place(p.x, p.y, p.z); r.b.lost = r.b.fell = 0 } else if (Math.hypot(r.b.p.x - m.at[0], r.b.p.z - m.at[2]) > (m.reach ?? REACH)) bad.push(`${m.id}: stood at ${say(r.b.p)}`) }
  assert.deepEqual(bad, [])
})

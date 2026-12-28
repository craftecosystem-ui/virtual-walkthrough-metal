import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { atBell } from '../../src/metal/engine/house'
import { ends, inAir } from '../../src/metal/engine/shut'
import { outline } from '../../src/metal/world/outline'
import * as P from '../../src/metal/world/plan'

const rooms = new Map(P.LAYOUT.rooms.map((r) => [r.id, outline(r.shape)])), holds = (id: string, x: number, z: number) => !!rooms.get(id)?.holds(x, z)
const all = P.LAYOUT.rooms.flatMap((r) => ends(P.LAYOUT.doors, new Set([r.id]), (id) => id === r.id, holds)), BACK = 0.12

test('the dark door before a bell stands where the bell begins, at both ways into each of the eight', () => {
  const ways = all.filter((e) => inAir(e.to)), by = new Map<string, number>(); let most = 0
  for (const e of ways) {
    const way = atBell(e, holds), k = Math.hypot(way.at[0] - e.at[0], way.at[1] - e.at[1]), name = `${e.from} to ${e.to}, ${k.toFixed(2)} m`; by.set(e.to, (by.get(e.to) ?? 0) + 1); most = Math.max(most, k)
    assert.ok(holds(e.to, way.at[0], way.at[1]), name); assert.ok(k < 0.03 || !holds(e.to, way.at[0] - e.out[0] * 0.04, way.at[1] - e.out[1] * 0.04), `${name}: no further than its edge`); assert.deepEqual({ ...way, at: e.at }, e)
    const y = P.groundY(...e.at, 0), at = (d: number) => P.zoneAt(way.at[0] + e.out[0] * d, way.at[1] + e.out[1] * d, y); let d = -3; while (d < BACK && at(d) !== e.to) d += 0.02
    assert.ok(d < BACK - 0.05, `${name}: the bell is entered before the eye reaches the door, ${d.toFixed(2)}`)
  }
  assert.deepEqual([...by].sort(), P.PLAN.bells.map((b) => [b.id, 2]).sort()); assert.ok(most > 3.3 && most < 3.5, `${most}`)
})
test('every other doorway stays where it was', () => {
  const others = all.filter((e) => !inAir(e.to)); assert.ok(others.length > 40, `${others.length}`); for (const e of others) assert.equal(atBell(e, holds), e)
  const end = { from: 'cross-0', to: 'iron', at: [0, 0] as [number, number], out: [0, 1] as [number, number], wide: 2 }; assert.equal(atBell(end, () => false), end, 'nor one whose bell is not within four metres')
  assert.match(readFileSync('src/metal/engine/house.ts', 'utf8'), /const way = atBell\(end, holds\)/)
})

import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import type { Beam } from '../../src/metal/engine/beams'
import { lampsIn } from '../../scripts/deploy/rooms.mjs'

type Lamp = Beam & { gleam?: boolean; works?: boolean | number }
const json = (f: string) => JSON.parse(fs.readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8')), bake = (json('scripts/deploy/sources.json').rooms ?? json('scripts/deploy/sources.json')).body.bake as string
const all = json(`scripts/rooms/beams/body-${bake}.json`) as Lamp[], own = all.filter((l) => l.works === true)
/** Where the fourteen shine: the dark bronzes and small jewels of the Body that the lamps of the room alone leave too dim. They are not in the bake, so a new bake does not bring them along. */
const AT = [[11.572, 41.94, -8.841], [12.719, 41.911, -12.47]] as const

test('the Body keeps the fourteen lamps that light its works alone, whatever bake it stands in', () => {
  assert.equal(own.length, 14); assert.ok(own.every((l) => l.gleam === false && Math.max(...l.power) > 0), 'they light, and no metal of the room mirrors them')
  for (const p of AT) assert.ok(own.some((l) => Math.hypot(...p.map((v, i) => v - l.to[i])) < 0.02), `none shines at ${p}`)
})
test('they reach the works, and the list of the room itself does not hear of them', () => {
  const r = lampsIn({ skins: {} }, all) as unknown as { beams: Beam[]; forWorks?: Beam[] }, same = (l: Lamp, b: Beam) => l.at.every((v, i) => v === b.at[i]) && l.to.every((v, i) => v === b.to[i])
  assert.ok(own.every((l) => r.forWorks?.some((b) => same(l, b)))); assert.ok(!own.some((l) => r.beams.some((b) => same(l, b))))
})

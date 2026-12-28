import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { airDone, FIRST, PLAN, ZONES } from '../../src/metal/world/plan'

test('the museum opens whole: every room of the drawing, the open air, and every storey and place by its name', () => {
  assert.deepEqual(PLAN.rooms.filter((r) => !FIRST(r.id)).map((r) => r.id), []); assert.ok(airDone())
  for (const id of ['fire', 'house', 'hold', 'carillon', 'bazaar', 'hours', 'table']) assert.ok(ZONES.some((z) => z.id === id), id)
})
test('no workflow opens a storey for itself: what is looked at is what visitors get', { skip: !existsSync('../.github/workflows/rooms.yml') }, () => {
  for (const w of ['rooms', 'look', 'doors', 'home-pictures']) assert.doesNotMatch(readFileSync(`../.github/workflows/${w}.yml`, 'utf8'), /finished/, w)
  assert.match(readFileSync('scripts/deploy/standing.ts', 'utf8'), /packed but shut/)
})

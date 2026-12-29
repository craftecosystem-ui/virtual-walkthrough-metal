import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test as it } from 'node:test'
import { LIVE, MOLTEN, moltenOf, sparksWith } from '../../src/metal/engine/molten'
import type { Sparks } from '../../src/metal/engine/keys/sparks'
import { arrival } from '../../src/metal/world/before'
import { walkable, zoneAt } from '../../src/metal/world/plan'

it('only the metal of the Fire runs, and only the skins of the Fire are lit by it', () => {
  assert.equal(moltenOf('round', 'molten'), null); assert.equal(moltenOf('fire', 'brick'), 0); assert.equal(moltenOf('shaft-mouth', 'shaft-pit'), 0)
  for (const skin of ['molten', 'gridfar@g3', 'tapmelt']) assert.ok(moltenOf('fire', skin)! > 0, skin)
  assert.ok(LIVE.every((n) => n > 0))
})
it('more sparks at the tapping hole and the pour, and nowhere else', () => {
  const l = [{ name: 'pit', count: 20 }, { name: 'pour', count: 20 }, { name: 'tap', count: 20 }] as Sparks[]
  assert.equal(sparksWith('round', l), l); const s = sparksWith('fire', l); assert.equal(s[0], l[0]); assert.ok(s[1].count > 20 && s[2].count > 20); assert.equal(l[1].count, 20)
})
it('its part of the room program is whole and takes no name that the program has already', () => {
  for (const [a, b] of ['()', '{}', '[]']) assert.equal(MOLTEN.split(a).length, MOLTEN.split(b).length, a + b)
  const defined = (s: string) => [...s.matchAll(/^\s*(?:float|vec[234]|void|mat3)\s+(\w+)\s*\(/gm)].map((m) => m[1]), own = defined(MOLTEN); assert.ok(own.includes('molten') && own.includes('runs')); assert.ok(!/--|\+\+/.test(MOLTEN), 'a minus before a negative number is another sign')
  const rest = new Set(defined(fs.readFileSync('src/metal/engine/metal.ts', 'utf8'))); for (const f of own) assert.ok(!rest.has(f), f)
})
it('in the Fire and the Ironworks one arrives on firm floor of the room itself, and no tree stands right before the eyes', () => {
  for (const id of ['fire', 'ironworks'] as const) {
    const [x, z, yaw, , y] = arrival(id), a = (yaw * Math.PI) / 180; assert.equal(zoneAt(x, z, y), id); assert.ok(walkable(x, z, y), id)
    for (let d = 0.5; d < 3; d += 0.25) assert.ok(walkable(x + Math.sin(a) * d, z - Math.cos(a) * d, y), `${id}: something stands ${d} m ahead`)
  }
})

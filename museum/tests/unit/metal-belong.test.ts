import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { belongs, hidden } from '../../src/metal/world/belong'
import { LAYOUT, MUSEUM } from '../../src/metal/world/plan'
import { roughOf } from '../../src/metal/world/rough'

const rough = roughOf(MUSEUM), rooms = new Set(LAYOUT.rooms.map((r) => r.id)), index = JSON.parse(readFileSync('public/rooms/index.json', 'utf8')) as { rooms: Record<string, { covers: string[] }> }
const parts = rough.of.map((id, i) => ({ id, places: rough.places.subarray(rough.from[i] * 9, (rough.from[i + 1] ?? rough.places.length / 9) * 9) })).map((p) => ({ ...p, of: belongs(p.id, p.places) }))
const lies = (p: Float32Array, x0: number, x1: number, z0: number, z1: number) => { for (let i = 0; i < p.length; i += 9) { const x = (p[i] + p[i + 3] + p[i + 6]) / 3, z = (p[i + 2] + p[i + 5] + p[i + 8]) / 3; if (x > x0 && x < x1 && z > z0 && z < z1) return true } return false }

test('every rough part belongs to spaces of the plan: a passage to two, a solid to those it stands in', () => {
  assert.ok(parts.length > 100)
  for (const p of parts) for (const q of p.of) assert.ok(rooms.has(q), `${p.id} belongs to ${q}`)
  assert.deepEqual(parts.find((p) => p.id === 'chain-start')?.of, ['chain', 'start'])
  const solids = parts.filter((p) => p.id === 'solid'); assert.ok(solids.length); for (const s of solids) assert.deepEqual(s.of, ['gate'])
})

test('a passage goes only when both its spaces are away, by drawing or by a stand-in', () => {
  const of = ['chain', 'start'], none = new Set<string>()
  assert.equal(hidden(of, new Set(['chain']), none), false); assert.equal(hidden(of, new Set(['start']), none), false)
  assert.equal(hidden(of, new Set(of), none), true); assert.equal(hidden(of, new Set(['chain']), new Set(['start'])), true)
})

test('nothing rough is left on the way from the arrival to the gate', () => {
  const gone = new Set(['outside', 'lip'].flatMap((id) => index.rooms[id]!.covers)), left = parts.filter((p) => !hidden(p.of, gone) && lies(p.places, -14, 14, 50, 160)).map((p) => p.id)
  assert.deepEqual(left, [])
})

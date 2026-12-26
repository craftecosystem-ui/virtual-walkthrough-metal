import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { beamsAt, merged, MERGED, type Beam } from '../../src/metal/engine/beams'

const list = JSON.parse(readFileSync('public/rooms/index.json', 'utf8')).rooms.outside as { beams: Beam[]; polished: { across: [number, number, number][] } }
test('a few merged lamps keep all the power of the many, and light the deck as they do', () => {
  const few = merged(list.beams, list.polished.across); assert.equal(few.length, MERGED); assert.ok(few.every((l) => l.wide >= 0))
  const sum = (k: number) => list.beams.reduce((s, b) => s + b.power[k], 0) / (4 * Math.PI); for (let k = 0; k < 3; k++) assert.ok(Math.abs(few.reduce((s, l) => s + l.tone[k], 0) / sum(k) - 1) < 1e-6)
  const lum = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], on = (l: { at: number[]; tone: number[] }[], [x, , z]: number[]) => l.reduce((s, b) => { const q = (b.at[0] - x) ** 2 + b.at[1] ** 2 + (b.at[2] - z) ** 2; return s + (lum(b.tone) / q) * (Math.max(0, b.at[1]) / Math.sqrt(q)) }, 0), all = list.beams.map((b) => ({ at: b.at, tone: b.power.map((v) => v / (4 * Math.PI)) }))
  for (const p of list.polished.across) { const k = on(few, p) / on(all, p); assert.ok(k > 0.75 && k < 1.2, `${p} ${k}`) }
  assert.ok(beamsAt(list.beams, 0, 0, 100).all >= 0)
})
test('fewer lamps than the limit stay as they are', () => { const l: Beam[] = [{ at: [1, 5, 2], to: [1, 0, 2], power: [10, 8, 6], round: 0.3 }]; const m = merged(l, [[0, 0, 0]]); assert.equal(m.length, 1); assert.deepEqual(m[0].at, [1, 5, 2]); assert.ok(Math.abs(m[0].wide - 0.09) < 1e-9) })

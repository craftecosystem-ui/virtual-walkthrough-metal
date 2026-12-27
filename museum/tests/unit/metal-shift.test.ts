import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BoxGeometry } from 'three'
// @ts-expect-error a plain script
import { apart2, seenOf, shiftOf } from '../../scripts/pieces/shift.mjs'

const T = [0, 0, 0, 1, 0, 0, 0, 1, 0]
test('the distance to a triangle: over its face, beside an edge and off a corner', () => {
  const d = (x: number, y: number, z: number) => Math.sqrt(apart2(x, y, z, T, 0))
  assert.ok(Math.abs(d(0.2, 0.2, 0.5) - 0.5) < 1e-9); assert.ok(Math.abs(d(1, 1, 0) - Math.SQRT1_2) < 1e-9); assert.ok(Math.abs(d(-3, -4, 0) - 5) < 1e-9); assert.ok(Math.abs(d(0.5, -2, 0) - 2) < 1e-9); assert.ok(Math.abs(d(4, 0, 0) - 3) < 1e-9)
})
test('the shift of a shape is that of nearly all its points, not of one loose crumb', () => {
  const flat = Array.from({ length: 1000 }, (_, i) => [(i % 30) / 100, (i % 17) / 100, 0.01]).flat(), crumb = [...flat.slice(0, -3), 5, 5, 5]
  assert.ok(Math.abs(shiftOf(Float64Array.from(flat), Float64Array.from(T)) - 0.01) < 1e-9); assert.ok(Math.abs(shiftOf(Float64Array.from(crumb), Float64Array.from(T)) - 0.01) < 1e-9)
})
test('what lies inside a closed case is not seen, and what lies on it is', () => {
  const g = new BoxGeometry(1, 2, 1).toNonIndexed().getAttribute('position').array, inner = [0, 0, 0, 0.2, 0.5, -0.2], outer = [0.5, 0.3, 0.1, -0.2, 1, 0.2, 0.1, -0.6, 0.5]
  assert.deepEqual([...seenOf(Float64Array.from([...inner, ...outer]), Float64Array.from(g))], [0, 0, 1, 1, 1])
})

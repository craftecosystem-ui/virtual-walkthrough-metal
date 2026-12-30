import assert from 'node:assert/strict'
import test from 'node:test'
import { Pace } from '@/metal/engine/pace'

/** A machine whose pictures take `script` or what the card needs for the shapes and the points, whichever is longer; shown at 60 a second at most. */
const machine = (script: number, shapes: number, points: number) => (k: number) => Math.max(1, Math.ceil(Math.max(script, shapes + points * k * k) / 16.7 - 0.02)) * 16.7
const walk = (p: Pace, takes: (k: number) => number, looks: number, least = 0.5) => { const l: number[] = []; for (let i = 0; i < looks; i++) l.push(p.look(takes(p.scale), least)); return l }

test('where the points cost the time, there are fewer of them, until pictures are quick', () => {
  const p = new Pace(), m = machine(8, 5, 30); walk(p, m, 40); assert.ok(p.scale < 0.65 && p.scale >= 0.5); assert.ok(m(p.scale) < 17)
})
test('where they cost nothing, the picture does not stay at its least sharpness', () => {
  const p = new Pace(), l = walk(p, machine(30, 5, 8), 40); assert.ok(Math.min(...l) < 0.55, 'fewer points are tried first'); assert.equal(p.scale, 1)
})
test('it finds the sharpest one that is no slower than the least', () => {
  const p = new Pace(), m = machine(30, 10, 35); walk(p, m, 25); assert.equal(m(p.scale), m(0.5)); assert.ok(p.scale > 0.65 && p.scale < 1, `${p.scale}`)
  const l = walk(p, m, 40); assert.equal(new Set(l).size, 1, 'and stays with it')
})
test('it goes down again when the place grows heavier, and up when it grows light', () => {
  const p = new Pace(); walk(p, machine(30, 5, 8), 40); walk(p, machine(30, 20, 60), 30); assert.ok(p.scale < 0.75, `${p.scale}`)
  walk(p, machine(8, 3, 8), 260); assert.equal(p.scale, 1)
})
test('a screen with one point for each has one sharpness', () => { const p = new Pace(); walk(p, machine(60, 60, 60), 9, 1); assert.equal(p.scale, 1) })
test('it never goes below the least, nor above the whole', () => {
  const p = new Pace(); for (let i = 0; i < 600; i++) { const k = p.look(10 + ((i * 7919) % 97), 0.5); assert.ok(k >= 0.5 && k <= 1) }
})

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Gong } from '../../src/metal/world/gong'
import { GONG, stopsOf } from '../../src/metal/world/plan'

const stops = stopsOf(() => true), make = () => new Gong(stops, GONG, 1, GONG.dock), who = { aboard: true, between: false }, run = (g: Gong, s: number, w = who) => { for (let t = 0; t < s; t += 1 / 30) g.step(1 / 30, w) }
const until = (g: Gong, done: () => boolean) => { let t = 0; while (!done()) { g.step(1 / 30, who); t += 1 / 30; assert.ok(t < 200, `it stays ${g.state} at ${g.y}`) } return t }

test('an order that comes under way, or while the gates open, is carried out next: no press is lost', () => {
  const g = make(); assert.ok(g.send('house')); until(g, () => g.state === 'moving'); assert.ok(g.send('market')); until(g, () => g.still); assert.equal(stops[g.at].id, 'market'); assert.equal(g.after, null)
  assert.ok(g.send('voice')); until(g, () => g.state === 'opening'); assert.equal(stops[g.at].id, 'voice'); assert.ok(g.send('house')); until(g, () => g.still); assert.equal(stops[g.at].id, 'house')
  assert.ok(g.send('field')); until(g, () => g.state === 'moving'); g.send('market'); g.send('field'); until(g, () => g.still); assert.equal(stops[g.at].id, 'field', 'the last word counts'); assert.equal(g.send('crown'), false)
})
test('one who stands in the gate holds it open, and it goes as soon as the way is free, without a second press', () => {
  const g = make(); g.send('house'); run(g, 20, { aboard: true, between: true }); assert.equal(g.y, 0); assert.equal(g.gate, 1); until(g, () => g.still); assert.equal(stops[g.at].id, 'house')
})
test('five thousand orders at any moment: it always ends where it was sent last', () => {
  let seed = 7; const any = () => (seed = (seed * 16807) % 2147483647) / 2147483647, g = make()
  for (let n = 0; n < 5000; n++) { const id = stops[Math.floor(any() * stops.length)].id; assert.ok(g.send(id)); if (any() < 0.6) run(g, any() * 9, { aboard: any() < 0.8, between: any() < 0.1 }); else { until(g, () => g.still && g.after === null); assert.equal(stops[g.at].id, id, `order ${n}`); assert.ok(Math.abs(g.y - stops[g.at].y) < 0.01); assert.equal(g.gate, 1) } }
})

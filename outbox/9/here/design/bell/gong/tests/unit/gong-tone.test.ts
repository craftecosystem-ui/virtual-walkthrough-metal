import assert from 'node:assert/strict'
import test from 'node:test'
import { Swing, byHand, drawn } from '../../src/metal/engine/blow'
import { HIGH, LOW, NAMES, PITCH, RATE, SHAPE, loudest, sing, stroke, voicing, type Voice } from '../../src/metal/sound/gongTones'

const blow = (hard: number, place = 0) => ({ hard, place, side: 1 })
function level(d: Float32Array, hz: number, from: number, long: number) { const a = Math.round(from * RATE), n = Math.round(long * RATE); let c = 0, s = 0; for (let i = 0; i < n; i++) { const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n), p = (2 * Math.PI * hz * i) / RATE; c += d[a + i] * w * Math.cos(p); s += d[a + i] * w * Math.sin(p) } return (4 * Math.hypot(c, s)) / n / 2 }
const sung = Object.fromEntries(NAMES.map((v) => [v, sing(v)])) as Record<Voice, Float32Array>
const MIC = [59.5, 61.75, 92, 101, 121.25, 123.5, 150.25, 153.25, 160, 162.5, 183, 185.25]
const missing = (d: Float32Array, list = MIC) => list.filter((hz) => { const a = level(d, hz * PITCH, 0.2, 4); return a < 1e-3 || a < 1.6 * Math.max(level(d, (hz - 0.9) * PITCH, 0.2, 4), level(d, (hz + 0.9) * PITCH, 0.2, 4)) })

test('a stroke holds the twelve measured tones', () => { const d = stroke(blow(0.8, 0.25), sung); assert.deepEqual(missing(d), []) })
test('broken: tones of a tuned bell are not there', () => { const d = stroke(blow(0.8, 0.25), sung); assert.ok(missing(d, [LOW * 1.2, LOW * 1.5, LOW * 2.5]).length === 3) })
test('the tones made by the bending itself stand where the source has them', () => { for (const [a, b] of [[2 * LOW, 123.5], [LOW + HIGH, 183], [HIGH - LOW, 59.5], [3 * LOW, 185.25]]) assert.ok(Math.abs(a - b) < 0.01) })
test('a firm blow sways, a soft one hardly', () => { const sway = (h: number) => { const v = voicing(blow(h)), a = Math.min(v.twice, v.second), b = Math.max(v.twice, v.second); return a / b }; assert.ok(sway(0.7) > 0.95); assert.ok(sway(0.05) < 0.6 * sway(0.7)); assert.ok(sway(0.05) < sway(0.3) && sway(0.3) < sway(0.7)) })
test('strength brings the high tones, and more sound in all', () => {
  const part = (h: number) => { const v = voicing(blow(h)); return (v.twice + v.sum + v.thrice + v.veil) / v.first }; assert.ok(part(1) > 2 * part(0.3))
  let was = 0; for (const h of [0, 0.25, 0.5, 0.75, 1]) { const d = stroke(blow(h), sung); let s = 0; for (const x of d) s += x * x; assert.ok(s > was); was = s }
})
test('on the boss the round tones, beside it the crossed ones', () => { const a = voicing(blow(0.6, 0)), b = voicing(blow(0.6, 0.5)); assert.ok(a.sway < 0.01 && a.three < 0.01); assert.ok(b.sway > 10 * a.sway); assert.ok(b.first < a.first); assert.ok(b.twice < a.twice); for (const f of Object.values(SHAPE)) for (let u = 0; u <= 1; u += 0.01) assert.ok(Math.abs(f(u)) <= 1.0001) })
test('it dies away to nothing and never clips past what the mixer takes', () => { const d = stroke(blow(1), sung); let top = 0; for (const x of d) top = Math.max(top, Math.abs(x)); console.log(`highest value ${top.toFixed(2)}`); assert.ok(top < 4 && top > 0.5); assert.ok(Math.abs(d[d.length - 1]) < 1e-3) })
test('the figure follows from a high tone to the lowest', () => { const b = blow(0.8, 0.3), a = [0.1, 1, 2, 4, 8].map((t) => loudest(b, t).hz); console.log(a.map((x) => x.toFixed(0)).join(', ')); assert.ok(a.every((x, i) => !i || x <= a[i - 1])); assert.ok(a[0] > a[4]) })
test('a tap, a long press, and a key all strike', () => { assert.equal(drawn(0), drawn(120)); assert.ok(drawn(600) > drawn(120)); assert.equal(drawn(5000), 1); assert.equal(drawn(NaN), drawn(0)); assert.equal(byHand(0, 0, { x: -3, z: 0 }).side, -1) })
test('a mallet in the hand: fast strikes hard, slow does not strike, one swing one blow', () => {
  const run = (speed: number, side = 0) => { const s = new Swing(), out: number[] = []; for (let k = 0; k < 90; k++) { const t = k / 90, y = 1.2 - speed * t; if (y < -0.6) break; const h = s.step(t, [9.6 + side, y + 0.2, 0], [1, -0.4, 0], [9.985, 0.11, 0]); if (h !== null) out.push(h) } return out }
  assert.equal(run(0.3).length, 0); assert.equal(run(1.5).length, 1); assert.equal(run(4).length, 1); assert.ok(run(4)[0] > run(1.5)[0]); assert.equal(run(4, -3).length, 0)
})

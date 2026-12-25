import assert from 'node:assert/strict'
import test from 'node:test'
import { SA, RISE, noteAt } from '../../src/metal/sound/tuning'
import { MODES, Sand, SANDY, TABLE, answer, height, lie, radial, type Mode } from '../../src/metal/world/figures'

const crossings = (m: Mode) => m.w.reduce((n, v, i) => (i && Math.sign(v) !== Math.sign(m.w[i - 1]) ? n + 1 : n), 0)
function apart(all: readonly Mode[]): number {
  let worst = 0; const h = (TABLE.outer - TABLE.inner) / (TABLE.samples - 1), dot = (a: Mode, b: Mode) => a.w.reduce((s, v, i) => s + v * b.w[i] * (TABLE.inner + i * h) * h * (i && i < a.w.length - 1 ? 1 : 0.5), 0)
  for (const a of all) for (const b of all) if (a !== b && a.n === b.n && a.circles < 5 && b.circles < 5) worst = Math.max(worst, Math.abs(dot(a, b)) / Math.sqrt(dot(a, a) * dot(b, b))); return worst
}
test('the shapes of one family do not mix, as in a real plate', () => { const w = apart(MODES); console.log(`greatest overlap ${w.toFixed(4)}`); assert.ok(w < 0.03); for (const m of MODES) assert.equal(crossings(m), m.circles) })
test('broken: a shape that is no shape of the plate is found out', () => { const bad = MODES.map((m, k) => (k === 6 ? { ...m, w: m.w.map((v, i) => v * (1 + i / 20)) } : m)), b2 = [...bad, { ...MODES[1], w: MODES[1].w.map((v) => v + 0.4) }]; assert.ok(apart(b2) > 0.1) })
test('a tone on a mode wakes that mode', () => { for (const k of [4, 10, 20, 33]) { const c = answer(MODES[k].hz), near = MODES.filter((m, j) => j !== k && Math.abs(m.hz / MODES[k].hz - 1) < 0.02).length; const top = c.reduce((b, v, j) => (Math.abs(v) > Math.abs(c[b]) ? j : b), 0); if (!near) assert.equal(top, k) } })
test('every ring has its own figure', () => {
  const pics = RISE.map((r) => { const s = new Sand((SA / 2) * RISE_(r.y)), l = s.lines(); console.log(`${r.level.padEnd(7)} ${l.map((q) => `${MODES[q.k].n}/${MODES[q.k].circles} ${q.size.toFixed(2)}`).join('  ')}`); const p: number[] = []; for (let a = 0; a < 6.28; a += 0.05) for (let q = 1.9; q < 4.2; q += 0.15) p.push(lie(l, 1, q, a)); return p })
  for (let i = 0; i < pics.length; i++) for (let j = 0; j < i; j++) { let d = 0; pics[i].forEach((v, k) => { d += Math.abs(v - pics[j][k]) }); assert.ok(d / pics[i].length > 0.1, `${RISE[i].level} like ${RISE[j].level}`) }
})
const RISE_ = noteAt
test('sand lies where the table rests, and nowhere outside its field', () => {
  const l = new Sand(66).lines(); let on = 0, off = 0, top = 0; for (let a = 0; a < 6.28; a += 0.02) for (let r = SANDY.from; r < SANDY.to; r += 0.02) top = Math.max(top, Math.abs(height(l, r, a)))
  for (let a = 0; a < 6.28; a += 0.02) for (let r = 1.8; r < 4.2; r += 0.02) { const h = Math.abs(height(l, r, a)), s = lie(l, 1, r, a); if (h > 0.4 * top) on = Math.max(on, s); if (h < 0.002 * top) off = Math.max(off, s) }
  assert.ok(on < 0.02, String(on)); assert.ok(off > 0.8); assert.equal(lie(l, 1, 1.7, 1), 0); assert.equal(lie(l, 1, 4.38, 1), 0)
})
test('a belly of the figure points to where it was struck', () => { const gap = MODES.map((m, j) => (m.n ? Math.min(...MODES.filter((_, i) => i !== j).map((q) => Math.abs(Math.log(q.hz / m.hz)))) : 0)), k = gap.indexOf(Math.max(...gap)); for (const side of [Math.PI / 2, 1.1]) { const s = new Sand(MODES[k].hz, side), l = s.lines(), t = l[0]; assert.equal(t.k, k); assert.ok(Math.abs(Math.abs(Math.cos(t.n * side - t.turn)) - 1) < 1e-6) } })
test('it runs over without a leap and comes to rest again', () => {
  const s = new Sand(66), snap = () => { const l = s.lines(), p: number[] = []; for (let a = 0; a < 6.28; a += 0.3) for (let r = 1.9; r < 4.2; r += 0.4) p.push(height(l, r, a)); return p }; let was = snap(), leap = 0, least = 1
  for (let t = 0; t < 24; t += 1 / 60) { s.step(1 / 60, 66 * noteAt((56 * t) / 24), Math.PI / 2, 1); const now = snap(); leap = Math.max(leap, ...now.map((v, i) => Math.abs(v - was[i]))); was = now; least = Math.min(least, s.heap) }
  for (let t = 0; t < 8; t += 1 / 60) s.step(1 / 60, 132, Math.PI / 2, 1); console.log(`greatest change in one picture ${leap.toFixed(3)}, flattest ${least.toFixed(2)}, at rest ${s.heap.toFixed(2)}`)
  assert.ok(leap < 0.25); assert.ok(least < 0.75); assert.ok(s.heap > 0.95); const h = s.heap, x = [...s.x]; s.step(1, 300, 0, 0); assert.equal(s.heap, h); assert.deepEqual([...s.x], x)
})
test('between two samples a shape runs straight', () => { assert.equal(radial(3, TABLE.outer), MODES[3].w.at(-1)) })

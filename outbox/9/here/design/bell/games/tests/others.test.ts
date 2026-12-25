import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as chase from '../src/metal/games/chase/rules'
import * as pour from '../src/metal/games/pour/rules'
import * as raise from '../src/metal/games/raise/rules'
import * as silver from '../src/metal/games/silver/rules'
import * as thread from '../src/metal/games/thread/rules'
import * as wire from '../src/metal/games/wire/rules'

const FOOT: pour.Way = [5, 0], BEAK: pour.Way = [9, 0], TAIL: pour.Way = [3, 3], good = { cup: FOOT, vents: [BEAK, TAIL], share: 0.24 }
test('pour: with a vent at the beak the bird is whole', () => { const c = pour.pour(pour.BIRD, good); assert.deepEqual(c.faults, []); assert.equal(c.cells.size, pour.cellsOf(pour.BIRD).length) })
test('pour, broken: no vent, too slow, too fast', () => {
  const none = pour.pour(pour.BIRD, { ...good, vents: [TAIL] }); assert.equal(none.cells.get('9,0'), 'air'); assert.equal(none.cells.get('5,5'), 'metal')
  const slow = pour.pour(pour.BIRD, { ...good, share: 0.06 }); assert.deepEqual(slow.faults, ['cold']); assert.equal(slow.cells.get('5,7'), 'metal', 'what fills first is sound'); assert.equal(slow.cells.get('9,0'), 'cold')
  const fast = pour.pour(pour.BIRD, { ...good, share: 0.6 }); assert.deepEqual(fast.faults, ['pits']); assert.equal(fast.cells.get('9,0'), 'pits'); assert.notEqual(fast.cells.get('5,7'), 'pits', 'bubbles rise')
  assert.deepEqual(pour.melt(300, slow), { metal: 300, again: true })
})

const course = (s: raise.Sheet, from = 1) => { for (let r = from; r < raise.RINGS; r++) s = raise.strike(s, r).sheet; return s }
test('raise: course after course, softened between, gives a bowl', () => {
  let s = raise.disc(); for (let k = 0; k < 7; k++) s = raise.anneal(course(s)); assert.equal(s.cracked, null); assert.ok(raise.holds(s)); assert.ok(raise.wall(s)[raise.RINGS - 1] > raise.wall(s)[0], 'the rim grows thicker as it narrows'); assert.equal(s.blows.length, 7 * 8)
})
test('raise, broken: without the fire it cracks; the rim will not rise before the base', () => {
  let s = raise.disc(), warned = false; for (let k = 0; k < 30 && s.cracked === null; k++) { s = raise.strike(s, 1).sheet; if (s.cracked === null) warned ||= raise.warns(s) } assert.equal(s.cracked, 1); assert.ok(warned, 'it warns before it cracks')
  let t = raise.disc(); const seen = []; for (let k = 0; k < 4; k++) { const a = raise.strike(t, 8); t = a.sheet; seen.push(a.answer) } assert.ok(seen.includes('early'))
})

test('chase: pressed from the back it stands out on the front, mirrored', () => {
  const p = chase.punch(chase.plate(), 10, 20, 3).plate; assert.ok(chase.height(p, 10, 20) < 0); const f = chase.lay(chase.turn(chase.lift(p))); assert.equal(f.side, 'front'); assert.ok(chase.height(f, chase.W - 1 - 10, 20) > 0.2); assert.ok(Math.abs(chase.height(f, 10, 20)) < 0.01)
})
test('chase, broken: off the pitch nothing takes form, on the pitch nothing turns, a sharp deep blow tears', () => {
  const p = chase.plate(); assert.equal(chase.punch(chase.lift(p), 10, 10, 3).answer, 'slides'); assert.equal(chase.turn(p), p); assert.equal(chase.anneal(p), p)
  let q = p, answer = ''; for (let i = 0; i < 60 && answer !== 'torn' && answer !== 'hard'; i++) ({ plate: q, answer } = chase.punch(q, 20, 20, 1)); assert.ok(answer === 'torn' || answer === 'hard')
  if (answer === 'hard') { for (let i = 0; i < 60 && !q.torn; i++) { q = chase.lay(chase.anneal(chase.lift(q))); q = chase.punch(q, 20, 20, 1).plate } } assert.ok(q.torn)
})

test('thread: what hangs together is cast, round the core as well', () => {
  const w = thread.wind(0, 0.6, 5); assert.ok(thread.filled(w).every(Boolean)); assert.equal(thread.cast(w).length, w.length)
  const over: thread.Thread[] = [{ a: [0.98, 0], b: [1.03, 0.2] }, { a: [0.02, 0.19], b: [0.2, 0.19] }]; assert.deepEqual(thread.filled(over), [true, true], 'the turn closes')
  assert.ok(!thread.open(w, w[3].a)); assert.ok(thread.open(w, [0.5, 0.95]))
})
test('thread, broken: a thread that touches nothing stays wax and is lost', () => {
  const t: thread.Thread[] = [{ a: [0.1, 0], b: [0.1, 0.5] }, { a: [0.3, 0.3], b: [0.5, 0.3] }]; assert.deepEqual(thread.loose(t), [1]); assert.equal(thread.cast(t).length, 1); assert.deepEqual(thread.loose([...t, { a: [0.1, 0.4], b: [0.35, 0.3] }]), [])
})

const upTo = (n: silver.Step, deep = 40) => { let p = silver.plate(); for (const s of silver.STEPS) { const q = silver.go(p, s); assert.ok(q, `step ${s}`); p = q; if (s === 'engrave') p = silver.engrave(p, 'vine', deep); if (s === 'silver') p = silver.hammer(p, 'vine'); if (s === 'file') p = silver.file(p, silver.PROUD + 10); if (s === n) break } return p }
test('silver: hardly to be seen after the file, clear after the earth', () => {
  const grey = upTo('file'), black = upTo('oil'); assert.ok(silver.flush(grey)); assert.ok(silver.contrast(grey, grey.lines[0]) < 1.1); assert.ok(silver.contrast(black, black.lines[0]) > 7)
})
test('silver, broken: no step before its time, and a scratch does not hold the silver', () => {
  assert.equal(silver.go(silver.plate(), 'earth'), null); const bare = silver.go(silver.go(silver.go(silver.plate(), 'smooth')!, 'darken')!, 'engrave')!; assert.equal(silver.go(bare, 'silver'), null, 'nothing engraved, nothing to fill'); const p = upTo('oil', 5); assert.ok(!silver.stays(p, p.lines[0])); assert.equal(silver.engrave(p, 'late', 40), p)
})

test('wire: hole by hole, softened in time, a finger of silver goes round the Fire', () => {
  let w = wire.bar(6, 250); const v = wire.volume(w)
  for (const h of wire.HOLES.slice(1)) { let r = wire.draw(w, h); if (r.answer === 'snapped') r = wire.draw(wire.anneal(w), h); assert.equal(r.answer, 'drawn', `${w.d} to ${h}`); w = r.wire }
  assert.ok(Math.abs(wire.volume(w) - v) / v < 1e-9, 'no silver is lost'); assert.ok(w.mm / 1000 > 2 * Math.PI * 21.9, `${w.mm / 1000} m`); assert.ok(wire.twisted(w, 1) < w.mm / 2)
})
test('wire, broken: a hole left out, or no fire, and it snaps; melted it is all there again', () => {
  assert.equal(wire.draw(wire.bar(), 3.9).answer, 'snapped'); let w = wire.bar(), a: wire.Answer = 'drawn'; for (const h of wire.HOLES.slice(1)) { const r = wire.draw(w, h); w = r.wire; a = r.answer; if (a !== 'drawn') break } assert.equal(a, 'snapped'); const m = wire.melt(w); assert.ok(Math.abs(wire.volume(m) - wire.volume(w)) < 1e-6); assert.equal(m.pieces, 1); assert.equal(wire.draw(w, 6).answer, 'loose')
})

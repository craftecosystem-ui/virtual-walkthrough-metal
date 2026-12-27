/** The bowl of wax threads: the wall is as the thread was laid, the metal takes its place, and what goes wrong shows. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { THREAD_SAID } from '../../src/metal/games/thread/said'
import { THREAD_WORDS } from '../../src/metal/games/thread/words'
import { LANGUAGES } from '../../src/metal/i18n/languages'
import * as R from '../../src/metal/games/thread/rules'

const mid = (h: Float32Array, u: number, s: number) => h[Math.round((s / R.LONG) * (R.H - 1)) * R.W + Math.round(u * R.W)]
const wound = (() => { const w = new R.Wax(); R.windAll(w); return w })()
test('a steady hand winds a whole wall, in a number of turns one likes to hold', () => {
  const g = R.gaps(wound.h), turns = wound.strokes[0].pts.at(-1)![0]; if (process.env.SHOW) console.log({ g, turns, long: R.LONG })
  assert.ok(g.open < 0.004 && g.leak === null, JSON.stringify(g)); assert.equal(R.holds(wound.h), 1); assert.ok(turns > 18 && turns < 34, `${turns}`)
})
test('the thread leaves furrows: high in its middle, low where two lie side by side', () => {
  const col = Array.from({ length: 200 }, (_, k) => mid(wound.h, 0.3, 20 + k * 0.1)), hi = Math.max(...col), lo = Math.min(...col); assert.ok(hi > 2.4 && hi < 3.4 && lo > R.HOLE && lo < 2, `${hi} ${lo}`)
})
test('a gap in the wax is a gap in the bowl, and it can be closed with another thread', () => {
  const w = new R.Wax(); R.windAll(w, R.LONG, [30, 40]); const g = R.gaps(w.h); assert.ok(g.leak !== null && g.leak > 25 && g.leak < 45, `${g.leak}`); const full = R.holds(w.h); assert.ok(full > 0.3 && full < 0.8, `${full}`)
  assert.deepEqual(R.judge(w.h, R.pour(w.h, 1), R.net(1), 1), ['wall.gaps', 'cast.full', 'skin.fine'])
  for (let hand = 29; hand < 41; hand += 1.7) { let u = 0, s = hand; w.begin('wind', u, s); while (u < 1.02) { u += 0.005; s += R.clamp(R.seat(w, u, hand) - s, -0.12, 0.3); w.to(u, s) } w.end() } if (process.env.SHOW) console.log(R.gaps(w.h)); assert.equal(R.gaps(w.h).leak, null)
})
test('patterns lie on the wall, stay thin enough, and come off again one by one', () => {
  const w = new R.Wax(); R.windAll(w); const was = w.h.slice(); for (const [i, k] of R.TOOLS.entries()) { w.begin(k, 0.1, 14 + i * 9); for (let n = 1; n <= 60; n++) w.to(0.1 + n * 0.012, 14 + i * 9); w.end(); let d = 0, top = 0; for (let j = 0; j < w.h.length; j += 7) { d += Math.abs(w.h[j] - was[j]); top = Math.max(top, w.h[j]) } assert.ok(d > 500 && top < 8, `${k} ${d} ${top}`) }
  for (let i = 0; i < 5; i++) w.undo(); assert.equal(w.strokes.length, 1); let far = 0; for (let j = 0; j < was.length; j++) far = Math.max(far, Math.abs(was[j] - w.h[j])); assert.ok(far < 1e-6, `${far}`)
})
test('blown, the wax goes first, then the metal melts; left alone it stays stiff, blown too long it smokes away', () => {
  const k = R.lit(); let t = 0, seen: string[] = []; const at: Record<string, number> = {}; while (R.feel(k) !== 'smokes' && t < 120) { R.burn(k, 1 / 30, true); t += 1 / 30; const f = R.feel(k); if (seen.at(-1) !== f) { seen = [...seen, f]; at[f] = Math.round(t) } } if (process.env.SHOW) console.log(at)
  assert.deepEqual(seen, ['wax', 'solid', 'stirs', 'runs', 'smokes']); assert.ok(at.runs > 12 && at.runs < 32 && at.smokes - at.runs > 5); assert.ok(k.lost < 0.001)
  for (let i = 0; i < 400; i++) R.burn(k, 1 / 30, true); assert.ok(k.lost > 0.05 && R.reach(k) < 1.02); const q = R.lit(); for (let i = 0; i < 3000; i++) R.burn(q, 1 / 30, false); assert.equal(R.feel(q), 'solid')
})
test('metal that runs fills the mould to the rim, stiff metal leaves the rim short', () => {
  const k = R.lit(); while (k.m < 1000) R.burn(k, 1 / 30, true); assert.ok(R.reach(k) >= 1); const full = R.pour(wound.h, R.reach(k)); assert.ok(full.every((v, o) => v === wound.h[o] || wound.h[o] < 0.2))
  k.m = 930; const m = R.pour(wound.h, R.reach(k)), h = R.holds(m); if (process.env.SHOW) console.log(R.reach(k), h); assert.ok(h > 0.3 && h < 0.97, `${h}`); assert.equal(R.judge(wound.h, m, R.net(1), R.reach(k))[1], 'cast.short')
})
test('the brush covers, the hammer opens, and a good bowl gets all the marks', () => {
  const n = R.net(); let strokes = 0; while (R.done(n) < 0.97 && strokes < 900) { const turn = strokes * 0.03; R.rub(n, turn % 1, 4 + ((strokes / 34) * 7) % R.LONG, 12, 0.6); strokes++ } assert.ok(strokes < 700, `${strokes}`)
  const c = R.net(1); let taps = 0; for (let s = 6; s < R.LONG; s += 13) for (let u = 0; u < 1; u += 14 / (6.283 * Math.max(3, R.spot(s).r))) { R.rub(c, u, s, 17, 1, true); taps++ } if (process.env.SHOW) console.log({ strokes, taps, left: R.done(c) }); assert.ok(taps < 160 && R.done(c) < 0.1)
  const f = R.judge(wound.h, wound.h, R.net(1), 1); assert.equal(R.marks(f, R.holds(wound.h)), 100); assert.ok(R.marks(['wall.gaps', 'cast.short', 'skin.rough'], 0.3) < 50)
})
test('the pointer finds the place on the skin again', () => { for (let s = 0; s <= R.LONG; s += 3) { const p = R.spot(s); assert.ok(Math.abs(R.placeAt(p.r, p.y) - s) < 0.4, `${s}`); assert.ok(Math.abs(Math.hypot(p.nr, p.ny) - 1) < 1e-6 && p.nr > -0.01) } })
test('nothing the hand does breaks a number', () => {
  const w = new R.Wax(); let x = 7; const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 12; i++) { w.begin((['wind', ...R.TOOLS] as const)[Math.floor(rnd() * 6)], rnd() * 3 - 1, rnd() * R.LONG); for (let k = 0; k < 6; k++) w.to(rnd() * 3 - 1, rnd() * 130 - 20); w.end() } for (const v of w.h) if (!(Number.isFinite(v) && v >= 0 && v < 60)) assert.fail(`${v}`)
})
test('every language has every word, in its own letters, with the keys of the keyboard as they are', () => {
  const LETTERS: Record<string, RegExp> = { Deva: /\p{Script=Devanagari}/u, Beng: /\p{Script=Bengali}/u, Gujr: /\p{Script=Gujarati}/u, Knda: /\p{Script=Kannada}/u, Arab: /\p{Script=Arabic}/u, Mlym: /\p{Script=Malayalam}/u, Mtei: /\p{Script=Meetei_Mayek}/u, Orya: /\p{Script=Oriya}/u, Guru: /\p{Script=Gurmukhi}/u, Olck: /\p{Script=Ol_Chiki}/u, Taml: /\p{Script=Tamil}/u, Telu: /\p{Script=Telugu}/u }, all = Object.keys(THREAD_WORDS)
  for (const l of LANGUAGES) { if (l.id === 'en') continue; const w = THREAD_SAID[l.id]; assert.deepEqual(Object.keys(w), all, l.id); for (const [k, v] of Object.entries(w)) { const bare = k === 'thread.canvas' ? v.replace(/\b(Space|Enter|[TRZFN])\b/g, '') : v, own: RegExp = LETTERS[l.script]; assert.ok(v === v.trim() && own.test(v), `${l.id} ${k}`); for (const c of bare) if (/\p{L}/u.test(c)) assert.ok(own.test(c) || /\p{Script=Common}|\p{Script=Inherited}/u.test(c), `${l.id} ${k}: ${c}`) } for (const c of ['Space', 'Enter', 'T', 'R', 'Z', 'F', 'N']) assert.match(w['thread.canvas'], new RegExp(`(^|[^A-Za-z])${c}([^A-Za-z]|$)`), l.id) }
})
test('metal that hangs on nothing is no part of the bowl', () => { const w = wound.h.slice(), row = Math.round((30 / R.LONG) * (R.H - 1)); for (let j = row; j < row + 20; j++) w.fill(0, j * R.W, (j + 1) * R.W); const m = R.pour(w, 1); assert.equal(mid(m, 0.3, 12), 0); assert.ok(mid(m, 0.3, 60) > 1); assert.ok(R.lost(w, m) > 0.1); assert.equal(R.lost(wound.h, R.pour(wound.h, 1)), 0) })

/** Silver let into the lid: deep enough it holds, too shallow it springs, and what springs can be put right before the file comes. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as R from '../../src/metal/games/inlay/rules'
import { INLAY_SAID } from '../../src/metal/games/inlay/said'
import { ALL, BORDER, LX, LY, VINE } from '../../src/metal/games/inlay/vine'
import { INLAY_WORDS } from '../../src/metal/games/inlay/words'
import { LANGUAGES } from '../../src/metal/i18n/languages'

/** Goes along every line at so many millimetres a second, nine blows a second. */
function along(pace: number, act: (l: number, k: number) => void) { let t = 0; VINE.forEach((l, i) => { for (let mm = 0; mm < l.long + pace / 9; mm += pace / 9) { act(i, Math.min(l.n - 1, Math.round(mm / 0.5))); t += 1 / 9 } }); return t }
const all = (n: R.Net) => { for (let y = -36; y <= 36; y += 3) for (let x = -52; x <= 52; x += 3) R.rub(n, x, y, 6, 1); return n }
test('the vine stays on the lid, inside its border, and can be cut in a time one likes to give', () => {
  for (const l of VINE) for (let k = 0; k < l.n; k++) assert.ok(Math.abs(l.x[k]) + l.w[k] < LX / 2 - 7.2 && Math.abs(l.y[k]) + l.w[k] < LY / 2 - 7.2, `${l.x[k]} ${l.y[k]}`); for (const l of BORDER) for (let k = 0; k < l.n; k++) assert.ok(Math.abs(l.x[k]) < LX / 2 - 1.5 && Math.abs(l.y[k]) < LY / 2 - 1.5)
  assert.ok(ALL > 350 && ALL < 620, `${ALL}`)
})
test('cut slowly the silver holds, cut in haste it springs up, and it can be taken out and cut deeper', () => {
  const c = R.fresh(), t = along(22, (l, k) => R.chisel(c, l, k)); assert.ok(t < 40, `${t}`); assert.ok(R.share(c, (q, k) => q.depth[k] >= R.HOLDS) > 0.99); along(60, (l, k) => R.lay(c, l, k)); along(9, (l, k) => R.lay(c, l, k)); assert.equal(R.share(c, R.isLaid), 1); along(20, (l, k) => R.tap(c, l, k)); assert.ok(R.share(c, R.isDown) > 0.99 && R.sprung(c) / 900 < 0.02)
  const h = R.fresh(); along(48, (l, k) => R.chisel(h, l, k)); along(9, (l, k) => R.lay(h, l, k)); let lifts = 0; along(20, (l, k) => { if (R.tap(h, l, k) === 'lifts') lifts++ }); const s = R.sprung(h); assert.ok(lifts > 10 && s > 50, `${lifts} ${s}`)
  R.takeOut(h); assert.equal(R.sprung(h), 0); assert.ok(R.share(h, R.isLaid) < 1); along(22, (l, k) => R.chisel(h, l, k)); along(9, (l, k) => R.lay(h, l, k)); along(20, (l, k) => R.tap(h, l, k)); assert.ok(R.share(h, R.isKept) > 0.98)
})
test('the file makes one face of it, and tears off what stands up', () => {
  const c = R.fresh(); along(48, (l, k) => R.chisel(c, l, k)); along(9, (l, k) => R.lay(c, l, k)); along(20, (l, k) => R.tap(c, l, k)); const before = R.sprung(c), n = all(R.net()); R.file(c, n); assert.equal(R.sprung(c), 0); assert.ok(R.share(c, (q, k) => q.silver[k] === 3) * 900 > before * 0.5)
  for (const q of c) for (let k = 0; k < q.depth.length; k++) if (q.silver[k] === 1) assert.equal(R.dot(VINE[0], q, k, 0.2)[0], 0)
  const f = R.judge(c, n, all(R.net())); assert.deepEqual(f, ['line.broken', 'face.even', 'black.deep']); assert.ok(R.marks(f, R.share(c, R.isKept)) < 90)
})
test('the paste blackens where it lies, and only there', () => { const p = R.net(), b = R.net(); R.rub(p, 0, 0, 12, 1); for (let i = 0; i < 90; i++) R.blacken(b, p, 1 / 30); assert.equal(R.at(b, 0, 0), 1); assert.equal(R.at(b, 40, 20), 0); assert.ok(R.done(b) < 0.2) })
test('good work gets all the marks', () => { const c = R.fresh(); along(15, (l, k) => R.chisel(c, l, k)); along(9, (l, k) => R.lay(c, l, k)); along(15, (l, k) => R.tap(c, l, k)); const n = all(R.net()); R.file(c, n); const f = R.judge(c, n, all(R.net())); assert.equal(R.marks(f, R.share(c, R.isKept)), 100, `${f} ${R.share(c, R.isKept)}`) })
test('each dot of the picture has one owner, and the way onward finds what is left', () => {
  const m = R.chart(); let n = 0; for (const o of m.own) if (o >= 0) n++; assert.equal(n, m.dots.length); assert.equal(m.first[m.from.at(-1)!], n); const c = R.fresh(); assert.deepEqual(R.onward(c, 3, 5, R.isCut), { l: 3, k: 5 }); along(15, (l, k) => R.chisel(c, l, k)); assert.equal(R.onward(c, 0, 0, R.isCut), null); c[2].depth[4] = 0; assert.deepEqual(R.onward(c, 7, 0, R.isCut), { l: 2, k: 4 }); const p = R.near(VINE[5].x[9], VINE[5].y[9]); assert.ok(p.d < 0.3)
})
test('every language has every word, in its own letters, with the keys of the keyboard as they are', () => {
  const LETTERS: Record<string, RegExp> = { Deva: /\p{Script=Devanagari}/u, Beng: /\p{Script=Bengali}/u, Gujr: /\p{Script=Gujarati}/u, Knda: /\p{Script=Kannada}/u, Arab: /\p{Script=Arabic}/u, Mlym: /\p{Script=Malayalam}/u, Mtei: /\p{Script=Meetei_Mayek}/u, Orya: /\p{Script=Oriya}/u, Guru: /\p{Script=Gurmukhi}/u, Olck: /\p{Script=Ol_Chiki}/u, Taml: /\p{Script=Tamil}/u, Telu: /\p{Script=Telugu}/u }, all = Object.keys(INLAY_WORDS)
  for (const l of LANGUAGES) { if (l.id === 'en') continue; const w = INLAY_SAID[l.id]; assert.deepEqual(Object.keys(w), all, l.id); for (const [k, v] of Object.entries(w)) { const bare = k === 'inlay.canvas' ? v.replace(/\b(Space|[TN])\b/g, '') : v, own: RegExp = LETTERS[l.script]; assert.ok(v === v.trim() && own.test(v), `${l.id} ${k}`); for (const c of bare) if (/\p{L}/u.test(c)) assert.ok(own.test(c) || /\p{Script=Common}|\p{Script=Inherited}/u.test(c), `${l.id} ${k}: ${c}`) } for (const c of ['Space', '1', '2', '3', 'T', 'N']) assert.match(w['inlay.canvas'], new RegExp(`(^|[^A-Za-z0-9])${c}([^A-Za-z0-9]|$)`), l.id) }
})

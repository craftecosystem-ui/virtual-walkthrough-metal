/** The game at the drawplate: the metal is kept, one hole after another goes, a skipped one hardly, hard wire breaks, the flame softens and melts, and from every state there is a way on. */
import { Vector3 } from 'three'
import { Cord } from '../../src/metal/games/wire/shapes'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as L from '../../src/metal/games/wire/leaf'
import * as R from '../../src/metal/games/wire/rules'
import { SAID, saidIn } from '../../src/metal/games/wire/said'
import { sayIn, WORDS, type WireKey } from '../../src/metal/games/wire/words'
import { LANGS } from '../../src/metal/i18n/core'

const DT = 1 / 30
/** Pulls as somebody does who watches the wire: holds while there is room, lets go before it breaks. */
function pull(w: R.Wire, hole: number, n = R.none()) {
  const p = R.grip(), need = R.needs(w, hole), most = R.bears(w)
  for (let i = 0; i < 3000; i++) { const r = R.tug(p, w, hole, { dt: DT, hand: p.want > (need + most) / 2 ? 'let' : 'hold' }); if (r === 'snap') { n.snaps++; R.snap(w); return 'snap' } if (r === 'through') { n.stops += p.stops; R.through(w, hole); return 'through' } }
  return 'stuck'
}
/** The flame goes round by itself; it is taken away as soon as all glows. */
function anneal(w: R.Wire, n = R.none()) { const h = R.heatOf(24); let t = 0; while (R.softShare(h) < 1 && t < 30) { const at = (t / 1.6) * 24; n.melts += R.warm(h, w.metal, (k) => near(k, at, 24), DT).length; t += DT } R.quench(w, h); n.heats++; return t }
const near = (k: number, at: number, n: number) => { const d = Math.abs(((((k - at) % n) + n * 1.5) % n) - n / 2); return Math.exp(-((d / (n * 0.2)) ** 2)) }
function draw(w: R.Wire, n = R.none(), every = 0.62) {
  for (let i = 0; i < 60 && !R.last(w); i++) { const k = R.nextHole(w); if (R.hardness(w) > every) anneal(w, n); if (R.fits(w, k) === 'blunt') R.point(w); if (w.wax < 0.5) R.rub(w); assert.notEqual(pull(w, k, n), 'stuck') }
  return n
}
test('the metal is kept through every hole, and the length follows from the thickness', () => {
  for (const m of ['silver', 'gold'] as const) {
    const w = R.fresh(m), all = R.metalIn(w); for (let k = 0; k < R.HOLES.length; k++) { const l = w.l, d = w.d, f = w.frame?.l ?? 0; R.through(w, k); assert.ok(Math.abs(R.metalIn(w) / all - 1) < 1e-9); assert.ok(Math.abs((w.l + (w.frame?.l ?? 0) - (k > R.FRAME.hole ? f : 0)) / (l * (d / w.d) ** 2) - 1) < 1e-9) }
    assert.ok(w.l > 3000 && w.l < 3600, `${w.l}`)
  }
  assert.ok(Math.abs(R.longer(200, 2, 1) - 800) < 1e-9, 'half as thick is four times as long')
})
test('each hole takes a little less than a quarter of the section', () => { let d: number = R.ROD.d; for (const h of R.HOLES) { const less = 1 - (h / d) ** 2; assert.ok(less > 0.21 && less < 0.26, `${h}: ${less}`); d = h } })
test('a plain way of working draws the whole thread without a break, softened every three or four holes', () => {
  for (const m of ['silver', 'gold'] as const) { const w = R.fresh(m); for (let i = 0; i < 8; i++) assert.equal(R.file(w, i % 4), 'good'); const n = draw(w); assert.ok(R.last(w)); assert.deepEqual([n.snaps, n.stops, n.melts], [0, 0, 0], m); assert.ok(n.heats >= 2 && n.heats <= 5, `${m} ${n.heats}`) }
})
test('soft and waxed, the first pulls go by simply holding on', () => { const w = R.fresh(); R.point(w); R.rub(w); const p = R.grip(); let r = '', s = 0; while (!/snap|through/.test(r)) { r = R.tug(p, w, 0, { dt: DT, hand: 'hold' }); s += DT } assert.equal(r, 'through'); assert.ok(s > 1.5 && s < 5, `${s}`) })
test('hard wire breaks: after six or seven holes without the flame nobody can draw it', () => {
  for (const m of ['silver', 'gold'] as const) { const w = R.fresh(m); let k = 0; for (; k < R.HOLES.length; k++) { R.point(w); R.rub(w); if (R.needs(w, k) >= R.bears(w)) break; R.through(w, k) } assert.ok(k >= 4 && k <= 7, `${m} ${k}`); assert.equal(pull(w, k), 'snap'); const l = w.l; anneal(w); R.point(w); R.rub(w); assert.equal(pull(w, k), 'through', 'softened and pointed again it goes'); assert.ok(w.l + (w.frame?.l ?? 0) > l) }
})
test('one hole skipped is a risk, two cannot be done', () => {
  const w = R.fresh(); R.point(w); R.rub(w); assert.ok(R.bears(w) - R.needs(w, 1) < 0.4 * (R.bears(w) - R.needs(w, 0))); assert.ok(R.needs(w, 2) > R.bears(w)); assert.equal(pull(w, 2), 'snap'); assert.equal(R.fits(w, 0), 'blunt'); R.point(w); assert.equal(pull(w, 0), 'through')
})
test('a jerk breaks what an even pull draws', () => {
  const at = (f: (t: number) => number) => { const w = R.fresh(); R.point(w); R.rub(w); const p = R.grip(); for (let t = 0; t < 8; t += DT) { const r = R.tug(p, w, 0, { dt: DT, hand: f(t) }); if (r === 'snap' || r === 'through') return r } return 'still' }
  assert.equal(at((t) => Math.min(0.72, t * 0.7)), 'through'); assert.equal(at((t) => (t < 0.2 ? 0 : 0.72)), 'snap')
})
test('to stop on the way is counted, and slow frames count nothing by themselves', () => {
  const w = R.fresh(); R.point(w); R.rub(w); const p = R.grip(), go = (s: number, hand: 'hold' | 'let', dt = DT) => { for (let t = 0; t < s; t += dt) if (R.tug(p, w, 0, { dt, hand }) === 'through') return }
  go(1.1, 'hold'); assert.ok(p.s > 0 && p.s < 1); go(1.5, 'let'); assert.equal(p.stops, 1)
  const slow = R.fresh(); R.point(slow); R.rub(slow); const q = R.grip(); let r = ''; for (let t = 0; t < 9 && r !== 'through'; t += 0.12) { r = R.tug(q, slow, 0, { dt: 0.12, hand: Math.min(0.7, t * 0.6) }); assert.notEqual(r, 'snap') } assert.equal(r, 'through')
})
test('the flame: dull red in a few seconds, melted if one stays', () => {
  for (const m of ['silver', 'gold'] as const) { const w = R.fresh(m); w.strain = 1; const n = R.none(), s = anneal(w, n); assert.ok(s > 2 && s < 9, `${s}`); assert.equal(n.melts, 0); assert.ok(w.strain < 1e-9) }
  const h = R.heatOf(24); let gone = 0; for (let t = 0; t < 14; t += DT) gone += R.warm(h, 'silver', (k) => near(k, 6, 24), DT).length; assert.ok(gone > 0 && gone < 24, `${gone}`); const w = R.fresh(), v = R.metalIn(w); R.quench(w, h); assert.ok(Math.abs(R.metalIn(w) - v) < 1e-9 && w.l > 90 && w.tip === w.d)
})
test('hard wire breaks in the twisting, soft wire is twisted tight', () => { const w = R.fresh(); assert.ok(R.twistBears(w) > 1.1); w.strain = R.LIMIT.silver; assert.ok(R.twistBears(w) < R.TIGHT) })
test('two even rounds of the hammer make it flat', () => { const f = R.flatOf(); let n = 0; while (!R.flatEnough(f) && n < 60) R.beat(f, n++ % R.PLACES); assert.ok(n >= 10 && n <= 24, `${n}`); assert.ok(!R.uneven(f)); const g = R.flatOf(); for (let i = 0; i < 4; i++) R.beat(g, 2); assert.ok(R.uneven(g)) })
test('the frame has wire enough, and the thread fills the leaf', () => {
  assert.ok(L.frameLength() <= R.FRAME.l, `${L.frameLength()}`); const w = R.fresh(); draw(w); const thick = L.thickOf(w.d), cord = R.cordOf(w); assert.ok(L.threadFor(thick) < cord, `${L.threadFor(thick)} of ${cord}`); assert.equal(L.scaleFor(cord, thick), 1)
  const short = L.scaleFor(300, thick); assert.ok(short < 1 && short >= 0.55); if (process.env.SHOW) console.log({ frame: L.frameLength(), need: L.threadFor(thick), cord, l: w.l, turns: L.cells.map((c) => +L.turnsOf(c, thick).toFixed(1)), means: L.cells.map((c) => [+c.mean.toFixed(1), +c.least.toFixed(1)]) })
  for (const c of L.cells) { assert.ok(c.least > 1.5 && c.mean < 14, `${c.least} ${c.mean}`); const inside = ([x, y]: L.P) => { let r = false; c.poly.forEach((a, i) => { const b = c.poly[(i + 1) % c.poly.length]; if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) r = !r }); return r }; for (const p of L.scroll(c, thick, 1)) assert.ok(inside([p[0], p[1]]), 'a scroll lies inside its opening') }
})
test('good work gets a hundred, each fault costs ten', () => {
  const w = R.fresh(); const n = draw(w), f = R.flatOf(); for (let i = 0; i < 16; i++) R.beat(f, i % 8); assert.equal(R.marks(R.judge(w, n, 1, f, new Array<number>(8).fill(1))), 100)
  assert.equal(R.marks(R.judge(R.fresh(), { snaps: 1, stops: 4, heats: 1, melts: 2 }, 0.6, [1, 1, 0.4, 1, 1, 1, 1, 1], new Array<number>(8).fill(0.6))), 30)
})
test('whatever one does, there is no dead end and no broken number', () => {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let g = 0; g < 40; g++) {
    const w = R.fresh(rnd() < 0.5 ? 'gold' : 'silver'), v = R.metalIn(w)
    for (let i = 0; i < 60; i++) { const a = rnd(); if (a < 0.15) R.rub(w); else if (a < 0.4) R.point(w); else if (a < 0.5) { const h = R.heatOf(24); for (let t = 0; t < rnd() * 12; t += 0.05) R.warm(h, w.metal, (k) => near(k, rnd() * 24, 24), 0.05); R.quench(w, h) } else { const k = Math.floor(rnd() * 12); if (R.fits(w, k) === 'fits') pull(w, k) } for (const q of [w.d, w.l, w.tip, w.strain, w.wax, w.lost]) assert.ok(Number.isFinite(q) && q >= 0) }
    assert.ok(Math.abs(R.metalIn(w) / v - 1) < 1e-9); draw(w); assert.ok(R.last(w) && w.l > 20, `${w.l}`); assert.ok(L.scaleFor(R.cordOf(w), L.thickOf(w.d)) >= 0.55)
  }
})

test('a flame that is led over the leaf joins every scroll with time to spare; one that stays melts', () => {
  for (const m of ['silver', 'gold'] as const) for (const dt of [1 / 60, 0.05]) {
    const h = R.heatOf(L.CELLS); let p: L.P = [0, 4], t = 0, joined = 0; while (t < 60) { t += dt; p = L.lead(p, h.t, dt); const gone = R.warm(h, m, L.flameOn(p), dt, false); if (!joined && h.soft.every(Boolean)) joined = t; if (gone.length) break }
    assert.ok(joined > 2 && joined < 14, `${m}: ${joined}`); assert.ok(t - joined > 1.2 && t < 60, `${m}: ${t - joined}`)
    const one = R.heatOf(L.CELLS); let s = 0; while (s < 60 && !R.warm(one, m, L.flameOn(L.cells[0].at), dt, false).length) s += dt; assert.ok(s < 26 && !one.soft.every(Boolean), `${m}: ${s}`)
  }
})

const DEVA = 'Devanagari', ARAB = 'Arabic', BENG = 'Bengali'
const SCRIPT: Record<string, string> = { as: BENG, bn: BENG, brx: DEVA, doi: DEVA, gu: 'Gujarati', hi: DEVA, kn: 'Kannada', kok: DEVA, ks: ARAB, mai: DEVA, ml: 'Malayalam', mni: 'Meetei_Mayek', mr: DEVA, ne: DEVA, or: 'Oriya', pa: 'Gurmukhi', sa: DEVA, sat: 'Ol_Chiki', sd: ARAB, ta: 'Tamil', te: 'Telugu', ur: ARAB }
test('every language of the museum has every line, in its own script, with the same gaps and the same keys', () => {
  const keys = Object.keys(WORDS) as WireKey[], langs = LANGS.map((l) => l.id).filter((l) => l !== 'en'); assert.equal(langs.length, 22); assert.deepEqual([...langs].sort(), Object.keys(SAID).sort())
  for (const l of langs) {
    const list = SAID[l]!, own = saidIn(l)!, right = new RegExp(`\\p{Script=${SCRIPT[l]}}`, 'u'); assert.equal(list.length, keys.length, l); assert.equal(new Set(list.slice(0, 7)).size, 7, l)
    for (const k of keys) {
      const s = own[k], gaps = (x: string) => (x.match(/\{\w+\}/g) ?? []).sort(); assert.ok(right.test(s), `${l} ${k}: ${s}`); assert.deepEqual(gaps(s), gaps(WORDS[k]), `${l} ${k}`)
      for (const c of s.replace(/\{\w+\}/g, '')) if (/\p{L}/u.test(c) && !right.test(c)) assert.ok(k === 'wire.canvas' && /[A-Za-z]/.test(c), `${l} ${k}: ${c} in ${s}`)
    }
    for (const word of ['Space', 'Enter', 'Backspace', ' T ', ' W ', ' P ', ' F ', ' N ']) assert.ok(own['wire.canvas'].includes(word), `${l}: ${word}`)
  }
})
test('a language that is not there yet speaks English, and says so', () => { const s = sayIn('ur', null); assert.equal(s.lang, 'en'); assert.equal(s('wire.size', { mm: 0.39, m: 4.2 }), '0.39 mm thick, 4.2 m long'); assert.equal(sayIn('ur', saidIn('ur')).lang, 'ur') })

test('a wire shows its outer side: its faces look the way its surface does', () => {
  const c = new Cord(); c.set([[0, 0, 0], [0.01, 0, 0], [0.02, 0.004, 0]], { up: new Vector3(0, 0, 1), half: () => [0.0002, 0.0002], caps: false }); const g = c.geometry, ix = g.index!, p = g.attributes.position, n = g.attributes.normal, at = (k: number) => new Vector3().fromBufferAttribute(p, k)
  for (let i = 0; i < g.drawRange.count; i += 3) { const [a, b, d] = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)], face = at(b).sub(at(a)).cross(at(d).sub(at(a))); assert.ok(face.dot(new Vector3().fromBufferAttribute(n, a)) > 0, `face ${i / 3} looks inwards`) }
})

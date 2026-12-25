import assert from 'node:assert/strict'
import { test } from 'node:test'
import { heightAt, inner, outer, paintBell, strokeAt } from '../src/metal/games/tune/bell'
import { apart, beats, BELLS, canCut, cast, cut, hertz, hint, inTune, MEASURED, stateOf, STROKES, TONES, WALL, wantedHertz, way, type Bell, type Stroke } from '../src/metal/games/tune/rules'
import { hop, strew, unrest } from '../src/metal/games/tune/sand'

const take = (b: Bell, n: Partial<Record<Stroke, number>>) => { for (const k of STROKES) for (let i = 0; i < (n[k] ?? 0); i++) b = cut(b, k); return b }
test('the numbers are the differences between the rows of the published table', () => {
  const rows = { before: [44, 48, 34, 56, 26], ct: [24, 40, 20, 32, 14], dt: [6, 34, 10, 13, 6], df: [4, 29, 8, 10, 2], eg: [0, 27, 6, 8, 0], qs: [0, 11, 5, 4, 0] }, less = (a: number[], b: number[]) => a.map((v, i) => v - b[i])
  assert.deepEqual([...MEASURED.whole], less(rows.ct, rows.dt)); assert.deepEqual([...MEASURED.lip], less(rows.dt, rows.df)); assert.deepEqual([...MEASURED.lower], less(rows.df, rows.eg)); assert.deepEqual([...MEASURED.upper], less(rows.eg, rows.qs))
})
test('every bell offered is out of tune, can be tuned, and never by one stroke alone', () => {
  for (const extra of BELLS) {
    const b = cast(extra); assert.equal(stateOf(b), 'tune'); assert.ok(inTune(take(b, extra)))
    for (const k of STROKES) { let c = b; while (canCut(c, k)) { c = cut(c, k); assert.ok(!inTune(c), `${k} alone tunes ${JSON.stringify(extra)}`) } }
  }
})
test('a shaving lowers and never raises, and leaves the bell it came from alone', () => {
  const b = cast(BELLS[0]), c = cut(b, 'upper'); TONES.forEach((_, i) => assert.ok(hertz(c, i) <= hertz(b, i))); assert.deepEqual(b, cast(BELLS[0]))
})
test('broken case: four thin shavings too many from the shoulder leave the prime too low, and no way back is claimed', () => {
  const b = take(cast(BELLS[0]), { whole: 4, upper: 8 }); assert.ok(apart(b)[1] < -3); assert.equal(stateOf(b), 'thin'); assert.equal(hint(b), null)
})
test('broken case: a wall that is used up gives nothing more', () => {
  let b = cast(BELLS[0]); for (const k of STROKES) b = take(b, { [k]: WALL }); assert.equal(stateOf(b), 'thin'); assert.equal(hint(b), null); for (const k of STROKES) assert.equal(cut(b, k), b)
})
test('following the hints from every bell ends in tune', () => {
  for (const extra of BELLS) { let b = cast(extra), n = 0; while (!inTune(b) && n++ < 48) { const k = hint(b); assert.ok(k, `no hint left at ${apart(b)}`); b = cut(b, k) } assert.ok(inTune(b)) }
})
test('beats count the distance, and stop when the tone is true', () => {
  const b = cast(BELLS[1]); assert.ok(Math.abs(beats(b, 1) - Math.abs(hertz(b, 1) - wantedHertz(b, 1))) < 1e-9 && beats(b, 1) > 1); assert.equal(beats(b, 4), 0); assert.ok(beats(take(b, BELLS[1]), 0) < 0.01)
})
test('the wall is closed and has thickness everywhere, worn or not, and each place can be pointed at', () => {
  for (const b of [cast(BELLS[0]), take(cast(BELLS[0]), { whole: WALL, lip: WALL, lower: WALL, upper: WALL })]) for (let v = 0.005; v < 0.99; v += 0.01) assert.ok(outer(v) - inner(b, v) > 0.005, `wall at ${v}`)
  const found = new Set<string>(); for (let y = 0; y < 1; y += 0.01) found.add(strokeAt(heightAt(y))); assert.equal(found.size, STROKES.length)
})
test('the picture shows a shaving, and nothing outside the bell', () => {
  const a = paintBell(cast(BELLS[0]), 120, 120, null), b = paintBell(cut(cast(BELLS[0]), 'whole'), 120, 120, null); assert.equal(a.px[3], 0); assert.ok(a.px.some((v, i) => i % 4 === 3 && v === 255)); assert.notDeepEqual(a.px, b.px)
})
test('sand comes to rest on the still lines; without the tone it stays where it lay', () => {
  for (let tone = 0; tone < 5; tone++) { const g = strew(1500), before = unrest(g, tone); for (let i = 0; i < 160; i++) hop(g, tone, i); assert.ok(unrest(g, tone) < before * 0.5, `tone ${tone}: ${before} to ${unrest(g, tone)}`); assert.ok(g.x.every((x, i) => Math.hypot(x, g.y[i]) < 0.96)) }
  const g = strew(500), before = unrest(g, 2); for (let i = 0; i < 160; i++) hop(g, 2, i, 0); assert.equal(unrest(g, 2), before)
})
test('one shaving too many can often be mended, and then the hints lead to the chord', () => {
  const count = { true: 0, tune: 0, thin: 0 }; for (const extra of BELLS) for (const k of STROKES) { let b = take(cast(extra), { ...extra, [k]: extra[k] + 1 }); const s = stateOf(b); count[s]++; if (s === 'tune') { for (let q = hint(b); q; q = hint(b)) b = cut(b, q); assert.ok(inTune(b)) } }
  console.log('one too many:', count); assert.ok(count.tune + count.true > count.thin)
})
test('each bell teaches one place more', () => {
  const need = BELLS.map((e) => { const w = way(cast(e))!; return STROKES.filter((k) => w[k] > 1) }); assert.deepEqual(need, [['whole', 'upper'], ['whole', 'lower', 'upper'], ['whole', 'lip', 'upper'], ['whole', 'lip', 'lower', 'upper']])
})

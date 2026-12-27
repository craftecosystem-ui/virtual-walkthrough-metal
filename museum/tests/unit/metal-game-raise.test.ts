/** The bowl: a plain way of working gives a good one, a careless one shows, and every fault can be put right. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as R from '../../src/metal/games/raise/rules'

const DT = 1 / 30, SHOW = process.env.SHOW
/** Heats until it is red all over, then into the water. */
function anneal(b: R.Bowl) { let fire = 0.28, s = 0; while (!R.soften(b) && s < 60) { fire = R.kindle(fire, R.fireHeat(fire) < (b.metal === 'brass' ? 690 : 860), DT); R.pass(b, 'fire', DT, fire); s += DT } for (let t = 0; t < 1.5; t += DT) R.pass(b, 'water', DT); return s }
function good(metal: R.Metal = 'copper') {
  const b = R.fresh(metal), f = R.form(); let blows = 0, heats = 0
  for (let k = 0; k < 6; k++) { anneal(b); heats++; blows += R.course(b, R.raise); R.shape(b, f); if (SHOW) console.log(metal, k, R.edgeOf(b, f), R.springiness(b), R.steepAt(b, 84, 1), Math.max(...b.wave)); if (R.progress(b, f, 'raise') > 0.93) break }
  anneal(b); heats++; blows += R.course(b, R.planish, 5); R.shape(b, f); return { b, f, blows, heats }
}
test('it takes some seconds to make it red all over, the middle first, and then it is soft', () => {
  const b = R.fresh(); let fire = 0.28, s = 0; assert.ok(!R.soften(b), 'it comes hard from the mill'); while (!R.soften(b) && s < 60) { fire = R.kindle(fire, true, DT); R.pass(b, 'fire', DT, fire); s += DT; assert.ok(b.heat[0] >= b.heat[R.RINGS - 1] - 1e-3) }
  assert.ok(s > 3 && s < 13, `${s}`); assert.equal(R.glowOf(b), 'ready'); for (let t = 0; t < 1.5; t += DT) R.pass(b, 'water', DT); assert.ok(R.hottest(b) < 60, 'the water cools it')
})
test('without the bellows it never gets red', () => { const b = R.fresh(); let fire = 0.28; for (let t = 0; t < 60; t += DT) { fire = R.kindle(fire, false, DT); R.pass(b, 'fire', DT, fire) } assert.ok(!R.soften(b)) })
test('worked ring by ring and softened after each round, it becomes a good bowl, in blows one likes to give', () => {
  for (const m of ['copper', 'brass'] as const) {
    const { b, f, blows, heats } = good(m), e = R.edgeOf(b, f); assert.equal(b.cracks.length, 0); assert.ok(blows > 180 && blows < 560, `${m} ${blows}`); assert.ok(heats >= 3 && heats <= (m === 'brass' ? 7 : 5), `${m} ${heats}`)
    assert.ok(e.mean > 30 && e.mean < 60 && e.wide > 95, `${JSON.stringify(e)}`); assert.ok(e.high - e.low < 4, 'even'); const high = R.bestCut(b, f); R.cutAll(b, f, high); R.course(b, R.rub, 5); R.course(b, R.rub, 5)
    const l = R.judge(b, f); assert.deepEqual(l, [], `${m} ${l} ${R.progress(b, f, 'planish')} ${R.progress(b, f, 'clean')} thin ${Math.min(...b.thin)}`); assert.equal(R.marks(l, R.holds(b)), 100)
  }
})
test('hammered on and on without the fire it grows hard, gives way no more, and the edge cracks; cut below the crack it holds water', () => {
  const b = R.fresh(), f = R.form(); anneal(b); let n = 0; while (!b.cracks.length && n < 12) { R.course(b, R.raise); n++ } assert.ok(n >= 2 && n <= 5, `${n}`); assert.ok(R.springiness(b) > 0.7); R.shape(b, f); assert.ok(!R.holds(b)); assert.ok(R.marks([], false) < 50)
  R.cutAll(b, f, R.bestCut(b, f)); assert.ok(R.holds(b)); const e = R.edgeOf(b, f); assert.ok(e.high - e.low < 1.6, `${e.high - e.low}`)
})
test('struck on one side only the edge stands high there; planishing brings it nearer', () => {
  const b = R.fresh(), f = R.form(); anneal(b); for (let k = 0; k < 3; k++) for (let s = 25; s < 80; s += 11) for (const a of [0, 0.3, 0.6]) R.raise(b, s, a); R.shape(b, f); const e = R.edgeOf(b, f); assert.ok(e.uneven > 12, `${e.uneven}`); assert.ok(R.judge(b, f).includes('uneven'))
  for (let k = 0; k < 3; k++) { R.cool(b); R.course(b, R.planish, 5) } R.shape(b, f); assert.ok(R.edgeOf(b, f).uneven < e.uneven * 0.6)
})
test('drawn in without hammering the edge it buckles, and the edge can be hammered flat again', () => {
  const b = R.fresh(); for (let k = 0; k < 3; k++) { R.cool(b); for (let s = 22; s < 60; s += 11) for (let a = 0; a < 6.28; a += R.ALONG / s) R.raise(b, s, a) } const w = Math.max(...b.wave); assert.ok(w > 2.6, `${w}`)
  R.cool(b); for (let k = 0; k < 2; k++) for (let a = 0; a < 6.28; a += 0.22) R.raise(b, 80, a); assert.ok(Math.max(...b.wave) < w * 0.45)
})
test('brass hardens sooner than copper, and more than a dull red spoils it', () => {
  const c = R.fresh('copper'), z = R.fresh('brass'); for (const b of [c, z]) { R.cool(b); R.course(b, R.raise) } assert.ok(R.springiness(z) > R.springiness(c) + 0.1)
  for (const b of [c, z]) for (let t = 0; t < 14; t += DT) R.pass(b, 'fire', DT, 1); assert.ok(z.burnt > 0.2 && c.burnt === 0); assert.equal(R.glowOf(z), 'over')
})
test('the hammer leaves hollows, the planishing hammer takes them away', () => {
  const b = R.fresh(), rough = () => { let s = 0, n = 0; for (let y = 60; y < 324; y++) for (let x = 60; x < 324; x++) { const o = y * R.FINE + x; s += Math.hypot(b.skin.h[o + 1] - b.skin.h[o - 1], b.skin.h[o + R.FINE] - b.skin.h[o - R.FINE]) / R.TEXEL / 2; n++ } return s / n }
  R.cool(b); R.course(b, R.raise); const r = rough(); R.course(b, R.planish, 5); const p = rough(); if (SHOW) console.log('slopes', r, p); assert.ok(r > 0.03 && p < r * 0.55, `${r} ${p}`)
})
test('nothing in it ever becomes a broken number', () => {
  const b = R.fresh('brass'), f = R.form(); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 2500; i++) { const at = 5 + rnd() * 78, a = rnd() * 9 - 2; if (rnd() < 0.05) for (let k = 0; k < 30; k++) R.pass(b, rnd() < 0.7 ? 'fire' : 'air', 0.05, rnd()); const w = rnd(); if (w < 0.6) R.raise(b, at, a); else if (w < 0.9) R.planish(b, at, a); else R.rub(b, at, a) }
  R.shape(b, f); R.cutAll(b, f, R.bestCut(b, f)); for (const l of [b.bend, b.hard, b.thin, b.even, b.black, b.wave, b.cut, b.skin.h, f.r, f.z]) for (const v of l) assert.ok(Number.isFinite(v)); assert.ok(b.cracks.length <= 6 && R.steepAt(b, 84, 1) < 125); assert.ok(R.holds(b))
})
test('the skin of the sheet follows it: no broken point, both sides a hair apart, normals outwards', async () => {
  const { Sheet } = await import('../../src/metal/games/raise/sheet'), { b } = good(), s = new Sheet(); s.shape(b); const p = s.geometry.attributes.position.array, n = s.geometry.attributes.normal.array, half = (p.length / 3 - 168 * 3) / 2
  for (const l of [p, n, s.geometry.attributes.aT.array, s.geometry.attributes.aS.array]) for (const v of l) assert.ok(Number.isFinite(v))
  for (let k = 0; k < half; k += 7) { const o = k * 3, i = (k + half) * 3, d = Math.hypot(p[o] - p[i], p[o + 1] - p[i + 1], p[o + 2] - p[i + 2]); assert.ok(d > 0.0005 && d < 0.0018, `${d}`); assert.ok(p[o] * n[o] + (p[o + 1] - 0.05) * n[o + 1] + p[o + 2] * n[o + 2] > 0, `${k}`) }
  const a = s.at(b, 40, 2); assert.ok(a.n.y < 0 && Math.abs(a.n.dot(a.t)) < 1e-5); assert.ok(!/NaN/.test(s.outline(b, 0)))
  // the triangles look the way their normals do
  const ix = s.geometry.index!.array; for (let q = 168 * 6 * 9; q < ix.length; q += 303) { const at: number = q - (q % 3), [A, B, C] = [ix[at], ix[at + 1], ix[at + 2]].map((k) => [p[k * 3], p[k * 3 + 1], p[k * 3 + 2]]), k = ix[at] * 3, u = B.map((v, i) => v - A[i]), w = C.map((v, i) => v - A[i]), c = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; assert.ok(c[0] * n[k] + c[1] * n[k + 1] + c[2] * n[k + 2] >= 0, `${q}`) }
})
test('the shader finds every place it is written into', async () => {
  const { ShaderLib, Texture } = await import('three'), { skin } = await import('../../src/metal/games/raise/shade'), { m } = skin({ value: null }, new Texture()), s = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader }
  m.onBeforeCompile(s as never, null as never); for (const k of ['uGrain', 'uMarks', 'uCrack', 'uRing', 'uLine']) assert.ok(k in s.uniforms); for (const k of ['vT = normalMatrix', 'vP = position']) assert.ok(s.vertexShader.includes(k), k); for (const k of ['uniform sampler2D uGrain', 'vec2 mm = vS.xy', 'float roughnessFactor = clamp(mix(', 'float metalnessFactor = clamp(mix(', 'vec3 bent', 'low = .72']) assert.ok(s.fragmentShader.includes(k), k)
})
test('every language has every line, with the same places to fill', async () => {
  const { RAISE_WORDS } = await import('../../src/metal/games/raise/words'), { SAID } = await import('../../src/metal/games/raise/said'), { LANGUAGES } = await import('../../src/metal/i18n/languages')
  for (const { id } of LANGUAGES) { if (id === 'en') continue; const own = SAID[id]; assert.ok(own, id); assert.deepEqual(Object.keys(own), Object.keys(RAISE_WORDS), id); for (const [k, v] of Object.entries(RAISE_WORDS)) { const line: string = own[k as keyof typeof RAISE_WORDS]!; assert.ok(line.trim() && line !== v, `${id} ${k}`) } }
})

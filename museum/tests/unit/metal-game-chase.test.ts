/** The copper flower: a plain way of working gives a good one, a careless one shows. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as R from '../../src/metal/games/chase/rules'

const SHOW = process.env.SHOW, DT = 1 / 14
/** Works as the held button does; `bed` keeps the pitch in a range. */
function work(s: R.Sheet, step: R.Step, tool: R.Tool, most: number, bed: [number, number], until: () => boolean, soften = true) {
  let x = 0, y = 0, at = 0, flame = false, n = 0; while (n < most && !until()) {
    flame = s.pitch < bed[0] ? true : s.pitch > bed[1] ? false : flame; R.warm(s, flame, DT); let a = 0; if (soften && R.hardest(s) > 0.6) R.anneal(s)
    if (tool === 'tracer') { const q = R.follow(s, step, at); if (q === null) return n; at = q; const m = s.marks[at]; x = m.x; y = m.y; a = m.a } else { const p = R.wants(s, tool, x, y); if (!p) return n; [x, y] = p }
    R.tap(s, step, tool, x, y, a); n++ } return n
}
export function good(m: 'flower' | 'leaf' = 'flower') {
  const s = R.fresh(m), n = { line: 0, raise: 0, chase: 0, flat: 0 }; n.line = work(s, 'line', 'tracer', 3000, [0, 0], () => R.progress(s, 'line') >= 0.999); R.anneal(s)
  n.raise = work(s, 'raise', 'broad', 900, [40, 48], () => R.progress(s, 'raise') > 0.93); n.raise += work(s, 'raise', 'small', 900, [40, 48], () => R.progress(s, 'raise') >= 1); R.anneal(s); s.pitch = 32
  n.chase = work(s, 'chase', 'tracer', 3000, [0, 0], () => R.progress(s, 'chase') >= 0.999); n.flat = work(s, 'chase', 'flat', 160, [0, 0], () => false); return { s, n }
}
const about = (s: R.Sheet) => ({ risen: R.risen(s), ...R.ground(s), dented: R.dented(s), thin: Math.min(...s.thin), heats: s.heats, tears: s.tears.length, found: R.judge(s) })
test('line, raise from behind, chase from the front: both drawings come out well, in taps one likes to give', () => {
  for (const m of ['flower', 'leaf'] as const) { const { s, n } = good(m); if (SHOW) console.log(m, n, about(s)); assert.deepEqual(R.judge(s), [], m); assert.equal(R.points([]), 100); assert.ok(n.line < 700 && n.raise < 900 && n.chase < 700, JSON.stringify(n)) }
})
/** The steepest crease inside the relief, beyond the round of the drawing and the furrows: what the eye catches in the light. */
const crease = (s: R.Sheet, was: Float32Array) => { let most = 0; const f = (o: number) => s.h[o] - was[o]; for (let j = 1; j < R.FINE - 1; j++) for (let i = 1; i < R.FINE - 1; i++) { const o = j * R.FINE + i; if (s.plan.edge[o] < -0.45) most = Math.max(most, Math.abs(f(o + 1) - f(o)), Math.abs(f(o + R.FINE) - f(o))) } return most }
test('held on when nothing is left to do, the tool rests, and the flat punch leaves no crease in the relief', () => {
  for (const m of ['flower', 'leaf'] as const) { const { s } = good(m), was = s.h.slice(), n = work(s, 'chase', 'flat', 400, [0, 0], () => false); if (SHOW) console.log(m, 'more taps', n, 'crease', crease(s, was)); assert.ok(n < 400, `${m} ${n}`); assert.ok(crease(s, was) < 0.05, `${m} ${crease(s, was)}`) }
  const { s } = good(), was = s.h.slice(); for (let i = 0; i < 12; i++) R.tap(s, 'chase', 'flat', 27.6, 24); if (SHOW) console.log('a slip at a tip', crease(s, was)); assert.ok(crease(s, was) < 0.1, `${crease(s, was)}`)
})
test('cold pitch gives less, soft pitch lets the ground go too', () => {
  const at = (t: number) => { const s = R.fresh(); s.pitch = t; for (let i = 0; i < 12; i++) R.tap(s, 'raise', 'broad', 0, 23); return { up: R.read(s.h, 0, 23), beside: R.read(s.h, 13, 23) } }, cold = at(26), right = at(44), soft = at(80); if (SHOW) console.log(cold, right, soft)
  assert.ok(cold.up < right.up * 0.75); assert.ok(soft.beside > 0.25 && right.beside < 0.05)
})
test('hammered on in one place without the fire the copper grows stiff and thin, and tears', () => {
  const s = R.fresh(); s.pitch = 44; let k = '', n = 0; const seen = new Set<string>(); while (k !== 'torn' && n < 600) { k = R.tap(s, 'raise', 'broad', 0, 23).kind; seen.add(k); n++ } if (SHOW) console.log('tears after', n, [...seen]); assert.ok(n > 40 && n < 200, `${n}`); assert.ok(seen.has('thin') || seen.has('stiff')); assert.ok(R.judge(s).includes('torn'))
  const o = R.fresh(); o.pitch = 44; for (let i = 0; i < 20; i++) R.tap(o, 'raise', 'broad', 0, 23); const stiff = R.hardAt(o, 0, 23); R.anneal(o); assert.ok(stiff > 0.2 && R.hardAt(o, 0, 23) === 0)
})
test('a careless hand shows: too low, blurred, lines where none belong; the flat punch takes stray lines out', () => {
  const s = R.fresh('leaf'); for (let i = 0; i < 40; i++) R.tap(s, 'chase', 'tracer', -40 + i, -42, 0); const l = R.judge(s); if (SHOW) console.log(R.ground(s)); assert.ok(l.includes('low') && l.includes('blurred') && l.includes('stray'), l.join()); assert.ok(R.points(l) < 60)
  const g = R.ground(s).stray; for (let k = 0; k < 3; k++) for (let i = 0; i < 20; i++) R.tap(s, 'chase', 'flat', -40 + i * 2, -42); assert.ok(R.ground(s).stray < g * 0.5)
})
test('the flame warms the pitch in some seconds, too long and it smokes and burns; left alone it cools', () => {
  const s = R.fresh(); let t = 0; while (!R.suits('raise', s.pitch)) { R.warm(s, true, DT); t += DT } assert.ok(t < 3, `${t}`); s.pitch = R.LAID; assert.equal(R.bedOf(s.pitch), 'soft'); let w = 0; while (R.bedOf(s.pitch) === 'soft') { R.warm(s, false, DT); w += DT } assert.ok(w > 3 && w < 12, `${w}`); t = 0; s.pitch = R.LAID; while (R.bedOf(s.pitch) !== 'smokes') { R.warm(s, true, DT); t += DT } assert.ok(t > 2 && t < 10, `${t}`); for (let i = 0; i < 14 * 9; i++) R.warm(s, true, DT); assert.equal(R.bedOf(s.pitch), 'smokes'); assert.ok(s.burnt > 0.2)
  for (let i = 0; i < 14 * 400; i++) R.warm(s, false, DT); assert.equal(R.bedOf(s.pitch), 'firm')
})
test('nothing in it ever becomes a broken number', () => {
  const s = R.fresh('leaf'); let q = 7; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, tools = ['tracer', 'broad', 'small', 'flat'] as const, steps = ['line', 'raise', 'chase'] as const
  for (let i = 0; i < 3000; i++) { R.warm(s, rnd() < 0.5, rnd()); R.tap(s, steps[(rnd() * 3) | 0], tools[(rnd() * 4) | 0], rnd() * 110 - 55, rnd() * 110 - 55, rnd() * 7) } for (const l of [s.h, s.g, s.hard, s.thin]) for (const v of l) assert.ok(Number.isFinite(v)); assert.ok(s.h.every((v) => Math.abs(v) < 8) && s.tears.length <= 6 && s.pitch < 190)
})
test('the skin of the sheet follows it, both sides, and its triangles look outwards', async () => {
  const { Sheet } = await import('../../src/metal/games/chase/sheet'), { s } = good('leaf'), m = new Sheet(); s.box = [0, 0, R.FINE, R.FINE]; m.shape(s); const p = m.geometry.attributes.position.array, n = m.geometry.attributes.normal.array, ix = m.geometry.index!.array; for (const v of p) assert.ok(Number.isFinite(v))
  for (let q = 0; q < ix.length; q += 399) { const at: number = q - (q % 3), [A, B, C] = [ix[at], ix[at + 1], ix[at + 2]].map((k) => [p[k * 3], p[k * 3 + 1], p[k * 3 + 2]]), k = ix[at] * 3, u = B.map((v, i) => v - A[i]), w = C.map((v, i) => v - A[i]), c = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; assert.ok(c[0] * n[k] + c[1] * n[k + 1] + c[2] * n[k + 2] > 0, `${q}`) }
})
test('the shaders find every place they are written into', async () => {
  const { ShaderLib, Texture } = await import('three'), { copper, pitch } = await import('../../src/metal/games/chase/shade')
  for (const [m, words] of [[copper({ value: null }, new Texture(), new Texture()).m, ['vMM = aMM', 'vec4 lie', 'float roughnessFactor = clamp(.17', 'float metalnessFactor = clamp(1. - .3', 'normal = normalize(-g.x', 'uHeat * 1.5', 'vec3(3.)']], [pitch({ value: null }).m, ['vO = position', 'float ash', 'mix(.62', 'normal - g.x']]] as const) { const s = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader }; m.onBeforeCompile(s as never, null as never); for (const k of words) assert.ok(s.vertexShader.includes(k) || s.fragmentShader.includes(k), k) }
})
test('every language has every line', async () => {
  const { CHASE_WORDS } = await import('../../src/metal/games/chase/words'), { SAID } = await import('../../src/metal/games/chase/said'), { LANGUAGES } = await import('../../src/metal/i18n/languages')
  for (const { id } of LANGUAGES) { if (id === 'en') continue; const own = SAID[id]; assert.ok(own, id); assert.deepEqual(Object.keys(own), Object.keys(CHASE_WORDS), id); for (const [k, v] of Object.entries(CHASE_WORDS)) { const line: string = own[k as keyof typeof CHASE_WORDS]!; assert.ok(line.trim() && line !== v, `${id} ${k}`) } }
})

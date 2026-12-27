/** The bell: wax gives its wall, vents let the air out, and only a steady pour of thin hot brass fills it. */
// @ts-expect-error a script without types, as in landing.test.ts
import { faults as faultsOf } from '../../scripts/languages/faults.mjs'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as R from '../../src/metal/games/pour/rules'

const DT = 1 / 30
/** Winds wax as a hand does: slowly from the crown to the lip and back. */
function waxed(o: { passes?: number; pace?: number } = {}) { const q = R.fresh(), n = Math.round((o.pace ?? 5.5) / DT); for (let p = 0; p < (o.passes ?? 2); p++) for (let i = 0; i <= n; i++) R.wind(q, p % 2 ? 1 - i / n : i / n, DT); return q }
function mould(q: R.Bell, vents: number[]) { for (const v of vents) R.vent(q, v); for (let i = 0; i <= 200; i++) R.smear(q, i / 200, DT * 1.6); let fire = 0.3; for (let t = 0; t < 40 && q.mould.wax > 0; t += DT) { fire = R.kindle(fire, true, DT); R.bake(q, fire, DT) } return q }
function molten(q: R.Bell, to = 1085) { let fire = 0.5, t = 0; while ((q.metal.solid > 0 || q.metal.t < to) && t < 90) { fire = R.kindle(fire, R.fireHeat(fire) < to + 160, DT); R.melt(q, fire, DT); t += DT } return t }
/** Tips the crucible so that the stream stays as it is wished. */
function cast(q: R.Bell, flow: (t: number) => number) { let t = 0; while (!q.fill.over && t < 90) { const f = flow(t); R.pour(q, f <= 0 ? 0 : 0.14 + (0.5 * q.fill.used) / R.HOLDS + 0.36 * f, DT); t += DT } return t }
const made = (flow: (t: number) => number, o: { vents?: number[]; to?: number; passes?: number; pace?: number } = {}) => { const q = mould(waxed(o), o.vents ?? [120, 240]); const heat = molten(q, o.to); const time = cast(q, flow); return { q, heat, time, found: R.judge(q), marks: R.marks(q) } }
const show = (a: ReturnType<typeof made>) => `${a.found} marks ${a.marks} heat ${a.heat.toFixed(1)} time ${a.time.toFixed(1)} gap ${R.gapOf(a.q).toFixed(3)} pores ${R.poresOf(a.q).toFixed(3)} seam ${R.seamOf(a.q).toFixed(3)} wall ${Math.min(...a.q.wax).toFixed(1)}-${Math.max(...a.q.wax).toFixed(1)}`

test('made in a plain way the bell is whole and sings', () => {
  const a = made(() => 0.55); assert.deepEqual(a.found, ['wall.even', 'lip.whole', 'skin.sound'], show(a)); assert.ok(a.marks >= 95 && R.whole(a.q), show(a)); assert.ok(a.time > 3 && a.time < 9 && a.heat < 40, show(a)); assert.ok(R.voice(a.q).long > 3.5)
})
test('each fault of the hand leaves its own mark', () => {
  const slow = made(() => 0.13), fast = made(() => 1), shut = made(() => 0.55, { vents: [] }), cold = made(() => 0.5, { to: 940 }), hot = made(() => 0.55, { to: 1290 }), halt = made((t) => (t > 1.6 && t < 3.1 ? 0 : 0.55)), thin = made(() => 0.4, { passes: 1, pace: 2.6 })
  if (process.env.SHOW) for (const [k, v] of Object.entries({ good: made(() => 0.55), low: made(() => 0.33), slow, fast, shut, cold, hot, halt, thin, one: made(() => 0.55, { vents: [180] }), beside: made(() => 0.55, { vents: [60] }) })) console.log(k, show(v))
  assert.ok(slow.found.includes('lip.gap') && slow.marks < 50, show(slow)); assert.ok(fast.found.includes('skin.pores'), show(fast)); assert.ok(shut.found.includes('lip.gap'), show(shut)); assert.ok(!R.whole(cold.q), show(cold)); assert.ok(hot.found.includes('skin.pores'), show(hot)); assert.ok(!R.whole(halt.q), show(halt)); assert.equal(thin.found[0], 'wall.thin'); assert.ok(!R.whole(thin.q), show(thin))
  for (const b of [slow, fast, shut, cold, hot, halt, thin]) { assert.ok(b.marks < 90); assert.ok(R.voice(b.q).long < 3.2, 'it does not sing') }
})
test('the steady band is wide enough for a hand', () => { for (const f of [0.34, 0.45, 0.6, 0.72]) { const a = made((t) => f + 0.05 * Math.sin(t * 3)); assert.ok(R.whole(a.q), `${f} ${show(a)}`) } })
test('a bell that failed can be cast again from its own metal', () => { const { q } = made(() => 0.1), wax = [...q.wax]; R.again(q); assert.deepEqual(q.wax, wax); molten(q); cast(q, () => 0.55); assert.ok(R.whole(q)) })
test('the wax grows where the thread is laid, slows down when it is thick, and can be taken off', () => {
  const q = R.fresh(); for (let i = 0; i < 40; i++) R.wind(q, 0.5, DT); assert.ok(q.wax[32] > 2 && q.wax[5] === 0 && !R.enough(q, 'wax')); for (let i = 0; i < 900; i++) R.wind(q, 0.5, DT); assert.ok(q.wax[32] <= R.MOST); for (let i = 0; i < 90; i++) R.wind(q, 0.5, DT, true); assert.ok(q.wax[32] < 1)
})
test('vents keep off the runner, three at most, and go again', () => { const q = R.fresh(); assert.ok(!R.vent(q, 8)); for (const a of [90, 180, 270]) assert.ok(R.vent(q, a)); assert.ok(!R.vent(q, 135)); assert.ok(R.vent(q, 182)); assert.deepEqual(q.vents, [90, 270]); assert.equal(q.sawn.length, 3) })
test('the clay comes off tap by tap, then the saw, then the shine', () => {
  const { q } = made(() => 0.55); let n = 0; while (R.progress(q, 'break') < 1 && n < 40) { R.crack(q, q.shell.indexOf(true)); n++ } assert.ok(n >= 8 && n <= 22, `${n}`); let t = 0; while (R.saw(q, DT) !== 'done' && t < 30) t += DT; assert.ok(t > 4 && t < 12 && R.progress(q, 'cut') === 1, `${t}`)
})
test('the shape of the core is smooth and whole', () => { assert.equal(R.CORE.length, R.ROWS); for (const [i, c] of R.CORE.entries()) { assert.ok(Number.isFinite(c.r + c.y + c.nr + c.ny)); if (i) assert.ok(c.r >= R.CORE[i - 1].r - 1e-6 && c.y <= R.CORE[i - 1].y + 1e-6); assert.ok(Math.abs(Math.hypot(c.nr, c.ny) - 1) < 1e-6) } })
test('nothing in it ever becomes a broken number', () => {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let g = 0; g < 40; g++) { const q = R.fresh(); for (let i = 0; i < 300; i++) R.wind(q, rnd(), 0.05, rnd() < 0.2); for (let i = 0; i < 3; i++) R.vent(q, rnd() * 360); for (let i = 0; i < 300; i++) R.melt(q, rnd(), 0.1); q.mould.t = rnd() * 860; let tilt = 0; for (let i = 0; i < 600; i++) { tilt = Math.max(0, Math.min(1, tilt + rnd() * 0.2 - 0.09)); R.pour(q, tilt, 0.05) }
    for (const v of [...q.wax, ...q.fill.level, ...q.fill.front, ...q.fill.seam, ...q.fill.air, q.metal.t, R.marks(q), ...Object.values(R.voice(q))]) assert.ok(Number.isFinite(v)); assert.ok(R.marks(q) >= 5 && R.marks(q) <= 100) }
})
test('the skins of the bell and of the clay look outwards and have no broken point', async () => {
  const S = await import('../../src/metal/games/pour/shapes'), THREE = await import('three'), { q } = made(() => 0.55)
  /** How many of the faces look the way their corners say. */
  const agrees = (g: import('three').BufferGeometry) => { const p = g.attributes.position, n = g.attributes.normal, ix = g.index!, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), m = new THREE.Vector3(); let good = 0, all = 0; for (let i = 0; i < ix.count; i += 3) { const [x, y, z] = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; a.fromBufferAttribute(p, x); b.fromBufferAttribute(p, y).sub(a); c.fromBufferAttribute(p, z).sub(a); b.cross(c); if (b.length() < 1e-9) continue; m.fromBufferAttribute(n, x).add(new THREE.Vector3().fromBufferAttribute(n, y)).add(new THREE.Vector3().fromBufferAttribute(n, z)); all++; if (b.dot(m) > 0) good++ } return good / all }
  const finite = (g: import('three').BufferGeometry) => { for (const v of g.attributes.position.array) assert.ok(Number.isFinite(v) && Math.abs(v) < 0.5) }
  const wall = new S.Wall(60, 48); wall.shape(q, true); finite(wall.geometry); assert.ok(agrees(wall.geometry) > 0.99, `${agrees(wall.geometry)}`); wall.shape(q, false); assert.ok(agrees(wall.geometry) > 0.99)
  const mould = new S.Mould(); mould.shape(q); finite(mould.geometry); const p = mould.geometry.attributes.position, n = mould.geometry.attributes.normal; let out = 0; for (let i = 0; i < p.count; i++) if (p.getX(i) * n.getX(i) + p.getZ(i) * n.getZ(i) + (p.getY(i) - 0.03) * n.getY(i) > 0) out++; assert.ok(out / p.count > 0.93, `${out / p.count}`)
  mould.open(q, [0, 2.6]); mould.faces.forEach(finite); R.crack(q, 9); mould.shape(q, true); finite(mould.geometry)
  const pot = S.crucible(), P = pot.attributes.position, N = pot.attributes.normal; for (let i = 0; i < P.count; i++) { const x = P.getX(i) + 0.0335, y = P.getY(i), z = P.getZ(i), r = Math.hypot(x, z); if (y > -0.05 && y < -0.02) assert.ok((x * N.getX(i) + z * N.getZ(i)) * (r > 0.0265 ? 1 : -1) > 0, 'outside out, inside in') }
  const s = S.section(q, true); assert.ok(s.wall.length > 200 && !/NaN/.test(s.wall + s.core + s.good))
})
test('every language has each line, in its own letters, with a source for each step', async () => {
  const { WORDS } = await import('../../src/metal/games/pour/words'), { SAID } = await import('../../src/metal/games/pour/said'), { LANGUAGES } = await import('../../src/metal/i18n/languages'), wrong: string[] = []
  for (const l of LANGUAGES) { if (l.id === 'en') continue; const own = SAID[l.id]; if (!own) { wrong.push(`${l.id}: missing`); continue } assert.deepEqual(Object.keys(own), Object.keys(WORDS), l.id); for (const [k, en] of Object.entries(WORDS)) for (const f of (faultsOf as (en: string, t: string, l: unknown) => string[])(en, own[k as keyof typeof own], l)) wrong.push(`${l.id} ${k}: ${f}`) }
  assert.deepEqual(wrong, [])
})

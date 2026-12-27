/** The coin: the right weight, soft copper, the middle of the die and one straight blow; each fault leaves the mark it leaves on a true coin. */
// @ts-expect-error a script without types, as in landing.test.ts
import { faults as faultsOf } from '../../scripts/languages/faults.mjs'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as D from '../../src/metal/games/coin/design'
import * as R from '../../src/metal/games/coin/rules'

const DT = 1 / 30
interface Way { trim?: boolean; to?: number; x?: number; y?: number; blows?: [number, number, number][]; seed?: number }
function made({ trim = true, to = 700, x = 0.1, y = 0, blows = [[0.95, 0.03, 0]], seed = 1 }: Way = {}) {
  const q = R.fresh(seed); if (trim) for (let i = 0; i < 40 && R.weight(q) > 1.012; i++) R.snip(q, R.widest(q), 0.3)
  let fire = 0.3; for (let t = 0; t < 40 && q.temp < to; t += DT) { fire = R.kindle(fire, true, DT); R.heat(q, fire, DT) } for (let t = 0; t < 2.5 && to > 100; t += DT) R.heat(q, (to - 330) / 850, DT); R.dip(q); R.move(q, x - q.x, y - q.y); for (const [f, a, b] of blows) R.blow(q, f, a, b); return q
}
const show = (q: R.Coin) => `${R.judge(q)} marks ${R.marks(q)} weight ${R.weight(q).toFixed(3)} soft ${q.blows[0]?.soft.toFixed(2)} press ${q.blows.map((b) => R.press(b).toFixed(2))} ghost ${R.ghost(q).toFixed(2)} split ${R.split(q).toFixed(2)} burnt ${q.burnt.toFixed(2)}`
test('well trimmed, softened, laid in the middle and struck once, the coin is whole', () => { for (const seed of [1, 2, 3, 4, 5]) { const q = made({ seed }); assert.ok(R.marks(q) >= 95, show(q)); assert.deepEqual(R.judge(q), ['weight.right', 'set.good', 'full']) } })
test('each fault of the hand leaves its own mark', () => {
  const l: [string, R.Coin, R.Finding][] = [['heavy', made({ trim: false }), 'weight.heavy'], ['off', made({ x: 3 }), 'set.off'], ['weak', made({ blows: [[0.45, 0, 0]] }), 'weak'], ['hard', made({ to: 60 }), 'hard'], ['split', made({ to: 60, blows: [[1, 0, 0]] }), 'edge.split'], ['slant', made({ blows: [[0.95, 0.7, 0]] }), 'slant'], ['double', made({ blows: [[0.9, 0.5, 0.2], [0.9, 0, 0]] }), 'double'], ['burnt', made({ to: 1110 }), 'edge.burnt']]
  for (const [k, q, f] of l) { if (process.env.SHOW) console.log(k, show(q)); assert.ok(R.judge(q).includes(f), `${k}: ${show(q)}`); assert.ok(R.marks(q) < 88, `${k}: ${show(q)}`) }
})
test('the edge melts to one side, unevenly: thin places and drops, and never on a blank that was not too hot', () => {
  assert.deepEqual(R.melt(made(), 1), { cut: 0, thick: 1 }); for (const seed of [1, 2, 3, 4]) {
    const q = made({ to: 1110, seed }), l = Array.from({ length: 360 }, (_, i) => R.melt(q, (i / 180) * Math.PI)), gone = l.map((v) => Math.max(0, v.cut)), all = gone.reduce((s, v) => s + v, 0), half = Math.max(...gone.map((_, i) => { let s = 0; for (let k = 0; k < 180; k++) s += gone[(i + k) % 360]; return s }))
    const top = l.filter((v, i) => v.cut < -0.2 && v.cut < l[(i + 1) % 360].cut && v.cut <= l[(i + 359) % 360].cut).length; if (process.env.SHOW) console.log('melted', q.burnt.toFixed(2), (half / all).toFixed(2), Math.max(...gone).toFixed(2), top)
    assert.ok(half / all > 0.75, `${half / all}`); assert.ok(top >= 1 && top <= 3, `${top}`); assert.ok(Math.min(...l.map((v) => v.thick)) < 0.75); assert.ok(l.every((v) => v.thick > 0.2 && v.cut < 4))
  }
})
test('the shears take off what they are told, and the weight is within reach of a hand', () => { const q = R.fresh(2), w = R.weight(q); assert.equal(R.scales(q), 'heavy'); R.snip(q, R.widest(q), 0.5); assert.ok(R.weight(q) < w && R.weight(q) > w - 0.05); for (let i = 0; i < 9; i++) R.snip(q, R.widest(q), 1); assert.equal(R.scales(q), 'light'); assert.ok(Math.min(...q.edge) > 5) })
test('the die gives its picture, and the other side is seen turned over', () => {
  const n = 96, die = D.engrave('leaf', n), q = made({ x: 0 }), a = D.stamp(q, die, n, false), b = D.stamp(q, die, n, true); let d = 0, e = 0, ink = 0; for (let i = 0; i < n * n; i++) { d += Math.abs(a.h[i] - die[i]); e += Math.abs(b.h[i] - die[i]); ink += die[i] } assert.ok(ink > 500, `${ink}`); assert.ok(d / ink < 0.25, `${d / ink}`); assert.ok(e / ink < 0.25, `${e / ink}`)
  const weak = D.stamp(made({ blows: [[0.4, 0, 0]] }), die, n, false); assert.ok(Math.max(...weak.h) < 0.75); const bytes = D.bytes(a.h, a.p, n); assert.ok(bytes.every((v) => Number.isFinite(v)))
  for (const p of [...R.DESIGNS, 'flower'] as const) { const h = D.engrave(p, n); assert.ok(h.every((v) => v >= 0 && v <= 1), p); assert.ok(h.filter((v) => v > 0.3).length > n * n * 0.12, p) }
})
test('nothing in it ever becomes a broken number', () => { for (let s = 0; s < 30; s++) { const q = made({ seed: s, to: 60 + s * 40, x: (s % 7) - 3, y: (s % 5) - 2, blows: [[s / 30, (s % 3) - 1, (s % 4) - 2], [1, 1, 1], [0, 0, 0]] }); assert.ok(q.edge.every(Number.isFinite) && Number.isFinite(R.marks(q)) && R.judge(q).length > 1); assert.ok(R.marks(q) >= 5 && R.marks(q) <= 100) } })

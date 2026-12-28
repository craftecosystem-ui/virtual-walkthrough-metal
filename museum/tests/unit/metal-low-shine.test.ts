import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { PAIRS, calmOf, gather, opposed, pairsOf, sparksOf, type Beam } from '../../src/metal/engine/beams'
import { ROOM_FS, roomMaterial, type Cover } from '../../src/metal/engine/metal'
import type { Uniforms } from '../../src/metal/engine/glsl'
import drawn from '../../src/metal/world/drawn.json'

// On Low all lamps of a place share one highlight. How wide it is follows from how far apart the lamps are: right for rough metal, but a polished table then showed a pale haze all over where it should be dark with a few bright spots.
type V = [number, number, number]
const ggx = (a: number, nh: number) => { const a2 = a * a, d = nh * nh * (a2 - 1) + 1; return a2 / (Math.PI * d * d) }, seen = (a: number, nl: number, nv: number) => { const k = a * 0.5 + 0.0005; return 0.25 / ((nl * (1 - k) + k) * (nv * (1 - k) + k)) }
const lobe = (a: number, l: V, v: V) => { if (l[1] <= 0) return 0; const h = [l[0] + v[0], l[1] + v[1], l[2] + v[2]]; return l[1] * ggx(a, h[1] / Math.hypot(...h)) * seen(a, l[1], v[1]) }
const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }, screen = (x: number) => Math.min(1, x * 0.6 + 0.02) ** (1 / 2.2)
const off = (room: string, rough: number, narrow: (r: number) => number) => {
  const lamps = sparksOf((JSON.parse(readFileSync(`scripts/rooms/beams/${room}.json`, 'utf8')) as (Beam & { gleam?: boolean })[]).filter((b) => b.gleam !== false)), r4 = rough ** 4 + 0.0004; let sum = 0, n = 0
  const at = drawn.stands.filter((s) => [s.level, s.room].includes(room.split('-')[0])).flatMap((s) => [0, 0.95].map((up) => [s.x + 0.1, s.floor + up, s.z - 0.1])); assert.ok(at.length > 10, `${room}: ${at.length} places`)
  for (const [x, y, z] of at) for (let i = 0; i < 12; i++) {
    const g = gather(lamps, x, y, z), s = Math.hypot(...g.v); if (!g.all) continue; const w = 1 - s / g.all, a = (i * Math.PI) / 6, e = [Math.sin(a) * 1.3, 0.7, Math.cos(a) * 1.3], m = Math.hypot(...e), v = e.map((q) => q / m) as V
    let truth = 0; for (const k of lamps) { const d = [k.p[0] - x, k.p[1] - y, k.p[2] - z], q = Math.max(0.04, d[0] ** 2 + d[1] ** 2 + d[2] ** 2), l = Math.sqrt(q); truth += gather([k], x, y, z).all * lobe(Math.min(1, Math.sqrt(r4 + k.wide / q)), d.map((c) => c / l) as V, v) }
    sum += Math.abs(screen(s * lobe(Math.min(1, Math.sqrt(r4 + 0.35 * w * narrow(rough))), g.v.map((c) => c / s) as V, v)) - screen(truth)); n++
  }
  return sum / n
}
const now = (r: number) => 0.1 + 0.9 * step(0.2, 0.45, r), sides = (w: number) => step(0.3, 0.6, w)
test('a polished table on Low is nearer to its lamps than with one wide haze', () => {
  for (const room of ['crown-460a50e', 'silver-d561fb5', 'market-3661932']) { const wide = off(room, 0.12, () => 1), narrow = off(room, 0.12, now); assert.ok(narrow < wide * 0.85, `${room}: ${narrow.toFixed(3)} against ${wide.toFixed(3)}`) }
})
test('rough metal keeps the width that its lamps give it', () => { assert.equal(now(0.45), 1); assert.ok(ROOM_FS.includes('.35*beam.w*(.1+.9*smoothstep(.2,.45,rough))'), 'written out: dull() is nothing in a room without a round lamp') })
test('lamps above and below a wall do not light it from the front, and lamps on one side keep the highlight they had', () => {
  const at: V = [-13.76, 3.5, -15.99], n: V = [0.63, -0.2, 0.75], lamps = sparksOf((JSON.parse(readFileSync('scripts/rooms/beams/round-d16d741.json', 'utf8')) as (Beam & { gleam?: boolean })[]).filter((b) => b.gleam !== false)), dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  const shine = (a: number, l: V, v: V) => { const h = l.map((c, i) => c + v[i]) as V, nl = dot(n, l); return nl <= 0 ? 0 : nl * ggx(a, dot(n, h) / Math.hypot(...h)) * seen(a, nl, dot(n, v)) }
  const g = gather(lamps, ...at), s = Math.hypot(...g.v), w = 1 - s / g.all, m = g.v.map((c) => c / s) as V; assert.ok(w > 0.4, `spread ${w}`)
  for (const rough of [0.3, 0.4]) {
    const r4 = rough ** 4 + 0.0004; let single = 0, before = 0, after = 0
    for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12, to = [Math.cos(a) * 9 - at[0], 2.7 - at[1], Math.sin(a) * 9 - at[2]], q = Math.hypot(...to), v = to.map((c) => c / q) as V; if (dot(n, v) < 0.1) continue; for (const k of lamps) { const o = gather([k], ...at); if (o.all) single += o.all * shine(Math.min(1, Math.sqrt(r4 + k.wide / 100)), o.v.map((c) => c / o.all) as V, v) } const al = r4 + 0.35 * w * now(rough); before += s * shine(Math.sqrt(al), m, v); after += s * shine(Math.min(1, Math.sqrt(al + sides(w))), m, v) }
    assert.ok(before > 2 * single, `rough ${rough}: ${before / single} times before`); assert.ok(after - single < 0.5 * (before - single), `rough ${rough}: ${before / single} before, ${after / single} after`)
  }
  assert.equal(sides(0.3), 0)
  assert.ok(ROOM_FS.includes('#ifndef APART\n#ifdef CALM\n  al=min(sqrt(al*al+uWide*smoothstep(.3,.6,beam.w)),1.);\n#endif\n  F=lit*'), 'not on the high step, and not where lamps are shown singly')
  assert.ok(opposed('gong') && opposed('round') && !opposed('market')); assert.match(readFileSync('src/metal/engine/house.ts', 'utf8'), /uWide: \{ value: opposed\(s\.id\) \? 1 : 0 \}/)
})
test('each side of the pieces beside the gates has two lamps of its own, and without one of them the skin keeps the shared light', () => {
  const at = PAIRS['shaft-mouth'].at.flat(), all: Beam[] = [...new Map(at.map((p) => [p.join(), p])).values()].map((p) => ({ at: [p[0], p[1], p[2]], to: [p[0] * 0.9, p[1], p[2] * 0.9], power: [3, 2, 1], size: [1, 0.75], spread: 160 })), t = pairsOf('shaft-mouth', all)!, d = t.image.data as Float32Array
  assert.equal(PAIRS['shaft-mouth'].at.length, 8); assert.deepEqual([t.image.width, t.image.height], [16, 4]); at.forEach((p, i) => p.forEach((c, k) => assert.ok(Math.abs(d[i * 4 + k] - c) < 1e-3)))
  // on both sides of the axis a piece turned to the shaft is lit from beyond it, and one turned away from the hall behind it or from beside its gate
  PAIRS['shaft-mouth'].at.forEach((two, i) => { for (const p of two) assert.ok((i % 4 > 1 ? 1 : -1) * p[2] > 0, `side ${i}`) })
  assert.equal(pairsOf('shaft-mouth', all.slice(1)), null); assert.equal(pairsOf('market', all), null)
  const none = { value: null }, cover: Cover = { colour: null, normal: null, orm: null, rm: false, metres: [1, 1], normalScale: 1, tint: [1, 1, 1], rough: 0.2, metal: 1, f0: 0.04, cut: 0, glow: null, glowAll: null, twoSided: false }, made = (light: object) => roomMaterial({ uCalm: { value: 0 } }, { uBeam: none, ...light } as never, none, cover, none).defines
  assert.equal(made({ uPair: none }).PAIR, ''); assert.ok(!('PAIR' in made({})) && !('PAIR' in made({ uPair: none, uWho: none })))
  const house = readFileSync('src/metal/engine/house.ts', 'utf8'); assert.match(house, /this\.e\.tier === 'medium' && !s\.apart && PAIRS\[s\.id\]/); assert.match(house, /s\.pairs\?\.light\.uLamps\.value\.dispose\(\)/)
})
test('a mirror leaves the shared highlight out only where named lamps are not shown singly', () => {
  assert.equal(calmOf(true, false), 1); assert.equal(calmOf(true, true), 0); assert.equal(calmOf(false, false), 0)
  assert.ok(ROOM_FS.includes('#ifdef CALM\n  F*=mix(1.,smoothstep(.2,.3,rough),uCalm);\n#endif')); assert.match(readFileSync('src/metal/engine/house.ts', 'utf8'), /uCalm: \{ value: calmOf\(!!s\.info\.apart, whole\) \}/)
})
test('the step that shows its lamps singly keeps its programs, in the open air and at the crossings too', () => {
  const none = { value: null }, cover: Cover = { colour: null, normal: null, orm: null, rm: false, metres: [1, 1], normalScale: 1, tint: [1, 1, 1], rough: 0.2, metal: 1, f0: 0.04, cut: 0, glow: null, glowAll: null, twoSided: false }, made = (u: Uniforms, light: object) => roomMaterial(u, { uBeam: none, ...light } as never, none, cover, none), calm = { uCalm: { value: 0 } }
  assert.ok(!('CALM' in made({}, { uCalm: { value: 0 } }).defines)); assert.equal(made(calm, {}).defines.CALM, ''); assert.equal(made(calm, { uCalm: { value: 1 } }).uniforms.uCalm.value, 1); assert.equal(made(calm, {}).uniforms.uCalm.value, 0)
  assert.match(readFileSync('src/metal/engine/engine.ts', 'utf8'), /if \(own\) APART\.value\.set\(\.\.\.own, APART\.value\.w\); else this\.u\.uCalm = \{ value: 0 \}/)
})

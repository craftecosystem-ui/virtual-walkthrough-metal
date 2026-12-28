import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { REACH, Works } from '../../src/metal/engine/works'

interface Work { piece: { id: string }; fine: number[]; near: object | null; full: object | null; state: number; used: number; [more: string]: unknown }
interface Inside { e: { camera: THREE.PerspectiveCamera }; placed: Map<string, Work>; stream(sees: string[]): void; free(): void; unrest(): void; fetch(q: Work, l: 'near' | 'full'): void }
/** Works in a row, all near enough and fine enough to want their finest file. Files arrive at once; what is asked for and thrown away is counted. */
function row(tier: 'low' | 'medium' | 'high', at: number[], coarse: number[] = []) {
  const camera = new THREE.PerspectiveCamera(50, 1.6, 0.1, 100), asked: string[] = []; let freed = 0
  const w = Object.create(Works.prototype) as Inside
  Object.assign(w, { e: { tier, held: null, camera, canvas: { height: 1600 }, post: { scene: { height: 1600 } }, house: { full: false, need: { spare: 0, lead: 0 } } }, placed: new Map(), large: new Map(), busy: 0, dead: false, toFold: new Set() })
  at.forEach((x, i) => { const id = `w${i}`; w.placed.set(id, { piece: { id }, slot: { x, y: 0, z: 0, zone: 'z' }, root: { name: id }, far: {}, near: null, full: null, rest: null, state: 1, radius: 0, tall: 0, used: 0, lost: -1e9, fine: coarse.includes(i) ? [9, 1e-6, 1e-6] : [9, 5, 0.01] }) })
  w.free = () => { freed++ }; w.unrest = () => {}
  w.fetch = (q, l) => { asked.push(`${q.piece.id} ${l}`); q[l] = {}; q.used = performance.now(); q.state = 2 }
  return { w, asked, freed: () => freed, run: (n: number) => { for (let i = 0; i < n; i++) w.stream(['z']) }, full: () => [...w.placed.values()].filter((q) => q.full).map((q) => q.piece.id) }
}

test('more works want their finest file than may keep it: each file is fetched once and none is thrown away', () => {
  for (const tier of ['low', 'medium', 'high'] as const) {
    const most = REACH[tier].keepFull, r = row(tier, Array.from({ length: most + 2 }, (_, i) => 0.5 + i * 0.1)); r.run(60)
    assert.equal(r.asked.length, new Set(r.asked).size, `${tier}: ${r.asked.length} fetches`); assert.equal(r.asked.length, most + 2 + most); assert.equal(r.freed(), 0)
    assert.deepEqual(r.full(), Array.from({ length: most }, (_, i) => `w${i}`), 'the nearest have it')
  }
})
test('who walks on gets the finest file of what is nearest then, and that is all', () => {
  const r = row('medium', [0, 0.3, 0.6, 0.9, 1.2]); r.w.e.camera.position.x = -0.5; r.run(40); assert.deepEqual(r.full(), ['w0', 'w1'])
  r.w.e.camera.position.x = 1.7; r.run(40); assert.deepEqual(r.full(), ['w3', 'w4']); const n = r.asked.length; r.run(40); assert.equal(r.asked.length, n)
})
test('a finest file that is left over in a work that no longer needs it takes no place from one that does', () => {
  const r = row('medium', [0.5, 0.8, 1.1], [0]); Object.assign(r.w.placed.get('w0')!, { near: {}, full: {} }); r.run(40)
  assert.equal(r.asked.length, new Set(r.asked).size); assert.deepEqual(r.full(), ['w1', 'w2'])
})
test('works whose files do not come never keep the others from being asked for, however slow the machine: the cover would wait for these for ever', (t) => {
  for (const frame of [100, 3000, 9000]) { // milliseconds from one picture to the next; each picture starts one file
    let now = 1e6; const clock = t.mock.method(performance, 'now', () => now), r = row('medium', Array.from({ length: 150 }, (_, i) => 3 + i * 0.2)), w = r.w as unknown as { placed: Map<string, { far: object | null; lost: number; state: number }>; fetch(q: { lost: number }): void; stream(s: string[]): void; bare(s: string[]): boolean }
    for (const q of w.placed.values()) { q.far = null; q.lost = -1e9; q.state = 0 } w.fetch = (q) => { q.lost = now }
    let n = 0; while (w.bare(['z']) && n < 2000) { w.stream(['z']); now += frame; n++ } clock.mock.restore(); assert.equal(n, 150, `${frame} ms a picture: still waiting after ${n} pictures`)
  }
})
test('a file that the store does not have is never asked for again, and the coarser one it has stands for it; one that only did not come is', async (t) => {
  t.mock.method(console, 'warn', () => {}); let now = 1e6; t.mock.method(performance, 'now', () => now); const { goneFor, Lost } = await import('../../src/metal/engine/again'); assert.ok(goneFor(new Lost('/a', 404, '404'))); for (const x of [new Lost('/a', 503, '503'), new Lost('/a', 0, 'no net'), new Error('slow')]) assert.ok(!goneFor(x))
  type Q = Work & { far: object | null; lost: number; gone?: Set<string>; root: { name: string; visible: boolean } }; const asked: string[] = [], r = row('medium', [0.5, 0.8, 1.1, 1.4]), w = r.w as unknown as { placed: Map<string, Q>; fetch(q: Q, l: string): void; stream(s: string[]): void; owing(): boolean }, none: Record<string, string[]> = { w0: ['far'], w1: ['full'], w2: ['near', 'full'], w3: [] }
  for (const q of w.placed.values()) { q.far = null; q.lost = -1e9; q.state = 0; q.root.visible = true } let net = false
  w.fetch = (q, l) => { asked.push(`${q.piece.id} ${l}`); if (!net || none[q.piece.id].includes(l)) { q.lost = now; if (net) (q.gone ??= new Set()).add(l); return } q[l] = {}; q.used = now; q.state = l === 'far' ? 1 : 2 }
  const run = () => { for (let i = 0; i < 200; i++) { w.stream(['z']); now += 1000 } }; run(); assert.ok(asked.filter((a) => a === 'w3 far').length > 5, 'without a net it is tried again and again'); net = true; run(); asked.length = 0; run()
  assert.deepEqual(asked, [], 'nothing is asked for any more'); const q = (k: string) => w.placed.get(k)!; assert.ok(!q('w0').far); assert.ok(q('w1').near && !q('w1').full); assert.ok(q('w2').far && !q('w2').near); assert.ok(q('w3').full); assert.equal(w.owing(), false)
})
test('a file that takes for ever to come costs no other work its near file, and one that is left behind gives it back', (t) => {
  let now = 1e6; const clock = t.mock.method(performance, 'now', () => now), r = row('low', [2, 2.4, 2.8], [0, 1, 2]); for (const q of r.w.placed.values()) Object.assign(q, { near: {}, state: 2, used: now })
  Object.assign(r.w, { busy: 9 }); for (let i = 0; i < 40; i++) { now += 1000; r.run(1) } assert.equal(r.freed(), 0); assert.deepEqual(r.asked, [])
  r.w.e.camera.position.x = 60; for (let i = 0; i < 25; i++) { now += 1000; r.run(1) } clock.mock.restore(); assert.equal(r.freed(), 3)
})

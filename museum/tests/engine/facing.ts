import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { facing } from '../../src/metal/engine/facing'
import { set } from '../../src/metal/engine/state'
import { Works } from '../../src/metal/engine/works'

const AHEAD = { x: 0, y: 0, z: -1 }, EYE = { x: 0, y: 1.6, z: 0 }, at = (id: string, x: number, z: number, r: number) => ({ id, x, y: 1.6, z, r }), who = (...l: ReturnType<typeof at>[]) => facing(l, (q) => q, EYE, AHEAD)?.id ?? null
test('one stands before what fills the middle of the view, by its surface and not by its middle', () => {
  assert.equal(who(at('a long machine', 1, -7.3, 7.2), at('a cup', 3, -2, 0.1)), 'a long machine'); assert.equal(who(at('far off', 0, -30, 7)), null); assert.equal(who(at('behind', 0, 3, 0.5)), null)
  assert.equal(who(at('at the side', -3, -1, 0.3), at('before the eyes', 0.1, -2, 0.3)), 'before the eyes'); assert.equal(who(at('the small one, close', 0, -1, 0.2), at('the wall of cases behind it', 0, -5, 1)), 'the small one, close'); assert.equal(who(), null)
})
interface Inside { stream(s: string[], most?: number, v?: object | null): void }
/** Works of which one is a machine 12 m long, 7.3 m away; nothing that is asked for ever arrives, unless `come`. */
function hall(n: number) {
  const camera = new THREE.PerspectiveCamera(60), asked: string[] = [], work = (id: string, x: number, z: number, radius: number, tall: number, far: object | null) => ({ id, piece: { id }, far, near: null as object | null, full: null as object | null, lost: -1e9, state: 0, radius, tall, slot: { room: 'hold', zone: 'hold', x, y: 0, z } }), machine = work('machine', 1, 32.7, 6.2, 7, {}), others = Array.from({ length: n }, (_, i) => work(`small ${i}`, 2 + i, 38, 0.2, 0.3, null))
  camera.position.set(0, 1.6, 40); camera.updateMatrixWorld(); const w = Object.create(Works.prototype) as Inside, now = { n: 0 }, house = { hallFirst: false }; Object.assign(w, { placed: new Map([...others, machine].map((q) => [q.id, q])), large: new Map(), e: { camera, house }, tidy: () => {}, due: () => (q: { id: string }) => (q.id === 'machine' ? 'full' : 'far'), folded: () => false, spares: () => false })
  Object.assign(w, { fetch: (q: typeof machine, l: 'far' | 'near' | 'full', low: boolean) => { asked.push(`${q.id} ${l}${low ? ' low' : ''}`); q.state = 3; now.n++ } }); Object.defineProperty(w, 'busy', { get: () => now.n, set: () => {} }); return { w, asked, machine, now, house }
}
test('a machine one stands before gets its near form at once, though many light forms are still to come', () => {
  const { w, asked, machine, now } = hall(12); w.stream(['hold']); assert.equal(asked[0], 'machine near')
  /* and while two others are on their way too, which used to keep it out until every light form was here */ const m = hall(12); m.now.n = 3; m.w.stream(['hold']); assert.equal(m.asked[0], 'machine near')
  machine.near = {}; machine.state = 2; for (let i = 0; i < 20; i++) { now.n = 0; w.stream(['hold']) } assert.ok(asked.indexOf('machine full') > 12, 'its finest file after the light forms round about'); assert.equal(asked.filter((q) => q === 'machine near').length, 1)
})
test('an opened work that is looked at from far off, as a furnace of twenty metres is, gets its near form before the light forms round about', () => {
  const far = () => { const h = hall(12); h.machine.slot.z = 20; return h }, shut = far(); shut.w.stream(['hold']); assert.notEqual(shut.asked[0], 'machine near', 'twenty metres off nobody stands before it')
  try { set({ open: 'machine' }); const { w, asked } = far(); w.stream(['hold']); assert.equal(asked[0], 'machine near'); set({ open: 'not in this museum' }); const o = far(); o.w.stream(['hold']); assert.notEqual(o.asked[0], 'machine near') } finally { set({ open: null }) }
})
test('behind the cover the light forms it waits for come first, and the near one behind them', () => {
  const { w, asked } = hall(4), view = { eye: { x: 0, y: 1.6, z: 40 }, zones: ['hold'], rooms: new Set(['hold']) }; w.stream(['hold'], 12, view); assert.deepEqual(asked, ['small 0 far', 'small 1 far', 'small 2 far', 'small 3 far', 'machine near low'])
})
test('a second start of the engine does nothing: one picture is drawn once', async () => {
  const was = globalThis.requestAnimationFrame, page = globalThis.document, heard: string[] = []; let asked = 0, drawn = 0; globalThis.requestAnimationFrame = (() => ++asked) as never
  try { const { Engine } = await import('../../src/metal/engine/engine'), e = Object.create(Engine.prototype) as { start(): void }; Object.assign(e, { clock: { connect: () => {} }, dead: false, frame: () => { drawn++ } }); globalThis.document = { addEventListener: (k: string) => { heard.push(k) } } as never; e.start(); e.start(); assert.equal(asked, 1); assert.equal(drawn, 1); assert.deepEqual(heard, ['visibilitychange'], 'and it listens once') } finally { globalThis.requestAnimationFrame = was; globalThis.document = page }
})
test('while the hall somebody waits for is still to come every work goes behind it, and under the cover those it does not wait for do not begin at all; then they go last, behind everything else', () => {
  const view = { eye: { x: 0, y: 1.6, z: 40 }, zones: ['hold'], rooms: new Set(['hold']) }, aside = { ...view, rooms: new Set(['none']) }, a = hall(2); a.house.hallFirst = true; a.w.stream(['hold'], 12, view); assert.deepEqual(a.asked, ['small 0 far low', 'small 1 far low', 'machine near low'])
  const b = hall(2); b.house.hallFirst = true; b.w.stream(['hold'], 12, aside); assert.equal(b.asked.length, 0, 'nothing the cover does not wait for'); b.house.hallFirst = false; b.w.stream(['hold'], 12, aside); assert.ok(b.asked.length >= 2 && b.asked.every((q) => q.endsWith(' low')), b.asked.join())
  const c = hall(1); c.house.hallFirst = true; c.w.stream(['hold']); assert.ok(c.asked.length && c.asked.every((q) => q.endsWith(' low')), `on foot before a closed door: ${c.asked}`)
})

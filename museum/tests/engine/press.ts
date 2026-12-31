import assert from 'node:assert/strict'
import { test } from 'node:test'
import { line } from '../../src/metal/engine/line'
import { get, set } from '../../src/metal/engine/state'

/* “Enter without waiting”, pressed once. A page without a browser: its pictures come when the test asks for them. */
const real = performance.now.bind(performance), began = real(); let now = 0; let due: (((t: number) => void) | null)[] = []
Object.defineProperty(performance, 'now', { value: () => now + real() - began, configurable: true })
Object.assign(globalThis, { window: { addEventListener: () => {}, removeEventListener: () => {}, setTimeout: () => 0, clearTimeout: () => {} }, document: { hidden: false, addEventListener: () => {}, removeEventListener: () => {} }, requestAnimationFrame: (f: (t: number) => void) => due.push(f), cancelAnimationFrame: (n: number) => { due[n - 1] = null }, location: { search: '', hash: '' }, matchMedia: () => ({ matches: false }) })
const { attach, backdrop, cut, enter, hurry } = await import('../../src/metal/ui/session')
const frames = (ms: number) => { for (let t = 0; t < ms; t += 50) { now += 50; const l = due; due = []; for (const f of l) f?.(now) } }
const museum = (arrived: string | null) => {
  let fit = false; const went: string[] = [], e = { visitor: { pos: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, goTo: (z: string) => went.push(z), halt: () => {} }, film: { update: () => {}, playing: false, play: () => {}, stop: () => {}, t: 0 }, house: { airShare: 0.2, refused: false }, post: { fade: 1, snap: false }, arrived, get fitToSee() { return fit }, stoodWhole: null, lacksHall: [{ id: 'outside' }], share: 0.4, awaited: 'link', coverHeld: false, coverEnded: () => false, closePiece: () => {}, teleport: () => {}, start: () => {}, canvas: {} }
  set({ phase: 'loading', eager: false, bringing: false, share: null, offers: false }); line.few = false; attach(e as never); return { e, went, stands: (is: boolean) => { fit = is } }
}
test('pressed on the opening page it needs no second press and no great Bell: the door opens at once, and few files go together', () => {
  const m = museum(null); backdrop(); frames(500); assert.equal(get().phase, 'loading', 'so this test can fail'); hurry(); assert.ok(line.few); frames(100); assert.equal(get().phase, 'ready'); enter({ arrival: false }); frames(600); assert.equal(get().phase, 'walk'); assert.ok(get().eager); assert.equal(m.e.post.fade, 0, 'nothing is seen until the hall stands'); m.stands(true); frames(400); assert.equal(m.e.post.fade, 1); assert.equal(get().bringing, false)
})
test('pressed when the door is open already it takes one in; pressed twice it is said once', () => {
  museum('afar'); set({ phase: 'ready' }); hurry(); frames(600); assert.equal(get().phase, 'walk'); set({ phase: 'ready' }); hurry(); assert.equal(get().phase, 'ready')
})
test('it is said of that one hall: another place chosen under the same cover does not wait either, the next jump does', () => {
  const m = museum('afar'); set({ phase: 'walk' }); cut(() => {}); frames(1000); assert.ok(get().bringing); hurry(); cut(() => {}); assert.ok(get().eager, 'one still waits for the first'); frames(600); assert.ok(get().eager); m.stands(true); frames(800); assert.equal(m.e.post.fade, 1); assert.ok(get().eager, 'its works are still coming'); m.stands(false); cut(() => {}); assert.equal(get().eager, false); frames(600); m.stands(true); frames(800)
})
test('a small bell that comes later fades in, finished, and never stands there half made; for everybody else it is simply there', async () => {
  const THREE = await import('three'), { House } = await import('../../src/metal/engine/house'), P = await import('../../src/metal/world/plan'), id = P.PLAN.bells[0].id, root = new THREE.Group(), mat = new THREE.MeshBasicMaterial(); root.add(new THREE.Mesh(new THREE.BoxGeometry(), mat)); root.visible = false
  const own = { id, state: 'away', places: [{ covers: [id], root: new THREE.Group() }] }, far = { id: `${id}-far`, far: own, state: 'here', places: [{ covers: [], root }] }, h = Object.create(House.prototype) as { grow(dt: number, z: unknown, s: null, eye: object): void; grows: Map<object, number> }
  Object.assign(h, { suites: [own, far], grows: new Map(), e: { unseen: false, film: { playing: false } }, seen: () => true }); Object.defineProperty(h, 'outdoors', { value: true }); const step = () => h.grow(0.1, [], null, { x: 0, y: 0, z: 0 })
  set({ eager: true }); step(); let was = h.grows.get(far)!; assert.ok(was > 0 && was < 1); assert.ok(mat.transparent); root.visible = true; for (let k = 0; k < 100 && h.grows.size; k++) { step(); const n = h.grows.get(far) ?? 1; assert.ok(n > was); was = n } assert.equal(was, 1); assert.ok(!mat.transparent); step(); assert.equal(h.grows.size, 0, 'once')
  root.visible = false; set({ eager: false }); step(); assert.equal(h.grows.size, 0)
})
test('in the open air no far bell, light form of the Lip or storey holds whoever would not wait; everybody else waits for them', async () => {
  const { House } = await import('../../src/metal/engine/house'), h = Object.create(House.prototype) as { needed(s: object, z: string, sight: null, all?: boolean, tube?: boolean): boolean }
  Object.assign(h, { suites: [], e: { unseen: true, camera: { position: { x: 0, y: 1.6, z: 100 } } }, past: null, leavesAhead: () => [], behindShut: () => false, behindGate: () => false, overGong: () => false, opensOnto: () => false, shellSeen: () => true, lacksWays: () => false }); const s = { id: 'copper-far', far: { id: 'copper', state: 'away', places: [] }, state: 'away', places: [] }
  set({ eager: false }); assert.equal(h.needed(s, 'link', null, false, true), true); set({ eager: true }); assert.equal(h.needed(s, 'link', null, false, true), false); assert.equal(h.needed({ ...s, far: undefined }, 'link', null, false, true), true, 'the hall itself is waited for'); const b = (await import('../../src/metal/world/plan')).PLAN.bells[0], near = { id: `${b.id}-far`, far: { id: b.id, state: 'away', places: [{ covers: [b.id] }] }, state: 'away', places: [] }, eye = (h as unknown as { e: { camera: { position: object } } }).e.camera; eye.position = { x: b.centre[0] + 60, y: 1.6, z: b.centre[1] }; assert.equal(h.needed(near, 'link', null, false, true), false); eye.position = { x: b.centre[0] + 20, y: 1.6, z: b.centre[1] }; assert.equal(h.needed(near, 'link', null, false, true), true, 'close to it it is waited for again'); set({ eager: false })
})
test('after a jump from the small map or the toolbar the keys belong to the view; not while a sheet lies open', async () => {
  const { toView, visitSpot } = await import('../../src/metal/ui/session'), m = museum('afar'); let taken = 0; Object.assign(m.e, { gl: { domElement: { focus: () => { taken++ } } } }); set({ phase: 'walk' }); m.stands(true)
  const on = (within: string | null) => { Object.assign(document, { activeElement: { closest: (css: string) => (within && css.includes(within) ? {} : null) } }) }
  on('.ui-map'); visitSpot(0, 0, 0, 0, 0); frames(800); assert.equal(taken, 1); on('.ui-hud__actions'); visitSpot(0, 0, 0, 0, 0); frames(800); assert.equal(taken, 2); on(null); visitSpot(0, 0, 0, 0, 0); frames(800); assert.equal(taken, 2, 'whoever wrote somewhere else goes on writing'); set({ phase: 'loading' }); assert.equal(toView(), false)
})

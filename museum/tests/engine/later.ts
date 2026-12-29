import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { House } from '../../src/metal/engine/house'

/* The middle form of a room comes behind the open door. Nobody may wait for it, and nobody may see less than the near form in its place. */
const NODES = ['wall@a', 'wall@b', 'leaf'], form = () => { const g = new THREE.Group(); for (const [i, n] of NODES.entries()) { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial()); m.name = n; m.position.set(i * 20, 0, 0); m.updateMatrix(); g.add(m) } g.updateMatrixWorld(true); return g }
interface Cell { id: string; at: number; lists: THREE.Object3D[][] }
interface Place { shapes: THREE.Object3D[]; cells: Cell[]; hinges: { node: THREE.Object3D; open: number }[]; root: THREE.Group; deep?: unknown[] }
interface Inside { sort(s: object, p: object, l: object[]): void; hang(s: object, p: object): void; pick(s: object, p: object): void; follow(s: object, file: string, k: number, covers: Map<string, object>, all: Map<object, Map<string, object>>): Promise<void>; bring(s: object): Promise<void>; readonly entire: boolean }
const globals = globalThis as unknown as { requestAnimationFrame?: (f: () => void) => number }; globals.requestAnimationFrame ??= (f) => setTimeout(f, 0) as unknown as number

function house(cut: boolean) {
  const asked: string[] = [], camera = new THREE.PerspectiveCamera(60), info = { glb: 'near', mid: 'mid', far: 'far', from: { mid: 4, far: 12 }, moves: { leaf: { at: [40, 0, 0], axis: [0, 1, 0], degrees: 90 } }, ...(cut && { lists: { files: ['near', 'mid', 'far'], cells: { a: [4, 12], b: [4, 12] } } }) }
  const root = new THREE.Group(), p = { id: 'x', shapes: [] as THREE.Object3D[], cells: [], rings: [], motion: [], hinges: [], gates: [], tray: [], until: [], steps: [], covers: ['x'], root, turn: new THREE.Matrix4(), light: { uFrame: { value: new THREE.Matrix4() } } } as unknown as Place, s = { id: 'x', info, places: [p], state: 'here', solid: 0, late: 1, pictures: [], box: new THREE.Box3(new THREE.Vector3(-1, -1, -1), new THREE.Vector3(1, 1, 1)) }
  let give: (g: THREE.Group | Error) => void = () => {}; const coming = () => new Promise<THREE.Group>((f, no) => { give = (g) => (g instanceof Error ? no(g) : f(g)) })
  const h = Object.assign(Object.create(House.prototype), { doors: { asks: '', before: () => null, bell: () => true, shut: () => false } }) as Inside; const all = new Map<object, Map<string, object>>([[p, new Map()]])
  Object.assign(h, { dead: false, count: 0, suites: [s], next: { take: (u: string) => u }, leave: new AbortController(), shape: (u: string) => { asked.push(u); return u === 'mid' ? coming() : Promise.resolve(form()) }, cover: () => ({ cover: {}, own: [] }), dress: (_: object, q: Place, from: THREE.Object3D) => { const o = from.clone(true); o.traverse((n) => { n.matrixAutoUpdate = false }); o.visible = false; q.root.add(o); o.updateMatrixWorld(true); return o }, e: { camera, scene: new THREE.Scene(), tier: 'medium', post: { scene: { height: 720 } }, gl: { compileAsync: async () => {} }, fresh: () => [], drawOnce: () => {} }, home: 'x', away: () => camera.position.length() })
  p.shapes = [form(), new THREE.Group(), form()]; for (const o of p.shapes) { o.visible = false; root.add(o) } root.updateMatrixWorld(true)
  h.sort(s, p, [{ from: 0 }, { from: 4 }, { from: 12 }]); h.hang(s, p)
  const at = (d: number) => { camera.position.set(0, 0, d); camera.updateMatrixWorld(true); h.pick(s, p); return p.cells.map((c) => c.at) }, drawn = () => p.shapes.map((o) => { let n = 0; if (o.visible) o.traverseVisible((m) => { if ((m as THREE.Mesh).isMesh && m.name !== 'depth first') n++ }); return n })
  return { h, s, p, all, asked, at, drawn, give: (g: THREE.Group | Error) => give(g) }
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

for (const cut of [false, true]) test(`${cut ? 'cut into cells' : 'in one piece'}: while the middle form is missing the near one stands there, and then it takes its place`, async () => {
  const q = house(cut), before = q.p.cells[0]; q.at(6); assert.equal(before.at, 0, 'near, not far, and never nothing'); assert.ok(q.drawn()[0] > 0); assert.equal(q.drawn()[1], 0)
  assert.equal(q.at(60)[0], 2, 'the far form is there from the beginning'); q.at(6); assert.equal(q.p.cells[0].at, 0); assert.equal(q.h.entire, false)
  q.p.hinges[0].open = 1; const done = q.h.follow(q.s, 'mid', 1, new Map(), q.all); await wait(20); assert.deepEqual(q.asked, ['mid']); q.at(6); assert.equal(q.p.cells[0].at, 0, 'still on its way')
  q.give(form()); await done; assert.equal(q.s.late, -1); assert.ok(q.h.entire); assert.ok(q.drawn()[0] > 0, 'nothing is gone before the next picture'); assert.equal(q.drawn()[1], 0)
  q.at(6); assert.equal(q.p.cells[0].at, 1); assert.ok(q.drawn()[1] > 0); if (!cut) assert.equal(q.drawn()[0], 0); assert.ok(q.s.solid > 0, 'the budget knows it')
  assert.equal(q.p.hinges.length, 2 + 1, 'its doors turn with the others'); assert.ok(q.p.hinges[2].open > 0.99, 'and stand open where they were open'); assert.ok(q.p.deep!.length === NODES.length)
  assert.equal(q.at(1)[0], 0); assert.equal(q.at(60)[0], 2)
})
test('a middle form that never comes leaves the near one standing', async () => {
  const q = house(true), warn = console.warn; console.warn = () => {}; void q.h.follow(q.s, 'mid', 1, new Map(), q.all); await wait(20); q.give(new Error('lost')); await wait(20); console.warn = warn; q.at(6); assert.equal(q.p.cells[0].at, 0); assert.equal(q.s.late, 1); (q.h as unknown as { dead: boolean }).dead = true
})
test('other rooms go first, and a room that was given back meanwhile is left alone', async () => {
  const q = house(false), h = q.h as unknown as { count: number }; h.count = 1; const done = q.h.follow(q.s, 'mid', 1, new Map(), q.all); await wait(150); assert.deepEqual(q.asked, []); h.count = 0; await wait(150); assert.deepEqual(q.asked, ['mid'])
  q.s.state = 'away'; q.p.shapes = []; q.give(form()); await done; assert.equal(q.p.shapes.length, 0); assert.equal(q.s.solid, 0)
})
test('the door waits for the near and the far form only', async () => {
  const q = house(true), warn = console.warn; console.warn = () => {}; Object.assign(q.h, { clear: () => {}, measure: () => { throw new Error('far enough') }, picture: () => ({}) }); Object.assign(q.s, { info: { ...q.s.info, skins: {}, stands: {}, outer: undefined }, places: [] }); await q.h.bring(q.s); console.warn = warn; assert.deepEqual(q.asked, ['near', 'far'])
})

import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import * as THREE from 'three'
import { moment, renew, Said } from '../../src/metal/engine/moment'
import { placesShown } from '../../src/metal/engine/placing'

test('within a picture a question is reckoned once, and anew after a step; outside of one it is always reckoned', () => {
  const s = new Said(), other = new Said(); let n = 0; const ask = (of = s) => of.of('door', () => ++n)
  assert.deepEqual([ask(), ask()], [1, 2], 'nobody tells what changes between two pictures')
  moment(() => { assert.deepEqual([ask(), ask()], [3, 3]); assert.equal(ask(other), 4, 'each house answers for itself'); assert.equal(s.of('hall', () => 'x'), 'x'); renew(); assert.deepEqual([ask(), ask()], [5, 5]) })
  moment(() => assert.equal(ask(), 6, 'the next picture asks anew')); assert.equal(ask(), 7)
  assert.throws(() => moment(() => { ask(); throw new Error('no picture') })); assert.deepEqual([ask(), ask()], [9, 10], 'a picture that fails leaves nothing remembered')
})
test('an answer that was reckoned while things changed holds for how they are afterwards', () => {
  const s = new Said(); let eye = 0; const at = () => s.of('at', () => eye)
  moment(() => { assert.equal(at(), 0); assert.equal(s.of('behind', () => { eye = 5; renew(); const there = at(); eye = 0; renew(); return there }), 5); assert.equal(at(), 0) })
})

const spot = (o: THREE.Object3D) => { const e = o.matrixWorld.elements; return [e[12], e[13], e[14]] }
/** The same tree twice, once placed by three.js and once by the museum. */
const both = () => [false, true].map((own) => { const scene = new THREE.Scene(), room = new THREE.Group(), form = new THREE.Group(), leaf = new THREE.Mesh(), copy = new THREE.Mesh(); scene.add(room); room.add(form); form.add(leaf); leaf.add(copy); leaf.position.x = 1; copy.matrixAutoUpdate = false; copy.matrix.makeTranslation(0, 1, 0); if (own) placesShown(scene); scene.updateMatrixWorld(); return { scene, room, form, leaf, copy } })
test('what is shown stands where three.js would put it, whatever was hidden meanwhile', () => {
  const [a, b] = both(), l = ['room', 'form', 'leaf', 'copy'] as const, same = (what: string) => { a.scene.updateMatrixWorld(); b.scene.updateMatrixWorld(); for (const k of l) { let shown = true; b[k].traverseAncestors((o) => { shown &&= o.visible }); if (shown && b[k].visible) assert.deepEqual(spot(b[k]), spot(a[k]), `${what}: ${k}`) } }, each = (f: (t: typeof a) => void) => { f(a); f(b) }
  same('at first'); each((t) => { t.form.visible = false }); each((t) => { t.room.position.z = 7 }); same('hidden'); assert.equal(b.leaf.matrixWorld.elements[14], 0, 'what is hidden is not reckoned')
  each((t) => { t.form.visible = true }); same('shown again after what holds it has moved'); assert.equal(b.copy.matrixWorld.elements[14], 7)
  each((t) => { t.form.visible = t.leaf.visible = false; t.room.position.y = 3 }); same('two hidden, one in the other'); each((t) => { t.form.visible = true }); same('the outer one shown'); each((t) => { t.leaf.visible = true }); same('and the inner one'); assert.deepEqual(spot(b.copy), [1, 4, 7])
  each((t) => { t.leaf.visible = false; t.leaf.position.x = 2 }); same('moved while hidden'); each((t) => { t.leaf.visible = true }); same('and shown')
  each((t) => { t.form.visible = false; t.copy.matrix.makeTranslation(0, 9, 0); t.copy.updateMatrixWorld(true) }); each((t) => { t.form.visible = true }); same('placed by hand while hidden'); assert.equal(b.copy.matrixWorld.elements[13], 12)
})
test('drawn twice in one picture, only what was not shown the first time is placed the second time', () => {
  const scene = new THREE.Scene(), a = new THREE.Group(), b = new THREE.Group(), leaf = new THREE.Mesh(); scene.add(a, b); b.add(leaf); const twice = placesShown(scene), at = (o: THREE.Object3D) => o.matrixWorld.elements[12]; scene.updateMatrixWorld()
  a.position.x = 1; b.position.x = 2; b.visible = false; twice(() => scene.updateMatrixWorld(), () => { assert.deepEqual([at(a), at(leaf)], [1, 0]); b.visible = true; leaf.visible = false; a.visible = false; scene.updateMatrixWorld(); assert.deepEqual([at(b), at(leaf)], [2, 0]) })
  a.visible = leaf.visible = true; a.position.x = 3; scene.updateMatrixWorld(); assert.deepEqual([at(a), at(leaf)], [3, 2], 'the next picture places all of it')
  a.position.x = 4; twice(() => {}, () => scene.updateMatrixWorld()); assert.equal(at(a), 4, 'the mirror was left out: nothing was placed yet'); a.position.x = 5; scene.updateMatrixWorld(); assert.equal(at(a), 5)
})
test('what reckons more than its place is asked itself, and only while it is shown', () => {
  const scene = new THREE.Scene(), group = new THREE.Group(), eye = new THREE.PerspectiveCamera(); scene.add(group); group.add(eye); placesShown(scene); group.position.x = 4; scene.updateMatrixWorld(); assert.equal(eye.matrixWorldInverse.elements[12], -4)
  eye.visible = false; group.position.x = 5; scene.updateMatrixWorld(); assert.equal(eye.matrixWorldInverse.elements[12], -4); eye.visible = true; scene.updateMatrixWorld(); assert.equal(eye.matrixWorldInverse.elements[12], -5)
  const fixed = new THREE.Mesh(); fixed.matrixAutoUpdate = fixed.matrixWorldAutoUpdate = false; group.add(fixed); fixed.matrixWorld = group.matrixWorld; group.position.x = 6; scene.updateMatrixWorld(true); assert.equal(fixed.matrixWorld.elements[12], 6, 'the copy that shares its place keeps it')
})
// the engine reads React as a browser does; so this one has a process of its own
test('in the house and among the works', () => {
  const env = { ...process.env }; delete env.NODE_TEST_CONTEXT; delete env.NODE_OPTIONS
  const r = spawnSync(process.execPath, ['--import', 'tsx', '--test', 'tests/engine/moment.ts'], { encoding: 'utf8', env }); assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /pass 3/)
})

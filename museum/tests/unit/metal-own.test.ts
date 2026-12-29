import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { normalizePiece } from '../../src/metal/content/check'
import { seat } from '../../src/metal/engine/seat'
import { faultsIn, isOwn, layOut, type Lying, type Own, type Size3 } from '../../src/metal/world/cases'
import { PIECES } from '../../src/metal/world/collection'
import { beside } from '../../src/metal/world/near'
import { SLOT_BY_ID, type Slot } from '../../src/metal/world/plan'

const home: Slot = { ...SLOT_BY_ID['brass-3'], yaw: 180, case: [0.52, 0.064, 0.52] }, COIN: Size3 = [0.0266, 0.0262, 0.004], near = (a: number, b: number, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`)
/** The box of a scan whose foot stands on its origin, as it comes to lie in the museum. */
function box(slot: Slot, { size: [w, h, d], turn }: Lying) {
  const o = new THREE.Object3D(); seat(o, slot, turn); o.updateMatrixWorld(true); const b = new THREE.Box3()
  for (const x of [-w / 2, w / 2]) for (const y of [0, h]) for (const z of [-d / 2, d / 2]) b.expandByPoint(new THREE.Vector3(x, y, z).applyMatrix4(o.matrixWorld)); return { b, m: b.getCenter(new THREE.Vector3()), s: b.getSize(new THREE.Vector3()), o }
}
const lie = (own?: Own, more: Partial<Slot> = {}, size = COIN, turn?: number) => { const s = { ...home, ...more }, w = { size, own, turn }, [slot] = layOut(s, [w]); return { ...box(slot, w), slot } }

test('minus 90 about x lays a coin on its back, face up, on the felt and in the middle', () => {
  const { b, m, s, o } = lie({ turn: [-90, 0, 0] }); near(b.min.y, home.y); near(s.y, COIN[2]); near(m.x, home.x); near(m.z, home.z); near(new THREE.Vector3(0, 0, 1).applyQuaternion(o.quaternion).y, 1); assert.throws(() => near(lie({ turn: [90, 0, 0] }).o.localToWorld(new THREE.Vector3(0, 0, 1)).y - o.position.y, 1))
})

test('each axis turns the way that is written, x first, then z, then y', () => {
  const to = (turn: Size3, v: Size3) => new THREE.Vector3(...v).applyQuaternion(lie({ turn }).o.quaternion).toArray().map((q) => Math.round(q * 1e6) / 1e6 + 0)
  assert.deepEqual(to([90, 0, 0], [0, 1, 0]), [0, 0, 1], 'the top comes towards one'); assert.deepEqual(to([0, 90, 0], [0, 0, 1]), [1, 0, 0], 'the front goes to the right'); assert.deepEqual(to([0, 0, 90], [1, 0, 0]), [0, 1, 0], 'the right side rises')
  assert.deepEqual(to([-90, 90, 0], [0, 1, 0]), [-1, 0, 0]); assert.deepEqual(to([90, 0, 90], [0, 0, 1]), [1, 0, 0])
})

test("the stand's pose and shift come first, the work's own after them, and its shift is not turned", () => {
  const lying = { pose: [[1, 0, 0], [0, 0, 1], [0, -1, 0]], shift: [0.05, 0.002, 0.0131] }, a = lie(undefined, lying), c = lie({ turn: [0, 40, 0], shift: [0.01, 0.003, 0.02] }, lying); near(c.b.min.y - a.b.min.y, 0.003); near(c.m.x - a.m.x, 0.01); near(c.m.z - a.m.z, 0.02)
  const plain = new THREE.Object3D(); seat(plain, { ...home, ...lying }); plain.updateMatrixWorld(true); near(plain.localToWorld(new THREE.Vector3(0.01, 0.02, 0.03)).distanceTo(a.o.localToWorld(new THREE.Vector3(0.01, 0.02, 0.03))), 0)
})

test('without a turn or shift of its own a work stands as its stand says', () => {
  assert.ok(PIECES.every((p) => p.own === undefined || isOwn(p.own))); assert.match(readFileSync(new URL('../../src/metal/engine/works.ts', import.meta.url), 'utf8'), /!\(l\.some\(\(q\) => q\.piece\.own\) \|\| \(s\.case && l\.length > 1\)\)/, 'the engine does not even ask for them')
  for (const more of [{}, { pose: [[0.870356, 0, 0.492424], [0.492424, 0, -0.870356], [0, 1, 0]] }, { tilt: { by: 30, to: 'front' as const } }]) { const s = { ...home, ...more, case: undefined }, o = new THREE.Object3D(), a = lie(undefined, { ...more, case: undefined }, COIN).o; seat(o, s); o.updateMatrixWorld(true); for (const v of [[0, 0, 0], [0.1, 0.2, 0.3]] as Size3[]) near(o.localToWorld(new THREE.Vector3(...v)).distanceTo(a.localToWorld(new THREE.Vector3(...v))), 0) }
})

test('one to five works lie in a row, and a shift counts from the place in it', () => {
  for (let n = 1; n <= 5; n++) {
    const l: Lying[] = Array.from({ length: n }, (_, i) => ({ size: COIN, own: { turn: [-90, i * 20, 0] } })), r = layOut(home, l), b = r.map((s, i) => box(s, l[i])); for (let i = 1; i < n; i++) assert.ok(b[i].b.min.x > b[i - 1].b.max.x + 0.02); near(b[0].m.x + b[n - 1].m.x, home.x * 2, 0.01)
    const k = n - 1, moved = layOut(home, l.map((w, i) => (i === k ? { ...w, own: { ...w.own, shift: [0.01, 0, -0.03] } } : w))); near(moved[k].x - r[k].x, 0.01); near(moved[k].z - r[k].z, -0.03); for (let i = 0; i < k; i++) near(moved[i].x, r[i].x)
  }
})

test('the click and the close look find a work at its own place', () => {
  const w: Lying = { size: COIN, own: { turn: [-90, 0, 0], shift: [0.1, 0, 0.1] } }, [slot] = layOut(home, [w]), { m } = box(slot, w), q = { mid: m, radius: 0.0133, tall: 0.004 }, down = { d: [0, -1, 0] as const }
  near(slot.x, m.x); near(slot.z, m.z); assert.equal(beside(q, { o: [m.x, home.y + 1, m.z], ...down }), false); assert.equal(beside(q, { o: [home.x, home.y + 1, home.z], ...down }), true)
})

const works = (...l: [Size3, Own?, number?][]) => l.map(([size, own, turn], i) => ({ id: `${i}`, title: `Coin ${i}`, size, own, turn })), stand = { case: home.case! }, told = (...l: [Size3, Own?, number?][]) => faultsIn(stand, works(...l)).map((f) => f.text).join('; ')
test('what fits is let through, true sizes and turns counted', () => {
  assert.equal(told([COIN, { turn: [-90, 0, 0] }], [[0.0262, 0.004, 0.0262], { turn: [0, 15, 0] }], [[0.0261, 0.004, 0.0261], { shift: [0, 0, 0.02] }]), ''); assert.equal(told([[0.04, 0.05, 0.04]]), ''); assert.equal(told([[0.02, 0.09, 0.02], { turn: [0, 0, 90] }]), '', 'too tall upright, but it lies')
})
test('a work that leaves the case, goes through a pane, the lid or the felt, or into its neighbour is told', () => {
  assert.match(told([COIN, { shift: [0.4, 0, 0] }]), /Coin 0.*outside/); assert.match(told([COIN, { shift: [0.24, 0, 0] }]), /through the right pane/); assert.match(told([COIN, { shift: [-0.24, 0, 0] }]), /left pane/); assert.match(told([COIN, { shift: [0, 0, 0.26] }]), /front pane/); assert.match(told([COIN, { shift: [0, 0, -0.26] }]), /back pane/)
  assert.match(told([[0.02, 0.09, 0.02]]), /34 mm through the lid/); assert.match(told([COIN, { shift: [0, -0.003, 0] }]), /3 mm into the felt/); assert.match(told([COIN], [COIN, { shift: [-0.15, 0, 0] }]), /Coin 1.*runs into.*Coin 0/)
  assert.match(told(...Array.from({ length: 7 }, () => [COIN] as [Size3])), /7 works.*6 at most/); assert.match(told([COIN, { turn: [1, 2] } as unknown as Own]), /three numbers/)
})
test('two long works side by side at a slant are measured as they lie, not by the box round them', () => {
  const rod: Size3 = [0.2, 0.01, 0.01], slant = (x: number): Own => ({ turn: [0, 45, 0], shift: [x, 0, 0] }); assert.equal(told([rod, slant(0.08)], [rod, slant(-0.08)]), ''); assert.match(told([rod, slant(0.11)], [rod, slant(-0.11)]), /runs into/)
})

test('the staff pages keep a turn and shift of its own, refuse nonsense, and take a coin of 2 mm', () => {
  const p = { ...PIECES[0], kind: 'stone-piece', visible: true, height: 0.002, real: 0.002 }, own = { turn: [-90, 0, 0], shift: [0, 0, 0.02] }; assert.deepEqual(normalizePiece({ ...p, own }).own, own); assert.equal(normalizePiece(p).height, 0.002); assert.ok(!('own' in normalizePiece(p)))
  for (const bad of [{ turn: [1, 2] }, { shift: [0, 0, 9] }, { pose: [] }, 'x']) assert.throws(() => normalizePiece({ ...p, own: bad }))
})

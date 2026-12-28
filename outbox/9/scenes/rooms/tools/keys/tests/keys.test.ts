import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { BODY, discsOf, fromSpot, inside, isOutline, touches, type Outline } from '../blocked.ts'
import { airOf, EASE, glowOf, Motion, movementOf, type Moving } from '../motion.ts'
import { holdOf, isTurn, sizeOf } from '../pose.ts'
import { sparksOf } from '../sparks.ts'
import { awayFrom, belongs, REST, stepAt, Stepping } from '../steps.ts'
import { Air } from '../tremble.ts'
import { bytesOf, oneByOne, recipe } from '../warm.ts'

const mesh = (name: string, at = [0, 0, 0]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial()); m.name = name; m.position.fromArray(at); m.updateMatrix(); m.matrixAutoUpdate = false; return m }
const group = (...l: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...l); g.updateMatrixWorld(true); return g }
const near = (a: number[], b: number[], e = 1e-6) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < e, `${a} is not ${b}`))

test('a step holds on for a while on the way back', () => {
  assert.equal(stepAt(-1, 6.9, 7, 25), 0); assert.equal(stepAt(0, 7.5, 7, 25), 0); assert.equal(stepAt(0, 7 + REST + 0.01, 7, 25), 1); assert.equal(stepAt(1, 7.5, 7, 25), 1); assert.equal(stepAt(1, 25.5, 7, 25), 1); assert.equal(stepAt(2, 25.5, 7, 25), 2); assert.equal(stepAt(0, 100, 7, 25), 2)
})
test('distance to a sector: inside, before, beside and over north', () => {
  const s = { part: 'x', sector: [0, 90, 10, 20], near: 1, middle: 2 }; assert.equal(awayFrom(s, 10.6, -10.6), 0); near([awayFrom(s, 3, -4)], [5]); near([awayFrom(s, 15, 4)], [4])
  assert.equal(awayFrom({ ...s, sector: [330, 30, 10, 20] }, 0, -15), 0); assert.equal(awayFrom({ ...s, sector: [330, 30, 10, 20] }, -1, -15), 0)
})
test('each part shows exactly one step, and only changes are written', () => {
  const levels = [0, 1, 2].map((k) => group(mesh(`iron@a`), mesh(`iron@b`), mesh(`wall${k}`))), s = new Stepping(levels[0], levels[1], levels[2], [{ part: 'a', at: [0, 0, 0], near: 7, middle: 25 }, { part: 'b', at: [40, 0, 0], near: 7, middle: 25 }])
  const on = (part: string) => levels.map((l) => l.visible && l.children.some((o) => o.name.endsWith(`@${part}`) && o.visible)), wall = () => levels.map((l) => l.visible && l.children[2].visible)
  s.show(0, 0, 0); assert.deepEqual([on('a'), on('b'), wall()], [[true, false, false], [false, false, true], [true, false, false]])
  const n = s.changes; for (let i = 0; i < 50; i++) s.show(0, 0.01 * i, 0); assert.equal(s.changes, n, 'nothing is written while nothing changes')
  s.show(0, 40, 0); assert.deepEqual([on('a'), on('b')], [[false, false, true], [true, false, false]])
  s.show(10, 60, 0); assert.deepEqual([on('a'), on('b'), wall()], [[false, true, false], [false, true, false], [false, true, false]]); s.show(30, 90, 0); assert.deepEqual([on('a'), wall()], [[false, false, true], [false, false, true]])
  s.show(0, 0, 0); assert.deepEqual([on('a'), on('b'), wall()], [[true, false, false], [false, false, true], [true, false, false]])
})
test('a room without a middle or a far file still shows something', () => {
  const a = group(mesh('w')), b = group(mesh('w')); let s = new Stepping(a, null, b); s.show(0, 0, 0); assert.deepEqual([a.visible, b.visible], [true, false]); s.show(10, 0, 0); assert.deepEqual([a.visible, b.visible], [false, true])
  s = new Stepping(a, null, null); s.show(99, 0, 0); assert.equal(a.visible && a.children[0].visible, true); s = new Stepping(a, b, null); s.show(99, 0, 0); assert.deepEqual([a.visible, b.visible], [false, true])
})
test('names: at the end after @, the whole name, or the group of a mesh with several skins', () => {
  const g = new THREE.Group(); g.name = 'x@hammer'; const m = mesh('mesh_1'); g.add(m); assert.ok(belongs(m, 'hammer')); assert.ok(belongs(mesh('pellet'), 'pellet')); assert.ok(!belongs(mesh('heavymill'), 'mill')); assert.ok(!belongs(mesh('a@heavymill'), 'mill')); const o = mesh('iron@mill_1'); o.userData.name = 'iron@mill'; assert.ok(belongs(o, 'mill'))
})
test('a moving mesh keeps its own scale and place, and what is hidden is left alone', () => {
  const m = mesh('arm@hammer', [2, 1, 0]); m.scale.setScalar(0.5); m.updateMatrix(); const g = group(m), p: Moving = { part: 'hammer', kind: 'turn', at: [0, 1, 0], axis: [0, 1, 0], period: 4 }, q = new Motion([p], [g, null], belongs), at = () => new THREE.Vector3(0, 0, 0).applyMatrix4(m.matrixWorld).toArray()
  q.tick(0); near(at(), [2, 1, 0]); q.tick(1); near(at(), [0, 1, -2]); near([m.matrix.getMaxScaleOnAxis()], [0.5]); m.visible = false; q.tick(2); near(at(), [0, 1, -2]); assert.equal(q.size, 1); assert.deepEqual(new Motion([{ ...p, part: 'none' }], [g], belongs).missing, ['none'])
})
test('a mesh with several skins lies in a group with a matrix of its own, and still turns about the right point', () => {
  const m = mesh('part_1'), box = new THREE.Group(), p: Moving = { part: 'hammer', kind: 'turn', at: [0, 1, 0], axis: [0, 1, 0], period: 4 }; box.name = 'arm@hammer'; box.position.set(2, 1, 0); box.scale.setScalar(0.5); box.updateMatrix(); box.add(m); const g = group(box), q = new Motion([p], [g], belongs); q.tick(1); near(new THREE.Vector3(0, 0, 0).applyMatrix4(m.matrixWorld).toArray(), [0, 1, -2]); near([m.matrixWorld.getMaxScaleOnAxis()], [0.5])
})
test('a slow turn goes on evenly and joins without a jump', () => {
  const p: Moving = { part: 'pellet', kind: 'turn', at: [0, 0, 0], axis: [0, 1, 0], period: 240 }, angle = (t: number) => { const e = movementOf(p, t, new THREE.Matrix4()).elements; return Math.atan2(e[8], e[0]) }
  for (const t of [0, 59, 119, 180, 239.5, 1000]) { let d = angle(t + 1) - angle(t); d = Math.atan2(Math.sin(d), Math.cos(d)); near([d], [(2 * Math.PI) / 240], 1e-9) }
})
test('swing and stretch begin and end where they began', () => { for (const f of Object.values(EASE)) { near([f(0)], [0]); near([f(0.9999)], [0], 1e-3) } const m = movementOf({ part: 'b', kind: 'stretch', at: [0, 0, 0], axis: [0, 1, 0], period: 2, low: 0.4, ease: 'sway' }, 0, new THREE.Matrix4()); near([m.elements[5], m.elements[0]], [0.4, 1]) })
test('coals brighten while the board falls, dim slowly, and never jump', () => {
  const p: Moving = { part: 'bellows', kind: 'stretch', at: [0, 0, 0], axis: [0, 1, 0], period: 4.2, low: 0.3, ease: 'lift and fall', coals: { part: 'blow', low: 0.55, high: 1.7 } }, at = (t: number) => glowOf(p, t * 4.2)
  near([airOf(0.8)], [1]); assert.ok(at(0.6) < 0.65 && at(0.8) > 1.69 && at(0.95) > at(0.3)); let was = at(0); for (let t = 0.002; t < 2; t += 0.002) { const v = at(t); assert.ok(Math.abs(v - was) < 0.05 && v >= 0.55 && v <= 1.7001, `${v} after ${was} at ${t}`); was = v } assert.equal(glowOf({ ...p, coals: undefined }, 3), 1)
})
test('a pose: scale, turn, shift, in this order, whatever the group is scaled by', () => {
  const pose = [[0, 0, 1], [1, 0, 0], [0, 1, 0]], hold = { scale: 2, pose, shift: [0.1, 0.2, 0.3] }
  for (const grown of [1, 0.5, 3]) { const root = new THREE.Matrix4().makeScale(grown, grown, grown), v = new THREE.Vector3(1 / grown, 2 / grown, 3 / grown).applyMatrix4(holdOf(hold, grown)!).applyMatrix4(root); near(v.toArray(), [6.1, 2.2, 4.3]) }
  assert.equal(holdOf(undefined), null); assert.equal(holdOf({}), null); assert.equal(holdOf({ pose: [[1, 0, 0], [0, 1, 0], [0, 0, -1]] }), null); assert.ok(!isTurn([[1, 0], [0, 1]])); near(sizeOf(1, 2, 3, { pose }), [3, 1, 2]); near(sizeOf(1, 2, 3, { scale: 2 }), [2, 4, 6])
})
test('sparks stay inside the ball by which they are left out of the picture', () => {
  const g = sparksOf([{ at: [1, 2, 3], wide: 0.2, count: 60, up: 2, spread: 0.6, fall: 3, life: 1.5, size: 0.004 }, { at: [5, 1, 0], wide: 0.1, count: 40, up: 0.5, spread: 1, fall: 9.8, life: 0.8, size: 0.004 }]), f = g.getAttribute('from'), v = g.getAttribute('go'), b = g.getAttribute('born'); assert.equal(g.instanceCount, 100)
  for (let i = 0; i < 100; i++) for (let t = 0; t <= 1; t += 0.1) { const s = t * b.getY(i); assert.ok(g.boundingSphere!.containsPoint(new THREE.Vector3(f.getX(i) + v.getX(i) * s, f.getY(i) + v.getY(i) * s - 0.5 * v.getW(i) * s * s, f.getZ(i) + v.getZ(i) * s))) }
})
test('sparks with `during` fly only then, all others always', () => {
  const one = { at: [0, 0, 0], wide: 0.1, count: 3, up: 1, spread: 0.5, fall: 9.8, life: 0.5, size: 0.003 }, w = sparksOf([one, { ...one, count: 2, during: [48, 0.197, 0.565] }]).getAttribute('when')
  near([w.count, w.getY(0), w.getZ(2)], [5, -1, 2]); near([w.getX(3), w.getY(4), w.getZ(4)], [48, 0.197, 0.565])
})
test('the air: stirred by walking, calm later, not by a jump to another place', () => { const a = new Air(); a.step(0, 0, 0, 0.1); for (let i = 1; i < 9; i++) a.step(i * 0.1, 0, 0, 0.1); near([a.stirred], [1], 1e-6); for (let i = 0; i < 60; i++) a.step(0.8, 0, 0, 0.1); assert.ok(a.stirred < 0.01); a.step(50, 0, 0, 0.016); assert.ok(a.stirred < 0.01) })
test('buffers shared by several meshes are counted once', () => { const m = mesh('a'), one = bytesOf(group(m)); assert.equal(bytesOf(group(m.clone(), m.clone())), one); assert.equal(bytesOf(null), 0) })
test('one program after the other, and none twice', async () => {
  const say: string[] = [], raw = (d: Record<string, string>) => new THREE.RawShaderMaterial({ vertexShader: 'v', fragmentShader: 'f', defines: d }), a = mesh('a'), b = mesh('b'), c = mesh('c'); a.material = raw({ A: '' }) as never; b.material = raw({ A: '' }) as never; c.material = raw({}) as never
  const n = await oneByOne({ compileAsync: async (o) => { say.push(o.name) } }, group(a, b, c), new THREE.Camera(), new THREE.Scene(), async () => { say.push('-') }, () => false, recipe); assert.equal(n, 2); assert.deepEqual(say, ['a', '-', 'c', '-'])
})

const bench: Outline = { what: 'bench', floor: -9, high: 0.9, poly: [[4, -1], [6, -1], [6, 0.6], [4, 0.6]] }
const plan = { floors: { fire: -9 }, doors: [{ level: 'fire', a: 'a', b: 'b', p: [0, 0] as [number, number], q: [1, 0] as [number, number], w: 2 }], voids: [{ id: 'landing-1', level: 'fire', floor: -9, shape: 'landing', poly: [[20, 0], [22, 0], [22, 2], [20, 2]] as [number, number][] }], routes: { fire: [[[8, -10], [8, 10]]] as [number, number][][] }, stands: [{ id: 's', level: 'fire', x: 4, z: 5, r: 0.5 }], play: [{ name: 'strike', level: 'fire', p: [5, -5] as [number, number] }] }
const at = (x: number, z: number) => ({ ...bench, poly: bench.poly.map(([a, b]) => [a + x, b + z] as [number, number]) })
test('furniture may stand beside the walk, but not on it, not in a door, on a landing or where one looks from', () => {
  assert.deepEqual(touches(bench, plan), []); assert.match(touches(at(1.8, 0), plan).join(), /0\.20 m from the walk/); assert.match(touches(at(3, 0), plan).join(), /0\.00 m from the walk/); assert.match(touches(at(-2.2, 0), plan).join(), /in the door between a and b/); assert.match(touches(at(16.5, 1), plan).join(), /landing-1/)
  assert.match(touches(at(1, 5), plan).join(), /looks at "s"/); assert.match(touches(at(1, -4.8), plan).join(), /looks at "strike"/); assert.match(touches({ ...bench, floor: 0 }, plan).join(), /no floor/)
  assert.ok(isOutline(bench)); assert.ok(!isOutline({ ...bench, high: 0 })); assert.ok(!isOutline({ ...bench, poly: [[0, 0], [1, 1]] }))
})
test('the engine stops the visitor at the same outline: no post reaches over it, and nobody gets in', () => {
  for (const poly of [bench.poly, [[0, 0], [5.2, 0], [5.2, 1.8], [0, 1.8]], [[0, 0], [1.2, 0], [1.2, 0.3], [0, 0.3]], [[0, 0], [3, 1], [2, 4], [-1, 2]], [[0, 0], [4, 0], [4, 1], [1, 1], [1, 4], [0, 4]]] as [number, number][][]) {
    const l = discsOf({ ...bench, poly }); assert.ok(l.length > 0 && l.length <= 60, `${l.length} posts`)
    for (const d of l) for (let k = 0; k < 24; k++) { const a = (k / 24) * 2 * Math.PI; assert.ok(fromSpot(poly, d.x + Math.cos(a) * d.r * 0.999, d.z + Math.sin(a) * d.r * 0.999) < 1e-6) }
    const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]); for (let x = Math.min(...xs); x <= Math.max(...xs); x += 0.05) for (let z = Math.min(...zs); z <= Math.max(...zs); z += 0.05) if (inside(poly, x, z)) assert.ok(l.some((d) => Math.hypot(d.x - x, d.z - z) < d.r + BODY), `a visitor stands at ${x}, ${z}`)
  }
})
test('pour: the metal runs only while the ladle is over, and the cup cools slowly after it', () => {
  for (let i = 0; i <= 480; i++) { const t = i / 480, run = EASE.stream(t); assert.ok(run >= 0 && run <= 1); if (run > 0) assert.ok(EASE.pour(t) > 0.85, `at ${t} metal falls from a ladle that hangs level`) }
  assert.equal(EASE.stream(0.4), 1); assert.equal(EASE.stream(0), 0); assert.equal(EASE.pour(0), 0); assert.equal(EASE.pour(1), 0)
  const p = { part: 'stream', kind: 'stretch' as const, at: [0, 0, 0], axis: [0, 1, 0], period: 48, low: 0.001, ease: 'stream', coals: { part: 'cup', low: 0.2, high: 1.6 } }
  assert.ok(glowOf(p, 0.4 * 48) > 1.59); assert.ok(glowOf(p, 0.7 * 48) < 1); assert.ok(glowOf(p, 0.99 * 48) < 0.25)
})

test('what is planted leaves 1.5 m to the walk and to the works', () => {
  const plan = { doors: [], voids: [], routes: { a: [[[0, 0], [10, 0]]] }, stands: [{ id: 'one', level: 'a', x: 5, z: 6, r: 0.3 }], play: [], floors: { a: 0 } } as unknown as Parameters<typeof touches>[1]
  const bed = (x: number, z: number): Outline => ({ what: 'grain', floor: 0, high: 1, poly: [[x, z], [x + 1, z], [x + 1, z + 1], [x, z + 1]] })
  assert.deepEqual(touches(bed(1, 0.8), plan, true), []); assert.equal(touches(bed(1, 0.6), plan, true).length, 1); assert.deepEqual(touches(bed(1, 0.6), plan), [])
  assert.deepEqual(touches(bed(5.8, 2), plan, true), []); assert.match(touches(bed(5.5, 2), plan, true)[0], /in the way to "one"/); assert.deepEqual(touches(bed(5.5, 2), plan), [])
  assert.match(touches(bed(5.5, 4), plan, true)[0], /where one looks at "one"/)
})

test('a work that lies on a bed is looked at from the edge of the bed, and only its own bed is passed over', () => {
  const plan = { doors: [], voids: [], routes: { a: [[[0, 0], [10, 0]]] as [number, number][][] }, stands: [{ id: 'one', level: 'a', x: 5, z: 5, r: 0.3, on: 'bed' }], play: [], floors: { a: 0 } }, bed = (z0: number, z1: number): Outline => ({ what: 'bed', floor: 0, high: 0.4, poly: [[3, z0], [7, z0], [7, z1], [3, z1]] })
  assert.deepEqual(touches(bed(2.5, 6), plan), []); assert.match(touches(bed(1, 6), plan).join(), /looks at "one"/); assert.match(touches(bed(3, 4), plan).join(), /looks at "one"/)
  assert.match(touches(bed(2.5, 6), { ...plan, stands: [{ ...plan.stands[0], on: undefined }] }).join(), /looks at "one"/)
})

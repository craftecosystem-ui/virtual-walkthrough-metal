import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { discsOf } from '../../scripts/rooms/blocked'
import { cellsFromSteps, cellsOf, widths } from '../../scripts/rooms/lists.mjs'
import { choose, metresOf } from '../../src/metal/engine/lists'
import { seat } from '../../src/metal/engine/seat'
import { MUSEUM, SLOT_BY_ID, raise } from '../../src/metal/world/plan'
import { roomMaterial, type Cover } from '../../src/metal/engine/metal'
import { sparksOf } from '../../src/metal/engine/keys/sparks'

/** The files in engine/keys are copies of the shared key animations, which are tested and run in Chrome by themselves. Change them there, copy them, then change the sums here. */
const SUMS: Record<string, string> = {
  'motion.ts': '79e154ce52936229',
  'pose.ts': '2a644dd6829cc84e',
  'sparks.ts': 'b0312cfcdb3b97bd',
  'tremble.ts': 'cbfff6d1c654daea',
  'warm.ts': '23683b361294f855',
}
const dir = new URL('../../src/metal/engine/keys/', import.meta.url)
test('the keys are the tested files, unchanged', () => {
  assert.deepEqual(fs.readdirSync(dir).filter((f) => f.endsWith('.ts')).sort(), Object.keys(SUMS).sort())
  for (const [f, sum] of Object.entries(SUMS)) assert.equal(createHash('sha256').update(fs.readFileSync(new URL(f, dir), 'utf8').replace(/\r\n/g, '\n')).digest('hex').slice(0, 16), sum, f)
  assert.equal(createHash('sha256').update(fs.readFileSync(new URL('../../scripts/rooms/blocked.ts', import.meta.url), 'utf8').replace(/\r\n/g, '\n')).digest('hex').slice(0, 16), 'b06be135b2fa5801', 'blocked.ts')
})

test('no step of the shaders runs backwards, which the language leaves open', () => {
  const all = new URL('../../src/', import.meta.url), files = (fs.readdirSync(all, { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f)); assert.ok(files.length > 20)
  for (const f of files) for (const m of fs.readFileSync(new URL(f.replaceAll('\\', '/'), all), 'utf8').matchAll(/smoothstep\(\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,/g)) assert.ok(Number(m[1]) < Number(m[2]), `${f}: ${m[0]}`)
})

const u = (value: unknown) => ({ value }), glow: [number, number, number] = [5, 1, 0.2]
const cover = (more: Partial<Cover>): Cover => ({ colour: u(null), normal: null, orm: null, rm: false, metres: [1, 1], normalScale: 1, tint: [0.4, 0.36, 0.3], rough: 0.5, metal: 0, f0: 0.04, cut: 0, glow: null, glowAll: null, twoSided: false, adds: false, breathes: false, ...more }) as Cover
const make = (more: Partial<Cover>, shake: Record<string, THREE.IUniform> | null = null) => roomMaterial({ uTime: u(0) }, { uFrame: u(new THREE.Matrix4()) } as never, u(null), cover(more), u(null), shake)
test('a room that has none of the keys gets none of their programs', () => {
  const m = make({ glow }); assert.ok(!('SHAKES' in m.defines) && !('BREATHES' in m.defines)); assert.equal(m.transparent, false)
})
test('trembling, breathing and adding each make their own program', () => {
  assert.ok('SHAKES' in make({}, { uHang: u(new THREE.Vector3()), uVisitor: u(new THREE.Vector4()) }).defines); assert.ok('BREATHES' in make({ glow, breathes: true }).defines); assert.ok(!('BREATHES' in make({ breathes: true }).defines), 'nothing breathes without a glow')
  const a = make({ glow, adds: true }); assert.equal(a.transparent, true); assert.equal(a.depthWrite, false); assert.equal(a.blendDst, THREE.OneMinusSrcColorFactor)
})
test('no uniform is declared twice in a program, and what is declared for the keys is given', () => {
  for (const m of [make({ glow, breathes: true }, { uHang: u(new THREE.Vector3()), uVisitor: u(new THREE.Vector4()) }), make({ glow, adds: true })]) {
    for (const s of [m.vertexShader, m.fragmentShader]) { const names = [...s.matchAll(/uniform\s+(?:highp\s+|mediump\s+|lowp\s+)?\w+\s+(uTime|uHang|uVisitor|uGlow|uTile|uColour)\b/g)].map((q) => q[1]); assert.equal(new Set(names).size, names.length, names.join(' ')); if (!m.transparent || s === m.fragmentShader) for (const n of names) if (/uTime|uHang|uVisitor|uGlow/.test(n)) assert.ok(n in m.uniforms, n) }
  }
})

const UPRIGHT = [[0, 0, 1], [1, 0, 0], [0, 1, 0]]
test('pose and shift: the engine puts every point where the makers put it', () => {
  const T = 40, a = (T * Math.PI) / 180, shift = [0.1, 0.2, 0.3], s = SLOT_BY_ID['thread-5'], was = { ...s }
  raise('thread-5', 1.3, [2, 3], T, undefined, { pose: UPRIGHT, shift }); const o = new THREE.Object3D(); seat(o, s); o.scale.setScalar(0.5); o.updateMatrixWorld(true)
  for (const p of [[0, 0, 0], [1, 2, 3], [-2, 0.4, 1]]) { const k = p.map((v) => v * 0.5), q = UPRIGHT.map((r, i) => r[0] * k[0] + r[1] * k[1] + r[2] * k[2] + shift[i]), want = [Math.cos(a) * q[0] + Math.sin(a) * q[2] + 2, q[1] + s.y, -Math.sin(a) * q[0] + Math.cos(a) * q[2] + 3], got = new THREE.Vector3(...(p as [number, number, number])).applyMatrix4(o.matrixWorld).toArray(); got.forEach((v, i) => assert.ok(Math.abs(v - want[i]) < 1e-9, `${got} is not ${want}`)) }
  raise('thread-5', 1.3, undefined, T); assert.equal(s.pose, undefined); assert.equal(s.shift, undefined); raise('thread-5', 1.3, undefined, T, undefined, { pose: [[1, 0, 0], [0, 1, 0], [0, 0, -1]] }); assert.equal(s.pose, undefined, 'a mirror is no turn')
  Object.assign(s, was)
})
test('steps of a room become the cells the engine already knows', () => {
  const cells = cellsFromSteps([{ part: 'mill', at: [0, 0, 0], near: 7, middle: 25 }, { part: 'wall', sector: [0, 30, 10, 12], near: 4, middle: 9 }], { mill: 2, wall: 1 }); assert.deepEqual(cells, { '': [6, 22], mill: [5, 23], wall: [4, 9] })
  const l = { files: ['near', 'mid', 'far'], cells }; assert.deepEqual([0, 8, 40].map((d) => choose(metresOf('mill', l), d)), [0, 1, 2]); assert.deepEqual([0, 8, 40].map((d) => choose(metresOf('', l), d)), [0, 1, 2]); assert.throws(() => cellsFromSteps([{ part: 'x', at: [0, 0, 0], near: 9, middle: 3 }]))
  const node = (name: string) => ({ getName: () => name, getWorldMatrix: () => [2, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 5, 0, 0, 1], getMesh: () => ({ listPrimitives: () => [{ getAttribute: () => ({ getMin: () => [-1, 0, -1], getMax: () => [1, 1, 1] }) }] }) }); assert.deepEqual(widths([node('iron@mill'), node('floor')]), { mill: 1 })
})

test('the visitor and the finder of ways keep out of the furniture, on its own floor only', () => {
  let c: [number, number] | null = null; for (let x = -40; x < 40 && !c; x += 0.5) for (let z = -40; z < 40 && !c; z += 0.5) { let all = true; for (let i = -2; i <= 2 && all; i += 0.25) for (let k = -2; k <= 2 && all; k += 0.25) all = MUSEUM.walkable(x + i, z + k, 0); if (all) c = [x, z] }
  assert.ok(c); const [x, z] = c, b = { what: 'bench', floor: 0, high: 0.9, poly: [[x - 1, z - 0.8], [x + 1, z - 0.8], [x + 1, z + 0.8], [x - 1, z + 0.8]] as [number, number][] }, posts = discsOf(b), below = discsOf({ ...b, floor: -9 })
  for (let i = -1; i <= 1; i += 0.1) for (let k = -0.8; k <= 0.8; k += 0.1) { assert.ok(!MUSEUM.walkable(x + i, z + k, 0, posts), `in the bench at ${i}, ${k}`); assert.ok(MUSEUM.walkable(x + i, z + k, 0, below), 'a bench nine metres lower is in nobody\'s way') }
  assert.ok(MUSEUM.walkable(x, z + 1.6, 0, posts), 'beside it one walks'); assert.ok(posts.every((p) => p.y1 - p.y0 > 2.5), 'nobody jumps onto it')
})

test('sparks with `during` fly only then, all others always', () => {
  const one = { at: [0, 0, 0], wide: 0.1, count: 3, up: 1, spread: 0.5, fall: 9.8, life: 0.5, size: 0.003 }, w = sparksOf([one, { ...one, count: 2, during: [48, 0.25, 0.5] }]).getAttribute('when')
  assert.deepEqual([w.count, w.getY(0), w.getZ(2)], [5, -1, 2]); assert.deepEqual([w.getX(3), w.getY(4), w.getZ(4)], [48, 0.25, 0.5])
})
test('a room may tell the distances of its lists for each cell by name; a cell without any stops the packer', () => {
  const l = { files: ['room.glb', 'far.glb'], cells: { east: [6], west: [7] } }; assert.deepEqual(cellsOf(l, ['east', 'west']), { east: [6], west: [7] }); assert.throws(() => cellsOf(l, ['north']), /north/); assert.throws(() => cellsOf({ files: ['a', 'b', 'c'], cells: { east: [6] } }, ['east']), /2 distances/)
  assert.deepEqual(cellsOf({ files: ['room.glb', 'far.glb'], metres: { bells: [5] }, bells: ['bell'] }, ['bell-2']), { 'bell-2': [5] })
})

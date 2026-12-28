import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { HELD, heldFaults, leftOut, restFaults, supportsOf } from '../../scripts/pieces/rests.mjs'
import { shadeOf } from '../../src/metal/engine/shade'
import { dress } from '../../src/metal/engine/rest'

const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z).toNonIndexed().attributes.position.array
const here = (s: NonNullable<ReturnType<typeof shadeOf>>, x: number, z: number) => s.data[Math.floor(((z - s.min[1]) / (s.max[1] - s.min[1])) * s.size) * s.size + Math.floor(((x - s.min[0]) / (s.max[0] - s.min[0])) * s.size)]

test('the shadow is dark under the foot, soft beside it and gone at its rim', () => {
  const s = shadeOf(box(0.2, 0.05, 0.1))!, n = s.size
  assert.ok(here(s, 0, 0) > 150); const side = [0.1, 0.108, 0.116].map((x) => here(s, x, 0)); assert.ok(side[0] > side[1] && side[1] > side[2] && side[2] > 0, side.join(' '))
  for (let i = 0; i < n; i++) for (const k of [i, (n - 1) * n + i, i * n, i * n + n - 1]) assert.equal(s.data[k], 0)
})
test('three feet give three shadows, and what is high above gives none', () => {
  const s = shadeOf([...box(0.02, 0.2, 0.02, -0.1), ...box(0.02, 0.2, 0.02, 0.1), ...box(0.3, 0.01, 0.3, 0, 0.2)])!
  assert.ok(here(s, -0.1, 0) > 40 && here(s, 0.1, 0) > 40); assert.ok(here(s, 0, 0) < 5); assert.equal(shadeOf([]), null)
})
const work = (tilt = 0) => { const root = new THREE.Group(); root.position.set(3, 1.2, -4); root.rotation.set(tilt, 0.7, 0, 'YXZ'); root.scale.setScalar(2); return root }
const support = () => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, 0.06).translate(0, -0.02, 0), new THREE.MeshStandardMaterial({ color: 0x40342a, metalness: 1, roughness: 0.5 })), g = new THREE.Group(); g.add(m); return g }
const corners = (o: THREE.Object3D) => { const m = o as THREE.Mesh, p = m.geometry.attributes.position; return Array.from({ length: p.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)) }

test('the shadow lies level under the support and goes where the work goes', () => {
  for (const tilt of [0, 0.4]) {
    const root = work(tilt), r = dress(support(), root, {}); root.add(r); root.updateMatrixWorld(true)
    const mesh = (r.children[0] as THREE.Group).children[0], low = Math.min(...corners(mesh).map((v) => v.y)), ys = corners(r.getObjectByName('shade')!).map((v) => v.y)
    for (const y of ys) assert.ok(Math.abs(y - low - 0.0008) < 1e-5, `${y} ${low}`)
    root.position.y += 0.25; root.rotation.y += 1; root.updateMatrixWorld(true); for (const v of corners(r.getObjectByName('shade')!)) assert.ok(Math.abs(v.y - low - 0.2508) < 1e-5)
  }
})
test('a support without shade at its corners is not drawn black', () => { const r = dress(support(), work(), {}), m = (r.children[0] as THREE.Group).children[0] as THREE.Mesh; assert.equal(m.geometry.attributes.color.getX(0), 1); assert.equal(((m.material as THREE.RawShaderMaterial).uniforms.uHas.value as THREE.Vector4).x, 1) })

const glb = (o: object) => { const j = Buffer.from(JSON.stringify(o)), h = Buffer.alloc(20); h.write('glTF'); h.writeUInt32LE(2, 4); h.writeUInt32LE(20 + j.length, 8); h.writeUInt32LE(j.length, 12); h.write('JSON', 16); return Buffer.concat([h, j]) }
test('the check finds a support that is missing, unlisted, broken or under a work that is not raised', () => {
  const good = glb({ meshes: [{}] }), up = { id: 'a', own: { shift: [0, 0.03, 0] } }, say = (r: string[], p: Parameters<typeof restFaults>[1], f: Record<string, Buffer>) => restFaults(r, p, Object.keys(f), (n) => f[n] ?? null).join('; ')
  assert.equal(say(['a'], [up], { 'a.rest.glb': good, 'a.glb': good }), '')
  assert.deepEqual(restFaults([], [], [`${Object.keys(HELD)[0]}.rest.glb`], () => null), [], 'the room holds this one'); assert.match(say(['a'], [up], {}), /missing/); assert.match(say([], [up], { 'a.rest.glb': good }), /not in rests/); assert.match(say(['a'], [{ id: 'a' }], { 'a.rest.glb': good }), /not raised/); assert.match(say(['b'], [up], {}), /not in the collection/)
  assert.match(say(['a'], [up], { 'a.rest.glb': good.subarray(0, 30) }), /no whole glb/); assert.match(say(['a'], [up], { 'a.rest.glb': glb({ meshes: [{}, {}], images: [{}] }) }), /2 meshes.*pictures/)
})
test('every listed support is there', { skip: !fs.existsSync('public/pieces') }, () => { const r = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8')); assert.deepEqual(restFaults(r('src/metal/world/rests.json'), r('src/metal/world/collection.json'), fs.readdirSync('public/pieces'), (f) => (fs.existsSync(`public/pieces/${f}`) ? fs.readFileSync(`public/pieces/${f}`) : null)), []) })
test('the support goes with the work, and its program is made behind the loading page', () => {
  const w = fs.readFileSync('src/metal/engine/works.ts', 'utf8'), drop = w.match(/private drop\(q: Placed\).*/)![0]
  assert.match(drop, /this\.unrest\(q\)/); assert.match(w, /q\.far = null; if \(!q\.near && !q\.full\) this\.unrest\(q\)/); assert.match(w, /q\.root\.add\(o\)/); assert.match(fs.readFileSync('src/metal/engine/ready.ts', 'utf8'), /if \(RESTS\.size\) all\.push\(.*shadeMaterial/)
})
const stands = () => Object.assign({}, ...Object.values(JSON.parse(fs.readFileSync('public/rooms/index.json', 'utf8')).rooms as Record<string, { stands?: object }>).map((r) => r.stands ?? {}))
test('a support of a delivery that is neither taken nor held by its room is found, in a list or only in words', () => {
  const given = { supports: [{ of: 'a' }], works: [{ id: 'b', rests: 'its post is in the archive (rests/b.rest.glb)' }, { id: 'c', rests: 'stands by itself' }] }, held = { a: { stand: 's-1', top: 1, lean: 0 } }
  assert.deepEqual(supportsOf(given), ['a', 'b']); assert.deepEqual(leftOut(given, ['a', 'b'], {}), []); assert.deepEqual(leftOut(given, ['b'], held), []); assert.match(leftOut(given, [], held).join(), /^b: its support/); assert.equal(leftOut(given, [], {}).length, 2); assert.deepEqual(leftOut([{ id: 'c' }], [], {}), [])
})
test('a holder of a room counts only while its stand is as it was measured', () => {
  const held = { a: { stand: 's-1', top: 1.34, lean: 12 } }, c = Math.cos((12 * Math.PI) / 180), s = { top: 1.34, work: 'a', pose: [[1, 0, 0], [0, c, 0.2079], [0, -0.2079, c]] }, say = (q: object, r: string[] = []) => heldFaults({ 's-1': { ...s, ...q } }, r, held).join()
  assert.equal(say({}), ''); assert.match(say({ top: 1.352 }), /measure it again/); assert.match(say({ pose: undefined }), /lean of 0\.0/); assert.match(say({ work: 'b' }), /the room b/); assert.match(say({}, ['a']), /too much/); assert.deepEqual(heldFaults({}, [], held), [])
})
test('what the rooms hold is still as measured, and the import and the packing ask for it', () => {
  const at = stands(); assert.deepEqual(heldFaults(at), []); for (const h of Object.values(HELD)) assert.ok(at[h.stand], h.stand)
  assert.match(fs.readFileSync('scripts/pieces/take.mjs', 'utf8'), /leftOut\(\{ \.\.\.given, works: list,.*throw new Error/); assert.match(fs.readFileSync('scripts/rooms/pack.mjs', 'utf8'), /faults\.push\(\.\.\.heldFaults/)
})

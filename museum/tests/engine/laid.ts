import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { LAID, lay } from '../../src/metal/engine/laid'

const named = (o: THREE.Object3D) => (o.userData as { name?: string }).name ?? o.name
const form = (...names: string[]) => { const root = new THREE.Group(); root.matrix.makeTranslation(0, 2, 0); root.matrixAutoUpdate = false; const l = names.map((name) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()); m.name = name.replace('@', ''); m.userData = { name }; m.visible = false; m.layers.enable(5); root.add(m); return m }); root.updateMatrixWorld(true); return l }
const show = (c: { lists: THREE.Object3D[][] }, k: number) => c.lists.forEach((l, i) => l.forEach((o) => { o.visible = i === k })), seen = (l: THREE.Object3D[]) => l.filter((o) => o.visible).map(named).sort()
test('the light form of the Fire borrows the slabs under its machines from the full one, in place of its own', () => {
  const near = form('sand', 'plate', 'brickb', 'handiron'), mid = form('sand', 'plate'), far = form('sand', 'plate', 'brickb'), cell = { lists: [near, mid, [...far]] as THREE.Object3D[][] }, ash = { lists: [form('ash@e1', 'coal@w1'), [], []] as THREE.Object3D[][] }
  assert.equal(lay('fire', [cell, ash], named), 3); show(cell, 2); assert.deepEqual(seen(cell.lists[2]), ['brickb', 'plate', 'sand']); assert.deepEqual(seen([...near, ...mid]), [], 'the other forms stay hidden'); assert.ok(!far[1].visible, 'its own slab is not drawn a second time')
  const o = cell.lists[2].find((m) => named(m) === 'plate') as THREE.Mesh; assert.equal(o.geometry, near[1].geometry); assert.equal(o.material, near[1].material); assert.equal(o.layers.mask, near[1].layers.mask); assert.equal(o.matrixWorld.elements[13], 2); assert.deepEqual(ash.lists[2].map(named), ['ash@e1'])
  show(cell, 0); assert.deepEqual(seen(near), ['brickb', 'handiron', 'plate', 'sand']); assert.ok(!o.visible); show(cell, 1); assert.deepEqual(seen([...near, ...cell.lists[2]]), [])
})
test('no other room is touched, and one that has a single form neither', () => {
  const a = { lists: [form('plate'), form('plate')] as THREE.Object3D[][] }, was = a.lists[1][0]; assert.equal(lay('house', [a], named), 0); assert.equal(a.lists[1][0], was); assert.equal(lay('fire', [{ lists: [form('plate')] }], named), 0); assert.deepEqual(Object.keys(LAID), ['fire'])
})

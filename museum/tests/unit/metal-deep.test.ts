import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { depthFirst, isSolid, sparing } from '../../src/metal/engine/deep'

const stuff = (o: THREE.ShaderMaterialParameters = {}) => new THREE.RawShaderMaterial(o), mesh = (m = stuff(), g: THREE.BufferGeometry = new THREE.BoxGeometry()) => new THREE.Mesh(g, m)

test('only what is closed and stands still is drawn for its depth', () => {
  assert.ok(isSolid(mesh())); assert.ok(isSolid(mesh(stuff({ defines: { COLOUR: '', SHELL: '' } }))))
  for (const k of ['CUT', 'FOLK', 'SHAKES']) assert.ok(!isSolid(mesh(stuff({ defines: { [k]: '' } }))), k)
  for (const o of [{ transparent: true }, { depthWrite: false }, { depthTest: false }, { colorWrite: false }, { alphaToCoverage: true }]) assert.ok(!isSolid(mesh(stuff(o))), JSON.stringify(o))
  assert.ok(!isSolid(new THREE.InstancedMesh(new THREE.BoxGeometry(), stuff(), 2) as unknown as THREE.Mesh))
})

test('what only a mirror shows leaves no depth in the picture itself', () => {
  const m = mesh(); m.layers.set(3); assert.ok(!isSolid(m)); assert.equal(depthFirst(m).length, 0); m.layers.enable(0); assert.ok(isSolid(m)); assert.equal(depthFirst(m).length, 1)
})

test('the depth lies a little behind the surface, is seen from the same side and comes before everything else', () => {
  for (const side of [THREE.FrontSide, THREE.BackSide, THREE.DoubleSide]) {
    const m = mesh(stuff({ side })), [d] = depthFirst(m), s = d.material as THREE.RawShaderMaterial
    assert.equal(s.side, side); assert.equal(s.colorWrite, false); assert.ok(s.depthWrite && s.depthTest); assert.ok(s.polygonOffset && s.polygonOffsetFactor > 0 && s.polygonOffsetUnits > 0); assert.ok(d.renderOrder < -1)
    assert.equal(d.geometry, m.geometry); assert.equal(d.layers.mask, 1, 'not in the mirror of a polished floor')
  }
})

test('it goes where the surface goes, and is hidden with it', () => {
  const root = new THREE.Group(), m = mesh(), cut = mesh(stuff({ defines: { CUT: '' } })); root.add(m, cut); const made = depthFirst(root); assert.equal(made.length, 1); assert.equal(made[0].parent, m); assert.equal(depthFirst(root).length, 0, 'a second time gives no second copy')
  m.matrixAutoUpdate = false; m.matrix.makeTranslation(3, 4, 5); m.updateMatrixWorld(true); assert.deepEqual(made[0].matrixWorld.elements, m.matrixWorld.elements); assert.equal(made[0].matrixWorld.elements[12], 3)
  const seen: THREE.Object3D[] = []; m.visible = false; root.traverseVisible((o) => seen.push(o)); assert.ok(!seen.includes(made[0]))
  assert.equal(new THREE.Raycaster(new THREE.Vector3(3, 4, 15), new THREE.Vector3(0, 0, -1)).intersectObject(made[0]).length, 0)
})

test('the shapes are not counted twice', () => {
  const [d] = depthFirst(mesh()), render = { calls: 5, triangles: 112 }
  d.onAfterRender({ info: { render } } as unknown as THREE.WebGLRenderer, new THREE.Scene(), new THREE.Camera(), d.geometry, d.material as THREE.Material, null as unknown as THREE.Group)
  assert.deepEqual(render, { calls: 4, triangles: 100 })
})

test('what fills little of the picture is drawn once only, and again twice when one comes near', () => {
  const m = mesh(); m.position.set(0, 0, -40); m.updateMatrixWorld(true); const l = depthFirst(m), eye = new THREE.Vector3(); sparing(l, eye); assert.equal(l[0].visible, false); eye.set(0, 0, -37); sparing(l, eye); assert.equal(l[0].visible, true); assert.equal(m.visible, true)
})

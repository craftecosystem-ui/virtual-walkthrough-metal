import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { DEEP, depthFirst, isCut, isSolid, sparing } from '../../src/metal/engine/deep'
import { EDGE_OF, ROOM_FS, roomMaterial } from '../../src/metal/engine/metal'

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

const corn = (o: THREE.ShaderMaterialParameters = {}) => stuff({ defines: { CUT: '' }, side: THREE.FrontSide, alphaToCoverage: true, uniforms: { uColour: { value: null }, uTile: { value: new THREE.Vector2(1, 1) }, uCut: { value: new THREE.Vector2(0.5, 0) }, uGlow: { value: null } }, ...o })
test('a cut-out skin is lit only where its outline has settled the depth, from one side or from both', () => { for (const side of [THREE.FrontSide, THREE.DoubleSide]) {
  const root = new THREE.Group(), s = corn({ side }), a = mesh(s), b = mesh(s); root.add(a, b); assert.equal(depthFirst(root, true).length, 0, 'it is never left out for being small: the skin would be gone')
  for (const m of [a, b]) {
    assert.equal(m.children.length, 1); const d = m.children[0] as THREE.Mesh, o = d.material as THREE.RawShaderMaterial; assert.equal(d.name, DEEP); assert.equal(d.geometry, m.geometry); assert.ok(d.renderOrder > -1000 && d.renderOrder < -1, 'after what is solid')
    assert.ok(o.alphaToCoverage && o.depthWrite && !o.colorWrite && !o.polygonOffset); assert.equal(o.side, s.side); for (const k of ['uColour', 'uTile', 'uCut']) assert.equal(o.uniforms[k], s.uniforms[k], `${k} changes with that of the skin`)
    m.layers.enable(5); assert.equal(d.layers.mask, m.layers.mask, 'seen in a mirror with the skin')
  }
  assert.equal((a.children[0] as THREE.Mesh).material, (b.children[0] as THREE.Mesh).material); assert.equal(s.depthFunc, THREE.EqualDepth); assert.ok(!s.depthWrite && !s.alphaToCoverage && 'KEPT' in s.defines); assert.equal(depthFirst(root, true).length, 0); assert.equal(a.children.length, 1)
  const late = mesh(s); root.add(late); depthFirst(root, true); assert.equal(late.children.length, 1, 'a shape that comes later gets its outline too')
  let gone = false; ((a.children[0] as THREE.Mesh).material as THREE.Material).addEventListener('dispose', () => { gone = true }); s.dispose(); assert.ok(gone)
} })

test('a fence of one sheet settles its depth first on High alone; a field of corn everywhere', () => {
  const fence = mesh(corn({ side: THREE.DoubleSide })), field = mesh(corn()); for (const m of [fence, field]) depthFirst(m); assert.equal(fence.children.length, 0); assert.ok(!('KEPT' in (fence.material as THREE.ShaderMaterial).defines)); assert.equal(field.children.length, 1)
  depthFirst(fence, true); assert.equal(fence.children.length, 1)
})

test('a trembling skin, a crowd and a clear one stay as they are', () => {
  for (const o of [{ defines: { CUT: '', SHAKES: '' } }, { defines: { CUT: '', FOLK: '' } }, { transparent: true }]) { const s = corn(o), m = mesh(s); assert.ok(!isCut(m)); depthFirst(m); assert.equal(m.children.length, 0); assert.ok(!('KEPT' in s.defines)) }
  assert.ok(!isCut(mesh(stuff({ side: THREE.FrontSide }))))
})

test('outline and skin reckon their edge and their place in the same words', () => {
  const m = mesh(corn()); depthFirst(m); const o = (m.children[0] as THREE.Mesh).material as THREE.RawShaderMaterial; assert.ok(o.fragmentShader.includes(EDGE_OF) && ROOM_FS.includes(EDGE_OF))
  const none = { value: null }, vs = roomMaterial({}, {} as never, none, { colour: none, normal: null, orm: null, rm: false, metres: [1, 1], normalScale: 1, tint: [1, 1, 1], rough: 0.5, metal: 0, f0: 0.04, cut: 0.5, glow: null, glowAll: null, twoSided: false }, none).vertexShader
  for (const line of ['vec4 w=modelMatrix*vec4(position,1.);', 'gl_Position=projectionMatrix*viewMatrix*w;', 'invariant gl_Position;']) assert.ok(vs.includes(line) && o.vertexShader.includes(line), line)
})

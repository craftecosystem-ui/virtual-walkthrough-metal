import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { BARS, wallBelow } from '../../src/metal/engine/mirrorwall'
import { LAYER } from '../../src/metal/engine/polish'

test('the floor shows the wall in its light form: the parts that bar the sky, where they stand, for the mirror alone, and nothing is made twice', () => {
  const root = new THREE.Group(), form = new THREE.Group(), of = (skin: string, x: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ name: skin })); m.position.x = x; m.visible = false; form.add(m); return m }
  root.position.y = 7; root.add(form); const wall = of('outside-wall-low', 2), core = of('outside-core', 3); for (const k of ['rim', 'frame', 'inner', 'lamplight', 'stairs']) of(`outside-${k}`, 1); root.updateMatrixWorld(true)
  const g = wallBelow(form, (m) => (m.material as THREE.Material).name, LAYER), l = g.children as THREE.Mesh[]; assert.deepEqual(l.map((m) => m.material), [wall.material, core.material]); assert.deepEqual(l.map((m) => m.geometry), [wall.geometry, core.geometry])
  const eye = new THREE.Layers(), mirror = new THREE.Layers(); mirror.set(LAYER); for (const m of l) { assert.equal(m.visible, true, 'also where the eye itself sees another form'); assert.equal(m.layers.test(eye), false); assert.equal(m.layers.test(mirror), true) }
  new THREE.Scene().add(g); g.parent!.updateMatrixWorld(true); assert.deepEqual(l[0].matrixWorld.elements, wall.matrixWorld.elements); assert.equal(l[0].matrixWorld.elements[13], 7)
})
test('every skin that bars the sky is one of the wall', () => {
  const rooms = JSON.parse(fs.readFileSync('public/rooms/index.json', 'utf8')).rooms as Record<string, { skins: Record<string, unknown> }>, own = Object.keys(rooms.outside.skins).filter((k) => BARS.test(k)); assert.deepEqual(own.sort(), ['outside-bell', 'outside-core', 'outside-pane', 'outside-wall-high', 'outside-wall-low'])
})

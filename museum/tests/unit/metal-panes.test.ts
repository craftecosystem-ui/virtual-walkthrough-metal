import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { sparksOf, type Beam } from '../../src/metal/engine/beams'
import { panesIn } from '../../scripts/rooms/names.mjs'
import { panesOf, panesShown } from '../../src/metal/engine/panes'

const lamp: Beam = { at: [1, 3, 2], to: [1, 0, 2], power: [6, 8, 18], size: [3.4, 0.7], spread: 120, axis: [1, 0, 0] }

test('a pane has the place, the length and the side of its lamp', () => {
  const g = panesOf([lamp], 3), at = g.uPaneAt.value[0], to = g.uPaneTo.value[0], along = g.uPaneAlong.value[0]; assert.deepEqual([at.x, at.y, at.z], [1, 3, 2]); assert.ok(Math.abs(at.w - 2.38 / 3) < 1e-9); assert.ok(Math.abs(to.y + 1) < 1e-9 && Math.abs(to.w - Math.tan(Math.PI / 3)) < 1e-9); assert.ok(Math.abs(new THREE.Vector3(along.x, along.y, along.z).length() - 3.4) < 1e-9)
})
test('its points send out together as much light as the lamp is reckoned with elsewhere', () => {
  const g = panesOf([lamp], 3), l = sparksOf([lamp]).reduce((s, x) => s + x.lum * (x.gain || 1), 0), c = g.uPaneTone.value[0], glow = 3 * (0.2126 * c.x + 0.7152 * c.y + 0.0722 * c.z); assert.ok(Math.abs((glow * g.uPaneAlong.value[0].w) / l - 1) < 1e-3)
})
test('a lamp without a size has no shape', () => { assert.throws(() => panesOf([{ at: [0, 1, 0], to: [0, 0, 0], power: [1, 1, 1], round: 0.1 }], 3)) })
test('the packer names the panes by size, and stops when there are more or fewer', () => {
  const l = [{ size: [2, 2] }, { size: [3.4, 0.7] }, { size: [3.4, 0.7] }, { round: 1 }]; assert.deepEqual(panesIn(l, { count: 2, size: [3.4, 0.7] }), [1, 2]); assert.throws(() => panesIn(l, { count: 3, size: [3.4, 0.7] })); assert.throws(() => panesIn([l[1], l[0], l[2]], { count: 2, size: [3.4, 0.7] }))
})
test('on a small chip a lamp stands in the mirrored picture alone, as large and as bright as it is', () => {
  const m = panesShown([lamp], { uExpo: { value: 1 } }), g = m.geometry, box = new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute).getSize(new THREE.Vector3()), l = sparksOf([lamp]).reduce((s, x) => s + x.lum, 0), c = g.getAttribute('aTone')
  assert.ok(Math.abs(Math.max(box.x, box.z) - 3.4) < 1e-6 && Math.abs(Math.min(box.x, box.z) - 0.7) < 1e-6); assert.equal(m.layers.isEnabled(0), false); assert.ok(Math.abs(((0.2126 * c.getX(0) + 0.7152 * c.getY(0) + 0.0722 * c.getZ(0)) * 2.38) / l - 1) < 1e-3)
})

import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { VAGUE, vaguely, VAGUE_GLSL } from '../../src/metal/engine/vague'

const hull = () => ({ value: Array.from({ length: 4 }, () => new THREE.Vector4(1, 2, 3, 0)) })

test('only the rooms on the list trust their panorama less, and their hull stays as it is', () => {
  for (const id of ['lamp', 'crown', 'brass', 'body', 'bidri']) {
    const h = hull(); vaguely(id, h)
    assert.equal(h.value[0].w, VAGUE[id] ?? 0)
    assert.deepEqual(h.value[0].toArray().slice(0, 3), [1, 2, 3])
    assert.ok(h.value.slice(1).every((v) => v.w === 0))
  }
  assert.deepEqual(Object.keys(VAGUE), ['body', 'bidri'])
})

test('without a number the softness goes through untouched, before anything is reckoned', () => { assert.match(VAGUE_GLSL, /^float vaguer\([^)]*\)\{if\(uHull\[0\]\.w<=0\.[^;]*return h;/) })

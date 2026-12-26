import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { freshOf } from '../../src/metal/engine/fresh'
import { recipe } from '../../src/metal/engine/keys/warm'

const stuff = (defines: Record<string, string> = {}) => new THREE.RawShaderMaterial({ vertexShader: 'v', fragmentShader: 'f', defines }), room = (...l: THREE.Material[]) => { const g = new THREE.Group(); for (const m of l) g.add(new THREE.Mesh(new THREE.BufferGeometry(), m)); return g }

test('each new program is named once, whatever number of meshes and rooms share it', () => {
  const known = new Set([recipe(stuff({ COLOUR: '' }))]), a = stuff({ COLOUR: '', SHAKES: '' }), b = stuff({ COLOUR: '', BREATHES: '' })
  assert.deepEqual(freshOf([room(stuff({ COLOUR: '' }), a, stuff({ COLOUR: '', SHAKES: '' })), room(b, stuff({ COLOUR: '', SHAKES: '' }))], known).map((m) => m.material), [a, b])
  assert.equal(known.size, 1, 'a room that goes takes its programs along, so nothing is remembered'); assert.deepEqual(freshOf([room(stuff({ COLOUR: '' }))], known), [])
})

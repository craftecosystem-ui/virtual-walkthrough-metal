import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { OUTER_SIDE, workMaterial } from '../../src/metal/engine/metal'

test('the metal of the monstrance is drawn from its outer side only, every other work from both', () => {
  const skin = { map: null, nrm: null, mr: null, up: true }
  assert.equal(workMaterial({}, skin).side, THREE.DoubleSide); assert.equal(workMaterial({}, skin, null, true).side, THREE.FrontSide); assert.deepEqual([...OUTER_SIDE], ['68c6c5b6'])
})

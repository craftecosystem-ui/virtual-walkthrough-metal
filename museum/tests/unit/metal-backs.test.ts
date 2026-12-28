import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { backedOf } from '../../scripts/rooms/backs.mjs'

const sheet = (skin: string, back = false, gap = 0.0014, x = 0) => { const g = new THREE.PlaneGeometry(0.6, 1.2); g.translate(x, 1, back ? -gap : 0); const i = [...g.getIndex()!.array]; return { skin, at: g.getAttribute('position').array as Float32Array, index: back ? i.reverse() : i } }
test('a skin whose every sheet has a sheet close behind it that looks the other way has a back of its own', () => {
  assert.deepEqual(backedOf([sheet('corn'), sheet('corn', true), sheet('fence'), sheet('mixed'), sheet('mixed', true), sheet('mixed', false, 0, 2), sheet('thick'), sheet('thick', true, 0.05), sheet('inward'), sheet('inward', true, -0.0014)]), ['corn'])
  assert.deepEqual(backedOf([]), [])
})
test('two sheets that look the same way are no back, nor is one of another size', () => {
  const small = sheet('small', true); for (let i = 0; i < small.at.length; i += 3) small.at[i] *= 0.5
  assert.deepEqual(backedOf([sheet('twice'), sheet('twice', false, 0), sheet('small'), small]), [])
})
test('two sheets in the very same place that look opposite ways are each other\'s back, as the bars of the gong; the corn of the Field, whose backs lie a little behind, stays one too', () => {
  assert.deepEqual(backedOf([sheet('bars'), sheet('bars', true, 0)]), ['bars'])
  assert.deepEqual(backedOf([sheet('corn'), sheet('corn', true)]), ['corn'])
  assert.deepEqual(backedOf([sheet('bars'), sheet('bars', true, 0), sheet('bars', false, 0, 2)]), [])
})

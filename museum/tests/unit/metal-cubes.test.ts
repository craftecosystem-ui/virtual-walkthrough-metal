import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { noPackedCubes, packedCube } from '../../src/metal/engine/cubes'

test('on every Mac, iPhone and iPad a panorama is unpacked before it is a cube, elsewhere never', () => {
  for (const c of ['ANGLE (Apple, ANGLE Metal Renderer: Apple Paravirtual device, Unspecified Version)', 'ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)', 'ANGLE (Intel, ANGLE Metal Renderer: Intel(R) Iris(TM) Plus Graphics, Unspecified Version)', 'Apple GPU']) assert.ok(noPackedCubes(c), c)
  for (const c of ['ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)', 'Adreno (TM) 740', 'Mali-G715', 'AMD Radeon RX 6600']) assert.ok(!noPackedCubes(c), c)
})
test('only a cube in a packed form is unpacked', () => {
  const face = () => ({ mipmaps: [{ data: new Uint8Array(16), width: 4, height: 4 }], width: 4, height: 4 }), six = () => Array.from({ length: 6 }, face), cube = (f: number) => new THREE.CompressedCubeTexture(six() as never, f as never, THREE.HalfFloatType)
  assert.ok(packedCube(cube(THREE.RGB_BPTC_UNSIGNED_Format))); assert.ok(packedCube(cube(THREE.RGBA_ASTC_4x4_Format))); assert.ok(!packedCube(cube(THREE.RGBAFormat))); assert.ok(!packedCube(new THREE.CompressedTexture([], 4, 4, THREE.RGBA_BPTC_Format))); assert.ok(!packedCube(new THREE.CubeTexture()))
})

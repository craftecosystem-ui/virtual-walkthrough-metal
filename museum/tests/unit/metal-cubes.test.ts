import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { cubesByBuffer, giveByBuffer } from '../../src/metal/engine/cubes'

test('on every Mac, iPhone and iPad a packed cube goes through a buffer, elsewhere never', () => {
  for (const c of ['ANGLE (Apple, ANGLE Metal Renderer: Apple Paravirtual device, Unspecified Version)', 'ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)', 'ANGLE (Intel, ANGLE Metal Renderer: Intel(R) Iris(TM) Plus Graphics, Unspecified Version)', 'Apple GPU']) assert.ok(cubesByBuffer(c), c)
  for (const c of ['ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)', 'Adreno (TM) 740', 'Mali-G715', 'AMD Radeon RX 6600']) assert.ok(!cubesByBuffer(c), c)
})
test('only the faces of a cube take that way, whole, and nothing stays bound or behind', () => {
  const said: unknown[][] = []; let bound: unknown = null, made = 0, gone = 0
  const gl = { TEXTURE_CUBE_MAP_POSITIVE_X: 34069, PIXEL_UNPACK_BUFFER: 35052, STREAM_DRAW: 1, createBuffer: () => ++made, deleteBuffer: () => { gone++ }, bindBuffer: (_: number, b: unknown) => { bound = b }, bufferData: (_: number, d: Uint8Array) => { said.push(['data', d.byteLength]) }, compressedTexSubImage2D: (...a: unknown[]) => { said.push([bound, ...a]) } }
  giveByBuffer(gl as never); const d = new Uint16Array(8), g = gl as unknown as { compressedTexSubImage2D: (...a: unknown[]) => void }
  g.compressedTexSubImage2D(3553, 0, 0, 0, 4, 4, 9, d); g.compressedTexSubImage2D(34074, 1, 0, 0, 4, 4, 9, d); g.compressedTexSubImage2D(34075, 1, 0, 0, 4, 4, 9, d)
  assert.deepEqual(said, [[null, 3553, 0, 0, 0, 4, 4, 9, d], ['data', 16], [1, 34074, 1, 0, 0, 4, 4, 9, 16, 0], [null, 34075, 1, 0, 0, 4, 4, 9, d]]); assert.equal(bound, null); assert.equal(made, 1); assert.equal(gone, 1)
})
test('a room that is made ready between two pictures shows the mirror pictures that are here now, not those let go since the last one', () => {
  const l = fs.readFileSync('src/metal/engine/house.ts', 'utf8').split('this.e.drawOnce(m)').slice(0, -1); assert.equal(l.length, 2); for (const before of l) assert.ok(before.endsWith('{ this.lend(); '))
})

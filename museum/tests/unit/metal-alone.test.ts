import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { Document, NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import { trianglesOf, unpublished } from '../../scripts/deploy/gather.mjs'
import { lightGrain } from '../../scripts/pieces/grain.mjs'
import { lightOf } from '../../scripts/pieces/light.mjs'
import { stepOf } from '../../src/metal/engine/step'
import { bareWorks } from '../engine/bare'
import { notChecked, ownFile } from '../engine/own'

const src = (f: string) => fs.readFileSync(f, 'utf8'), dims = JSON.parse(src('src/metal/content/dims.json')) as Record<string, { w: number; h: number; d: number; fine: number[]; alone?: boolean }>
test('a work that came without a file for far away is told the grain of the one that is made for it', () => {
  assert.ok(Object.values(dims).some((d) => d.alone)); for (const [id, d] of Object.entries(dims)) if (d.alone) { assert.equal(d.fine[0], lightGrain(d.w, d.h, d.d), id); assert.ok(d.fine[0] > d.fine[1], id) }
  const coin = dims.eac9af23.fine, at = (metres: number) => (metres * 2000 * Math.tan(Math.PI / 6)) / 1080; assert.equal(stepOf(coin, at(3), true), 'far'); assert.notEqual(stepOf(coin, at(0.2), true), 'far'); assert.notEqual(stepOf(coin.map((v) => v * 10), at(2), true), 'far', 'its enlargement is still fine from two metres')
  assert.doesNotMatch(src('src/metal/engine/works.ts'), /alone/)
})
test('the light shape is a small part of the fine one and keeps its form', async () => {
  // a disc with a rough edge, as large as a coin, in millimetres of relief
  const n = 200, at: number[] = [], uv: number[] = [], all: number[] = []; for (let i = 0; i <= n; i++) for (let k = 0; k <= n; k++) { const x = i / n - 0.5, z = k / n - 0.5; at.push(x * 0.02, 0.0004 * Math.cos(x * 9) * Math.cos(z * 7), z * 0.02); uv.push(i / n, k / n); if (i < n && k < n) { const a = i * (n + 1) + k; all.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1) } }
  const doc = new Document(), b = doc.createBuffer(), acc = (t: 'VEC3' | 'VEC2' | 'SCALAR', v: Float32Array | Uint32Array) => doc.createAccessor().setType(t).setArray(v as Float32Array<ArrayBuffer>).setBuffer(b)
  doc.createScene().addChild(doc.createNode().setMesh(doc.createMesh().addPrimitive(doc.createPrimitive().setAttribute('POSITION', acc('VEC3', new Float32Array(at))).setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(uv))).setIndices(acc('SCALAR', new Uint32Array(all))))))
  const fine = await new NodeIO().writeBinary(doc), light = await lightOf(fine); assert.equal(trianglesOf(Buffer.from(fine)), 80000); assert.ok(trianglesOf(light) < 5000 && trianglesOf(light) > 4, String(trianglesOf(light))); assert.ok(light.length < fine.length / 20)
  await MeshoptDecoder.ready; const back = await new NodeIO().registerExtensions([EXTMeshoptCompression, ...(await import('@gltf-transform/extensions')).KHRONOS_EXTENSIONS]).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).readBinary(light), { getBounds } = await import('@gltf-transform/core'), { min, max } = getBounds(back.getRoot().listScenes()[0]); for (const k of [0, 2]) assert.ok(Math.abs(max[k] - min[k] - 0.02) < 0.0002, `${min} ${max}`)
})
/** A work whose stand the packing left bare has no file that may be served, and nobody asks for one. What comes from the laptop is asked for when a release is sent. */
test('every file the engine will ask for is there', { skip: !fs.existsSync('public/pieces') }, () => {
  const bare = bareWorks(), laptop = new Set(unpublished().map((w) => w.id)); for (const id of Object.keys(dims)) if (!bare.has(id) && !laptop.has(id)) for (const s of ['', '.far', '.full']) assert.ok(fs.existsSync(`public/pieces/${id}${s}.glb`), id + s)
})
test('the same for the works shown by permission', { skip: notChecked }, () => { for (const w of unpublished()) for (const s of ['', '.far', '.full']) assert.ok(ownFile(w.id, `${w.id}${s}.glb`), w.id + s) })

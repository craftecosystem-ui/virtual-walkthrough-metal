import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { WORK_FS, ownOf, workMaterial } from '../../src/metal/engine/metal'

const file = (pbr: object) => {
  const places = Buffer.from(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]).buffer)
  const j = Buffer.from(JSON.stringify({ asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }], meshes: [{ primitives: [{ attributes: { POSITION: 0 }, material: 0 }] }], materials: [{ pbrMetallicRoughness: pbr }], accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] }], bufferViews: [{ buffer: 0, byteLength: places.length }], buffers: [{ byteLength: places.length }] })), text = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 32)]), u = (...n: number[]) => Buffer.from(new Uint32Array(n).buffer)
  return new Uint8Array(Buffer.concat([u(0x46546c67, 2, 28 + text.length + places.length, text.length, 0x4e4f534a), text, u(places.length, 0x004e4942), places])).buffer
}
const own = async (pbr: object) => { const { scene } = await new GLTFLoader().parseAsync(file(pbr), ''); let m: THREE.MeshStandardMaterial | undefined; scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial }); return ownOf(m!) }
const near = (a: number[], b: number[]) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-5, `${a} is not ${b}`))

test('the numbers in the file of a work reach the shader', async () => {
  const a = await own({ roughnessFactor: 0.725, metallicFactor: 0 }), b = await own({ roughnessFactor: 0.412, metallicFactor: 0.957, baseColorFactor: [0.2, 0.1, 0.05, 1] }), c = await own({})
  near(a.grain.toArray(), [0.725, 0]); near(b.grain.toArray(), [0.412, 0.957]); near(b.dye.toArray(), [0.2, 0.1, 0.05]); near(c.grain.toArray(), [1, 1]); near(c.dye.toArray(), [1, 1, 1])
  const u = workMaterial({}, { map: null, nrm: null, mr: null, up: true, own: b }).uniforms; near(u.uGrain.value.toArray(), [0.412, 0.957]); near(u.uDye.value.toArray(), [0.2, 0.1, 0.05])
})
test('they multiply a picture and stand alone without one, and a surface that is told nothing keeps its old grey', () => {
  assert.ok(WORK_FS.includes('texture(uMR,vUv).rgb:vec3(1.)')); assert.ok(WORK_FS.includes('m.gb*=uGrain;')); assert.ok(WORK_FS.includes('base*=uDye;'))
  const t = new THREE.Texture(), plain = { nrm: null, up: true }; near(workMaterial({}, { ...plain, map: null, mr: null }).uniforms.uGrain.value.toArray(), [0.5, 1]); near(workMaterial({}, { ...plain, map: t, mr: t }).uniforms.uGrain.value.toArray(), [1, 1]); near(workMaterial({}, { ...plain, map: t, mr: t }).uniforms.uDye.value.toArray(), [1, 1, 1])
})
test('a work hands its numbers on', () => { assert.ok(readFileSync('src/metal/engine/works.ts', 'utf8').includes('own: ownOf(std)')) })
test('a work whose file says nothing of metal is told it here', () => { near(ownOf(new THREE.MeshStandardMaterial({ metalness: 0, roughness: 1 }), [0.38, 1]).grain.toArray(), [0.38, 1]); assert.ok(readFileSync('src/metal/engine/works.ts', 'utf8').includes('ownOf(std, METAL[plainId(q.piece.id)])')) })

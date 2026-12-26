import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { shineOf } from '../../src/metal/engine/metal'
import { dress } from '../../src/metal/engine/rest'

const file = (specular?: object) => {
  const places = Buffer.from(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]).buffer)
  const j = Buffer.from(JSON.stringify({ asset: { version: '2.0' }, extensionsUsed: specular ? ['KHR_materials_specular'] : [], scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }], meshes: [{ primitives: [{ attributes: { POSITION: 0 }, material: 0 }] }], materials: [{ pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.6 }, ...(specular && { extensions: { KHR_materials_specular: specular } }) }], accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] }], bufferViews: [{ buffer: 0, byteLength: 36 }], buffers: [{ byteLength: 36 }] })), text = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 32)]), u = (...v: number[]) => { const b = Buffer.alloc(4 * v.length); v.forEach((x, i) => b.writeUInt32LE(x, 4 * i)); return b }
  return new Uint8Array(Buffer.concat([u(0x46546c67, 2, 28 + text.length + places.length, text.length, 0x4e4f534a), text, u(places.length, 0x004e4942), places])).buffer
}
const load = async (specular?: object) => { const { scene } = await new GLTFLoader().parseAsync(file(specular), ''); return scene }
const meshIn = (o: THREE.Object3D) => { let m: THREE.Mesh | undefined; o.traverse((n) => { if ((n as THREE.Mesh).isMesh && n.name !== 'shade') m ??= n as THREE.Mesh }); return m! }
const near = (a: number[], b: number[]) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-5, `${a} is not ${b}`))

test('the specular factor in the file of a work reaches the shader, and nought is a factor too', async () => {
  for (const k of [0.175, 0.697, 0.239, 0]) near(shineOf(meshIn(await load({ specularFactor: k })).material as THREE.Material).toArray(), [0.04 * k, 0.04 * k, 0.04 * k, k])
  near(shineOf(meshIn(await load({ specularFactor: 0.5, specularColorFactor: [1, 0.5, 0.25] })).material as THREE.Material).toArray(), [0.02, 0.01, 0.005, 0.5]); near(shineOf(meshIn(await load()).material as THREE.Material).toArray(), [0.04, 0.04, 0.04, 1])
})
test('the support of a work keeps it as well', async () => {
  const out = dress(await load({ specularFactor: 0.175 }), new THREE.Group(), {}); near(((meshIn(out).material as THREE.RawShaderMaterial).uniforms.uShine.value as THREE.Vector4).toArray(), [0.007, 0.007, 0.007, 0.175])
})
test('every place that draws a work or its support hands the shine on', () => {
  for (const f of ['works', 'rest']) { const t = readFileSync(`src/metal/engine/${f}.ts`, 'utf8'); assert.ok(t.includes('shine: shineOf(std)'), f) }
})

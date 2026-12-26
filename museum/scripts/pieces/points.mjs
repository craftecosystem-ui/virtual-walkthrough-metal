import fs from 'node:fs'
import path from 'node:path'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import * as THREE from 'three'
import { turned } from '../../src/metal/world/cases.ts'
import { outermost } from '../../src/metal/world/points.ts'

// node scripts/pieces/points.mjs            measures the works that are seated by their points or shown enlarged, from their full files
const root = path.join(import.meta.dirname, '../..'), read = (f) => JSON.parse(fs.readFileSync(path.join(root, 'src/metal', f), 'utf8')), pieces = read('world/collection.json'), { enlarged } = read('world/beside.json'), dims = read('content/dims.json')
await MeshoptDecoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }), out = {}
for (const e of enlarged) if (!pieces.some((p) => p.id === e.of)) throw new Error(`enlarged: ${e.of} is not in the collection`)
for (const p of pieces) {
  const big = enlarged.filter((e) => e.of === p.id); if (!p.own?.points && !big.length) continue; if (!dims[p.id]) throw new Error(`${p.id} has no size`)
  const doc = await io.read(path.join(root, 'public', `${p.model}.full.glb`)), all = [], v = new THREE.Vector3(), m = new THREE.Matrix4(), e = []
  for (const node of doc.getRoot().listNodes()) { const mesh = node.getMesh(); if (!mesh) continue; m.fromArray(node.getWorldMatrix()); for (const q of mesh.listPrimitives()) { const a = q.getAttribute('POSITION'); for (let i = 0; i < a.getCount(); i++) { v.fromArray(a.getElement(i, e)).applyMatrix4(m); all.push(v.x, v.y, v.z) } } }
  const turns = [p.own?.turn, ...big.map((b) => b.turn)].filter(Boolean).map((t) => turned(t)), lean = big.map((b) => { const t = turned(b.turn), a = (b.tilt * Math.PI) / 180; return [0, 1, 2].map((k) => t[1][k] * Math.sin(a) + t[2][k] * Math.cos(a)) })
  out[p.id] = outermost(all, [...turns.flat(), ...lean]).map((q) => q.map((n) => +n.toFixed(5))); console.log(`${p.id}: ${out[p.id].length} of ${all.length / 3} points`)
}
for (const [k, d] of Object.entries(dims)) { delete d.points; if (out[k]) d.points = out[k] }
fs.writeFileSync(path.join(root, 'src/metal/content/dims.json'), `{\n${Object.entries(dims).map(([k, d]) => `${JSON.stringify(k)}: ${JSON.stringify(d)}`).join(',\n')}\n}\n`)
console.log(`${Object.keys(out).length} works measured`)

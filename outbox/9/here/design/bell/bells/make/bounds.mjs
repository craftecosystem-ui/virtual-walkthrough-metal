import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
const [, , from, tools, ...ids] = process.argv
const need = createRequire(path.join(tools, 'x.js'))
const { NodeIO } = need('@gltf-transform/core'), { ALL_EXTENSIONS } = need('@gltf-transform/extensions'), { MeshoptDecoder } = need('meshoptimizer')
await MeshoptDecoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
for (const id of ids) for (const step of ['.far', '', '.full']) {
  const f = path.join(from, `${id}${step}.glb`)
  if (!fs.existsSync(f)) { console.log(id, step || '.near', 'no file'); continue }
  const doc = await io.read(f), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], e = []
  let under = 0, all = 0
  for (const n of doc.getRoot().listNodes()) {
    if (!n.getMesh()) continue
    const M = n.getWorldMatrix()
    for (const p of n.getMesh().listPrimitives()) {
      const a = p.getAttribute('POSITION')
      for (let i = 0; i < a.getCount(); i++) { a.getElement(i, e); all++; for (let k = 0; k < 3; k++) { const v = M[k] * e[0] + M[4 + k] * e[1] + M[8 + k] * e[2] + M[12 + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; if (k === 1 && v < -0.0005) under++ } }
    }
  }
  console.log(id, (step || '.near').padEnd(5), 'y', lo[1].toFixed(4), 'to', hi[1].toFixed(4), 'height', (hi[1] - lo[1]).toFixed(4), 'points under 0:', under, 'of', all)
}

import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
const need = createRequire(path.join(process.argv[2], 'x.js'))
const { NodeIO } = need('@gltf-transform/core'), { ALL_EXTENSIONS } = need('@gltf-transform/extensions'), { MeshoptDecoder } = need('meshoptimizer'), { dequantize } = need('@gltf-transform/functions'), sharp = need('sharp')
await MeshoptDecoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
const [, , , from, to, ...ids] = process.argv
for (const id of ids) {
  const full = path.join(from, `${id}.full.glb`), doc = await io.read(fs.existsSync(full) ? full : path.join(from, `${id}.glb`)), out = path.join(to, id)
  fs.mkdirSync(out, { recursive: true })
  await doc.transform(dequantize())
  const parts = [], pics = new Map()
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh()
    if (!mesh) continue
    const M = node.getWorldMatrix()
    for (const p of mesh.listPrimitives()) {
      const P = p.getAttribute('POSITION').getArray(), N = p.getAttribute('NORMAL')?.getArray(), T = p.getAttribute('TEXCOORD_0')?.getArray(), I = p.getIndices()?.getArray(), m = p.getMaterial(), k = parts.length
      const n = P.length / 3, Q = new Float32Array(P.length), R = new Float32Array(P.length)
      for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) { Q[i * 3 + a] = M[a] * P[i * 3] + M[4 + a] * P[i * 3 + 1] + M[8 + a] * P[i * 3 + 2] + M[12 + a]; R[i * 3 + a] = N ? M[a] * N[i * 3] + M[4 + a] * N[i * 3 + 1] + M[8 + a] * N[i * 3 + 2] : 0 }
      fs.writeFileSync(path.join(out, `${k}.P`), Buffer.from(Q.buffer)); fs.writeFileSync(path.join(out, `${k}.N`), Buffer.from(R.buffer))
      fs.writeFileSync(path.join(out, `${k}.T`), Buffer.from(new Float32Array(T ?? new Float32Array(n * 2)).buffer)); fs.writeFileSync(path.join(out, `${k}.I`), Buffer.from(new Uint32Array(I ?? [...Array(n).keys()]).buffer))
      const pic = async (t, name) => { if (!t) return null; if (!pics.has(t)) { const f = `${pics.size}-${name}.png`; await sharp(Buffer.from(t.getImage())).removeAlpha().png({ compressionLevel: 1 }).toFile(path.join(out, f)); pics.set(t, f) } return pics.get(t) }
      parts.push({ name: m?.getName(), colour: await pic(m?.getBaseColorTexture(), 'colour'), skin: await pic(m?.getMetallicRoughnessTexture(), 'skin'), relief: await pic(m?.getNormalTexture(), 'relief'), base: m?.getBaseColorFactor(), metal: m?.getMetallicFactor(), rough: m?.getRoughnessFactor(), alpha: m?.getAlphaMode(), green: m?.getExtras()?.green ?? null, triangles: (I?.length ?? n) / 3 })
    }
  }
  fs.writeFileSync(path.join(out, 'info.json'), JSON.stringify(parts))
  console.log(id, parts.length, parts.map((q) => [q.name, q.triangles, q.colour, q.skin, q.relief, q.alpha, q.green].join(' ')).join(' | '))
}

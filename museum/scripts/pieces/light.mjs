/**
 * A light shape for a work that has only one file: coins and other small works, drawn with 100,000 triangles from any distance. The archives stay as they are; this shape is made anew from the file that was proven, whenever the works are gathered.
 *   node scripts/pieces/light.mjs <work.glb> <work.far.glb>
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Logger, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { compactPrimitive, dedup, dequantize, meshopt, prune, simplify, textureCompress, weld } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import sharp from 'sharp'

/** How far a point may be moved, as a share of the longest side, and how many points its pictures have a side. */
export const MOVED = 0.004, POINTS = 256

/** The grain of this shape in millimetres, for the table of measures: `w`, `h` and `d` are the sides of the work in metres. The engine shows it only where that is less than half a point of the screen. */
export const lightGrain = (w, h, d) => +Math.max(2000 * MOVED * Math.max(w, h, d), Math.sqrt((2.6 * (w * h + w * d + h * d) * 1e6) / (POINTS * POINTS * 0.6))).toFixed(2)

/** Where the seams of its pictures hold the shape back, points may also join across them: seen from as far as this shape is meant for, a seam that is a little off does not show. */
const across = (moved) => (doc) => {
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
    const at = p.getAttribute('POSITION'), all = p.getIndices(); if (!at || !all) continue
    const [left] = MeshoptSimplifier.simplify(new Uint32Array(all.getArray()), new Float32Array(at.getArray()), 3, 0, moved, ['Permissive', 'Prune']); all.setArray(left)
  }
}

export async function lightOf(from, { moved = MOVED, points = POINTS, most = 5000 } = {}) {
  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready])
  const io = new NodeIO().setLogger(new Logger(Logger.Verbosity.WARN)).registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder }), read = async () => (await io.readBinary(from)).setLogger(new Logger(Logger.Verbosity.ERROR)); let doc = await read()
  const count = () => doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((n, p) => n + (p.getIndices() ?? p.getAttribute('POSITION')).getCount() / 3, 0)
  await doc.transform(dequantize(), dedup(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 0, error: moved })); if (count() > most) { doc = await read(); await doc.transform(dequantize(), dedup(), weld(), across(moved)) }
  await doc.transform(textureCompress({ encoder: sharp, resize: [points, points] }), compactPrimitives(), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }))
  return Buffer.from(await io.writeBinary(doc))
}
/** Every primitive keeps only the points it still uses. */
const compactPrimitives = () => (doc) => { for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) if (p.getIndices()) compactPrimitive(p) }

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { const fs = await import('node:fs'); fs.writeFileSync(process.argv[3], await lightOf(new Uint8Array(fs.readFileSync(process.argv[2])))) }

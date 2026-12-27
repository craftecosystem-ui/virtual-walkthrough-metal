/**
 * Refuses a file whose numbers cannot be right: a position, a direction or a place in a picture that is not finite or lies beyond 1e4. One such corner is enough
 * to smear a picture across a triangle or to make a shape vanish, and nobody sees it in the figures of the whole.
 *   node scripts/pieces/numbers.mjs <file.glb | folder> …
 */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Logger, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'

export const MOST = 1e4
/** Files with such a number that are shown until their mended ones are here: the name, and the sum of exactly that file. Every other one is refused. */
export const PASS = {
  'cf5710fa.glb': '65ffa0d753cdc8d6d53747e7a4c324976e08909b3e74ba96b7968a2b82c54b3c', // two tiny triangles; its mended file comes with the lighter near files
}
/** What is wrong with a list of numbers, `size` of them to a corner. Null when all of them can be right. */
export function odd(list, size) {
  let corners = 0, first = null, last = -1
  for (let i = 0; i < list.length; i++) if (!(Math.abs(list[i]) <= MOST)) { const c = Math.floor(i / size); first ??= list[i]; if (c !== last) { corners++; last = c } }
  return corners ? { corners, first } : null
}
/** The faults of a file that was read, one line for each list that holds such a number. Whole numbers of 8 and 16 bits cannot be broken in this way. */
export function numbers(doc) {
  const out = [], done = new Set()
  for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) for (const [k, a] of p.listSemantics().map((k) => [k, p.getAttribute(k)])) {
    const list = a?.getArray(); if (!list || done.has(a) || !(list instanceof Float32Array)) continue; done.add(a); const f = odd(list, a.getElementSize()); if (f) out.push(`${mesh.getName() || 'a shape'} ${k}: ${f.corners} of ${a.getCount()} corners cannot be right, the first holds ${f.first}`)
  }
  for (const n of doc.getRoot().listNodes()) if (odd(n.getMatrix(), 16)) out.push(`${n.getName() || 'a node'}: its place cannot be right`)
  return out
}
let io
export async function numbersIn(file) {
  if (!io) { await MeshoptDecoder.ready; io = new NodeIO().setLogger(new Logger(Logger.Verbosity.ERROR)).registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }) }
  return numbers(await io.read(file))
}
/** Every shape in a folder, by its name in it. */
export async function numbersUnder(dir, pass = {}) {
  const out = []; for (const f of fs.readdirSync(dir, { recursive: true }).map(String).filter((f) => f.endsWith('.glb')).sort()) for (const w of Object.hasOwn(pass, path.basename(f)) && createHash('sha256').update(fs.readFileSync(path.join(dir, f))).digest('hex') === pass[path.basename(f)] ? [] : await numbersIn(path.join(dir, f))) out.push(`${f.replaceAll('\\', '/')}: ${w}`); return out
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const l = process.argv.slice(2); if (!l.length) { console.log('node scripts/pieces/numbers.mjs <file.glb | folder> …'); process.exit(1) }
  let n = 0; for (const f of l) for (const w of fs.statSync(f).isDirectory() ? await numbersUnder(f) : (await numbersIn(f)).map((w) => `${path.basename(f)}: ${w}`)) { n++; console.log(`WRONG: ${w}`) }
  if (n) process.exitCode = 1; else console.log('every number can be right')
}

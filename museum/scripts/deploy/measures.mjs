/**
 * The measures of a work follow the file that is shown. A new file whose archive is not proven yet has its measures in measures.json, under the name that the
 * archive bears once it is proven. When that archive is entered in sources.json, `node scripts/deploy/measures.mjs` moves them into the collection, in the same commit.
 * Without it the check fails (tests/unit/metal-switch.test.ts).
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url)), META = path.join(HERE, '../../src/metal'), table = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
const plain = (zip) => zip.replace('-check-open', '')

/** The archives that are entered although their measures still wait. */
export const due = (list, waiting) => list.works.map((a) => plain(a.zip)).filter((z) => Object.hasOwn(waiting, z))

/** Moves the measures of the entered archives, in the order of the list: the last one that brings a work is the one that is shown. A file that `without` leaves out brings nothing. */
export function moved(list, waiting, dims, pieces) {
  const rest = { ...waiting }, done = [], d = { ...dims }, p = [...pieces]
  for (const a of list.works) {
    const z = plain(a.zip); if (!Object.hasOwn(rest, z)) continue
    for (const [id, m] of Object.entries(rest[z])) {
      const k = p.findIndex((q) => q.id === id); if (k < 0 || Object.hasOwn(a.without ?? {}, `${id}.glb`)) continue
      d[id] = { ...d[id], ...m }; if (p[k].height !== m.h) p[k] = { ...p[k], height: m.h, real: m.h }; done.push(id)
    }
    delete rest[z]
  }
  return { waiting: rest, dims: d, pieces: p, done }
}

const lines = (o) => `{\n${Object.entries(o).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n}\n`
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const at = { list: path.join(HERE, 'sources.json'), waiting: path.join(HERE, 'measures.json'), dims: path.join(META, 'content/dims.json'), pieces: path.join(META, 'world/collection.json') }, r = moved(table(at.list), table(at.waiting), table(at.dims), table(at.pieces))
  if (r.done.length) {
    fs.writeFileSync(at.dims, lines(r.dims)); fs.writeFileSync(at.pieces, `[\n${r.pieces.map((p) => JSON.stringify(p)).join(',\n')}\n]\n`)
    fs.writeFileSync(at.waiting, Object.keys(r.waiting).length ? `{\n${Object.entries(r.waiting).map(([z, l]) => `${JSON.stringify(z)}: {\n${Object.entries(l).map(([k, v]) => ` ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n}`).join(',\n')}\n}\n` : '{}\n')
  }
  console.log(r.done.length ? `${r.done.length} works have the measures of their new files: ${r.done.join(' ')}` : 'no entered archive has measures that wait'); const seated = r.done.filter((id) => r.dims[id].points); if (seated.length) console.log(`seated by their points, so run scripts/pieces/points.mjs too: ${seated.join(' ')}`)
}

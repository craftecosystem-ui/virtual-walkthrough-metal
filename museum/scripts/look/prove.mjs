/**
 * Enters works whose picture somebody has looked at into scripts/deploy/proven.json, with the archive, the sums of its files and the run that drew them, and their measures into dims.json.
 *   node scripts/look/prove.mjs <told.json of the run> <number of the run> <work> [<work> ...]
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { unproven } from '../deploy/gather.mjs'
import { lightGrain } from '../pieces/grain.mjs'

const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
/** The lists with the works `ids` of a run entered; one that was entered before gives way. The grain of a file that stayed the same is kept: a run may be older than its measurement. */
export function entered({ proven, dims, pieces }, told, run, ids, points = {}) {
  const d = { ...dims }, p = [...pieces], own = ids.map((id) => {
    const w = told.find((q) => q.id === id), k = p.findIndex((q) => q.id === id); if (!w) throw new Error(`${id} was not drawn in this run`); if (k < 0) throw new Error(`the collection does not name ${id}`)
    const was = { ...d[id] }, seated = was.points && was.bytes !== w.dims.bytes; if (seated && !points[id]) throw new Error(`${id} is seated by its points, and they were measured on another file: give the new ones ({ "${id}": [...] }) in the file that POINTS names`); if (seated) was.points = points[id]; d[id] = { ...(was.bytes === w.dims.bytes ? d[id] : was), ...w.dims, ...(was.bytes === w.dims.bytes && was.fine && { fine: was.fine }) }; if (d[id].alone) d[id].fine = [lightGrain(d[id].w, d[id].h, d[id].d), ...d[id].fine.slice(1)]; if (p[k].height !== w.dims.h) p[k] = { ...p[k], height: w.dims.h, real: w.dims.h }
    return { id, stand: w.stand, from: w.from, zip: w.zip, sha256: w.sha256, files: w.files, run, looked: true }
  })
  return { proven: [...proven.filter((q) => !ids.includes(q.id)), ...own].sort((a, b) => (a.stand < b.stand ? -1 : a.stand > b.stand ? 1 : a.id < b.id ? -1 : 1)), dims: d, pieces: p }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [file, run, ...ids] = process.argv.slice(2); if (!ids.length) throw new Error('prove.mjs <told.json> <run> <work> ...')
  const at = { proven: 'scripts/deploy/proven.json', dims: 'src/metal/content/dims.json', pieces: 'src/metal/world/collection.json' }, now = entered({ proven: read(at.proven), dims: read(at.dims), pieces: read(at.pieces) }, read(file), Number(run), ids, process.env.POINTS ? read(process.env.POINTS) : {}), no = unproven(now.proven, now.pieces, read('scripts/pieces/refused.json')); if (no.length) throw new Error(no.join('\n'))
  const row = (l) => `[\n${l.map((q) => JSON.stringify(q)).join(',\n')}\n]\n`; fs.writeFileSync(at.proven, row(now.proven)); fs.writeFileSync(at.pieces, row(now.pieces)); fs.writeFileSync(at.dims, `{\n${Object.entries(now.dims).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n}\n`)
  console.log(`${ids.length} works entered, ${now.proven.length} are proven`)
}

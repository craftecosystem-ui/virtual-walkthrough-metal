/**
 * The first table of docs/ROOMS.md: which archive of each room the next packing takes, with its sum and its date, and how many works stand in the room.
 *   node scripts/deploy/table.mjs         says what in the document differs from sources.json
 *   node scripts/deploy/table.mjs kept    stops when a room of public/rooms/index.json was packed from another archive than the list names now (before a release)
 *   node scripts/deploy/table.mjs write   writes the table anew; the dates come from the release (public, no key)
 * tests/unit/rooms-table.test.ts holds document and list together.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { archives, list } from './gather.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url)), WORLD = path.join(HERE, '../../src/metal/world'), read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
export const DOC = path.join(HERE, '../../../docs/ROOMS.md')
const START = '<!-- table of the packing: scripts/deploy/table.mjs -->', END = '<!-- end of the table -->'

/** One line for each room of the list: its archives with their sums, the works that have a place in it, and the places without one. */
export function rows(l = list(), plan = read(path.join(WORLD, 'drawn.json')).stands, works = read(path.join(WORLD, 'collection.json'))) {
  const all = archives(l), roomOf = (r) => r.split('-')[0]
  return Object.keys(l.rooms).sort().map((id) => {
    const own = l.rooms[id], main = all.find((a) => a.sha256 === own.zip), later = own.panoramas ? all.find((a) => a.sha256 === own.panoramas) : null, stands = plan.filter((s) => roomOf(s.room) === id), slots = new Set(stands.map((s) => s.id))
    return { id, zip: main.zip, sum: own.zip.slice(0, 12), ...(later && { panoramas: later.zip, panoramasSum: own.panoramas.slice(0, 12) }), works: works.filter((w) => slots.has(w.slot)).length, /* machines have names without a number and are no places for works */ empty: stands.filter((s) => /-/.test(s.id) && !works.some((w) => w.slot === s.id)).map((s) => s.id) }
  })
}
const cells = (r, date) => [r.id, `\`${r.zip}\``, `\`${r.sum}\``, date(r.zip), r.works || '', r.empty.map((e) => `\`${e}\``).join(', ')]
const second = (r, date) => [`${r.id}, newer panoramas`, `\`${r.panoramas}\``, `\`${r.panoramasSum}\``, date(r.panoramas), '', '']
export const table = (l, date) => ['| Room | Archive in `metal-baked` | Sum (first 12 signs) | Uploaded (UTC) | Works entered | Places without a work |', '|---|---|---|---|---|---|', ...l.flatMap((r) => [cells(r, date), ...(r.panoramas ? [second(r, date)] : [])]).map((c) => `| ${c.join(' | ')} |`)].join('\n')
/** The dates that a document tells, by archive. */
export const dates = (text) => new Map([...text.matchAll(/^\| [^|]+ \| `([^`]+\.zip)` \| `[0-9a-f]{12}` \| ([^|]*?) \|/gm)].map((m) => [m[1], m[2]]))
export const between = (text) => { const a = text.indexOf(START), b = text.indexOf(END); if (a < 0 || b < a) throw new Error('docs/ROOMS.md has lost the marks round its table'); return [text.slice(0, a + START.length + 1), text.slice(a + START.length + 1, b).trimEnd(), text.slice(b)] }

/** The rooms of a packed index that were not packed from the archive the list names now, and those of the list that it lacks. */
export const older = (index, l = list()) => Object.entries(l.rooms).filter(([id, r]) => index.rooms[id]?.archive !== r.zip.slice(0, 12)).map(([id]) => id)

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === 'kept') { const l = older(read(path.join(HERE, '../../public/rooms/index.json'))); if (l.length) { console.error(`packed from an older archive, or not packed: ${l.join(', ')}`); process.exit(1) } console.log('every room is packed from the archive that the list names'); process.exit(0) }
  const [head, was, tail] = between(fs.readFileSync(DOC, 'utf8'))
  if (process.argv[2] === 'write') {
    const get = async (u) => { const r = await fetch(`https://api.github.com/repos/craftecosystem-ui/virtual-walkthrough-metal/${u}`); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json() }
    const { id } = await get('releases/tags/metal-baked'), at = new Map(); for (let p = 1; ; p++) { const l = await get(`releases/${id}/assets?per_page=100&page=${p}`); for (const a of l) at.set(a.name, a.created_at.slice(0, 16).replace('T', ' ')); if (l.length < 100) break }
    fs.writeFileSync(DOC, `${head}${table(rows(), (zip) => at.get(zip) ?? 'not in the release')}\n${tail}`)
  } else { const known = dates(was), now = table(rows(), (zip) => known.get(zip) ?? 'not told'); if (now === was) console.log('docs/ROOMS.md and the list agree'); else { console.error(now.split('\n').filter((q) => !was.includes(q)).join('\n')); process.exitCode = 1 } }
}

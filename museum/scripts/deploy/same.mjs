/**
 * Which rooms have the same packed files, stands and works in two packings: what was drawn, walked or measured in the first one counts for them in the second one too.
 *   node scripts/deploy/same.mjs <kept of one run> <kept of the other>      each a folder with index.json and works.json
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const under = (a, b, at = '') => (a === b ? [] : a && b && typeof a === 'object' && typeof b === 'object' ? [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => under(a[k], b[k], `${at}/${k}`)) : [at])
/** What differs, room by room: places in the index, and files of works that stand in the room. A room without an entry here is the same. */
export function differ(a, b) {
  const out = {}, own = (x, r) => new Set(Object.values(x.index.rooms[r]?.stands ?? {}).flatMap((s) => [s.work, s.large?.file]).filter(Boolean))
  for (const r of new Set([...Object.keys(a.index.rooms), ...Object.keys(b.index.rooms)])) {
    const ids = new Set([...own(a, r), ...own(b, r)]), files = new Set([...Object.keys(a.works.files), ...Object.keys(b.works.files)].filter((f) => ids.has(f.split('.')[0]) && a.works.files[f] !== b.works.files[f]))
    const l = [...under(a.index.rooms[r], b.index.rooms[r]), ...files]; if (l.length) out[r] = l
  }
  return out
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [a, b] = process.argv.slice(2).map((d) => ({ index: JSON.parse(fs.readFileSync(path.join(d, 'index.json'), 'utf8')), works: JSON.parse(fs.readFileSync(path.join(d, 'works.json'), 'utf8')) }))
  const d = differ(a, b), all = Object.keys(b.index.rooms); for (const [r, l] of Object.entries(d)) console.log(`${r}: ${l.length} (${l.slice(0, 5).join(', ')})`)
  const skins = under(a.index.skins, b.index.skins); if (skins.length) console.log(`shared pictures: ${skins.length} (${skins.slice(0, 5).join(', ')})`)
  console.log(`the same: ${all.filter((r) => !d[r]).join(' ') || 'none'}`)
}

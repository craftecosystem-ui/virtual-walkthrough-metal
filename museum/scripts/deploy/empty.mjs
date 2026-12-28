/**
 * After `rooms.mjs shown`: every stand without a file for its work stays empty, also where a storey is packed in several parts (hold-east, hold-hand, …) or its stands bear another name than
 * the room (making-1 in the Fire). `shown` finds the works of a room by its name and passes those over; the pages would then count works that nobody can see.
 *   node scripts/deploy/empty.mjs [index.json works.json]
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/** Two works that belong together on one stand are shown together or not at all; otherwise a stand stays when one of its works has a file. */
export function emptied(rooms, pieces, files) {
  const told = [], on = new Map(), has = (p) => !!files[`${p.model.replace(/^\/pieces\//, '')}.glb`]; for (const p of pieces) on.set(p.slot, [...(on.get(p.slot) ?? []), p])
  const out = Object.fromEntries(Object.entries(rooms).map(([id, r]) => [id, !r.stands ? r : { ...r, stands: Object.fromEntries(Object.entries(r.stands).map(([k, s]) => { const l = on.get(k) ?? [], none = l.filter((p) => !has(p)); if (s.bare || !none.length || (none.length < l.length && !s.second)) return [k, s]; told.push(`${k} in ${id}: empty, ${none.map((p) => p.id).join(' ')} has no file`); return [k, { ...s, bare: true }] })) }]))
  return { rooms: out, told }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), read = (f) => JSON.parse(fs.readFileSync(f, 'utf8')), at = process.argv[2] ?? path.join(ROOT, 'public/rooms/index.json'), v = read(at), r = emptied(v.rooms, read(path.join(ROOT, 'src/metal/world/collection.json')), read(process.argv[3] ?? path.join(ROOT, 'scripts/deploy/works.json')).files)
  fs.writeFileSync(at, `${JSON.stringify({ ...v, rooms: r.rooms }, null, 1)}\n`); console.log(r.told.join('\n') || 'every work of every stand has its file')
}

import fs from 'node:fs'
import { PIECES } from '../../src/metal/world/collection'

/** The works whose stands the packed list calls bare: they have no file that may be served. */
export function bareWorks(): Set<string> {
  const { rooms } = JSON.parse(fs.readFileSync('public/rooms/index.json', 'utf8')) as { rooms: Record<string, { stands?: Record<string, { bare?: boolean }> }> }, bare = new Set(Object.values(rooms).flatMap((r) => Object.entries(r.stands ?? {}).filter(([, s]) => s.bare).map(([id]) => id)))
  return new Set(PIECES.filter((p) => bare.has(p.slot)).map((p) => p.id))
}

/**
 * Whether the eye of the film comes too near to a wall, a leaf, a rail or a work.
 *   npx tsx scripts/film/way.ts [stops.json]     without a file: the film of the museum (TOUR_STOPS)
 */
import fs from 'node:fs'
import { TOUR_STOPS } from '../../src/metal/content/film'
import { normalizeFilm } from '../../src/metal/content/check'
import { around } from '../../src/metal/world/flown'

const file = process.argv[2], stops = normalizeFilm(file ? JSON.parse(fs.readFileSync(file, 'utf8')) : TOUR_STOPS), near = around(JSON.parse(fs.readFileSync('public/rooms/index.json', 'utf8')))(stops)
for (const n of near) console.log(`${n.t.toFixed(1)} s\t${n.distance.toFixed(2)} m\t${n.p.join(', ')}\t${n.what}`)
console.log(`${stops.length} stops, ${stops[stops.length - 1].t} s, ${near.length} places too near`); process.exitCode = near.length ? 1 : 0

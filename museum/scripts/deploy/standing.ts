/**
 * After the rooms are laid together: does every proven work stand where the collection has it? A stand whose room names another work, or none, stays empty in the museum
 * and nothing else says so. And is anything still rough building: a room of the plan that no packed room covers, or a height of the shaft without its storey? Every storey must be named in `finished` of drawn.json before this starts: the plan leaves out the stands of the others.
 *   node_modules/.bin/tsx scripts/deploy/standing.ts <index.json>
 */
import fs from 'node:fs'
import { bareStands } from '../../src/metal/world/bare'
import { PIECES } from '../../src/metal/world/collection'
import { FLOORS, LAYOUT, SLOTS } from '../../src/metal/world/plan'
import { openHeights, uncovered, type Packed } from './gaps'

type Stands = Record<string, { work?: string; bare?: boolean }>
const { rooms } = JSON.parse(fs.readFileSync(process.argv[2] ?? 'public/rooms/index.json', 'utf8')) as { rooms: Record<string, Packed & { stands?: Stands }> }
// fire's first stand carries a thing of the room itself
const lost = Object.entries(rooms).flatMap(([id, r]) => bareStands(r.stands, r.covers ?? []).filter((s) => !r.stands?.[s]?.bare && !(id === 'fire' && s === 'making-1')).flatMap((s) => PIECES.filter((p) => p.slot === s).map((p) => `${p.id} on ${s}: the packed room ${!r.stands?.[s] ? 'has no such stand' : r.stands[s].work ? `names ${r.stands[s].work} there` : 'names no work there'}`)))
const known = new Set(SLOTS.map((s) => s.id)), nowhere = PIECES.filter((p) => p.slot && !known.has(p.slot)).map((p) => p.slot)
console.log(`${PIECES.length} works, ${SLOTS.length} stands, ${lost.length} works lose theirs`); for (const l of lost) console.log(`::error::${l}`)
if (nowhere.length) console.log(`stands the plan does not have: ${nowhere.length} (${nowhere.slice(0, 8).join(', ')})`)
const rough = uncovered(rooms, LAYOUT.rooms.map((r) => r.id)), open = openHeights(rooms, FLOORS.fire, FLOORS.crown - 0.4)
console.log(`${LAYOUT.rooms.length} rooms of the plan, ${rough.length} without a packed one; the shaft from ${FLOORS.fire} to ${(FLOORS.crown - 0.4).toFixed(2)} m: ${open.length ? 'open' : 'whole'}`)
for (const id of rough) console.log(`::error::${id}: no packed room covers it, a visitor would see rough building`); for (const [a, b] of open) console.log(`::error::the shaft has no storey from ${a.toFixed(2)} to ${b.toFixed(2)} m, a visitor would see rough building`)
if (lost.length || rough.length || open.length) process.exitCode = 1

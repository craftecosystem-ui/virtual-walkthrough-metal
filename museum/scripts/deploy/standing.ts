/**
 * After the rooms are laid together: does every proven work stand where the collection has it? A stand whose room names another work, or none, stays empty in the museum
 * and nothing else says so. And is anything still rough building: a room of the plan that no packed room covers, or a height of the shaft without its storey? Is a packed storey still shut in the plan (`finished` of drawn.json)? The museum is asked as visitors get it.
 * Does every work that a room names have its entry, and every entered work its file? (Two works lie in no release: unpublished.json has their sums, and works.json takes them from there.)
 * And is the number of works that the home page names the number a visitor can see? Asked with the page's own functions, against the files of works.json.
 *   node_modules/.bin/tsx scripts/deploy/standing.ts <index.json> <works.json>
 */
import fs from 'node:fs'
import { counted } from '../../app/number'
import { openRooms, worksIn } from '../../app/landing/rooms'
import { NAMES } from '../../src/metal/world/base'
import { bareStands } from '../../src/metal/world/bare'
import { PIECES } from '../../src/metal/world/collection'
import { THINGS } from '../../src/metal/world/things'
import { FIRST, FLOORS, LAYOUT, PLAN, SLOTS } from '../../src/metal/world/plan'
import { coveredBy, fileless, openHeights, phantoms, uncovered, type Packed } from './gaps'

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
const shut = [...coveredBy(rooms)].filter((id) => PLAN.rooms.some((r) => r.id === id) && !FIRST(id)); console.log(`packed but shut: ${shut.join(', ') || 'none'}`); for (const id of shut) console.log(`::error::${id} is packed, but the plan keeps it shut`)
// what the page counts, and what has a file and a stand
const files = (JSON.parse(fs.readFileSync(process.argv[3] ?? 'scripts/deploy/works.json', 'utf8')) as { files: Record<string, string> }).files, bare = new Set(Object.values(rooms).flatMap((r) => bareStands(r.stands, r.covers ?? [])))
const named = worksIn(PIECES.filter((p) => known.has(p.slot) && !bare.has(p.slot)), openRooms(rooms, new Set(Object.keys(NAMES)))), there = PIECES.filter((p) => files[`${p.model.replace(/^\/pieces\//, '')}.glb`]), has = new Set(there.map((p) => p.id)), inPage = new Set(named.map((p) => p.id))
const over = named.filter((p) => !has.has(p.id)), under = there.filter((p) => !inPage.has(p.id))
const entered = [...PIECES, ...THINGS], ghosts = phantoms(rooms, entered), unmade = fileless(entered, files); console.log(`${ghosts.length} works named by a room and not entered, ${unmade.length} entered and without a file`)
for (const g of ghosts) console.log(`::error::${g.work} on ${g.slot}: the packed ${g.room} names it, but the collection does not have it there, so its shadow would lie under nothing`); for (const p of unmade) console.log(`::error::${p.id} on ${p.slot}: it is entered and has no file`)
const sum = counted(named)
console.log(`the home page names ${sum.works} works and ${sum.nature} natural pieces, ${named.length} on show; ${there.length} have a file; hidden: ${PIECES.filter((p) => !inPage.has(p.id)).map((p) => `${p.id} (${p.slot})`).join(', ') || 'none'}`)
for (const p of over) console.log(`::error::${p.id} on ${p.slot}: the pages count it, but it has no file and nobody can see it`); for (const p of under) console.log(`::error::${p.id} on ${p.slot}: it has a file, but no page counts it`)
if (lost.length || rough.length || open.length || over.length || under.length || shut.length || ghosts.length || unmade.length) process.exitCode = 1

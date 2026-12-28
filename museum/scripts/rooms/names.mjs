import fs from 'node:fs'
import path from 'node:path'
import { capFaults, hullFaults } from '../../src/metal/engine/caps.ts'
import { faultsIn, isCase, isOwn, roomOver } from '../../src/metal/world/cases.ts'

const PICTURES = ['colour', 'rough', 'metal', 'normal', 'hollow', 'glow', 'deep']

/** Where a skin of a room comes from. An entry that tells its colour is the room's own and bears the room's name; an entry without one asks for the shared skin of that name. Neither ever takes the place of the other: a picture in the room's folder counts for a shared skin only if the entry names it, or if the shared one has none. */
export function skinOf(dir, id, name, entry) {
  const shared = path.resolve(dir, '../../skins', name), own = entry.colour !== undefined, file = path.join(shared, 'skin.json'), there = own || fs.existsSync(file)
  const skin = own ? { ...entry } : { ...(there ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}), ...entry }, named = new Set(Object.values(entry)), here = (v) => own || (fs.existsSync(path.join(dir, v)) && (named.has(v) || !fs.existsSync(path.join(shared, v)))), at = (v) => (typeof v === 'string' ? path.join(here(v) ? dir : shared, v) : v)
  const lacks = there ? PICTURES.map((k) => skin[k]).filter((v) => typeof v === 'string' && !fs.existsSync(at(v))) : [`the shared skin "${name}"`]
  return { skin, at, key: own ? `${id}-${name}` : name, lacks }
}

/** The works of the collection that are on show, each with its true size as scanned, or without one where the table of sizes lacks it. */
export const worksOf = (list, sizes) => list.filter((p) => !p.held).map((p) => { const d = sizes[p.id]; return { id: p.id, title: p.title, slot: p.slot, turn: p.turn, own: p.own, size: d && [d.w, d.h, d.d].map((v) => (v * p.height) / d.h), points: d?.points?.map((q) => q.map((v) => (v * p.height) / d.h)) } })

function crowds(room, works, beside) {
  return Object.entries(room.stands ?? {}).flatMap(([k, s]) => {
    const here = works.filter((w) => w.slot === k), say = (t) => `stand "${k}": ${t}`, enlarged = beside.enlarged.filter((e) => e.stand === k), free = roomOver(s, enlarged)
    if (s.open) { const told = [s.work, s.second?.work]; return [...(told.every(Boolean) ? [] : [say('an open stand for two works tells the place of both')]), ...here.filter((w) => !told.includes(w.id)).map((w) => say(`"${w.title}" has no place on this open stand`))] }
    if (!free) return [...(here.length > 1 && !here.every((w) => w.own?.centre) ? [say(`${here.length} works on a stand without a case, and not each tells its own place (centre)`)] : []), ...here.filter((w) => w.own !== undefined && !isOwn(w.own)).map((w) => say(`"${w.title}": its own turn and shift are three numbers each, degrees and metres`))]
    const lacks = here.filter((w) => !w.size); return lacks.length ? lacks.map((w) => say(`the size of "${w.title}" is not known`)) : [...new Set(faultsIn({ ...s, case: free }, here, { enlarged, steps: beside.steps.filter((e) => e.stand === k) }).map((f) => say(f.text)))]
  })
}

/** What the staff pages must know of the cases of a room. */
export const casesOf = (room) => Object.fromEntries(Object.entries(room.stands ?? {}).filter(([, s]) => isCase(s.case)).map(([k, s]) => [k, { case: s.case, ...(s.open && { open: true }), ...(s.pose && { pose: s.pose }), ...(s.shift && { shift: s.shift }) }]))

const same = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= 0.01 * Math.max(Math.abs(b[i]), 0.1))
/** The first and the last of the lamps that a polished floor mirrors as glowing shapes. They must follow one another in the list. */
export function panesIn(beams, { count, size }) {
  const hit = beams.flatMap((b, i) => (same(b.size, size) ? [i] : []))
  if (hit.length !== count || hit[count - 1] - hit[0] !== count - 1) throw new Error(`panes: ${count} lamps of ${size.join(' x ')} m in a row are meant, there are ${hit.length}`)
  return [hit[0], hit[count - 1]]
}
/** The lamps metal may mirror. Left out are those marked `dark` and those the room names in `dark`, by size and, where that is not enough, by power. Each entry says how many it means: with another number the bake has changed and the entry must be looked at again. */
export function mirrored(beams, dark = []) {
  const out = new Set(beams.filter((b) => b.dark === true))
  for (const { count, ...what } of dark) { const hit = beams.filter((b) => Object.entries(what).every(([k, v]) => same(b[k], v))); if (!Object.keys(what).length || hit.length !== count) throw new Error(`dark: ${JSON.stringify(what)} means ${count} lamps and fits ${hit.length}`); for (const b of hit) out.add(b) }
  return beams.filter((b) => !out.has(b))
}

/** The shadow maps of the skins name their lamps by number. When lamps leave the list the numbers move: `place` tells for each old number the new one, -1 for a lamp that is gone. Its layer stays and serves nobody. */
export const renumbered = (skins, place) => Object.fromEntries(Object.entries(skins ?? {}).map(([k, s]) => [k, s.shadow ? { ...s, shadow: { ...s.shadow, beams: s.shadow.beams.map((n) => (n < 0 ? -1 : place[n] ?? -1)) } } : s]))

/** The lamps to leave out of the highlights: those with the word `try` only when that word is asked for. */
export const chosen = (dark = [], tries = []) => dark.filter((d) => !d.try || tries.includes(d.try)).map(({ try: _, ...what }) => what)

/** Why a room must not be packed; empty when all is well. */
export function faultsOf(dir, room, skins = true, works = [], choice = {}, beside = { enlarged: [], steps: [] }) {
  const stray = [...beside.enlarged, ...beside.steps].filter((e) => room.stands?.[e.stand] && !isCase(room.stands[e.stand].case) && !isCase(e.room)).map((e) => `stand "${e.stand}": an enlargement or a step needs a case`), bare = beside.steps.filter((e) => room.stands?.[e.stand] && !room.skins?.[e.skin]).map((e) => `stand "${e.stand}": the room has no skin "${e.skin}" for its step`)
  const cases = Object.entries(room.stands ?? {}).filter(([, s]) => s.case !== undefined && !(Array.isArray(s.case) && s.case.length === 3 && s.case.every((v) => Number.isFinite(v) && v > 0 && v < 3) && s.top >= 0 && s.top < 6)).map(([k]) => `stand "${k}": a case is [width, height, depth] in metres on a stand with a top`)
  const out = Object.entries(room.stands ?? {}).filter(([, s]) => (s.scale ?? 1) !== 1).map(([k, s]) => `stand "${k}": scale ${s.scale} is not known here; give the work its true height in the collection`).concat(cases, crowds(room, works, beside), stray, bare, capFaults(room, choice), hullFaults(room)); if (!skins) return out
  for (const [name, entry] of Object.entries(room.skins ?? {})) { const { lacks } = skinOf(dir, room.id, name, entry); if (lacks.length) out.push(`skin "${name}": ${lacks.join(', ')} missing`) }
  return out
}

/** What a .glb says of itself, without its shapes. */
export const headOf = (b) => JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)))
/** Pieces of a shape file that name no skin of the room, one line for each name. A tool that cuts a finished room can lose them; the museum would then draw the piece plain, and nobody sees it in the figures. */
export function unskinned(file, head, skins = {}) {
  const lost = new Map(); for (const m of head.meshes ?? []) for (const p of m.primitives) { const k = head.materials?.[p.material]?.name ?? ''; if (!Object.hasOwn(skins, k)) lost.set(k, [...(lost.get(k) ?? []), m.name ?? '']) }
  return [...lost].map(([k, l]) => `${file}: ${l.length} of ${head.meshes.length} pieces ${k ? `wear "${k}", which the room does not know` : 'name no skin'}, the first is "${l[0]}"`)
}

/** How much of what the lamps themselves would show in a skin is shown (`"gleam": 0.01` in the bake's skins, or later in scripts/rooms/skins/<room>-<bake>.json), for a room whose drawing keeps its lamps out of its mirrors. It is kept with the room, since a skin may belong to several. Only what is less than the whole is written down. */
export const gleamsOf = (skins = {}) => {
  const told = Object.entries(skins).filter(([, s]) => s.gleam !== undefined), wrong = told.filter(([, s]) => typeof s.gleam !== 'number' || !(s.gleam >= 0 && s.gleam <= 1)); if (wrong.length) throw new Error(`the share of the lamps' shine goes from 0 to 1: ${wrong.map(([k]) => k).join(', ')}`)
  const less = told.filter(([, s]) => s.gleam < 1); return less.length ? Object.fromEntries(less.map(([k, s]) => [k, s.gleam])) : undefined
}

/** Skins of a room that have files for the helpers and none for the loader. A machine without the helpers would show them plain, and a pierced one not at all. */
export const halfPacked = (names, skins) => [...new Set(Object.values(names))].flatMap((k) => { const s = skins[k], lacks = [['colour', 'colour'], ['normal', 'normal'], ['rm', 'orm']].filter(([own, other]) => s?.files?.[own] && !s[other]).map(([, other]) => other); return lacks.length ? [`${k}: ${lacks.join(', ')}`] : [] })

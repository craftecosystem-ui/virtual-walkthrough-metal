/**
 * The rooms of the list (sources.json) as the museum serves them.
 *   npx tsx scripts/deploy/rooms.mjs one <id> <to> [--around=<folder>]   fetches one room, packs it by itself (scripts/rooms/pack.mjs, full quality) and lays it into <to>: rooms/, skins/, part.json
 *   npx tsx scripts/deploy/rooms.mjs share <id> <to> <2/6>       makes one share of the pictures of a room that are not kept yet, and lays only those into <to>
 *   npx tsx scripts/deploy/rooms.mjs join <parts>                 lays the rooms of every folder in <parts> into public/ and writes the index from nothing else, with the table of what a visitor downloads
 *   node scripts/deploy/rooms.mjs works <folder>                  what the works of each room weigh, by their three steps
 * A room is packed against an empty index: in the committed one lie names of an older bake, and a file that is not there would weigh nothing.
 */
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { levels, told, weighed } from './count.mjs'
import { list, room as fetchRoom } from './gather.mjs'
import { renumbered } from '../rooms/names.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), PUBLIC = path.join(ROOT, 'public'), INDEX = path.join(PUBLIC, 'rooms/index.json'), CASES = path.join(ROOT, 'src/metal/content/cases.json'), read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
/** Every address of a file in an entry of the index. */
export function files(v, out = new Set()) { if (typeof v === 'string') { if (/^\/(rooms|skins)\//.test(v)) out.add(v) } else if (v && typeof v === 'object') for (const x of Object.values(v)) files(x, out); return out }
/** What is wrong with the files an entry names: each must be there, and be what its name says (the name carries the beginning of its sha256). */
export const broken = (urls, folder) => [...urls].flatMap((u) => { const m = /^\/(?:rooms\/[a-z]+(?:-[a-z]+){0,2}|skins)\/[\w.-]+\.([0-9a-f]{8})\.(glb|ktx2|skin|bin|part)$/.exec(u), f = path.join(folder, u); return !m ? [`${u}: no name of a file of a room`] : !fs.existsSync(f) ? [`${u} is not there`] : createHash('sha256').update(fs.readFileSync(f)).digest('hex').slice(0, 8) !== m[1] ? [`${u} is not what its name says`] : [] })
/** A stand whose work has no file that may be served stays empty (`bare`), and a room with fewer than half of its works stays closed (`waits`). Two works that belong on one stand are shown together or not at all. */
export function shownOnly(rooms, pieces, files) {
  const told = [], out = Object.fromEntries(Object.entries(rooms).map(([id, r]) => {
    const own = pieces.filter((p) => p.slot.split('-')[0] === id && r.stands?.[p.slot]), has = (p) => !!files[`${p.model.replace(/^\/pieces\//, '')}.glb`]; if (!own.length) return [id, r]
    const stands = Object.fromEntries(Object.entries(r.stands).map(([k, s]) => { const { bare: _, ...q } = s, here = own.filter((p) => p.slot === k), there = here.filter(has); if (!here.length || there.length === here.length) return [k, q]; if (there.length && !q.second) { told.push(`${k}: without ${here.filter((p) => !has(p)).map((p) => p.id).join(' ')}`); return [k, q] } told.push(`${k}: empty, ${here.map((p) => p.id).join(' ')} has no file`); return [k, { ...q, bare: true }] }))
    const n = own.filter((p) => !stands[p.slot].bare).length, few = n * 2 < own.length; told.push(`${id}: ${n} of ${own.length} works${few ? ', fewer than half: it stays closed' : ''}`); return [id, { ...r, stands, ...(few && { waits: true }) }]
  }))
  // the walk of the Lip was the open air's while it had no room of its own; a place that lies in two rooms would count its works twice
  if (out.outside?.covers && out.lip && !out.lip.waits) out.outside = { ...out.outside, covers: out.outside.covers.filter((c) => !out.lip.covers.includes(c)) }
  return { rooms: out, told }
}
/** The parts as one index. Two rooms may share a skin, but then it has to be the same. */
export function joined(parts) {
  const v = { rooms: {}, skins: {} }, wrong = []
  for (const p of parts) { if (v.rooms[p.id]) wrong.push(`${p.id} is there twice`); v.rooms[p.id] = p.room; for (const [k, s] of Object.entries(p.skins)) { if (v.skins[k] && JSON.stringify(v.skins[k]) !== JSON.stringify(s)) wrong.push(`the skin ${k} is another one in ${p.id}`); v.skins[k] = s } }
  for (const k of ['rooms', 'skins']) v[k] = Object.fromEntries(Object.entries(v[k]).sort(([a], [b]) => (a < b ? -1 : 1))); return { index: v, wrong }
}
/** Two rooms often bring the same picture under names of their own. The first name stands for all of them, so that a visitor fetches it once and the card holds it once. `same(a, b)`: whether both files are equal byte for byte. */
export function shared(skins, same) {
  const first = new Map(), to = new Map()
  for (const u of [...files(skins)].filter((u) => u.startsWith('/skins/')).sort()) { const k = u.split('.').slice(-2).join('.'), f = first.get(k); if (!f) first.set(k, u); else if (same(f, u)) to.set(u, f) }
  const change = (v) => (typeof v === 'string' ? to.get(v) ?? v : Array.isArray(v) ? v.map(change) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, change(x)])) : v)
  return { skins: change(skins), to }
}
/** How many metres wide the whole picture of the light is, as the engine reckons it. */
async function lightMetres(file) {
  const { NodeIO } = await import('@gltf-transform/core'), { ALL_EXTENSIONS } = await import('@gltf-transform/extensions'), { MeshoptDecoder } = await import('meshoptimizer'), { Matrix4, Vector3 } = await import('three'); await MeshoptDecoder.ready
  const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(file), v = [0, 1, 2].map(() => new Vector3()), t = [0, 1, 2].map(() => []), e = [], m = new Matrix4(); let area = 0, flat = 0
  for (const n of doc.getRoot().listNodes()) { if (!n.getMesh()) continue; m.fromArray(n.getWorldMatrix()); for (const p of n.getMesh().listPrimitives()) { const a = p.getAttribute('POSITION'), u = p.getAttribute('TEXCOORD_1'), ix = p.getIndices(), count = ix ? ix.getCount() : a.getCount(); if (!u) continue
    for (let i = 0; i < count; i += 3) { for (let k = 0; k < 3; k++) { const j = ix ? ix.getScalar(i + k) : i + k; v[k].fromArray(a.getElement(j, e)).applyMatrix4(m); u.getElement(j, t[k]) } area += v[1].sub(v[0]).cross(v[2].sub(v[0])).length() / 2; flat += Math.abs((t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[2][0] - t[0][0]) * (t[1][1] - t[0][1])) / 2 } } }
  return Math.sqrt(area / Math.max(flat, 1e-6))
}
/** The lamps of a bake, or, in their place, as its maker listed them later (scripts/rooms/beams/<room>-<bake>.json). `gleam: false` lights the room but is never mirrored; `dark` there only says that the lamp itself is not seen. */
const bare = (b) => Object.fromEntries(Object.entries(b).filter(([k]) => !['name', 'dark', 'gleam', 'works'].includes(k)))
export const mirroredOnly = (beams) => beams.filter((b) => b.gleam !== false).map(bare)
/** A lamp that is mirrored lights the works too, all of it, unless `works` is a number from 0 to 1: so much of it reaches them, by its place in the list of the mirrored ones. For a work that a fixed lamp of the bake burns out. The room keeps all of its light. */
export const lessFor = (beams) => { const l = beams.filter((b) => b.gleam !== false).flatMap((b, i) => (typeof b.works === 'number' ? [[i, b.works]] : [])), no = l.find(([, k]) => !(k >= 0 && k <= 1)); if (no) throw new Error(`the share of a lamp for the works is from 0 to 1, not ${no[1]}`); return l.length ? Object.fromEntries(l) : undefined }
/** The lamps with `gleam: false` and `works: true`: no surface of the room mirrors them, but they light the works that stand in it. Undefined where no lamp is marked so. */
export const worksOnly = (beams) => { const l = beams.filter((b) => b.gleam === false && b.works === true).map(bare); return l.length ? l : undefined }
/** `hullFrom` in the list: the height of the floor from which a bake told the heights of its walls. In the engine they are heights of the museum. `hullTo`: how many points of the outline are kept, where the last ones are no wall that the floor could mirror. */
export const raised = (room, from = 0, to = Infinity) => ((from || to < room.hull?.profile?.length) && room.hull?.profile ? { ...room, hull: { ...room.hull, profile: room.hull.profile.slice(0, to).map(([r, y]) => [r, +(y + from).toFixed(3)]) } } : room)
/** The pieces of an outline that rise and, carried down to the floor, lie well inside its edge. The floor beyond them would mirror them as if it stood behind their wall: a torn edge, as in the Round of d16d741. */
export const inward = (profile) => profile.slice(1).flatMap(([r1, y1], i) => { const [r0, y0] = profile[i], [edge, low] = profile[0]; if (y1 <= y0) return []; const down = r0 - ((r1 - r0) / (y1 - y0)) * (y0 - low); return down < 0.9 * edge ? [{ from: i, radius: +down.toFixed(2) }] : [] })
/** The exposure stands in the list, beside the bake it was found for: a new bake needs a new one. */
function exposed(id, file) {
  const room = read(file), mine = list().rooms[id].expose; if (room.expose !== undefined && room.expose !== mine) throw new Error(`${id}: the bake asks for an exposure of ${room.expose} stops, entered is ${mine}`)
  fs.writeFileSync(file, JSON.stringify(raised({ ...room, expose: mine }, list().rooms[id].hullFrom, list().rooms[id].hullTo)))
}
/** A room with the lamps that metal mirrors, out of `all`, and the shadow maps of its skins with their new numbers. `shadows`: shadow.json of the bake, which holds over what the room itself says. `lights`: every lamp that gives light, for the packer alone: their shadows lie in the stored light, mirrored or not. */
export function lampsIn(room, all, shadows = {}) {
  let n = 0; const place = all.map((b) => (b.gleam === false ? -1 : n++))
  const own = worksOnly(all), less = lessFor(all); return { ...room, beams: mirroredOnly(all), ...(own && { forWorks: own }), ...(less && { less }), lights: all, skins: renumbered(Object.fromEntries(Object.entries(room.skins ?? {}).map(([k, s]) => [k, shadows[k] ? { ...s, ...shadows[k] } : s])), place) }
}
/** The lamps that a shadow map of the bake names and that stand elsewhere in the later list: their shadows would lie on another lamp. The numbers are places in the bake's list, so a later list keeps its order. */
export function astray(room, all, shadows = {}) {
  const was = room.beams ?? [], far = (a, b) => !a || !b || Math.hypot(...a.at.map((v, i) => v - b.at[i])) > 0.05
  return Object.entries(room.skins ?? {}).flatMap(([k, s]) => { const l = ((shadows[k]?.shadow ?? s.shadow)?.beams ?? []).filter((n) => n >= 0 && far(was[n], all[n])); return l.length ? [`${k}: ${l.join(', ')}`] : [] })
}
function lit(id, file) {
  const at = path.join(ROOT, 'scripts/rooms/beams', `${id}-${list().rooms[id].bake}.json`), room = read(file), all = fs.existsSync(at) ? read(at) : room.beams; if (!all?.length) return
  const was = room.beams?.length ?? 0, shadows = path.join(path.dirname(file), 'shadow.json'), told = fs.existsSync(shadows) ? read(shadows) : {}, now = lampsIn(room, all, told), lost = was ? astray(room, all, told) : []; if (lost.length) console.log(`LOOK ${id}: shadows whose lamp stands elsewhere in the later list: ${lost.join('; ')}`); fs.writeFileSync(file, JSON.stringify(now)); console.log(`${id}: ${now.beams.length} lamps are mirrored, ${was} in the bake; ${all.length - now.beams.length} only give light${now.forWorks ? `, ${now.forWorks.length} of them to the works too` : ''}`)
}
const head = (f) => { const b = Buffer.alloc(1024), h = fs.openSync(f, 'r'); fs.readSync(h, b, 0, 1024, 0); fs.closeSync(h); return b }

/** The places of the works, where their maker corrected them after the bake (scripts/rooms/stands/<room>-<bake>.json). They stand in place of those of the bake, and name the same stands. */
export function replaced(room, stands) {
  const a = Object.keys(room.stands ?? {}).sort().join(), b = Object.keys(stands).sort().join(); if (a !== b) throw new Error(`the corrected places name other stands than the bake: ${b} instead of ${a}`)
  return { ...room, stands }
}
function corrected(id, file) { const at = path.join(ROOT, 'scripts/rooms/stands', `${id}-${list().rooms[id].bake}.json`); if (fs.existsSync(at)) { fs.writeFileSync(file, JSON.stringify(replaced(read(file), read(at)))); console.log(`${id}: the places of its works are the corrected ones`) } }

/** The works that are entered for a stand of this room which neither the bake nor its corrected places tell: they would not be shown, and nobody would say so. Two rooms may cover one space, as the Outside covers the ring of the Lip: the places are told by the entered one (`rooms`) whose name the space bears. */
export function homeless(room, works, stands, rooms = []) {
  const teller = (at) => rooms.filter((r) => at === r || at.startsWith(`${r}-`)).sort((a, b) => b.length - a.length)[0] ?? room.id, mine = new Set(stands.filter((s) => (room.covers ?? []).includes(s.room) && teller(s.room) === room.id).map((s) => s.id))
  return works.filter((w) => !w.held && mine.has(w.slot) && !room.stands?.[w.slot]).map((w) => `${w.id} on ${w.slot}`)
}
/** Stands whose height ("top", metres over the floor) the museum would pass over without a word: raise() in src/metal/world/plan.ts takes 0 to under 6. */
export const passedOver = (room) => Object.entries(room.stands ?? {}).filter(([, s]) => !(s?.top >= 0 && s.top < 6)).map(([k, s]) => `${k} (${s?.top})`)
function housed(id, file) {
  const flat = passedOver(read(file)); if (flat.length) throw new Error(`${id}: the height of a stand has to be 0 or more and under 6 m, else its place is passed over: ${flat.join(', ')}`)
  const world = path.join(ROOT, 'src/metal/world'), none = homeless(read(file), read(path.join(world, 'collection.json')), read(path.join(world, 'drawn.json')).stands, Object.keys(list().rooms)), at = `${id}-${list().rooms[id].bake}.json`, there = fs.existsSync(path.join(ROOT, 'scripts/rooms/stands', at))
  if (none.length) throw new Error(`${id}: ${none.length} entered works have no place, neither in the bake nor in scripts/rooms/stands/${at}, ${there ? 'which is there' : 'which is NOT there'}: ${none.join(', ')}`)
}

/** What the maker of a bake changed later in its skins (scripts/rooms/skins/<room>-<bake>.json): a brightness or a colour, never a picture. */
export function toned(room, skins) {
  const none = Object.keys(skins).filter((k) => !room.skins?.[k]); if (none.length) throw new Error(`the later tones name skins that the bake has not: ${none.join(', ')}`)
  return { ...room, skins: Object.fromEntries(Object.entries(room.skins).map(([k, s]) => [k, skins[k] ? { ...s, ...skins[k] } : s])) }
}
function tone(id, file) { const at = path.join(ROOT, 'scripts/rooms/skins', `${id}-${list().rooms[id].bake}.json`); if (fs.existsSync(at)) { fs.writeFileSync(file, JSON.stringify(toned(read(file), read(at)))); console.log(`${id}: ${Object.keys(read(at)).length} of its skins have their later tone`) } }

/** Only what the bakes tell, room by room: every fault that the packer would stop at is found in a minute, and all of them at once. */
async function hold(ids) {
  const bad = []
  for (const id of ids) {
    const hold = fs.mkdtempSync(path.join(os.tmpdir(), 'bake-'))
    try { const at = await fetchRoom(id, hold), file = path.join(at, 'room.json'); exposed(id, file); lit(id, file); corrected(id, file); housed(id, file); tone(id, file); if (spawnSync(process.execPath, [...process.execArgv, path.join(ROOT, 'scripts/rooms/pack.mjs'), at, '--told'], { cwd: ROOT, stdio: 'inherit' }).status !== 0) bad.push(id) } catch (e) { console.log(`${id}: ${e.message}`); bad.push(id) } finally { fs.rmSync(hold, { recursive: true, force: true }) }
  }
  console.log(bad.length ? `NOT to be packed: ${bad.join(', ')}` : `${ids.length} rooms may be packed`); if (bad.length) process.exitCode = 1
}

async function share(id, to, which) {
  const hold = fs.mkdtempSync(path.join(os.tmpdir(), 'bake-')), was = fs.readFileSync(INDEX), KEPT = path.join(ROOT, 'node_modules/.cache/skins'), there = () => (fs.existsSync(KEPT) ? fs.readdirSync(KEPT, { withFileTypes: true }).filter((f) => f.isFile()).map((f) => f.name) : []), before = new Set(there())
  try {
    const at = await fetchRoom(id, hold); exposed(id, path.join(at, 'room.json')); fs.writeFileSync(INDEX, '{ "rooms": {}, "skins": {} }\n')
    const r = spawnSync(process.execPath, [...process.execArgv, path.join(ROOT, 'scripts/rooms/pack.mjs'), at, '--skins', `--share=${which}`], { cwd: ROOT, stdio: 'inherit' }); if (r.status !== 0) throw new Error(`the share ${which} of ${id} is not made`)
    const made = there().filter((f) => !before.has(f)); fs.mkdirSync(to, { recursive: true }); for (const f of made) fs.copyFileSync(path.join(KEPT, f), path.join(to, f)); console.log(`${id}, share ${which}: ${made.length} files`)
  } finally { fs.writeFileSync(INDEX, was); fs.rmSync(hold, { recursive: true, force: true }) }
}

async function one(id, to, more) {
  if (fs.existsSync(path.join(to, 'part.json'))) throw new Error(`${to} holds a room already`)
  const hold = fs.mkdtempSync(path.join(os.tmpdir(), 'bake-')), was = fs.readFileSync(INDEX), cases = fs.readFileSync(CASES), old = JSON.parse(was).rooms[id]
  try {
    const at = await fetchRoom(id, hold); exposed(id, path.join(at, 'room.json')); lit(id, path.join(at, 'room.json')); corrected(id, path.join(at, 'room.json')); housed(id, path.join(at, 'room.json')); tone(id, path.join(at, 'room.json'))
    // a room that is open to the sky is packed with what one sees from it
    if (read(path.join(ROOT, 'scripts/rooms/added.json'))[id]?.rim && !more.some((a) => a.startsWith('--around='))) more = [...more, `--around=${await fetchRoom('outside', path.join(hold, 'around'))}`]
    fs.writeFileSync(INDEX, '{ "rooms": {}, "skins": {} }\n')
    const r = spawnSync(process.execPath, [...process.execArgv, path.join(ROOT, 'scripts/rooms/pack.mjs'), at, ...more], { cwd: ROOT, stdio: 'inherit' }); if (r.status !== 0) throw new Error(`${id} is not packed`)
    const now = read(INDEX), room = now.rooms[id]; if (!room) throw new Error(`${id} was held back`); const urls = files(room), skins = {}
    for (const k of new Set(Object.values(room.skins))) { if (!now.skins[k]) throw new Error(`${id}: the skin ${k} is not in the index`); skins[k] = now.skins[k]; files(skins[k], urls) }
    const bad = broken(urls, PUBLIC); if (bad.length) throw new Error(bad.join('\n'))
    const lost = old ? Object.keys(old).filter((k) => old[k] !== undefined && !(k in room)) : []; if (lost.length) console.log(`note: ${id} had ${lost.join(', ')} in the index that is committed, and has not now`)
    if (!fs.readFileSync(CASES).equals(cases)) console.log(`note: ${id} changes src/metal/content/cases.json`)
    for (const u of urls) { const at = path.join(to, u); fs.mkdirSync(path.dirname(at), { recursive: true }); fs.copyFileSync(path.join(PUBLIC, u), at) }
    const size = [...urls].reduce((n, u) => n + fs.statSync(path.join(to, u)).size, 0); fs.writeFileSync(path.join(to, 'part.json'), `${JSON.stringify({ id, bake: list().rooms[id].bake, cases: JSON.parse(fs.readFileSync(CASES, 'utf8'))[id] ?? {}, lightMetres: room.light ? await lightMetres(path.join(PUBLIC, room.glb)) : 1, room, skins }, null, 1)}\n`)
    console.log(`${id}: ${urls.size} files, ${(size / 1e6).toFixed(1)} MB`); report([read(path.join(to, 'part.json'))], to)
  } finally { fs.writeFileSync(INDEX, was); fs.writeFileSync(CASES, cases); fs.rmSync(hold, { recursive: true, force: true }) }
}

const say = (text) => { console.log(`\n${text}`); if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`) }
function report(parts, folder) {
  const at = (u) => path.join(folder, u); say(told(Object.fromEntries(parts.map((p) => [p.id, weighed(p.room, p.skins, { sizeOf: (u) => fs.statSync(at(u)).size, levelsOf: (u) => levels(head(at(u))), lightMetres: p.lightMetres })]))))
}

function join(from) {
  const alone = fs.existsSync(path.join(from, 'part.json')) // GitHub puts a single room into the folder itself, several into one each
  const parts = (alone ? ['.'] : fs.readdirSync(from).sort()).filter((d) => fs.existsSync(path.join(from, d, 'part.json'))).map((d) => ({ ...read(path.join(from, d, 'part.json')), dir: path.join(from, d) })), entered = list().rooms; if (!parts.length) throw new Error(`no room in ${from}`)
  const { index, wrong } = joined(parts); for (const p of parts) { if (entered[p.id]?.bake !== p.bake) wrong.push(`${p.id} was packed from the bake ${p.bake}, entered is ${entered[p.id]?.bake}`); wrong.push(...broken([...files(p.room), ...files(p.skins)], p.dir)) } if (wrong.length) throw new Error(wrong.join('\n'))
  const was = read(INDEX), cases = Object.fromEntries(Object.entries({ ...read(CASES), ...Object.fromEntries(parts.map((p) => [p.id, p.cases])) }).filter(([, v]) => Object.keys(v).length).sort(([a], [b]) => (a < b ? -1 : 1))), said = `${JSON.stringify(cases, null, 1)}\n`
  const where = new Map(parts.flatMap((p) => [...files(p.skins)].map((u) => [u, path.join(p.dir, u)]))), one = shared(index.skins, (a, b) => fs.readFileSync(where.get(a)).equals(fs.readFileSync(where.get(b)))); index.skins = one.skins
  console.log(`${one.to.size} files of skins are the same as one of another room, ${([...one.to.keys()].reduce((n, u) => n + fs.statSync(where.get(u)).size, 0) / 1e6).toFixed(1)} MB: they have one address now`)
  for (const p of parts) for (const u of new Set([...files(p.room), ...files(p.skins)])) { if (one.to.has(u)) continue; const to = path.join(PUBLIC, u); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(path.join(p.dir, u), to) }
  if (fs.readFileSync(CASES, 'utf8') !== said) { fs.writeFileSync(CASES, said); console.log('note: src/metal/content/cases.json is another one now') }
  fs.writeFileSync(INDEX, `${JSON.stringify(index, null, 1)}\n`); const gone = Object.keys(was.rooms).filter((k) => !index.rooms[k]); console.log(`${parts.length} rooms: ${parts.map((p) => `${p.id} ${p.bake}`).join(', ')}${gone.length ? `\nnote: in the index that was committed, but with no bake now: ${gone.map((k) => `${k}${was.rooms[k].waits ? '' : ' (was open to visitors)'}`).join(', ')}` : ''}`)
  report(parts.map((p) => ({ ...p, skins: Object.fromEntries(Object.keys(p.skins).map((k) => [k, index.skins[k]])) })), PUBLIC)
}

/** From far every work of the room is there as its far step; who walks from work to work gets each nearer and then in full. The same at every quality. */
function works(folder) {
  const by = {}, size = (f) => { const at = path.join(folder, f); return fs.existsSync(at) ? fs.statSync(at).size / 1e6 : 0 }
  for (const p of read(path.join(ROOT, 'src/metal/world/collection.json'))) { const r = (by[p.slot.split('-')[0]] ??= { n: 0, there: 0, far: 0, near: 0, full: 0 }), id = p.model.replace(/^\/pieces\//, ''); r.n++; if (size(`${id}.glb`)) r.there++; r.far += size(`${id}.far.glb`); r.near += size(`${id}.glb`) + size(`${id}.rest.glb`); r.full += size(`${id}.full.glb`) }
  say(`| works | in an archive | far, MB | near, MB more | in full, MB more |\n|---|---|---|---|---|\n${Object.entries(by).map(([k, r]) => `| ${k} | ${r.there} of ${r.n} | ${r.far.toFixed(1)} | ${r.near.toFixed(1)} | ${r.full.toFixed(1)} |`).join('\n')}`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [what, a, b, ...more] = process.argv.slice(2)
  if (what === 'one' && a && b) await one(a, path.resolve(b), more); else if (what === 'share' && a && b && more[0]) await share(a, path.resolve(b), more[0]); else if (what === 'told' && a) await hold([a, b, ...more].filter(Boolean)); else if (what === 'join' && a) join(path.resolve(a)); else if (what === 'works' && a) works(path.resolve(a)); else if (what === 'shown') { const v = read(INDEX), s = shownOnly(v.rooms, read(path.join(ROOT, 'src/metal/world/collection.json')), read(path.join(ROOT, 'scripts/deploy/works.json')).files); fs.writeFileSync(INDEX, `${JSON.stringify({ ...v, rooms: s.rooms }, null, 1)}\n`); say(s.told.join('\n')) } else { console.log('rooms.mjs one <id> <to> | share <id> <to> <which/of> | told <id> … | join <parts> | works <folder> | shown'); process.exitCode = 1 }
}

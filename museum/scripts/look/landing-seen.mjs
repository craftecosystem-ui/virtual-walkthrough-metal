/**
 * What each picture of the home page shows: the rooms and works in its view with the names of their files, and the program that drew them. home.mjs writes it beside each picture of a run (`<name>.json`), and from it this says which pictures must be taken again.
 *   node scripts/look/landing-seen.mjs keep <folder>        takes the notes of the pictures that were looked at and chosen into landing-seen.json; only those with a picture beside the note
 *   node scripts/look/landing-seen.mjs stale [--rooms crown,outside | --rooms none] [--index <index.json>] [--works <works.json>]
 *       prints the names with commas between them, as home-pictures.yml asks for them, and why, on the other line. Another archive, another file of a work or another place of the camera is found by itself.
 *       A change of the program has no such name: where the code that draws has changed since a picture, `--rooms` must say which rooms look different now (`outside` for the sky and the clouds), or `none`.
 */
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { PANELS, SHOTS } from './landing-shots.mjs'

const LIST = 'scripts/look/landing-seen.json', DRAWS = ['src/metal/engine', 'src/metal/world', 'src/metal/sky', 'public/world'], json = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
const short = (v) => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 12)
/** What the list says of a picture; other places for its card (`more`) are not part of it. */
export const asked = (s) => { const own = { ...s }; for (const k of ['more', 'renew', 'again', 'spare', 'panel']) delete own[k]; return short(own) }
/** All that a room is packed from: its archive, its files and its skins. */
export const packed = (index, id) => { const r = index.rooms[id]; return r ? short([r, Object.values(r.skins ?? {}).sort().map((k) => index.skins[k] ?? k)]) : null }
export const filesOf = (works, id) => short(Object.entries(works.files).filter(([f]) => f.startsWith(`${id}.`)).sort(([a], [b]) => (a < b ? -1 : 1)))

/** In the page: the rooms and works that are drawn and reach into the view. What only stands behind a wall counts too: rather one picture too many than one too few. */
const inView = () => {
  const e = window.__museum.engine, c = e.camera; c.updateMatrixWorld(); const m = c.projectionMatrix.clone().multiply(c.matrixWorldInverse).elements, v = c.position.clone()
  const faces = [0, 1, 2].flatMap((k) => [1, -1].map((s) => { const f = [0, 1, 2, 3].map((i) => m[i * 4 + 3] + s * m[i * 4 + k]), n = Math.hypot(f[0], f[1], f[2]); return f.map((q) => q / n) }))
  const reaches = (root) => { let yes = false; const go = (o) => { if (yes || !o.visible) return; const g = o.geometry; if (g && (o.isMesh || o.isPoints)) { if (g.isInstancedBufferGeometry || o.isInstancedMesh) return void (yes = root.children.length === 1); if (!g.boundingSphere) g.computeBoundingSphere(); const b = g.boundingSphere, r = b.radius * o.matrixWorld.getMaxScaleOnAxis(); v.copy(b.center).applyMatrix4(o.matrixWorld); if (faces.every((f) => f[0] * v.x + f[1] * v.y + f[2] * v.z + f[3] > -r)) return void (yes = true) } o.children.forEach(go) }; go(root); return yes }
  const rooms = new Set(), works = new Set(); for (const s of e.house.suites) if (s.state === 'here' && s.places.some((p) => p.root.visible && reaches(p.root))) rooms.add((s.far ?? s.of ?? s).id)
  for (const q of e.placed.values()) if (!q.hid && (q.far || q.near || q.full) && q.root.visible && reaches(q.root)) works.add(q.piece.id)
  const at = window.__museum.store.getState(); if (at.open) works.add(at.open); return { rooms: [...rooms].sort(), works: [...works].sort() }
}
export async function noted(p, s) {
  const { rooms, works } = await p.evaluate(inView), index = json('public/rooms/index.json'), list = json('scripts/deploy/works.json')
  let program = process.env.GITHUB_SHA ?? ''; if (!program) try { program = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim() } catch { /* not a working copy */ }
  return { name: s.name, program, asked: asked(s), rooms: Object.fromEntries(rooms.map((id) => [id, { archive: index.rooms[id]?.archive ?? null, packed: packed(index, id) }])), works: Object.fromEntries(works.map((id) => [id, filesOf(list, id)])) }
}
/** Why a picture has to be taken again; nothing: it still shows what is there. */
export function whyStale(note, s, { index, works, rooms }) {
  if (!note) return ['nobody noted what it shows']
  const why = []; if (note.asked !== asked(s)) why.push('another view is asked for')
  for (const [id, was] of Object.entries(note.rooms)) { if (rooms.includes(id)) why.push(`${id} looks different`); else if (packed(index, id) !== was.packed) why.push(`${id} ${was.archive} > ${index.rooms[id]?.archive ?? 'gone'}`) }
  for (const [id, was] of Object.entries(note.works)) if (filesOf(works, id) !== was) why.push(`work ${id}`)
  return why
}
const changedSince = (program) => { try { return execFileSync('git', ['diff', '--name-only', program, 'HEAD', '--', ...DRAWS], { encoding: 'utf8' }).split('\n').filter(Boolean) } catch { return ['(the program that drew it is not known here)'] } }

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [what, ...rest] = process.argv.slice(2), said = (k) => { const i = rest.indexOf(`--${k}`); return i < 0 ? null : rest[i + 1] }, list = fs.existsSync(LIST) ? json(LIST) : {}
  if (what === 'keep') {
    const names = fs.readdirSync(rest[0]).filter((f) => f.endsWith('.json') && fs.existsSync(path.join(rest[0], f.replace(/json$/, 'webp')))); for (const f of names) { const { name, ...note } = json(path.join(rest[0], f)); list[name] = note }
    fs.writeFileSync(LIST, `${JSON.stringify(Object.fromEntries(Object.entries(list).sort(([a], [b]) => (a < b ? -1 : 1))), null, 1)}\n`); console.log(`${names.length} noted, ${Object.keys(list).length} in all`)
  } else if (what === 'stale') {
    const index = json(said('index') ?? 'public/rooms/index.json'), works = json(said('works') ?? 'scripts/deploy/works.json'), told = said('rooms'), rooms = told && told !== 'none' ? told.split(',') : [], odd = rooms.filter((r) => !index.rooms[r])
    if (odd.length) { console.error(`no such room: ${odd.join(', ')}. There are: ${Object.keys(index.rooms).join(', ')}`); process.exit(2) }
    if (told === null) { const code = [...new Set([...new Set(Object.values(list).map((n) => n.program))].flatMap(changedSince))]; if (code.length) { console.error(`the code that draws has changed since: ${code.join(', ')}. Say with --rooms which rooms look different now, or --rooms none`); process.exit(2) } }
    const again = [...SHOTS, ...PANELS].map((s) => ({ name: s.name, why: whyStale(list[s.name], s, { index, works, rooms }) })).filter((q) => q.why.length)
    for (const q of again) console.error(`${q.name}: ${q.why.join('; ')}`); console.log(again.map((q) => q.name).join(','))
  } else { console.error('keep <folder> | stale [--rooms a,b | --rooms none] [--index f] [--works f]'); process.exit(2) }
}

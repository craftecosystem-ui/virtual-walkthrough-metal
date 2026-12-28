/**
 * Rooms and works come from the releases of this repository, by the list in sources.json and by nothing else.
 *   node scripts/deploy/gather.mjs check            compares the list with what GitHub says of the releases: every archive is there with the digest that is
 *                                                   entered, nothing refused is in it, and what is newer and not entered is named. Downloads nothing
 *   node scripts/deploy/gather.mjs room <id> <to>   fetches one room with its skins into the folder <to>/<id>, which must not exist
 *   node scripts/deploy/gather.mjs works <to>       fetches the works that the collection names into <to>, says which are not in any archive, and writes works.json
 * A bake that was mended without being baked anew bears a word behind its name ("form": "sewn"); its skins, its lamps and its places stay those of the bake.
 * Its panoramas may have been taken once more ("panoramas"): that archive holds only such pictures and is laid over the bake last.
 * Its light at night and by day may lie in an archive of its own ("hours"), named <the archive>-hours.zip: hours/night/ and hours/day/, each with files named like the evening's. "pairs" tells for each of them, sum by sum, the archive it was made from; no other two go together, for a mixed pair has the same sizes and would not be noticed.
 * Two rooms may share one archive of skins ("skinsOf": its name without -skins.zip); both name its digest, and it counts once.
 * A room whose works stand only at places told later says so ("places": true): without scripts/rooms/stands/<room>-<bake>.json it is not packed.
 * No key is needed: the repository is public. What was fetched is unpacked only after its digest has been compared.
 * A bake that its own check left open and that is accepted all the same tells why ("open"). If it is not in the release, its entry also names the run it lies in
 * ("run"); such a file is there for a limited time, and fetching it needs GITHUB_TOKEN.
 */
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'
import { misplaced, namesAt } from './layout.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url)), META = path.join(HERE, '../../src/metal'), REPO = 'craftecosystem-ui/virtual-walkthrough-metal', BAKED = 'metal-baked', DIGEST = /^[0-9a-f]{64}$/
const table = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
export const list = () => table(path.join(HERE, 'sources.json'))
/** The works that may be served out of an archive for drawing: each was drawn by the engine, somebody looked at the picture, and its files are told by their sums (scripts/look/prove.mjs writes the lines). */
export const provenList = () => table(path.join(HERE, 'proven.json'))
/** What was modelled for this museum and stands on places of the plan as works do: the packing takes its files the same way. */
export const things = () => table(path.join(META, 'world/things.json'))

/** What makers laid beside the archives later, by kind: scripts/rooms/<kind>/<room>-<bake>.json. */
const LATER = { stands: 'places of its works', beams: 'list of its lamps', skins: 'tone of its skins' }
export const beside = () => Object.fromEntries(Object.keys(LATER).map((k) => [k, fs.readdirSync(path.join(HERE, '../rooms', k)).filter((f) => !f.startsWith('.')).sort()]))
/** Files that nobody would read, for no entered bake is called so, and rooms that need a file of places ("places": true) and have none. Both would pass without a word, and the works would be missing or stand wrongly. The name is that of the room and of the bake, without its form. */
export function unclaimed(l, there) {
  const asked = Object.entries(l.rooms).map(([id, r]) => ({ id, r, file: `${id}-${r.bake}.json` })), near = (f) => asked.filter((a) => f.startsWith(`${a.id}-`)).sort((a, b) => b.id.length - a.id.length)[0]?.file
  return [...Object.entries(LATER).flatMap(([k, what]) => (there[k] ?? []).filter((f) => !asked.some((a) => a.file === f)).map((f) => `scripts/rooms/${k}/${f} (${what}) belongs to no bake of the list and would not be read; ${near(f) ? `looked for is ${near(f)}` : 'no room of that name is entered'}`)),
    ...asked.filter((a) => a.r.places && !(there.stands ?? []).includes(a.file)).map((a) => `${a.id}: its works need their places, and scripts/rooms/stands/${a.file} is not there`)]
}
const wrongIn = (l) => [...faults(l), ...unclaimed(l, beside())]

/** An archive of skins that several rooms name together is one archive, as long as they all mean the same file. */
const once = (all) => all.filter((a, i) => !a.shared || !all.slice(0, i).some((b) => b.shared && b.zip === a.zip && b.from === a.from && b.sha256 === a.sha256)).map(({ shared: _, ...a }) => a)
/** Every archive of the list: the release it lies in, its name and its digest. */
export const archives = (l) => once([...Object.entries(l.rooms).flatMap(([id, r]) => { const from = r.run ? `run-${r.run}` : BAKED, name = `${id}-${r.bake}${r.open ? '-check-open' : ''}`; return [{ from, zip: `${id}-${r.bake}${r.form && r.open ? `-${r.form}-check-open` : r.open ? '-check-open' : r.form ? `-${r.form}` : ''}.zip`, sha256: r.zip }, ...(r.skins ? [{ from, zip: `${r.skinsOf ?? name}-skins.zip`, sha256: r.skins, ...(r.skinsOf && { shared: true }) }] : []), ...(r.panoramas ? [{ from: BAKED, zip: `${id}-${r.bake}-panoramas.zip`, sha256: r.panoramas }] : []), ...(r.hours ? [{ from: BAKED, zip: `${id}-${r.bake}${r.form ? `-${r.form}` : ''}-hours.zip`, sha256: r.hours }] : [])] }), ...l.works])

/** What is wrong with the list itself. */
export function faults(l) {
  const out = [], seen = new Set()
  for (const [id, r] of Object.entries(l.rooms)) if (!/^[a-z]+(-[a-z]+){0,2}$/.test(id) || !/^([0-9a-f]{7}|\d{1,3})$/.test(r.bake)) out.push(`${id}: "${r.bake}" is no bake`); else if (typeof r.expose !== 'number' || !(Math.abs(r.expose) <= 4)) out.push(`${id}: its exposure is not told ("expose", in stops; 0 for a bake that is bright by itself)`); else if ((r.run !== undefined && !Number.isSafeInteger(r.run)) || ((r.run !== undefined || r.open !== undefined) && !(r.open?.length > 20))) out.push(`${id}: a bake whose check is open tells why it is taken ("open"), and its run by number if it is not in the release ("run")`)
  for (const [id, r] of Object.entries(l.rooms)) if (r.form !== undefined && !/^[a-z0-9]{1,12}$/.test(r.form)) out.push(`${id}: "${r.form}" is no form of a bake`); else if (r.skinsOf !== undefined && (!r.skins || !/^[a-z]+(-[a-z]+){0,2}-([0-9a-f]{7}|\d{1,3})(-[a-z0-9]{1,12})?$/.test(r.skinsOf))) out.push(`${id}: "${r.skinsOf}" is no archive of skins`)
  for (const [id, r] of Object.entries(l.rooms)) if (r.hours && l.pairs?.[r.hours] !== r.zip) out.push(`${id}: its light of the other hours (${r.hours.slice(0, 8)}) ${l.pairs?.[r.hours] ? `was made for the archive ${l.pairs[r.hours].slice(0, 8)}, and entered is ${r.zip.slice(0, 8)}` : 'stands in no pair: "pairs" tells for each such archive the one of the room it was made from'}`)
  for (const a of archives(l)) {
    const plain = a.zip.replace('-check-open', ''); if (Object.hasOwn(l.refused, plain)) out.push(`${a.zip} is REFUSED: ${l.refused[plain]}`)
    if (/-draw\.zip$/.test(a.zip)) out.push(`${a.zip} is REFUSED: an archive for drawing never goes into the museum`)
    if (!/^[a-z0-9-]+\.zip$/.test(a.zip) || !/^(metal-(baked|works-\d+)|run-\d+)$/.test(a.from)) out.push(`${a.from}/${a.zip} is not a name of an archive`)
    if (!DIGEST.test(a.sha256)) out.push(`${a.zip} has no digest`)
    if (seen.has(a.zip)) out.push(`${a.zip} is in the list twice`); seen.add(a.zip)
  }
  return out
}

/** What is wrong with the list of the proven works. `held`: the works that are never shown. */
export function unproven(proven, pieces, held = []) {
  const out = [], sums = new Map(), seen = new Set()
  for (const p of proven) {
    const no = (why) => out.push(`${p.id} of ${p.zip}: ${why}`), own = pieces.find((q) => q.id === p.id)
    if (seen.has(p.id)) no('it is in the list twice'); seen.add(p.id); if (held.includes(p.id)) no('it is not to be shown'); if (!own) no('the collection does not name it'); else if (own.slot !== p.stand) no(`it was drawn on ${p.stand}, the collection has it on ${own.slot}`)
    if (!/^[a-z0-9-]+\.zip$/.test(p.zip) || !/^metal-works-\d+$/.test(p.from) || !DIGEST.test(p.sha256)) no('its archive is not named with a digest'); else if (sums.has(p.zip) && sums.get(p.zip) !== p.sha256) no('its archive has two digests'); sums.set(p.zip, p.sha256)
    if (!Number.isSafeInteger(p.run) || p.run <= 0) no('the run that drew it is not told'); if (p.looked !== true) no('nobody has looked at its picture')
    const first = Object.keys(p.files ?? {}), more = (p.later ?? []).flatMap((q) => Object.keys(q.files ?? {})), names = [...first, ...more]; if (!names.includes(`${p.id}.glb`)) no('its near file has no sum')
    for (const q of p.later ?? []) { if (!/^[a-z0-9-]+\.zip$/.test(q.zip) || !/^metal-works-\d+$/.test(q.from) || !DIGEST.test(q.sha256)) no(`${q.zip}: its archive is not named with a digest`); else if (sums.has(q.zip) && sums.get(q.zip) !== q.sha256) no(`${q.zip} has two digests`); sums.set(q.zip, q.sha256); if (!(q.why?.length > 20)) no(`${q.zip}: nobody tells why the file was changed`); if (!Object.keys(q.files ?? {}).length) no(`${q.zip} brings nothing`) }
    for (const n of names.filter((n, i) => names.indexOf(n) !== i)) no(`${n} comes twice`); const files = Object.assign({}, p.files, ...(p.later ?? []).map((q) => q.files))
    for (const n of names) if (![`${p.id}.far.glb`, `${p.id}.glb`, `${p.id}.full.glb`].includes(n) || !DIGEST.test(files[n])) no(`${n} is no file of it, or has no sum`)
  }
  return out
}
/** Every archive a proven work takes files from: the one it was drawn from, and under `later` those with a file that was mended or made lighter since then. */
export const partsOf = (proven) => proven.flatMap((p) => [p, ...(p.later ?? []).map((q) => ({ ...q, id: p.id }))])
/** The files of one work out of its unpacked archive, `there`: { name: path }. One that is another file than the one that was drawn stops everything. */
export function drawn(p, there) {
  return Object.entries(p.files).map(([n, sum]) => { const at = there[n]; if (!at) throw new Error(`${p.zip} holds no ${n}`); const is = createHash('sha256').update(fs.readFileSync(at)).digest('hex'); if (is !== sum) throw new Error(`${n} of ${p.zip} is another file than the one that was proven`); return [n, at] })
}

/** The list against what GitHub says: `there` is { release: [{ name, digest, updated_at }] }. */
export function compared(l, there) {
  const wrong = faults(l), notes = [], own = new Set(archives(l).map((a) => a.zip))
  for (const a of archives(l)) { if (a.from.startsWith('run-')) { const g = there[a.from]?.find((x) => x.name === 'baked'); if (!g || g.expired) wrong.push(`${a.zip}: ${a.from} keeps its bake no longer`); else if (a.zip.endsWith('-check-open.zip')) notes.push(`${a.zip} lies in ${a.from} until ${g.expires_at}`); continue } const g = there[a.from]?.find((x) => x.name === a.zip); if (!g) wrong.push(`${a.from}/${a.zip} is not in the release`); else if (g.digest !== `sha256:${a.sha256}`) wrong.push(`${a.from}/${a.zip} is another file than the one entered: ${g.digest}`) }
  for (const [tag, files] of Object.entries(there)) if (!tag.startsWith('run-')) for (const g of files) {
    if (!g.name.endsWith('.zip') || own.has(g.name) || /-draw\.zip$/.test(g.name) || Object.hasOwn(l.refused, g.name)) continue
    if (tag !== BAKED) { notes.push(`${tag}/${g.name} (${g.updated_at}) is not entered`); continue }
    const m = /^([a-z]+(?:-[a-z]+){0,2})-([0-9a-f]{7}|\d{1,3})\.zip$/.exec(g.name); if (!m) continue
    const mine = l.rooms[m[1]], was = mine && files.find((x) => x.name === `${m[1]}-${mine.bake}.zip`); if (!mine || !was || g.updated_at > was.updated_at) notes.push(`${m[1]}: bake ${m[2]} (${g.updated_at}) is ${mine ? 'newer than the one entered' : 'not entered'}`)
  }
  return { wrong, notes }
}

/** The triangles of a glb, read from its table alone. */
export const trianglesOf = (b) => { const g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))); return (g.nodes ?? []).filter((n) => n.mesh !== undefined).reduce((s, n) => s + g.meshes[n.mesh].primitives.reduce((a, p) => a + g.accessors[p.indices ?? p.attributes.POSITION].count / 3, 0), 0) }
/** The far files with more triangles than a far file may have: `far.most`, or the number that `far.named` gives to a work whose fine shape needs more. */
export const heavyFar = (counts, { most, named = {} }) => Object.entries(counts).filter(([id, n]) => n > (Object.hasOwn(named, id) ? named[id] : most)).map(([id, n]) => ({ id, triangles: n, most: Object.hasOwn(named, id) ? named[id] : most }))

/** The works of a list of files that have no shape for far away: they would be drawn at full from any distance. None may be packed. */
export const nearOnly = (files) => { const have = new Set(files); return files.filter((f) => f.endsWith('.glb') && !/\.(far|full|rest)\.glb$/.test(f) && !have.has(f.replace(/\.glb$/, '.far.glb'))).map((f) => f.slice(0, -4)) }
/** The name a file of a work has in the museum. A work whose scan has a longer name in the archives than in the collection stands under `names`. */
export const called = (file, names = {}) => { const [, id, rest] = /^(.+?)((?:-large)?(?:\.(?:far|full|rest))?\.glb)$/.exec(file) ?? [, file, '']; return (Object.hasOwn(names, id) ? names[id] : id) + rest }

/** The files of an archive that are taken: all but those that `without` names, each with the reason. A name that is not in the archive is a slip of the list. */
export function kept({ zip, without = {} }, files) {
  const names = new Set(files.map((f) => path.basename(f))), lost = Object.keys(without).filter((n) => !names.has(n)); if (lost.length) throw new Error(`${zip} holds no ${lost.join(', ')}, which the list leaves out`)
  return files.filter((f) => !Object.hasOwn(without, path.basename(f)))
}

/** Which files of the works are wanted, and which works or steps of them are nowhere. `have`: a set of names of files, or a map from them to their places. */
export function wanted(pieces, dims, have) {
  const files = [], missing = []
  for (const p of pieces) {
    const id = p.model.replace(/^\/pieces\//, ''), need = dims[p.id]?.alone ? ['.far.glb', '.glb'] : ['.far.glb', '.glb', '.full.glb'], no = need.filter((k) => !have.has(id + k))
    for (const k of ['.far.glb', '.glb', '.full.glb', '.rest.glb']) if (have.has(id + k)) files.push(id + k)
    // an enlargement with a file of its own is called after its work: <work>-large.glb
    files.push(...[...have.keys()].filter((n) => n.startsWith(`${id}-`)).sort())
    if (no.length) missing.push({ id, title: p.title, slot: p.slot, no })
  }
  return { files, missing }
}

/** The works whose measures are of another file than the one that is shown: `sizes` are the bytes of the files that were taken. Their new measures wait in measures.json, or have still to be written. */
export const stale = (pieces, dims, sizes) => pieces.flatMap((p) => { const id = p.model.replace(/^\/pieces\//, ''), is = sizes[`${id}.glb`], told = dims[p.id]?.bytes; return is !== undefined && told !== undefined && is !== told ? [{ id: p.id, is, told }] : [] })

const github = (u) => fetch(`https://api.github.com/repos/${REPO}/${u}`, { headers: { accept: 'application/vnd.github+json', ...(process.env.GITHUB_TOKEN && { authorization: `Bearer ${process.env.GITHUB_TOKEN}` }) } })
const ask = async (u) => { const r = await github(u); if (!r.ok) throw new Error(`GitHub answers ${r.status} for ${u}`); return r.json() }
async function assets(tag) {
  if (tag.startsWith('run-')) return (await ask(`actions/runs/${tag.slice(4)}/artifacts?per_page=100`)).artifacts
  const { id } = await ask(`releases/tags/${tag}`), all = []; for (let k = 1; ; k++) { const l = await ask(`releases/${id}/assets?per_page=100&page=${k}`); all.push(...l); if (l.length < 100) return all }
}

/** Fetches one archive, compares its digest, and only then unpacks it. */
export async function fetched({ from, zip, sha256 }, to) {
  const hold = fs.mkdtempSync(path.join(os.tmpdir(), 'metal-')), file = path.join(hold, 'a.zip')
  try {
    for (let k = 0; ; k++) try {
      const lies = from.startsWith('run-') && (await assets(from)).find((x) => x.name === 'baked'), r = await (from.startsWith('run-') ? github(`actions/artifacts/${lies?.id}/zip`) : fetch(`https://github.com/${REPO}/releases/download/${from}/${zip}`)); if (!r.ok) throw new Error(`${zip}: ${r.status}`)
      if (lies) { const all = path.join(hold, 'all.zip'); await pipeline(Readable.fromWeb(r.body), fs.createWriteStream(all)); if (spawnSync('unzip', ['-qq', '-o', '-j', all, zip, '-d', hold], { stdio: 'inherit' }).status !== 0) throw new Error(`${zip} is not in ${from}`); fs.rmSync(all); fs.renameSync(path.join(hold, zip), file) }
      const h = createHash('sha256'); if (lies) await pipeline(fs.createReadStream(file), h); else await pipeline(Readable.fromWeb(r.body), async function* (s) { for await (const b of s) { h.update(b); yield b } }, fs.createWriteStream(file))
      const got = h.digest('hex'); if (got !== sha256) throw new Error(`${zip} is another file than the one entered: ${got}`); break
    } catch (x) { if (k > 1) throw x; await new Promise((ok) => setTimeout(ok, 3000)) }
    const names = spawnSync('unzip', ['-Z1', file], { encoding: 'utf8', maxBuffer: 1e8 }); if (names.status !== 0) throw new Error(`${zip} cannot be read`)
    const odd = names.stdout.split('\n').filter((n) => n && (/^\/|\\|(^|\/)\.\.(\/|$)/.test(n) || !/^[\w./ -]+$/.test(n))); if (odd.length) throw new Error(`${zip} holds odd names: ${odd.slice(0, 3).join(', ')}`)
    fs.mkdirSync(to, { recursive: true }); if (spawnSync('unzip', ['-qq', '-o', file, '-d', to], { stdio: 'inherit' }).status !== 0) throw new Error(`${zip} cannot be unpacked`)
    console.log(`${zip}: ${(fs.statSync(file).size / 1e6).toFixed(1)} MB, digest right`)
  } finally { fs.rmSync(hold, { recursive: true, force: true }) }
}

/** Shared skins that lie beside the room in its archives, each in a folder with a skin.json, or together under skins/, are put where the packer looks for them: rooms/<id> and skins/<name>. */
export function sorted(id, to) {
  const shared = fs.readdirSync(to).filter((d) => d !== id && fs.existsSync(path.join(to, d, 'skin.json'))); if (!(shared.length || fs.existsSync(path.join(to, 'skins'))) || !fs.existsSync(path.join(to, id))) return
  for (const d of ['rooms', 'skins']) fs.mkdirSync(path.join(to, d), { recursive: true }); for (const d of shared) fs.renameSync(path.join(to, d), path.join(to, 'skins', d)); fs.renameSync(path.join(to, id), path.join(to, 'rooms', id))
}

/** Fetches a room and says in which folder it lies: by itself, or under rooms/ with the skins it shares beside it under skins/. */
export async function room(id, to) {
  const l = list(), r = l.rooms[id], bad = wrongIn(l); if (bad.length) throw new Error(bad.join('\n')); if (!r) throw new Error(`no bake of "${id}" is entered`); if (fs.existsSync(path.join(to, id))) throw new Error(`${path.join(to, id)} is there already`)
  for (const a of archives({ rooms: { [id]: r }, works: [] })) await fetched(a, to)
  sorted(id, to)
  const own = path.join(to, 'rooms', id), at = fs.existsSync(own) ? own : path.join(to, id), said = table(path.join(at, 'room.json')).id; if (said !== id) throw new Error(`the archive of ${id} holds the room ${said}`)
  return at
}

/** Reads in every room's archives where the files lie. What lies in a run cannot be read in part and is not looked at here. */
async function laid(l, there) {
  const all = Object.entries(l.rooms).filter(([, r]) => !r.run).flatMap(([id, r]) => archives({ rooms: { [id]: r }, works: [] }).map((a) => ({ id, ...a }))).filter((a) => there[a.from]?.some((g) => g.name === a.zip)), out = []
  const one = async () => { for (let a; (a = all.pop());) try { let names; for (let k = 0; ; k++) try { names = await namesAt(`https://github.com/${REPO}/releases/download/${a.from}/${a.zip}`, there[a.from].find((g) => g.name === a.zip).size); break } catch (x) { if (k > 1) throw x; await new Promise((ok) => setTimeout(ok, 3000)) } const no = misplaced(a.id, a.zip, names); if (no) out.push(no) } catch (x) { out.push(`${a.zip}: ${x.message}`) } }
  await Promise.all([one(), one(), one(), one()]); return out.sort()
}

/** Works that are shown by permission and lie in no archive, for whoever is signed in can fetch what a release or a run of this repository holds. The list (unpublished.json) knows only
 * the names, sums and sizes of their files; `pieces.mjs own` sends them to the store from the machine where they lie. */
export const unpublished = () => table(path.join(HERE, 'unpublished.json'))
/** What is wrong with that list. */
export const wrongOwn = (l) => l.flatMap((w) => [...(/^[0-9A-Za-z_-]+$/.test(w.id ?? '') ? [] : [`${w.id}: no name of a work`]), ...['.far.glb', '.glb', '.full.glb'].filter((k) => !w.files?.[w.id + k]).map((k) => `${w.id}: no ${k}`), ...Object.entries(w.files ?? {}).flatMap(([n, f]) => (n.startsWith(`${w.id}.`) && n.endsWith('.glb') && /^[0-9a-f]{64}$/.test(f.sha256 ?? '') && f.bytes > 0 ? [] : [`${n}: its sum and its size are needed`]))])
export async function works(to) {
  const l = list(), bad = wrongIn(l); if (bad.length) throw new Error(bad.join('\n')); if (fs.existsSync(to)) throw new Error(`${to} is there already`)
  const hold = fs.mkdtempSync(path.join(os.tmpdir(), 'works-')), last = new Map()
  try {
    for (const [k, a] of l.works.entries()) { const at = path.join(hold, String(k)); await fetched(a, at); for (const f of kept(a, fs.readdirSync(at, { recursive: true }).map(String).filter((f) => f.endsWith('.glb')))) last.set(called(path.basename(f), l.names), path.join(at, f)) }
    const pieces = [...table(path.join(META, 'world/collection.json')), ...things()], proven = provenList(), no = unproven(proven, pieces, table(path.join(HERE, '../pieces/refused.json'))); if (no.length) throw new Error(no.join('\n'))
    const parts = partsOf(proven); for (const p of proven) for (const k of ['.far.glb', '.glb', '.full.glb', '.rest.glb']) last.delete(p.id + k)
    for (const [k, a] of [...new Map(parts.map((p) => [p.zip, p])).values()].entries()) { const at = path.join(hold, `proven-${k}`); await fetched(a, at); const there = Object.fromEntries(fs.readdirSync(at, { recursive: true }).map(String).filter((f) => f.endsWith('.glb')).map((f) => [path.basename(f), path.join(at, f)])); for (const p of parts.filter((q) => q.zip === a.zip)) { for (const [n, file] of drawn(p, there)) last.set(n, file) } }
    const dims = table(path.join(META, 'content/dims.json'))
    // a work that came without a file for far away is given one here; the archives stay as they are
    for (const p of pieces) { const id = p.model.replace(/^\/pieces\//, ''); if (!dims[p.id]?.alone || last.has(`${id}.far.glb`) || !last.has(`${id}.glb`)) continue; const { lightOf } = await import('../pieces/light.mjs'), at = path.join(hold, `${id}.far.glb`); fs.writeFileSync(at, await lightOf(new Uint8Array(fs.readFileSync(last.get(`${id}.glb`))))); last.set(`${id}.far.glb`, at) }
    const own = unpublished(), no_ = wrongOwn(own), away = Object.assign({}, ...own.map((w) => w.files)); if (no_.length) throw new Error(no_.join('\n')); const twice = Object.keys(away).filter((f) => last.has(f)); if (twice.length) throw new Error(`${twice.join(', ')}: named as unpublished, but in an archive that everybody can fetch`)
    for (const f of Object.keys(away)) last.set(f, null)
    const { files: all, missing } = wanted(pieces, dims, last), files = all.filter((f) => !away[f]), unsent = Object.fromEntries(all.filter((f) => away[f]).map((f) => [f, away[f]]))
    fs.mkdirSync(to, { recursive: true }); for (const f of files) fs.copyFileSync(last.get(f), path.join(to, f))
    const { numbersUnder, PASS } = await import('../pieces/numbers.mjs'), odd = await numbersUnder(to, PASS)
    return { files, unsent, missing, odd, stale: stale(pieces, dims, Object.fromEntries(files.map((f) => [f, fs.statSync(path.join(to, f)).size]))), heavy: heavyFar(Object.fromEntries(files.filter((f) => f.endsWith('.far.glb')).map((f) => [f.slice(0, -8), trianglesOf(fs.readFileSync(path.join(to, f)))])), l.far) }
  } finally { fs.rmSync(hold, { recursive: true, force: true }) }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [what, a, b] = process.argv.slice(2)
  if (what === 'check') {
    const l = list(), there = Object.fromEntries(await Promise.all([...new Set([BAKED, ...archives(l).map((w) => w.from)])].map(async (t) => [t, await assets(t)]))), { wrong, notes } = compared(l, there), all = archives(l); wrong.push(...unclaimed(l, beside()), ...(await laid(l, there))); const size = all.reduce((n, x) => n + ((x.from.startsWith('run-') ? (x.zip.endsWith('-skins.zip') ? null : there[x.from]?.find((g) => g.name === 'baked')?.size_in_bytes) : there[x.from]?.find((g) => g.name === x.zip)?.size) ?? 0), 0)
    console.log(`${Object.keys(l.rooms).length} rooms and ${l.works.length} archives of works are entered, ${(size / 1e9).toFixed(2)} GB in ${all.length} files; refused by name: ${Object.keys(l.refused).join(', ')}`)
    for (const n of notes) console.log(`note: ${n}`); for (const w of wrong) console.log(`WRONG: ${w}`); if (wrong.length) process.exitCode = 1; else console.log('every archive is there with the digest that is entered')
  } else if (what === 'room' && a && b) await room(a, b)
  else if (what === 'works' && a) { const { files, unsent, missing, heavy, odd, stale: old } = await works(a), sum = (f) => unsent[f]?.sha256 ?? createHash('sha256').update(fs.readFileSync(path.join(a, f))).digest('hex'), away = Object.keys(unsent); fs.writeFileSync(path.join(HERE, 'works.json'), `${JSON.stringify({ files: Object.fromEntries([...files, ...away].sort().map((f) => [f, sum(f)])), ...(away.length && { unpublished: Object.fromEntries(away.sort().map((f) => [f, unsent[f].bytes])) }), missing: missing.map(({ id, slot, no }) => ({ id, slot, no })) }, null, 1)}\n`); console.log(`${files.length} files of works${away.length ? `; ${away.join(', ')}: comes from the laptop` : ''}`); const near = nearOnly([...files, ...away]); for (const id of near) console.log(`WRONG: ${id} has no shape for far away`); if (near.length) process.exitCode = 1; for (const m of missing) console.log(`missing: ${m.id} "${m.title}" on ${m.slot}: ${m.no.join(' ')}`); for (const h of heavy) console.log(`note: the far file of ${h.id} has ${h.triangles} triangles, the limit is ${h.most}`); for (const o of old) console.log(`WRONG: the measures of ${o.id} are of a file of ${o.told} bytes, the one shown has ${o.is}: run node scripts/deploy/measures.mjs`); for (const w of odd) console.log(`WRONG: ${w}`); if (old.length || odd.length) process.exitCode = 1 }
  else { console.log('gather.mjs check | room <id> <folder> | works <folder>'); process.exitCode = 1 }
}

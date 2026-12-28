/**
 * Rooms, skins and works are served from the museum's store (S3 behind a CDN), not from the site's own deployment.
 *   node scripts/deploy/pieces.mjs name            the release this commit asks for: a hash of public/rooms/index.json and works.json
 *   node scripts/deploy/pieces.mjs dry <folder>    sends nothing: looks into every file of the folder, has the same copy commands say what they would send, and
 *                                                  compares; needs the aws command, but no key and no setting
 *   node scripts/deploy/pieces.mjs send <folder> [--incomplete]   copies them to s3://S3_BUCKET/metal/ (Actions → store, started by hand)
 *   node scripts/deploy/pieces.mjs own <folder>     copies the works that lie in no archive (unpublished.json) from this machine, before `send`; then `send` sees them there
 *   node scripts/deploy/pieces.mjs there           whether the store holds this release; changes nothing
 *   node scripts/deploy/pieces.mjs build           before `next build` on Vercel: writes assets.json, which next.config.ts reads. If the store does not hold this
 *                                                  release the build STOPS, and the site that is live stays live. DELIVERY=inside takes them from public/ instead
 * In the folder lie rooms/, skins/ and pieces/, as the workflow "rooms" lays them together.
 *   metal/files/rooms/<room>/<name>.<hash>.<kind>, metal/files/skins/…   every file under the hash of what is in it: a new bake lies beside the old one
 *   metal/works/<hash of all works>/<id>.glb                             the works keep their names, so each set of them has a folder of its own
 *   metal/complete/<release>.txt                                         written last, when every file has been seen from outside
 * So nothing in the store ever changes: files are cached for a year, and while a new version of the site goes out the old one keeps its own rooms.
 * Other live museums share the bucket: `send` can only add. Every command goes through refused(), which lets through nothing but a copy of new files into
 * these three places, and every copy carries --no-overwrite, with which the bucket itself refuses a name that is taken.
 */
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { broken, files } from './rooms.mjs'

const sha = (b) => createHash('sha256').update(b).digest('hex'), read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
const TYPES = { glb: 'model/gltf-binary', ktx2: 'image/ktx2', skin: 'application/octet-stream', part: 'application/octet-stream', bin: 'application/octet-stream' }, ONCE = ['--no-overwrite', '--only-show-errors', '--cache-control', 'public, max-age=31536000, immutable']

/** What a release is made of: the files the index names, and the works with their digests. */
export function release(index, works) {
  const rooms = [...files(index)].sort(), own = Object.entries(works.files).sort(([a], [b]) => (a < b ? -1 : 1)), set = sha(own.map((x) => x.join(' ')).join('\n')).slice(0, 12)
  return { rooms, works: own.map(([n]) => n), set, name: sha([set, JSON.stringify(index.rooms), JSON.stringify(index.skins), ...rooms].join('\n')).slice(0, 12), count: rooms.length + own.length }
}
/** Works that this release holds no far form of: the page does not show them and never asks for them (src/metal/content/waiting.json). */
export const waiting = (works) => (works.missing ?? []).filter((m) => m.no.includes('.far.glb')).map((m) => m.id).sort()
/** The rooms of the index that have no bake in the list: an entry counts only when its bake is there. */
export const unbaked = (index, entered) => Object.keys(index.rooms).filter((id) => !entered[id])
/** Why this command must not be run, or nothing. */
export function refused([verb, from, to, ...flags]) {
  if (verb !== 'cp') return `"${verb}" is not a copy: files are only ever added`
  if (/^s3:/.test(from)) return 'it would copy out of the bucket'
  const key = /^s3:\/\/[a-z0-9.-]+\/(.*)$/.exec(to)?.[1]
  if (!key || !/^metal\/(files\/(rooms|skins)|works\/[0-9a-f]{12}|complete\/[0-9a-f]{12}\.txt)$/.test(key)) return `${to} is not one of the places of a release under metal/`
  if (!flags.includes('--no-overwrite')) return 'it could overwrite a file that is there'
  if (flags.some((f) => /^--(delete|acl|grants)/.test(f))) return 'it would do more than add files'
  return ''
}
function copy(from, to, flags, dry) {
  const a = ['cp', from, to, ...flags, ...ONCE.filter((f) => !dry || f !== '--only-show-errors')], no = refused(a); if (no) throw new Error(`REFUSED: aws s3 ${a.slice(0, 3).join(' ')}: ${no}`)
  const r = spawnSync('aws', ['s3', ...a, ...(dry ? ['--dryrun', '--no-sign-request'] : [])], dry ? { encoding: 'utf8', maxBuffer: 1e8 } : { stdio: 'inherit' }); if (r.status !== 0) throw new Error(`the aws command failed: ${r.error?.message ?? r.stderr ?? r.status}`); return r.stdout ?? ''
}
/** Where a file of the folder comes to lie, under metal/. */
export const placeOf = (f, set) => (f.startsWith('pieces/') ? `works/${set}/${f.slice(7)}` : `files/${f}`)
const copies = (dir, bucket, set, dry) => ['rooms', 'skins', 'pieces'].filter((k) => fs.existsSync(path.join(dir, k))).flatMap((k) => Object.entries(TYPES).filter(([x]) => fs.readdirSync(path.join(dir, k), { recursive: true }).some((f) => String(f).endsWith(`.${x}`))).map(([x, type]) => copy(path.join(dir, k), `s3://${bucket}/metal/${k === 'pieces' ? `works/${set}` : `files/${k}`}`, ['--recursive', '--exclude', '*', '--include', `*.${x}`, '--content-type', type], dry)))

/** The name of a file of a work: letters of both sizes, digits, point, dash and low line, as the museums write their numbers (TS3539_A_1). No path and no hidden file. */
export const WORK_FILE = /^[A-Za-z0-9][A-Za-z0-9._-]*\.glb$/
/** What is wrong with the folder: exactly the files of the release must lie in it, each whole. */
export function faults(dir, r, works) {
  const all = ['rooms', 'skins', 'pieces'].filter((k) => fs.existsSync(path.join(dir, k))).flatMap((k) => fs.readdirSync(path.join(dir, k), { recursive: true, withFileTypes: true }).filter((e) => !e.isDirectory()).map((e) => path.relative(dir, path.join(e.parentPath, e.name)).replaceAll('\\', '/'))), want = new Set([...r.rooms.map((u) => u.slice(1)), ...r.works.map((n) => `pieces/${n}`)]), out = broken(r.rooms, dir)
  for (const f of all) if (!want.has(f)) out.push(`${f} belongs to no room and no work`); else if (!fs.lstatSync(path.join(dir, f)).isFile()) out.push(`${f} is no file`)
  for (const n of r.works) { if (!WORK_FILE.test(n)) { out.push(`${n}: no name of a work`); continue } if (works.unpublished?.[n]) { if (all.includes(`pieces/${n}`)) out.push(`${n} may not lie here: it is shown by permission, and this folder can be fetched by others`); continue } const f = path.join(dir, 'pieces', n); if (!fs.existsSync(f)) out.push(`${n} is not there`); else if (sha(fs.readFileSync(f)) !== works.files[n]) out.push(`${n} is another file than works.json says`) }
  for (const f of all) if (f.endsWith('.glb') && want.has(f)) { const b = fs.readFileSync(path.join(dir, f)); if (b.length < 20 || b.toString('latin1', 0, 4) !== 'glTF' || b.readUInt32LE(8) !== b.length) out.push(`${f}: not a whole GLB`) }
  return out
}

/** What is wrong with the folder of the works that lie in no archive: each file there, and the one that was proven. */
export const ownFaults = (dir, works) => { const l = Object.keys(works.unpublished ?? {}); return l.length ? l.flatMap((n) => { const f = path.join(dir, n); return !fs.existsSync(f) ? [`${n} is not there`] : sha(fs.readFileSync(f)) !== works.files[n] || fs.statSync(f).size !== works.unpublished[n] ? [`${n} is another file than works.json says`] : [] }) : ['no work is named as unpublished'] }

/** How one of them is sent: as a copy of its folder with nothing in it but this name, because refused() knows folders only. */
export const ownCopy = (dir, n, bucket, set) => [dir, `s3://${bucket}/metal/works/${set}`, ['--recursive', '--exclude', '*', '--include', n, '--content-type', TYPES.glb]]

async function answer(url, how) { let last = ''; for (let k = 0; k < 3; k++) { if (k) await new Promise((f) => setTimeout(f, 1500)); try { const r = await fetch(url, how); if (r.status < 500) return r; last = `answers ${r.status}` } catch { last = 'does not answer' } } return last }
/** Nothing if the store holds this release, else why not. */
async function lacking(base, r) {
  if (!base) return 'S3_PUBLIC_BASE_URL is not set'
  const a = await answer(`${base}/metal/complete/${r.name}.txt`); if (typeof a === 'string') return `the store ${a}`; const n = (await a.text()).trim(); return !a.ok ? `the store answers ${a.status} for complete/${r.name}.txt` : n === String(r.count) ? '' : `the store counts ${n.slice(0, 20)} files, this commit asks for ${r.count}`
}
/** The sum of a file as a visitor gets it, read to its end; a line that breaks off on the way is tried again. Why not, if it cannot be read. */
async function summed(url) {
  let why = ''
  for (let k = 0; k < 3; k++) { const a = await answer(url); if (typeof a === 'string') return { why: a }; if (!a.ok) return { why: String(a.status) }; try { const h = createHash('sha256'); if (a.body) for await (const b of a.body) h.update(b); return { sum: h.digest('hex') } } catch { why = 'the line breaks off' } }
  return { why }
}
/** Every file as a visitor gets it: fetched whole, and with exactly the sum of the one that was packed. So it does not matter which run brought it: after a run that broke off, the next one passes over the names that are taken (--no-overwrite), and here each of them is read as well. */
export async function unseen(dir, base, r, works) {
  const away = works.unpublished ?? {}, line = [...r.rooms.map((u) => u.slice(1)), ...r.works.map((n) => `pieces/${n}`)], bad = []
  await Promise.all(Array.from({ length: 16 }, async () => { for (let f; (f = line.pop()); ) {
    const work = f.startsWith('pieces/') ? f.slice(7) : '', { sum, why } = await summed(`${base}/metal/${placeOf(f, r.set)}`), want = work ? works.files[work] : sha(fs.readFileSync(path.join(dir, f)))
    if (!sum) bad.push(`${f}: ${why}${work in away ? '; it comes from the laptop, with "own"' : ''}`); else if (sum !== want) bad.push(`${f}: another file than ${work ? 'works.json says' : 'the one that was packed'}`)
  } })); return bad
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [what, dir, ...more] = process.argv.slice(2), index = read('public/rooms/index.json'), works = read('scripts/deploy/works.json'), r = release(index, works), { S3_BUCKET, S3_PREFIX = '', S3_PUBLIC_BASE_URL = '' } = process.env, base = S3_PUBLIC_BASE_URL.replace(/\/$/, ''), none = unbaked(index, read('scripts/deploy/sources.json').rooms)
  if (none.length && what !== 'name') throw new Error(`STOPPED: ${none.join(', ')}: in public/rooms/index.json, but no bake is entered in sources.json. Such a room is not open to visitors`)
  if (what === 'name') console.log(r.name)
  else if (what === 'dry' && dir) {
    const bad = faults(dir, r, works), sent = new Map(), size = [...r.rooms, ...r.works.map((n) => `/pieces/${n}`)].reduce((n, f) => n + (fs.existsSync(path.join(dir, f)) ? fs.statSync(path.join(dir, f)).size : 0), 0)
    for (const text of copies(dir, 'dry-run', r.set, true)) for (const m of text.matchAll(/^\(dryrun\) upload: .* to s3:\/\/dry-run\/metal\/(\S+)\s*$/gm)) sent.set(m[1], (sent.get(m[1]) ?? 0) + 1)
    const want = [...r.rooms.map((u) => placeOf(u.slice(1), r.set)), ...r.works.filter((n) => !works.unpublished?.[n]).map((n) => placeOf(`pieces/${n}`, r.set))]; for (const f of want) if (sent.get(f) !== 1) bad.push(`${f}: would be sent ${sent.get(f) ?? 0} times`); if (sent.size !== want.length) bad.push(`${sent.size} would be sent, asked for are ${want.length}`)
    console.log(`release ${r.name}: ${r.rooms.length} files of ${Object.keys(index.rooms).length} rooms and ${r.works.length} of works (set ${r.set}), ${(size / 1e6).toFixed(0)} MB; ${sent.size} would be sent, nothing was`); if (works.missing?.length) console.log(`note: ${works.missing.length} works of the collection are in no archive`); if (works.unpublished) console.log(`note: ${Object.keys(works.unpublished).join(', ')}: comes from the laptop (with "own", before "send")`)
    if (bad.length) { console.error(bad.slice(0, 60).join('\n')); process.exit(1) }
  } else if (what === 'send' && dir) {
    if (S3_PREFIX !== 'metal/' || !S3_BUCKET || !base) throw new Error('S3_BUCKET, S3_PUBLIC_BASE_URL and S3_PREFIX=metal/ are needed: other museums share this bucket')
    if (works.missing?.length && !more.includes('--incomplete')) throw new Error(`${works.missing.length} works of the collection are in no archive: ${works.missing.map((m) => m.id).join(' ')}. With --incomplete it is sent all the same`)
    const bad = faults(dir, r, works); if (bad.length) throw new Error(bad.slice(0, 60).join('\n'))
    const why = await lacking(base, r); if (!why) console.log(`release ${r.name}: already in the store`); else if (/counts/.test(why)) throw new Error(`REFUSED: release ${r.name} is closed, and ${why}`)
    else {
      copies(dir, S3_BUCKET, r.set, false); console.log(`sent; now each of the ${r.count} files is read back`); const no = await unseen(dir, base, r, works); if (no.length) throw new Error(`sent, but not all of it can be seen; the release stays unfinished:\n${no.slice(0, 40).join('\n')}`)
      fs.writeFileSync('complete.txt', String(r.count)); try { copy('complete.txt', `s3://${S3_BUCKET}/metal/complete/${r.name}.txt`, [], false) } finally { fs.rmSync('complete.txt') }
      console.log(`release ${r.name}: ${r.count} files are in the store`)
    }
  } else if (what === 'own' && dir) {
    if (S3_PREFIX !== 'metal/' || !S3_BUCKET || !base) throw new Error('S3_BUCKET, S3_PUBLIC_BASE_URL and S3_PREFIX=metal/ are needed: other museums share this bucket')
    const l = Object.entries(works.unpublished ?? {}), bad = ownFaults(dir, works); if (bad.length) throw new Error(bad.join('\n')); if (!(await lacking(base, r))) throw new Error(`release ${r.name} is closed already`)
    for (const [n] of l) { const at = `${base}/metal/${placeOf(`pieces/${n}`, r.set)}`, a = await answer(at, { method: 'HEAD' }); if (typeof a === 'string') throw new Error(`${n}: the store ${a}`); if (!a.ok) copy(...ownCopy(dir, n, S3_BUCKET, r.set), false); const b = await answer(at); if (typeof b === 'string' || !b.ok || sha(Buffer.from(await b.arrayBuffer())) !== works.files[n]) throw new Error(`${n}: sent, but another file is seen there`); console.log(`${n}: in the store`) }
  } else if (what === 'there' || what === 'build') {
    if (what === 'build') { fs.mkdirSync('src/metal/content', { recursive: true }); fs.writeFileSync('src/metal/content/waiting.json', `${JSON.stringify(waiting(works))}\n`) }
    const why = await lacking(base, r)
    if (!why) { if (what === 'build') fs.writeFileSync('assets.json', JSON.stringify({ files: `${base}/metal/files`, works: `${base}/metal/works/${r.set}` })); console.log(`rooms and works: from the store, release ${r.name}`) }
    else if (what === 'build' && process.env.DELIVERY === 'inside') { fs.rmSync('assets.json', { force: true }); console.log(`rooms and works: from public/, as asked (${why})`) }
    else { console.error(`STOPPED: the rooms and works of release ${r.name} are not in the store: ${why}.\nStart the workflow "store" first (Actions → store), then build again. The site that is live is not changed.`); process.exitCode = 1 }
  } else throw new Error('name, dry <folder>, own <folder>, send <folder>, there or build')
}

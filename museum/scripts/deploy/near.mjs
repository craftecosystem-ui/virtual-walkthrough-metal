/**
 * What the museum asks its store for beside the rooms and works as they are: the shapes of the rooms packed for the way, and the large files of the site itself. They stay in the site as well (the shapes in the store,
 * unpacked): what the CDN does not give comes from there (src/metal/engine/direct.ts).
 *   node scripts/deploy/near.mjs name     the release these files belong to: a hash of their names and contents, and of how they are packed
 *   node scripts/deploy/near.mjs dry      fetches the shapes from the store, packs them, has the same copy commands say what they would send, and compares. Sends nothing; needs the aws command and S3_PUBLIC_BASE_URL, but no key
 *   node scripts/deploy/near.mjs send     copies them to s3://S3_BUCKET/metal/near/<release>/, fetches each as a visitor's browser would and compares it, and only then writes complete.json there: from then on the release is closed
 *   node scripts/deploy/near.mjs there    whether the store holds this release; changes nothing
 *   node scripts/deploy/near.mjs build    after `pieces.mjs build`, before `next build` on Vercel: adds the address to assets.json. If the store does not hold this release the build STOPS and the site that is live stays live.
 *                                         NEAR=without builds without it: then the museum asks for the rooms as they are, and for the site's own files at the site
 * Shapes and tables are packed once, here, with brotli at its best; what that does not make smaller goes as it is. Pictures and sounds are packed already.
 * Other live museums share the bucket: `send` can only add. Every command goes through refused(), and every copy carries --no-overwrite, with which the bucket itself refuses a name that is taken.
 */
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import zlib from 'node:zlib'
import { files as named } from './rooms.mjs'

export const TYPES = { glb: 'model/gltf-binary', ktx2: 'image/ktx2', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', bin: 'application/octet-stream', mp3: 'audio/mpeg', mp4: 'video/mp4', webm: 'video/webm' }
const STAGE = '.next/near', YEAR = 'public, max-age=31536000, immutable', RECIPE = 'glb bin br11 w24', PACKED = ['glb', 'bin'], ONCE = ['--no-overwrite', '--only-show-errors', '--cache-control', YEAR]
const sha = (b) => createHash('sha256').update(b).digest('hex'), kind = (f) => path.extname(f).slice(1), slash = (f) => f.replaceAll('\\', '/')

/** The site's own files that are sent, by the name they get there: everything in public/world, public/film and public/sound that is no list and no licence, the film of the opening page, and the table of the market. */
export function own(root = '.') {
  const all = new Map(), take = (name, at) => all.set(name, at)
  for (const k of ['world', 'film', 'sound']) { const d = path.join(root, 'public', k); if (fs.existsSync(d)) for (const e of fs.readdirSync(d, { recursive: true, withFileTypes: true })) if (e.isFile() && !/\.(json|txt)$/.test(e.name)) { const f = path.join(e.parentPath, e.name); take(slash(path.relative(path.join(root, 'public'), f)), f) } }
  for (const f of ['brand/landing/hero.webm', 'brand/landing/hero.mp4']) if (fs.existsSync(path.join(root, 'public', f))) take(f, path.join(root, 'public', f))
  const table = path.join(root, 'src/metal/market/table.bin'); if (fs.existsSync(table)) take('market/table.bin', table)
  return new Map([...all].sort(([a], [b]) => (a < b ? -1 : 1)))
}
/** The shapes of the rooms that the index names. Each name carries the beginning of the sum of what is in it. */
export const shapes = (index) => [...named(index)].filter((u) => u.startsWith('/rooms/') && u.endsWith('.glb')).map((u) => u.slice(1)).sort()
export function releaseOf(sums, glbs) { const h = createHash('sha256').update(RECIPE); for (const [f, s] of sums) h.update(`${f}\0${s}\0`); for (const f of glbs) h.update(`${f}\0`); return h.digest('hex').slice(0, 12) }
/** This checkout's release: what it is called, the sums of the site's own files, the names of the shapes. */
export function here(root = '.') { const files = own(root), sums = new Map([...files].map(([f, at]) => [f, sha(fs.readFileSync(at))])), glbs = shapes(JSON.parse(fs.readFileSync(path.join(root, 'public/rooms/index.json'), 'utf8'))); return { files, sums, glbs, name: releaseOf(sums, glbs) } }

/** Why this command must not be run, or nothing. */
export function refused([verb, from, to, ...flags]) {
  if (verb !== 'cp') return `"${verb}" is not a copy: files are only ever added`
  if (/^s3:/.test(from)) return 'it would copy out of the bucket'
  const key = /^s3:\/\/[a-z0-9.-]+\/(.*)$/.exec(to)?.[1]
  if (!key || !/^metal\/near\/[0-9a-f]{12}(\/complete\.json)?$/.test(key)) return `${to} is not the folder of a release under metal/near/`
  if (!flags.includes('--no-overwrite')) return 'it could overwrite a file that is there'
  if (flags.some((f) => /^--(delete|acl|grants)/.test(f))) return 'it would do more than add files'
  return ''
}
function copy(from, to, flags, dry = false) {
  const a = ['cp', from, to, ...flags, ...ONCE.filter((f) => !dry || f !== '--only-show-errors')], no = refused(a); if (no) throw new Error(`REFUSED: aws s3 ${a.slice(0, 3).join(' ')}: ${no}`)
  return spawnSync('aws', ['s3', ...a, ...(dry ? ['--dryrun', '--no-sign-request'] : [])], dry ? { encoding: 'utf8', maxBuffer: 1e8 } : { stdio: 'inherit' })
}
async function each(list, n, f) { const l = [...list]; await Promise.all(Array.from({ length: n }, async () => { while (l.length) await f(l.shift()) })) }
const ask = async (u) => { let e; for (let k = 0; k < 4; k++) { if (k) await new Promise((ok) => setTimeout(ok, 1000 * k)); try { const r = await fetch(u, { headers: { origin: 'https://great-bell.vercel.app', 'accept-encoding': 'br' } }); if (r.status < 500) return r; e = new Error(`answers ${r.status}`) } catch (x) { e = x } } throw e }

/** What a visitor must get, and what it weighs on the way: { file: { sha, size, sent, br } }. Lays the files out as they are sent, a folder for each kind. */
async function stage(r, base) {
  const top = path.join(STAGE, r.name), squeeze = promisify(zlib.brotliCompress), told = {}, bad = []; fs.rmSync(top, { recursive: true, force: true })
  await each([...r.files.keys(), ...r.glbs], 4, async (f) => {
    let b; if (r.files.has(f)) b = fs.readFileSync(r.files.get(f)); else { const a = await ask(`${base}/metal/files/${f}`); if (!a.ok) { bad.push(`${f}: the store answers ${a.status}`); return } b = Buffer.from(await a.arrayBuffer()); if (sha(b).slice(0, 8) !== f.split('.').at(-2)) { bad.push(`${f}: another file than its name says`); return } }
    let z = PACKED.includes(kind(f)) ? await squeeze(b, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_LGWIN]: 24, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: b.length } }) : null
    if (z && sha(zlib.brotliDecompressSync(z)) !== sha(b)) throw new Error(`${f}: what was packed does not unpack to the same`); if (z && z.length > b.length * 0.97) z = null
    const to = path.join(top, z ? 'br' : 'plain', kind(f), f); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, z ?? b); told[f] = { sha: sha(b), size: b.length, sent: (z ?? b).length, br: !!z }
  })
  if (bad.length) throw new Error(bad.join('\n'))
  const groups = ['br', 'plain'].flatMap((how) => Object.keys(TYPES).map((k) => ({ how, k, dir: path.join(top, how, k) }))).filter((g) => fs.existsSync(g.dir)).map((g) => ({ ...g, flags: ['--recursive', '--content-type', TYPES[g.k], ...(g.how === 'br' ? ['--content-encoding', 'br'] : [])] }))
  return { told, groups }
}
/** What is wrong with the head of an answer: a browser must be let have it, know what it is, and keep it. */
export function askew(f, r, br) {
  const h = (k) => r.headers.get(k) ?? '', out = []; if (r.status !== 200) return [`${f}: the CDN answers ${r.status}`]
  if (h('content-type').split(';')[0] !== TYPES[kind(f)]) out.push(`${f}: its type is "${h('content-type')}"`); if ((h('content-encoding') === 'br') !== br) out.push(`${f}: ${br ? 'not said to be packed' : `said to be packed with "${h('content-encoding')}"`}`)
  if (h('access-control-allow-origin') !== '*') out.push(`${f}: no other address may read it`); if (!/immutable/.test(h('cache-control'))) out.push(`${f}: not kept for a year`); return out
}
async function compare(told, at) {
  const bad = []; await each(Object.entries(told), 8, async ([f, x]) => { try { const r = await ask(`${at}/${f}`), head = askew(f, r, x.br); if (head.length) { bad.push(...head); await r.body?.cancel(); return } if (sha(Buffer.from(await r.arrayBuffer())) !== x.sha) bad.push(`${f}: another file lies there`) } catch (e) { bad.push(`${f}: ${e.message}`) } }); return bad
}
/** Nothing if what the store says of the release is what this checkout has, else what is not. */
export function unlike(told, r) { const want = new Set([...r.sums.keys(), ...r.glbs]); return [...new Set([...want, ...Object.keys(told)])].filter((f) => !want.has(f) || !told[f] || (r.sums.has(f) ? told[f].sha !== r.sums.get(f) : told[f].sha?.slice(0, 8) !== f.split('.').at(-2))) }
async function lacking(r, at) {
  const a = await ask(`${at}/complete.json`).catch((e) => e); if (a instanceof Error) return `the store ${a.message}`; if (!a.ok) return `the store answers ${a.status} for near/${r.name}/complete.json`
  const no = unlike(await a.json(), r); return no.length ? `REFUSED: it is closed and holds other files: ${no.slice(0, 5).join(', ')}` : ''
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [what] = process.argv.slice(2), { S3_BUCKET, S3_PREFIX = '', S3_PUBLIC_BASE_URL = '' } = process.env, base = S3_PUBLIC_BASE_URL.replace(/\/$/, ''), r = here(), at = `${base}/metal/near/${r.name}`, mb = (n) => (n / 1e6).toFixed(1), sum = (l, k) => l.reduce((n, x) => n + x[k], 0)
  if (what === 'name') console.log(r.name)
  else if (what === 'build' && !fs.existsSync('assets.json')) console.log('the rooms come from public/, as asked, and so does the rest')
  else if (what === 'build' && process.env.NEAR === 'without') console.log('without the packed shapes in the store, as asked')
  else if (what === 'build' || what === 'there') {
    const why = base ? await lacking(r, at) : 'S3_PUBLIC_BASE_URL is not set'
    if (why) { console.error(`STOPPED: release ${r.name} of the files near the visitor is not in the store: ${why}.\nStart the workflow "store" first (Actions → store, without a number), then build again. The site that is live is not changed.`); process.exitCode = 1 }
    else { if (what === 'build') fs.writeFileSync('assets.json', JSON.stringify({ ...JSON.parse(fs.readFileSync('assets.json', 'utf8')), near: at })); console.log(`shapes and the site's large files: from the store, release ${r.name}`) }
  } else if (what === 'dry' || what === 'send') {
    if (!base) throw new Error('S3_PUBLIC_BASE_URL is needed'); if (what === 'send' && (S3_PREFIX !== 'metal/' || !S3_BUCKET)) throw new Error('S3_BUCKET and S3_PREFIX=metal/ are needed: other museums share this bucket')
    const odd = [...r.files.keys(), ...r.glbs].filter((f) => !/^(world|film|sound|brand|market|rooms)\/([\w-][\w.-]*\/)*[\w-][\w.-]*$/.test(f) || !TYPES[kind(f)]); if (odd.length) throw new Error(`these cannot be sent, their names or kinds are not known: ${odd.join(', ')}`)
    if (what === 'send') { const why = await lacking(r, at); if (!why) { console.log(`release ${r.name}: already in the store`); process.exit(0) } if (/REFUSED/.test(why)) throw new Error(why) }
    const { told, groups } = await stage(r, base), all = Object.values(told)
    for (const g of groups) { const l = Object.entries(told).filter(([f, x]) => kind(f) === g.k && x.br === (g.how === 'br')).map(([, x]) => x); console.log(`${String(l.length).padStart(4)} files  ${mb(sum(l, 'sent')).padStart(6)} MB  ${TYPES[g.k]}${g.how === 'br' ? `, packed with brotli (${mb(sum(l, 'size'))} MB unpacked)` : ''}`) }
    if (what === 'dry') {
      const bad = [], sent = new Map(), to = `s3://dry-run/metal/near/${r.name}`
      for (const g of groups) { const a = copy(g.dir, to, g.flags, true); if (a.status !== 0) throw new Error(`the aws command: ${a.error?.message ?? a.stderr}`); for (const m of a.stdout.matchAll(/^\(dryrun\) upload: .* to (s3:\S+)\s*$/gm)) sent.set(m[1], (sent.get(m[1]) ?? 0) + 1) }
      for (const f in told) if (sent.get(`${to}/${f}`) !== 1) bad.push(`${f}: would be sent ${sent.get(`${to}/${f}`) ?? 0} times`); if (sent.size !== all.length) bad.push(`${sent.size} would be sent, here are ${all.length}`)
      const lies = await ask(`${at}/complete.json`); console.log(`release ${r.name}: ${all.length} files, ${mb(sum(all, 'size'))} MB, ${mb(sum(all, 'sent'))} MB on the way; to <bucket>/metal/near/${r.name}/. The store ${lies.ok ? 'holds it already' : `does not hold it yet (${lies.status})`}. Nothing was sent.`); console.log(`${[...sent.keys()].slice(0, 4).join('\n')}\n…`)
      if (bad.length) { console.error(bad.slice(0, 60).join('\n')); process.exit(1) }
    } else {
      for (const g of groups) if (copy(g.dir, `s3://${S3_BUCKET}/metal/near/${r.name}`, g.flags).status !== 0) { console.error('the copy ended with an error; what is there stays, and the same command goes on from it'); process.exit(1) }
      const bad = await compare(told, at); if (bad.length) { console.error(`${bad.slice(0, 60).join('\n')}\nNOT closed: ${bad.length} of ${all.length} files are not as they should be. No build uses this release.`); process.exit(1) }
      fs.writeFileSync('complete.json', JSON.stringify(told)); let ok = false; try { ok = copy('complete.json', `s3://${S3_BUCKET}/metal/near/${r.name}/complete.json`, ['--content-type', 'application/json']).status === 0 } finally { fs.rmSync('complete.json') } if (!ok) process.exit(1)
      console.log(`release ${r.name}: ${all.length} files sent, fetched again and found the same`)
    }
  } else throw new Error('name, dry, send, there or build')
}

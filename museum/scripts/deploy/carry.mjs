/**
 * Which rooms are the same as in an earlier run: their packed room is taken over from there (rooms.yml) and not packed again.
 *   node scripts/deploy/carry.mjs '["brass","iron"]'          prints carried={"iron":52148477872}
 *   node scripts/deploy/carry.mjs same <museum> <museum>      says for two states of the repository which rooms are the same
 * A room is the same when everything that its packing reads is the same: its entry in sources.json with the sums of its archives, its later lists of lamps, stands and tones, what the tables of the
 * museum say of its stands and works, and the packer with all that it imports. In doubt a room is packed again. When GitHub does not answer, every room is packed.
 */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { patient } from './patient.mjs'

const START = ['scripts/rooms/pack.mjs', 'scripts/deploy/rooms.mjs'], ENDS = ['', '.ts', '.tsx', '.mjs', '.js', '/index.ts'], PLAN = 'src/metal/world/drawn.json', head = (s) => s.split('-')[0]
const isFile = (f) => fs.existsSync(f) && fs.statSync(f).isFile()

/** The packer and every file of the museum that it imports, whatever the way. A file that cannot be found is an error: something would be read that nobody compares. */
export function codeOf(root) {
  const seen = new Set(), go = (f) => {
    if (seen.has(f)) return; seen.add(f); if (f.endsWith('.json')) return
    for (const [, m] of fs.readFileSync(path.join(root, f), 'utf8').matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)['"]((?:\.{1,2}|@)\/[^'"]+)['"]/g)) {
      const base = m.startsWith('@/') ? path.posix.join('src', m.slice(2)) : path.posix.join(path.posix.dirname(f), m), at = ENDS.map((e) => base + e).find((x) => isFile(path.join(root, x)))
      if (!at) throw new Error(`${f} imports ${m}, which is not there`); go(at)
    }
  }
  START.forEach(go); return [...seen].sort()
}

/** Everything that the packing of the room `id` reads, but for the code. */
export function readBy(root, id) {
  const json = (f, or) => { const at = path.join(root, f); return isFile(at) ? JSON.parse(fs.readFileSync(at, 'utf8')) : or }, rooms = json('scripts/deploy/sources.json').rooms, r = rooms[id]; if (!r) return undefined
  const plan = json(PLAN), added = json('scripts/rooms/added.json', {})[id], stands = plan.stands.filter((s) => head(s.room) === head(id) || head(s.id) === head(id)), mine = new Set(stands.map((s) => s.id))
  const works = json('src/metal/world/collection.json').filter((w) => mine.has(w.slot) || head(w.slot) === head(id)), dims = json('src/metal/content/dims.json'), ids = works.map((w) => w.model.replace(/^\/pieces\//, '')), { stands: _, finished: __, ...drawn } = plan
  return {
    entry: r, around: added?.rim ? rooms.outside : undefined, lists: ['beams', 'stands', 'skins'].map((k) => json(`scripts/rooms/${k}/${id}-${r.bake}.json`, null)), added, captures: json('scripts/rooms/captures.json', {})[id], waits: json('scripts/rooms/waiting.json', []).includes(id),
    stands, works, dims: ids.map((k) => [k, dims[k] ?? null]), drawn, beside: json('src/metal/world/beside.json', null), rests: json('src/metal/world/rests.json', null), held: json('scripts/pieces/held.json', null), refused: json('scripts/pieces/refused.json', null),
  }
}
const sha = (s) => createHash('sha256').update(s).digest('hex')
/** One line for the packer: the plan is left out, for `readBy` compares it stand by stand. Line ends are those of the machine and say nothing. */
export const codePrint = (root) => sha([...codeOf(root).filter((f) => f !== PLAN), 'package-lock.json'].map((f) => `${f} ${sha(fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n'))}`).join('\n'))
/** A change of the packer that reaches only some rooms, by the prints of the packer before and after it. Any further change of the packer has another print, and every room is packed again. */
export const NARROW = [{ was: 'f491546571b6624abe343056de6e535b8bbf14e4e2473a6d64b655b1f8291da3', now: '4e7282b4739e2fa1dec332ba91e5ad398c0cf19da4998a407c742d9550a3af14', reaches: /^outside$|-up-(east|west)$/ }, // the light of the flights and of the outside: one line in pack.mjs, held by `room.alone` and the name
  { was: '7aae1457d9e06d98e543ac5f0fa86d7db0432ddc76868b36d5f1ac97d8a596ac', now: '4e7282b4739e2fa1dec332ba91e5ad398c0cf19da4998a407c742d9550a3af14', reaches: /(?!)/ }] // packages of 30 December 2026: only those that the packer does not load, so no room is another one
export const sameRooms = (a, b, ids, narrow = NARROW) => {
  const x = codePrint(a), y = codePrint(b), n = x === y ? undefined : narrow.find((k) => k.was === x && k.now === y); if (x !== y && !n) return []
  return ids.filter((id) => { if (n?.reaches.test(id)) return false; const p = readBy(a, id), q = readBy(b, id); return p && q && JSON.stringify(p) === JSON.stringify(q) })
}

const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
/** A packing may run beside another one under a branch of its own; what was packed on this branch counts there too. */
export const HOME = ['site/pack-14', 'site/pack-13', 'site/pack-12', 'site/pack-11', 'site/pack-10', 'site/pack-9', 'site/pack-8', 'site/hold-light', 'site/pack-7', 'site/pack-6', 'site/pack-5', 'site/pack-4', 'site/pack-3', 'site/pack-2', 'site/take-over']
async function carried(ids) {
  const { GITHUB_REPOSITORY: repo, GITHUB_REF_NAME: branch, GITHUB_TOKEN: token, GITHUB_RUN_ID: own } = process.env, headers = { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json' }
  const ask = async (at) => { const r = await patient(`https://api.github.com/repos/${repo}${at}`, { headers }); if (!r.ok) throw new Error(`${at.split('?')[0]}: ${r.status}`); return r }, get = async (at) => (await ask(at)).json()
  const runs = (await Promise.all([...new Set([branch, ...HOME])].map((b) => get(`/actions/workflows/rooms.yml/runs?branch=${encodeURIComponent(b)}&per_page=${b === branch ? 8 : 4}`)))).flatMap((x) => x.workflow_runs).filter((r) => String(r.id) !== own).sort((a, b) => b.id - a.id), out = {}, trees = new Map()
  for (const r of runs) {
    const left = ids.filter((id) => !out[id]); if (!left.length) break
    const kept = []; for (let page = 1; ; page++) { const { artifacts } = await get(`/actions/runs/${r.id}/artifacts?per_page=100&page=${page}`); kept.push(...artifacts.filter((a) => !a.expired).map((a) => a.name)); if (artifacts.length < 100) break }
    const there = left.filter((id) => kept.includes(`room-${id}`)); if (!there.length) continue
    if (!trees.has(r.head_sha)) {
      const hold = fs.mkdtempSync(path.join(os.tmpdir(), 'was-')), tar = path.join(hold, 'all.tar.gz'); fs.writeFileSync(tar, Buffer.from(await (await ask(`/tarball/${r.head_sha}`)).arrayBuffer()))
      const x = spawnSync('tar', ['-xzf', tar, '-C', hold, '--strip-components=1', '--wildcards', '*/museum/scripts/*', '*/museum/src/*', '*/museum/package-lock.json'], { stdio: 'inherit' }); if (x.status !== 0) throw new Error(`the state ${r.head_sha} is not unpacked`); fs.rmSync(tar); trees.set(r.head_sha, path.join(hold, 'museum'))
    }
    for (const id of sameRooms(trees.get(r.head_sha), HERE, there)) out[id] = r.id
  }
  return out
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [what, a, b] = process.argv.slice(2)
  if (what === 'same' && a && b) { const ids = Object.keys(JSON.parse(fs.readFileSync(path.join(b, 'scripts/deploy/sources.json'), 'utf8')).rooms), s = sameRooms(a, b, ids); console.log(`${s.length} of ${ids.length} rooms are the same: ${s.join(' ')}`); if (codePrint(a) !== codePrint(b)) console.log('the packer itself is another one') } else {
    let of = {}; try { of = await carried(JSON.parse(what)) } catch (e) { console.error(`nothing is taken over: ${e.message}`) }
    const ids = JSON.parse(what), n = ids.filter((id) => !of[id]); console.error(`packed: ${n.join(', ') || 'none'}\ntaken over: ${ids.filter((id) => of[id]).map((id) => `${id} (${of[id]})`).join(', ') || 'none'}`); console.log(`carried=${JSON.stringify(of)}`)
  }
}

/**
 * Where the pictures lie that earlier runs have packed already, asked once for all rooms and not by every machine for itself: that alone used up what GitHub answers in an hour.
 *   node scripts/deploy/skins.mjs '["brass","iron"]'      prints pictures={"brass":"123 456", ...}, the numbers of artifacts (rooms.yml fetches them)
 * It only saves time. When GitHub does not answer, every room makes its pictures itself.
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { HOME } from './carry.mjs'
import { patient } from './patient.mjs'

/** The largest, for every run hands on what it was given and adds its own while a stopped one keeps little; and the newest, if that is another. */
export function chosen(artifacts, branches) {
  const have = artifacts.filter((a) => !a.expired && branches.includes(a.workflow_run?.head_branch)), most = have.reduce((m, a) => (!m || a.size_in_bytes > m.size_in_bytes ? a : m), undefined), last = have.reduce((m, a) => (!m || a.id > m.id ? a : m), undefined)
  return [...new Set([most, last].filter(Boolean).map((a) => a.id))]
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { GITHUB_REPOSITORY: repo, GITHUB_REF_NAME: branch, GITHUB_TOKEN: token } = process.env, rooms = JSON.parse(process.argv[2]), left = [...rooms], of = {}
  const one = async () => { for (let id; (id = left.pop());) try { const r = await patient(`https://api.github.com/repos/${repo}/actions/artifacts?name=skins-${id}&per_page=100`, { headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json' } }); if (!r.ok) throw new Error(String(r.status)); of[id] = chosen((await r.json()).artifacts, [branch, ...HOME]).join(' ') } catch (e) { console.error(`${id}: its earlier pictures are not found: ${e.message}`) } }
  await Promise.all([one(), one(), one(), one()])
  console.error(`earlier pictures for ${rooms.filter((r) => of[r]).length} of ${rooms.length} rooms`); console.log(`pictures=${JSON.stringify(of)}`)
}

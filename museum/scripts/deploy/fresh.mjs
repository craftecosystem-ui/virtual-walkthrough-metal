/**
 * Which rooms of the list have a bake that no run of this branch has packed yet: only their pictures are shared out to several machines beforehand (rooms.yml).
 *   node scripts/deploy/fresh.mjs '["brass","iron"]' 6     prints shares=[{"room":"iron","share":"1/6"}, ...]
 * It only saves time. When GitHub does not answer, nothing is shared out and every room makes its pictures itself.
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { list } from './gather.mjs'

/** `runs`: the lists of earlier runs, each with the names of what the run kept. A room was packed there if its packed room is kept and the bake was the same. */
export const fresh = (rooms, now, runs) => rooms.filter((r) => !runs.some((x) => x.kept.includes(`room-${r}`) && x.rooms?.[r]?.bake === now.rooms[r].bake))
export const shared = (rooms, n) => rooms.flatMap((room) => Array.from({ length: n }, (_, i) => ({ room, share: `${i + 1}/${n}`, name: `${room}-${i + 1}` })))

async function earlier() {
  const { GITHUB_REPOSITORY: repo, GITHUB_REF_NAME: branch, GITHUB_TOKEN: token } = process.env, base = `https://api.github.com/repos/${repo}`
  const get = async (at, accept = 'application/vnd.github+json') => { const r = await fetch(base + at, { headers: { authorization: `Bearer ${token}`, accept } }); if (!r.ok) throw new Error(`${at.split('?')[0]}: ${r.status}`); return r.json() }
  const { workflow_runs: runs } = await get(`/actions/workflows/rooms.yml/runs?branch=${encodeURIComponent(branch)}&per_page=12`), out = []
  for (const r of runs) { const { artifacts } = await get(`/actions/runs/${r.id}/artifacts?per_page=100`), kept = artifacts.filter((a) => !a.expired).map((a) => a.name); if (kept.some((k) => k.startsWith('room-'))) out.push({ kept, rooms: (await get(`/contents/museum/scripts/deploy/sources.json?ref=${r.head_sha}`, 'application/vnd.github.raw+json')).rooms }) }
  return out
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const rooms = JSON.parse(process.argv[2]), n = Number(process.argv[3] ?? 6); let of = []
  try { of = fresh(rooms, list(), await earlier()) } catch (e) { console.error(`nothing is shared out: ${e.message}`) }
  console.error(of.length ? `new bakes: ${of.join(', ')}` : 'no new bake'); console.log(`shares=${JSON.stringify(shared(of, n))}`)
}

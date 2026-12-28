/**
 * Before the packed rooms are laid together: a skin that several rooms share may lie in two versions, because their makers took it from two archives. Each room keeps the version it was
 * baked and looked at with; the version of fewer rooms gets a name of its own, the shared name and the beginning of its sum.
 *   node scripts/deploy/apart.mjs <folder of parts>
 */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/** `parts`: [{ id, room: { skins: { name in the room: key } }, skins: { key: skin } }]. Gives the parts with their new keys, and what was renamed. */
export function apart(parts) {
  const by = new Map(), told = []
  for (const p of parts) for (const [k, s] of Object.entries(p.skins)) { const own = by.get(k) ?? by.set(k, new Map()).get(k), v = JSON.stringify(s); own.set(v, [...(own.get(v) ?? []), p.id]) }
  const to = new Map(); for (const [k, own] of by) if (own.size > 1) { const [, ...rest] = [...own].sort(([a, x], [b, y]) => y.length - x.length || (a < b ? -1 : 1)); for (const [v, ids] of rest) { const name = `${k}-${createHash('sha256').update(v).digest('hex').slice(0, 7)}`; if (by.has(name)) throw new Error(`the name ${name} is taken`); to.set(`${k} ${v}`, name); told.push(`${name}: ${k} of ${ids.sort().join(', ')}`) } }
  const named = (p, k) => to.get(`${k} ${JSON.stringify(p.skins[k])}`) ?? k
  return { told, parts: parts.map((p) => ({ ...p, room: { ...p.room, skins: Object.fromEntries(Object.entries(p.room.skins).map(([n, k]) => [n, p.skins[k] ? named(p, k) : k])) }, skins: Object.fromEntries(Object.entries(p.skins).map(([k, s]) => [named(p, k), s])) })) }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const from = process.argv[2], at = ['.', ...fs.readdirSync(from).sort()].map((d) => path.join(from, d, 'part.json')).filter((f) => fs.existsSync(f)), was = at.map((f) => JSON.parse(fs.readFileSync(f, 'utf8'))), { parts, told } = apart(was)
  parts.forEach((p, i) => { if (JSON.stringify(p) !== JSON.stringify(was[i])) fs.writeFileSync(at[i], `${JSON.stringify(p, null, 1)}\n`) }); console.log(told.length ? `shared skins in several versions:\n${told.join('\n')}` : 'every shared skin has one version')
}

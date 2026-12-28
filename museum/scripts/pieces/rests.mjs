import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// node scripts/pieces/rests.mjs [sources.json ...]   checks the supports of the works: src/metal/world/rests.json against public/pieces/<id>.rest.glb, and that no support of a delivery is left out
const about = (b) => { if (b.length < 20 || b.toString('latin1', 0, 4) !== 'glTF' || b.readUInt32LE(8) !== b.length) return null; try { return JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))) } catch { return null } }

/** All that is wrong with the supports; empty when all is well. `read` gives the bytes of a file, or null when it is not there. A support that lies in an archive although the room holds the work (held.json) is never asked for and does no harm. */
export function restFaults(rests, pieces, files, read, held = HELD) {
  const out = [], by = new Map(pieces.map((p) => [p.id, p])), known = new Set(rests)
  if (known.size < rests.length) out.push('a support is listed twice')
  for (const f of files) if (f.endsWith('.rest.glb') && !known.has(f.slice(0, -9)) && !held[f.slice(0, -9)]) out.push(`${f}: there, but not in rests.json`)
  for (const id of known) {
    const p = by.get(id); if (!p) { out.push(`${id}: a support for a work that is not in the collection`); continue }
    if (!(p.own?.shift?.[1] > 0)) out.push(`${id}: has a support but is not raised (own.shift)`)
    const b = read(`${id}.rest.glb`); if (!b) { out.push(`${id}: the support is missing`); continue }
    const g = about(b); if (!g) { out.push(`${id}: the support is no whole glb`); continue }
    if (g.meshes?.length !== 1) out.push(`${id}: ${g.meshes?.length ?? 0} meshes in the support, one is meant`); if (g.images?.length) out.push(`${id}: the support has pictures`)
  }
  return out
}

/** Works whose support stays out because the room itself holds them, with the stand, its top in metres and the lean in degrees that the holder was built for. */
export const HELD = JSON.parse(fs.readFileSync(new URL('held.json', import.meta.url), 'utf8'))
/** The supports a delivery speaks of: its list `supports`, and every `<id>.rest.glb` in the words of its works. */
export function supportsOf(given) {
  const works = Array.isArray(given) ? given : (given.works ?? []), told = works.flatMap((w) => [...JSON.stringify(w).matchAll(/([\w-]+(?:\.[\w-]+)*)\.rest\.glb/g)].map((m) => m[1]))
  return [...new Set([...(given.supports ?? []).map((s) => s.of), ...told])]
}
/** Supports of a delivery that nobody took and no room holds. */
export const leftOut = (given, rests, held = HELD) => supportsOf(given).filter((id) => !rests.includes(id) && !held[id]).map((id) => `${id}: its support is in the delivery, but neither in rests.json nor held by its room (held.json)`)
const leanOf = (s) => (s.pose ? (Math.acos(Math.max(-1, Math.min(1, s.pose[1][1]))) * 180) / Math.PI : (s.tilt?.by ?? 0))
/** Holders of a room that no longer fit what was written down, by the stands the room has now. */
export function heldFaults(stands, rests = [], held = HELD) {
  const out = []
  for (const [id, h] of Object.entries(held)) {
    if (rests.includes(id)) out.push(`${id}: held by its room and on a support of its own, one of the two is too much`)
    const s = stands[h.stand]; if (!s) continue
    if (s.work && s.work !== id) out.push(`${h.stand}: held.json has ${id} there, the room ${s.work}`); else if (Math.abs(s.top - h.top) > 0.0005 || Math.abs(leanOf(s) - h.lean) > 0.5) out.push(`${id}: ${h.stand} has its top at ${s.top} m and a lean of ${leanOf(s).toFixed(1)} degrees, the holder was measured at ${h.top} m and ${h.lean} degrees; measure it again`)
  }
  return out
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const at = (f) => new URL(`../../${f}`, import.meta.url), json = (f) => JSON.parse(fs.readFileSync(at(f), 'utf8')), dir = fileURLToPath(at('public/pieces')), rests = json('src/metal/world/rests.json')
  const faults = restFaults(rests, json('src/metal/world/collection.json'), fs.readdirSync(dir), (f) => { const p = path.join(dir, f); return fs.existsSync(p) ? fs.readFileSync(p) : null })
  faults.push(...process.argv.slice(2).flatMap((f) => leftOut(JSON.parse(fs.readFileSync(f, 'utf8')), rests)), ...heldFaults(Object.assign({}, ...Object.values(json('public/rooms/index.json').rooms).map((r) => r.stands ?? {})), rests))
  console.log(faults.length ? faults.join('\n') : `${rests.length} supports, all well`); process.exit(faults.length ? 1 : 0)
}

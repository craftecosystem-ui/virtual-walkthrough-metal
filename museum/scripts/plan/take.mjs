import fs from 'node:fs'
import path from 'node:path'
import { oldPlaces } from './moving.mjs'

const from = process.argv[2], to = process.argv[3] ?? 'src/metal/world/drawn.json'
if (!from) { console.error('node scripts/plan/take.mjs <plan.json> [to]'); process.exit(1) }
const plan = JSON.parse(fs.readFileSync(from, 'utf8'))
/** Works that are not to be shown: a stand that bears the name of one is left out, and so is a stand that waits for its room to be built with it (`waiting`). */
const refused = JSON.parse(fs.readFileSync(new URL('../pieces/refused.json', import.meta.url), 'utf8'))
/** The plan names the places of the crown after the works they were drawn for; the room and the works know them by number, in the order of the plan. A place whose work is refused keeps its number. */
const crown = new Map(plan.stands.filter((s) => s.level === 'crown').map((s, i) => [s.id, `crown-${i + 1}`]))
const mm = (q) => (Array.isArray(q) ? q.map(mm) : typeof q === 'number' ? Math.round(q * 1e3) / 1e3 : q)
const far = ([x, z], [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - ax - dx * t, z - az - dz * t) }
const thin = (p, by) => { let most = 0, at = 0; for (let i = 1; i < p.length - 1; i++) { const d = far(p[i], p[0], p[p.length - 1]); if (d > most) { most = d; at = i } } return most <= by ? [p[0], p[p.length - 1]] : [...thin(p.slice(0, at + 1), by).slice(0, -1), ...thin(p.slice(at), by)] }
const ring = (p, by = 0.004) => { let k = 0, most = 0; p.forEach((q, i) => { const d = Math.hypot(q[0] - p[0][0], q[1] - p[0][1]); if (d > most) { most = d; k = i } }); return mm([...thin(p.slice(0, k + 1), by).slice(0, -1), ...thin([...p.slice(k), p[0]], by).slice(0, -1)]) }

const rooms = plan.voids.map((v) => ({ id: v.id, name: v.name, level: v.level, y: v.floor, ...(v.h ? { h: v.h } : {}), ...(v.way ? { way: true } : {}), ...(v.ramp ? { ramp: v.ramp } : {}), p: ring(v.poly), ...(v.hole ? { hole: ring(v.hole) } : {}) }))
const had = fs.existsSync(to) ? JSON.parse(fs.readFileSync(to, 'utf8')).finished : undefined
const out = {
  eye: plan.eye, floors: plan.floors, order: plan.order, post: plan.post, shaft: plan.shaft, gong: mm(Object.values(plan.gong)).reduce((o, v, i) => ({ ...o, [Object.keys(plan.gong)[i]]: v }), {}), gate: plan.gate, chain: plan.chain, start: plan.start,
  rooms, doors: plan.doors.map((d) => ({ ...d, p: mm(d.p), q: mm(d.q) })), links: plan.links,
  legs: plan.legs.map((l) => ({ from: l.from, to: l.to, side: l.side, wide: l.wide, line: mm(l.line.filter((_, i) => i % 3 === 0)) })),
  stairs: (plan.stairs ?? []).map((l) => ({ side: l.side, wide: l.wide, line: mm(l.line.filter((_, i) => i % 3 === 0)) })),
  stands: plan.stands.filter((s) => !s.waiting && !refused.some((id) => s.id.endsWith(id))).map((s) => ({ ...s, id: crown.get(s.id) ?? s.id, x: mm(s.x), z: mm(s.z) })), solids: (plan.solids ?? plan.cymbals.map((c) => ({ level: 'mouth', poly: c.poly }))).filter((s) => !s.post).map((s) => ({ level: s.level, p: ring(s.poly) })),
  profile: mm(plan.profile), roof: mm(plan.lampRoof), orbits: plan.orbits, sphere: plan.sphere, bells: plan.bells.map((b) => ({ id: b.id, name: b.name, craft: b.craft, az: b.az, centre: mm(b.centre), lip: b.lip, high: b.high })), ...(had && { finished: had }),
}
for (const t of oldPlaces(plan.stands)) console.warn(t)
fs.mkdirSync(path.dirname(to), { recursive: true })
const text = JSON.stringify(out).replace(/("(?:rooms|doors|links|legs|stairs|stands|solids|profile|roof|bells)":)/g, '\n$1').replace(/(\},)(?=\{"(?:id|level|from)")/g, '$1\n') + '\n'
fs.writeFileSync(to, text)
console.log(`${to}: ${rooms.length} rooms, ${out.doors.length} doors, ${out.stands.length} stands, ${(text.length / 1e3).toFixed(0)} kB, ${rooms.reduce((n, r) => n + r.p.length, 0)} points of ${plan.voids.reduce((n, v) => n + v.poly.length, 0)}`)

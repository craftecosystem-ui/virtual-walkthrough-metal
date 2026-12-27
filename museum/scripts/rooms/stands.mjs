/** New places for the stands of a room. Names and numbers stay; only the place changes. */
const FIELDS = ['id', 'room', 'level', 'x', 'z', 'r', 'floor', 'sacred', 'image', 'herald']
const cm = (v) => `${(v * 100).toFixed(1)} cm`
const inside = (p, x, z) => { let on = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) on = !on; return on }
const toEdge = (p, x, z) => p.reduce((best, a, i) => { const b = p[(i + 1) % p.length], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)) }, 1e9)

/** The rows of a list: an array, { stands: [...] } such as a whole plan.json, or { name: { x, z } }. */
export function rowsOf(list) {
  if (Array.isArray(list)) return list
  if (Array.isArray(list?.stands)) return list.stands
  const map = list?.stands ?? list; if (map && typeof map === 'object' && Object.values(map).length && Object.values(map).every((v) => v && typeof v === 'object' && !Array.isArray(v))) return Object.entries(map).map(([id, v]) => ({ id, ...v }))
  throw new Error('the list of positions must be an array of { id, x, z }, a { stands: [...] } or { name: { x, z } }')
}

/** Everything wrong with a list, and the plan with the new places. `told`: the stands as the room's own file has them. */
export function placed(plan, room, list, told) {
  const own = plan.stands.filter((s) => s.room === room), names = own.map((s) => s.id), all = rowsOf(list).filter((r) => !r.waiting), other = new Set(plan.stands.filter((s) => s.room !== room).map((s) => s.id)), rows = all.filter((r) => !other.has(r.id)), faults = [], notes = [], seen = new Map()
  if (!own.length) return { faults: [`the plan has no stands in "${room}"`], notes, plan }
  for (const [i, r] of rows.entries()) { if (typeof r.id !== 'string' || !r.id) { faults.push(`row ${i + 1} has no name (id)`); continue } if (!names.includes(r.id)) { faults.push(`${r.id}: no such stand in ${room}; known are ${names.join(', ')}`); continue } if (seen.has(r.id)) { faults.push(`${r.id}: named twice`); continue } seen.set(r.id, r) }
  const outline = plan.rooms.find((v) => v.id === room)?.p, next = []
  for (const s of own) {
    const r = seen.get(s.id); if (!r) { faults.push(`${s.id}: missing from the list of positions`); continue }
    const bad = ['x', 'z'].filter((k) => !Number.isFinite(r[k])).concat(['r', 'floor'].filter((k) => r[k] !== undefined && !Number.isFinite(r[k]))); if (bad.length) { faults.push(`${s.id}: ${bad.join(' and ')} must be a number, in metres`); continue }
    if (r.floor !== undefined && Math.abs(r.floor - s.floor) > 1e-6) faults.push(`${s.id}: its floor is ${s.floor}, the list says ${r.floor}`)
    const q = { ...s, x: Math.round(r.x * 1e3) / 1e3, z: Math.round(r.z * 1e3) / 1e3, ...(r.r !== undefined && { r: r.r }) }; next.push(q)
    if (outline && !inside(outline, q.x, q.z)) faults.push(`${s.id}: (${q.x}, ${q.z}) lies outside ${room}`); else if (outline && toEdge(outline, q.x, q.z) < q.r - 0.005) notes.push(`${s.id}: its circle of ${cm(q.r)} goes over the edge of the floor by ${cm(q.r - toEdge(outline, q.x, q.z))}`)
    const spare = Object.keys(r).filter((k) => !FIELDS.includes(k)); if (spare.length) notes.push(`${s.id}: ${spare.join(', ')} in the list is not read; turn, tilt and pose belong in the stands of room.json`)
  }
  if (told) {
    for (const n of names) if (!told[n]) faults.push(`${n}: missing from the stands of room.json`); else { if (!Number.isFinite(told[n].top)) faults.push(`${n}: room.json does not say how high its top is`); const q = next.find((s) => s.id === n), at = told[n].at; if (q && at && Math.hypot(at[0] - q.x, at[1] - q.z) > (told[n].work ? 0.15 : 0.05)) faults.push(`${n}: room.json puts it at (${at.join(', ')}), the list at (${q.x}, ${q.z})`) }
    for (const n of Object.keys(told)) if (!names.includes(n) && !told[n].waiting) faults.push(`${n}: in room.json, but the plan has no such stand`)
  }
  for (const [i, a] of next.entries()) for (const b of next.slice(i + 1)) if (Math.hypot(a.x - b.x, a.z - b.z) < 0.02) faults.push(`${a.id} and ${b.id} stand at the same place`)
  const by = new Map(next.map((s) => [s.id, s])); return { faults, notes, moved: next.map((s) => { const w = own.find((o) => o.id === s.id); return { id: s.id, by: Math.hypot(s.x - w.x, s.z - w.z) } }), plan: { ...plan, stands: plan.stands.map((s) => by.get(s.id) ?? s) } }
}

/** Some rooms give the height of a work over their floor, some in the measure of the whole plan (The Fire, whose floor lies at -9 m). The engine wants it over the floor: what lies nearer to the top of the stand is meant. */
const over = (y, top, floor) => { const own = Math.round((y - floor) * 1e4) / 1e4, off = (v) => (Number.isFinite(top) ? Math.abs(v - top) : v >= -0.001 && v < 6 ? 0 : 9); return off(own) < off(y) ? own : y }
/** The height of a second work or an enlargement, which the engine wants in the measure of the whole plan: a room may give it over its floor. */
const whole = ([x, y, z], floor) => [x, y >= floor - 0.05 && y < floor + 6 ? y : Math.round((y + floor) * 1e4) / 1e4, z]
/** A stand may tell the place of its work in `small` and that of an enlargement in `large`. The engine reads the work's place from the stand itself. `floors`: how high the floor of each stand lies. */
export const levelled = (stands, floors = {}) => stands && Object.fromEntries(Object.entries(stands).map(([k, s]) => {
  const { small, large, ...more } = s, floor = floors[k] ?? 0; if (!small) return [k, s.second && !s.second.at && s.at ? { ...s, open: true, second: { ...s.second, at: [s.at[0], Math.round((floor + s.top) * 1e4) / 1e4, s.at[1]] } } : s]
  const clean = (q) => ({ turn: q.turn, ...(q.pose && { pose: q.pose }), ...(q.shift && { shift: q.shift }) }), { pose: _, shift: __, ...rest } = more
  const two = more.second?.small ?? (more.second?.file && more.second), second = two && { work: two.file, at: whole(two.at, floor), ...clean(two), ...(more.second.large && { large: { file: more.second.large.file, at: whole(more.second.large.at, floor), ...clean(more.second.large), scale: more.second.large.scale } }) }
  return [k, { ...rest, ...(second && { ...(!rest.case && { open: true }), second }), top: over(small.at[1], s.top, floor), at: [small.at[0], small.at[2]], ...clean(small), work: small.file, ...(large && { large: { file: large.file, at: whole(large.at, floor), ...clean(large), scale: large.scale } }) }]
}))
/** Enlargements that stand otherwise than the bake has them (`enlarged` in added.json): `turn` in degrees, `back` leant back by so many. Only as long as the bake has the turn that is named in `built`; one that has turned it since then is right. */
export const poised = (stands, enlarged = {}) => stands && Object.fromEntries(Object.entries(stands).map(([k, s]) => {
  const e = enlarged[k]; if (!e || !s.large || s.large.turn !== e.built || s.large.pose) return [k, s]
  const a = (e.back * Math.PI) / 180, c = Math.cos(a), d = Math.sin(a); return [k, { ...s, large: { ...s.large, turn: e.turn, pose: [[1, 0, 0], [0, c, d], [0, -d, c]] } }]
}))
/** The cases that a bake builds towards the middle of the museum and tells no turn of (`radial`: a pattern of their names). The works in a case and what is enlarged beside them come from the collection and from beside.json, not from the room. `drawn`: the stands of the plan. */
export const radial = (stands, pattern, drawn) => stands && Object.fromEntries(Object.entries(stands).map(([k, q]) => {
  const s = new RegExp(`^(?:${pattern})$`).test(k) && drawn.find((d) => d.id === k); if (!s) return [k, q]
  const { works, large, ...one } = q; return [k, { ...(works ? one : q), turn: q.turn ?? Math.round((-Math.atan2(s.x, -s.z) * 18000) / Math.PI) / 100 }]
}))
/** The stands without the names of works that are not to be shown (`refused`): such a stand stays empty, and nothing tells the visitor's machine what the room was built for. A stand that waits (`waiting`) is not there at all; one with a `place` is an empty shelf for a work still to come. */
export const unnamed = (stands, refused) => stands && Object.fromEntries(Object.entries(stands).filter(([, q]) => !q.waiting).map(([k, { place: _place, ...q }]) => { const { second, ...one } = q, s = second && refused.includes(second.work) ? one : q; if (!refused.includes(s.work)) return [k, s]; const { work: _, large: __, ...rest } = s; return [k, rest] }))
/** What is wrong between the stands of a room and the works that belong on them. `says`: the words of a work. */
export function strangers(stands, works, says = () => '') {
  const WORDS = ['', '', 'twice|two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen'], out = []
  for (const [k, s] of Object.entries(stands ?? {}).flatMap(([k, s]) => (s.second ? [[k, s], [k, s.second]] : [[k, s]]))) {
    if (!s.work) continue; const here = works.filter((w) => w.slot === k).map((w) => w.id); if (!here.includes(s.work)) out.push(`${k}: the room was built for ${s.work}, the collection has ${here.join(', ') || 'nothing'} there`)
    if (!s.large) continue; const { file, scale } = s.large; if (!(scale > 1 && scale <= 20)) { out.push(`${k}: an enlargement of ${scale} times`); continue } if (file !== s.work && !file.startsWith(`${s.work}-`)) out.push(`${k}: the enlargement ${file} is not of ${s.work}`)
    const text = says(s.work); if (text && !new RegExp(`enlarged[^.]*\\b(${WORDS[scale] ?? scale}|${scale})\\b`).test(text)) out.push(`${k}: the label of ${s.work} does not say that it is enlarged ${scale} times`)
  }
  return out
}

export const LIMITS = { near: 250000, wanted: 125000, middle: 110000, far: 30000, light: 4096, first: 60 * 1048576 }
/** What a room weighs, held against the limits. Faults stop it, notes do not. */
export function weighed({ near, middle, far, light }, most = LIMITS) {
  const n = (v) => v.toLocaleString('en'), faults = [], notes = []
  if (!(near > 0)) faults.push('room.glb is missing or empty'); if (!(far > 0)) faults.push('far.glb is missing or empty')
  if (near > most.near) faults.push(`room.glb has ${n(near)} triangles, the limit is ${n(most.near)}`); else if (near > most.wanted) notes.push(`room.glb has ${n(near)} triangles; the other bells stay under ${n(most.wanted)}`)
  if (middle > most.middle) faults.push(`the middle step has ${n(middle)} triangles, the limit is ${n(most.middle)}`); if (far > most.far) faults.push(`far.glb has ${n(far)} triangles, the limit is ${n(most.far)}`)
  if (middle >= near) faults.push('the middle step is not lighter than room.glb'); if (far >= (middle || near)) faults.push('far.glb is not lighter than the step before it')
  if (!light) faults.push('light.npy is missing'); else if (light.some((v) => v > most.light)) faults.push(`light.npy is ${light.join(' x ')}, the limit is ${most.light} a side`)
  return { faults, notes }
}

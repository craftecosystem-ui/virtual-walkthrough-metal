import fs from 'node:fs'
import * as P from './plan.mjs'
import * as K from './lib/plan-lib.mjs'
const { at, strip, within } = K, O = [0, 0], { voids, doors, stands } = P.FLAT, k = 1000
const works = JSON.parse(fs.readFileSync(new URL('./works.json', import.meta.url), 'utf8')).totals
const mean = (d) => works[d].triangles / works[d].works, FAR = mean('far'), NEAR = mean('near'), FULL = mean('full')
export const ROOM = { half: 70 * k, hall: 14 * k, landing: 6 * k, way: 12 * k, shaft: 70 * k, gong: 30 * k, post: 24 * k, round: 90 * k, cross: 2 * k, bell: 120 * k, bellFar: 24 * k, hollow: 60 * k, great: 90 * k, rings: 56 * k, chain: 24 * k, gate: 26 * k, start: 6 * k, causeway: 5 * k, stair: 10 * k, lip: 40 * k, stalls: 54 * k, span: 4 * k, crown: 120 * k, steps: 8 * k, fire: 100 * k, sky: 3 * k }
const VIEW = 78, STEP = 1.5, TURNS = 24, REACH = 6, CLOSE = 1.75
const kind = (v) => (P.BELLS.some((b) => b.id === v.id) ? 'bell' : v.id === 'round' ? 'round' : v.id === 'crown' ? 'crown' : /^crown-|high$/.test(v.id) ? 'steps' : /-hall-/.test(v.id) ? 'hall' : /-up-/.test(v.id) ? 'way' : /^cross/.test(v.id) ? 'cross' : /^fire-(east|west)$/.test(v.id) ? 'fire' : /^(chain|gate|start|causeway)$/.test(v.id) ? v.id : /^stair/.test(v.id) ? 'stair' : /^lip/.test(v.id) ? 'lip' : /^(span|landing)/.test(v.id) ? 'span' : /-(east|west)$/.test(v.id) ? 'half' : 'landing')
const levels = Object.fromEntries([...new Set(voids.map((v) => v.level))].map((id) => [id, { rooms: voids.filter((v) => v.level === id), lanes: doors.filter((d) => d.level === id).map((d) => strip(d.p, d.q, d.w)), stands: stands.filter((s) => s.level === id) }]))
const gates = (id) => (P.RINGS.some((r) => r.id === id) || id === 'fire' ? [0, 180].map((a) => strip(at(O, 9.4, a), at(O, 12.6, a), P.GONG.gate)) : [])
const CELL = 0.2, HALF = 165
const paint = (level, open) => { const L = levels[level], n = Math.round((2 * HALF) / CELL), g = new Int16Array(n * n).fill(-1), at2 = (u) => Math.max(0, Math.min(n - 1, Math.floor((u + HALF) / CELL)))
  const fill = (poly, id, over) => { const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]); for (let j = at2(Math.min(...zs)); j <= at2(Math.max(...zs)); j++) for (let i = at2(Math.min(...xs)); i <= at2(Math.max(...xs)); i++) if ((over || g[j * n + i] === -1) && K.inside(poly, (i + 0.5) * CELL - HALF, (j + 0.5) * CELL - HALF)) g[j * n + i] = id }
  L.rooms.forEach((v, i) => { if (!(open === 'air' && (v.stair || kind(v) === 'bell'))) { const xs = v.poly.map((p) => p[0]), zs = v.poly.map((p) => p[1]); for (let j = at2(Math.min(...zs)); j <= at2(Math.max(...zs)); j++) for (let q = at2(Math.min(...xs)); q <= at2(Math.max(...xs)); q++) if (g[j * n + q] === -1 && within(v, (q + 0.5) * CELL - HALF, (j + 0.5) * CELL - HALF)) g[j * n + q] = i } })
  for (const l of L.lanes) fill(l, 900); if (open === true) for (const l of gates(level)) fill(l, 900)
  if (open === 'air') P.BELLS.forEach((b) => { const i = L.rooms.findIndex((v) => v.id === b.id); fill(b.floor, i, true) })
  return (x, z) => g[at2(z) * n + at2(x)] }
const grids = {}, gridOf = (level, open) => (grids[`${level} ${open}`] ??= paint(level, open))
const rays = (level, eye, open) => { const L = levels[level], g = gridOf(level, open), seen = new Map(), far = []
  for (let i = 0; i < 360 / STEP; i++) { const a = i * STEP, hit = new Set(), c = Math.cos(K.rad(a)), s = Math.sin(K.rad(a)); let r = 0.2
    for (; r < 90; r += 0.15) { const x = eye[0] + r * s, z = eye[1] - r * c, d = Math.hypot(x, z); if (open && d < P.SHAFT.r) { if (d < P.POST.r) break; hit.add('shaft'); continue } const v = g(x, z); if (v === -1) break; if (v < 900) hit.add(L.rooms[v].id) }
    seen.set(a, hit); far.push(r) }
  return { seen, far } }
const open = (level, eye) => { const L = levels.mouth, g = gridOf('mouth', 'air'), seen = new Map(), far = []
  for (let i = 0; i < 360 / STEP; i++) { const a = i * STEP, hit = new Set(['sky']), c = Math.cos(K.rad(a)), s = Math.sin(K.rad(a)); let r = 0.2
    for (; r < 160; r += 0.2) { const x = eye[0] + r * s, z = eye[1] - r * c; if (Math.hypot(x, z) < 25.9 || Math.abs(x) > 164 || Math.abs(z) > 164) break; const v = g(x, z); if (v >= 0 && v < 900) hit.add(L.rooms[v].id) }
    seen.set(a, hit); far.push(r) }
  return { seen, far } }
const sum = (level, eye, view, own, mid) => { const ids = new Set(); view.seen.forEach((s, a) => { const d = Math.abs(((a - mid + 540) % 360) - 180); if (d <= VIEW / 2) for (const id of s) ids.add(id) })
  let rooms = 0; for (const id of ids) { if (id === 'sky') { rooms += ROOM.sky; continue } if (id === 'shaft') { rooms += ROOM.shaft + ROOM.gong + ROOM.post; continue } const v = levels[level].rooms.find((q) => q.id === id) ?? levels.mouth.rooms.find((q) => q.id === id), q = kind(v); rooms += q === 'bell' && id !== own ? ROOM.bellFar : ROOM[q] }
  let near = 0, far = 0, full = 0; for (const s of levels[level].stands) { const dx = s.x - eye[0], dz = s.z - eye[1], r = Math.hypot(dx, dz), a = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360, d = Math.abs(((a - mid + 540) % 360) - 180); if (d > VIEW / 2 + 3) continue; const i = Math.round(a / STEP) % view.far.length; if (view.far[i] < r - 0.8) continue; if (r < CLOSE) full = 1; if (r < REACH) near++; else far++ }
  return { ids, rooms, near, far, works: near * NEAR + far * FAR + (full ? FULL - NEAR : 0), full } }
const worst = (list) => list.reduce((a, b) => (b.all > a.all ? b : a)), median = (list) => [...list].sort((a, b) => a.all - b.all)[list.length >> 1]
const beside = (level, id) => stands.filter((s) => s.level === level && (!id || id(s))).flatMap((s) => [0, 60, 120, 180, 240, 300].map((a) => at([s.x, s.z], s.r + 1, a))).filter((e) => levels[level].rooms.some((v) => within(v, ...e)))
const look = (level, walk, view, own = () => null, more = 0, close = beside(level)) => { const near = close.length ? look(level, close, view, own, more, []) : null, eyes = walk;  const out = []; for (const e of eyes) { const s = view(level, e), o = own(e); for (let t = 0; t < TURNS; t++) { const q = sum(level, e, s, o, (t * 360) / TURNS); out.push({ ...q, rooms: q.rooms + more, all: q.rooms + q.works + more, eye: e }) } } return { worst: worst(near ? [...out, near.worst] : out), usual: median(out) } }
const along = (r, step = 2) => { const p = []; for (const path of r) for (let i = 1; i < path.length; i++) { const a = path[i - 1], b = path[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let u = 0; u < d; u += step) p.push([a[0] + ((b[0] - a[0]) * u) / d, a[1] + ((b[1] - a[1]) * u) / d]) } return p }
const deck = [...Array(12)].flatMap((_, i) => [5.2, 7.4, 9.3].map((r) => at(O, r, i * 30)))
const rows = [], add = (where, q, note) => rows.push({ where, usual: q.usual, worst: q.worst, note })
for (const r of [...P.RINGS].reverse()) { add(`On the gong at ring ${r.nr ?? r.name}`, look(r.id, deck, (l, e) => rays(l, e, true), () => null, 0, []), 'gates open north and south'); add(`In ring ${r.nr ?? r.name}, gong elsewhere`, look(r.id, along(P.ROUTES[r.id]), (l, e) => rays(l, e, false)), 'gates shut') ; add(`In ring ${r.nr ?? r.name}, gong at its stop`, look(r.id, along(P.ROUTES[r.id]), (l, e) => rays(l, e, true)), 'gates open') }
const inBell = (e) => P.BELLS.find((b) => Math.hypot(e[0] - b.c[0], e[1] - b.c[1]) < P.BELL.floor)?.id
const low = along(P.ROUTES.mouth), bells = low.filter((e) => inBell(e)), bridges = low.filter((e) => !inBell(e) && Math.hypot(...e) > 26 && Math.hypot(...e) < 52), way = low.filter((e) => Math.hypot(...e) >= 52), round = low.filter((e) => Math.hypot(...e) < 21)
const B = (s) => P.BELLS.some((b) => b.id === s.room), R = (s) => s.room === 'round'
add('In a bell', look('mouth', bells, open, inBell, 0, beside('mouth', B)), 'the neighbours under their lips; the hollow is hidden by the bell'); add('On a bridge between the bells', look('mouth', bridges, open, inBell, ROOM.hollow, []), 'with the hollow of the great bell above'); add('On the chain and at the gate', look('mouth', way, open, inBell, ROOM.great + ROOM.rings, []), 'great bell and its rings')
add('In the Round', look('mouth', round, (l, e) => rays(l, e, false), () => null, ROOM.shaft + ROOM.gong + ROOM.post, beside('mouth', R)), 'the shaft with the gong above')
add('In the crown', look('crown', [...Array(12)].flatMap((_, i) => [4.8, 7, 9].map((r) => at(O, r, i * 30))), (l, e) => rays(l, e, false)), 'leaves shut'); add('In the crown, leaves open', look('crown', [...Array(12)].flatMap((_, i) => [4.8, 7, 9].map((r) => at(O, r, i * 30))), (l, e) => rays(l, e, false), () => null, ROOM.rings + ROOM.sky), 'the ring of fire behind the dancer')
add('At the fire', look('fire', along(P.ROUTES.fire), (l, e) => rays(l, e, true)), 'gong at its stop')
const n = (x) => String(Math.round(x / 1000)), WORD = { shaft: 'shaft with post', way: 'a way in the wall', landing: 'landing', hall: 'hall of the ring', half: 'half of the ring', bell: 'bell', cross: 'bridge', fire: 'casting floor', steps: 'last steps' }
const tell = (ids) => { const c = {}; for (const id of ids) { if (id === 'sky') continue; const v = voids.find((q) => q.id === id), w = id === 'shaft' ? WORD.shaft : WORD[kind(v)] ?? { round: 'the Round', crown: 'the crown', chain: 'chain', gate: 'gate', causeway: 'causeway', start: 'the round of arrival', stair: 'stair', lip: 'lip', span: 'span' }[kind(v)]; c[w] = (c[w] ?? 0) + 1 } return Object.entries(c).map(([w, q]) => (q > 1 ? `${q} × ${w}` : w)).join(', ') }
const text = ['| Place | Usual view | Worst view | of it building | works near + far | seen in the worst view |', '|---|---:|---:|---:|---:|---|', ...rows.map((r) => `| ${r.where} | ${n(r.usual.all)} | ${n(r.worst.all)} | ${n(r.worst.rooms)} | ${r.worst.near} + ${r.worst.far}${r.worst.full ? ', one of them close' : ''} | ${tell(r.worst.ids)}; ${r.note} |`)].join('\n')
fs.writeFileSync(new URL('./out/cost.json', import.meta.url), JSON.stringify({ ROOM, FAR, NEAR, FULL, rows: rows.map((r) => ({ where: r.where, note: r.note, usual: r.usual.all, worst: r.worst.all, rooms: r.worst.rooms, works: r.worst.works, near: r.worst.near, far: r.worst.far, full: r.worst.full, seen: [...r.worst.ids] })) }))
fs.writeFileSync(new URL('./out/cost.txt', import.meta.url), text)
console.log({ FAR: Math.round(FAR), NEAR: Math.round(NEAR), FULL: Math.round(FULL) }); console.log(text)

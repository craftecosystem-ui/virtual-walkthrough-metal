import fs from 'node:fs'
import * as P from './plan.mjs'
import * as K from './lib/plan-lib.mjs'
const { at, inside, lengthOf, offFloor, segment, strip, verify, within } = K
const bad = [...verify(P.plan, P.plan.rules)], said = [], ok = (test, wrong) => { if (!test) bad.push(wrong) }
const { voids, doors, links, stands, solids } = P.FLAT, O = [0, 0]

const foot = K.graph({ ...P.plan, links: links.filter((l) => !l.includes('gong')) }), reach = foot.reach('start')
for (const v of voids) { ok(reach.has(v.id), `${v.id} cannot be reached on foot`); if (v.id !== 'start') ok(foot.degree(v.id) >= 2, `${v.id} is a dead end without the gong`) }
for (let i = 0; i < foot.E.length; i++) { const cut = foot.reach('start', i), lost = voids.filter((v) => !cut.has(v.id)); if (lost.length) ok(foot.E[i].some((n) => ['start', 'chain', 'gate', 'causeway', 'cross-4'].includes(n)), `without the way ${foot.E[i].join(' to ')} one cannot reach ${lost.length} places`) }
said.push(`on foot: ${voids.length} spaces, ${new Set(foot.E.map((e) => [...e].sort().join())).size - foot.nodes.length + 1} loops without the gong`)

const slopes = []
for (const l of P.LEGS) { const s = l.rise / Math.sqrt(l.length ** 2 - l.rise ** 2); slopes.push([l.from, l.side, s]); if (l.to !== 'crown') ok(s <= 0.125, `the ramp from ${l.from} is steep: ${(s * 100).toFixed(1)} %`) }
const edge = (id) => (id === 'fire' ? P.LAY.fire.edge : P.LAY[id].edge)
for (const id of P.ORDER.slice(0, -1)) for (const side of ['west', 'east']) { const g = P.leg(id, side), ring = P.RINGS.find((r) => r.id === id), high = ring?.high ?? (id === 'fire' ? 8 : 7.6)
  for (let t = 0; t <= 1; t += 0.01) { const q = g(t), out = q.r + P.WIDE / 2, inn = q.r - P.WIDE / 2, up = q.y - P.FLOORS[id]
    for (const h of [0, 2.4]) if (q.y + h > P.PROFILE[0][0]) ok(out + 0.3 <= P.within(q.y + h), `the way from ${id} by the ${side} leaves the bell at ${q.az.toFixed(0)}°, ${(q.y + h).toFixed(1)} m: ${(out - P.within(q.y + h)).toFixed(2)} m`)
    if (id === 'lamp') { if (inn < 23) ok(up - 0.4 >= P.LAMP_ROOF(Math.max(11.3, inn)), `the last steps cut the roof of the lamps at ${q.az.toFixed(0)}°: ${(up - 0.4 - P.LAMP_ROOF(inn)).toFixed(2)} m`) }
    const next = P.ORDER[P.ORDER.indexOf(id) + 1]; if (next !== 'crown' && q.y + 2.6 > P.FLOORS[next] - 0.35) ok(inn >= edge(next) + 0.25, `the way from ${id} by the ${side} runs into the floor of ${next} at ${q.az.toFixed(0)}°: ${(inn - edge(next)).toFixed(2)} m`)
    if (id !== 'lamp' && up < high + 0.4) ok(inn >= edge(id) + 0.25, `the way from ${id} by the ${side} runs into the ring at ${q.az.toFixed(0)}°: ${(inn - edge(id)).toFixed(2)} m`) } }
for (const side of ['west', 'east']) for (let t = 0; t <= 1; t += 0.05) { const l = P.ORDER.slice(0, -1).map((id) => P.leg(id, side)(t)); for (let i = 1; i < l.length; i++) if (Math.abs(l[i].r - l[i - 1].r) < P.WIDE) ok(l[i].y - l[i - 1].y >= 3.4, `only ${(l[i].y - l[i - 1].y).toFixed(1)} m between two ways at ${l[i].az.toFixed(0)}°`) }
said.push('slopes: ' + P.ORDER.slice(0, -1).map((id) => `${id} ${(slopes.find((s) => s[0] === id)[2] * 100).toFixed(1)} %`).join(', '))

// Works and stands belong together: every work names its stand, and every work that could be an image made for worship says `worship: true` or `false`
const NAMES = /\b(buddh\w*|bodhisattva|jina|tirthankara|mahavira|shiva|vishnu|krishna|rama|hanuman|ganesha?|devi|durga|kali|lakshmi|sarasvati|parvati|uma|tara|surya|nataraja|bhikshatana|somaskanda|kubera|bhairava|\w*sattva|\w*siddhi|padmapani|avalokite\w*|lokeshvara|mahakala|amitabha|miroku|maitreya|kannon|guanyin|arhat|luohan|garuda|nandi|guru|lama|dorje|saint|christ|crucifix|jesus|madonna|virgin|mary|apostle|angel|gods?|goddess|deity|idol|icon|votive|stupa|hercules|herakles|athena|zeus|apollo|venus|aphrodite|mercury|hermes|isis|osiris|horus|neptune|figure|throne)\b/i
const byId = new Map(stands.map((s) => [s.id, s]))
for (const w of P.WORKS) { if (w.held || w.part_of) continue
  ok(byId.has(w.stand), `works.json: ${w.id} (${w.title}) names no stand of the plan: ${w.stand ?? 'none'}`)
  if (w.sacred || NAMES.test(w.title)) ok(typeof w.worship === 'boolean', `works.json: ${w.id} (${w.title}) has to say whether it is an image made for worship, "worship": true or false`)
  ok(!w.worship || w.sacred, `works.json: ${w.id} (${w.title}) is an image made for worship and not marked as sacred`) }

// Works known to stand wrongly and still to be moved, stand: work. Empty, and it stays empty: a new work gets another stand
const TO_MOVE = {}
const guarded = stands.filter((q) => q.sacred || q.worship), over = (s) => { const out = [], r = Math.hypot(s.x, s.z), az = ((Math.atan2(s.x, -s.z) * 180) / Math.PI + 360) % 360
  for (const v of voids) if (!v.ramp && !v.stair && v.floor > s.floor + 1 && (within(v, s.x, s.z) || K.edge(v.poly, [s.x, s.z]) < s.r)) out.push(v.id)
  for (const d of doors) { const v = voids.find((q) => q.id === d.a); if (v && !v.ramp && v.floor > s.floor + 1 && segment([s.x, s.z], d.p, d.q) < d.w / 2 + s.r) out.push(`the door from ${d.a} to ${d.b}`) }
  for (const id of P.ORDER.slice(0, -1)) for (const side of ['west', 'east']) { const t = (side === 'west' ? az - 180 : az) / 180; if (t < 0 || t > 1) continue; const q = P.leg(id, side)(t); if (q.y > s.floor + 1 && Math.abs(q.r - r) < P.WIDE / 2 + 0.3) out.push(`the way up from ${id} in the ${side}`) }
  for (const q of P.STAIRS) for (let t = 0; t <= 1; t += 0.01) { const a = q.line(t), p = at(O, a.r, a.az); if (a.y > s.floor + 1 && Math.hypot(p[0] - s.x, p[1] - s.z) < q.wide / 2 + s.r) { out.push(`the ${q.side} stair to the lip`); break } }
  return out }
const waits = []
for (const s of guarded) { const r = Math.hypot(s.x, s.z), lies = over(s), images = P.WORKS.filter((w) => w.worship && w.stand === s.id && !w.held), known = images.length === 1 && TO_MOVE[s.id] === images[0].id
  if (lies.length) { const say = `${images.map((w) => `${w.title} (${w.id})`).join(', ') || 'a place for a sacred work'} on ${s.id}: above it one walks on ${lies.join(', ')}`; known ? waits.push(say) : bad.push(say) }
  if (s.level !== 'crown' && r < P.GONG.edge) bad.push(`${s.id} stands in the shaft`) }
for (const q of P.STAIRS) for (let t = 0; t <= 1; t += 0.02) { const a = q.line(t), p = at(O, a.r, a.az); if (a.y + 2.3 > P.PROFILE[0][0]) ok(a.r + 1.7 <= P.within(a.y + 2.3), `the ${q.side} stair to the lip runs into the great bell at ${a.y.toFixed(1)} m: ${(a.r + 1.7 - P.within(a.y + 2.3)).toFixed(2)} m`); for (const b of P.BELLS) { const w = Math.hypot(p[0] - b.c[0], p[1] - b.c[1]) - 1.4; ok(w >= Math.max(P.BELL.floor * (a.y < 2.6 ? 1 : 0), P.bellRadius(b, a.y), P.bellRadius(b, a.y + 2)) + 0.8, `the ${q.side} stair to the lip touches ${b.name}`) } }
for (const [id, work] of Object.entries(TO_MOVE)) ok(waits.some((q) => q.includes(work) && q.includes(` on ${id}:`)), `${work} no longer stands under a way on ${id}: take its line out of TO_MOVE`)
said.push(`${guarded.length} places of sacred works, ${P.WORKS.filter((w) => w.worship && !w.held).length} images made for worship. ${waits.length ? `Nobody walks above them, but for ${waits.length} STILL TO BE MOVED:\n  ${waits.join('\n  ')}` : 'Nobody walks above any of them'}`)

ok(P.GONG.hole > P.POST.r, 'the gong does not pass the post'); ok(P.GONG.edge < P.SHAFT.r, 'the gong does not pass the shaft'); ok(P.GONG.table < 4.45, 'the sand table does not pass the opening in the hall')
const under = P.FLOORS.crown - 0.95 - P.GONG.dock; ok(under > 0.1, `the docked gong touches the hall's floor: ${under.toFixed(2)} m`)
for (const v of voids) if (v.level !== 'crown') ok(!v.poly.some((p) => Math.hypot(...p) < P.SHAFT.r + 0.3) , `${v.id} reaches into the shaft`)
for (let i = 1; i < P.ORDER.length - 1; i++) ok(P.FLOORS[P.ORDER[i]] - P.FLOORS[P.ORDER[i - 1]] > 3.2, `under the gong at ${P.ORDER[i]} there is too little room`)

for (const b of P.BELLS) for (let y = P.BELL.lip; y <= P.BELL.lip + b.high; y += 0.2) { const r = P.bellRadius(b, y); if (y > P.PROFILE[0][0]) ok(P.BELL.round + r + 0.5 <= P.within(y), `${b.name} touches the great bell at ${y.toFixed(1)} m by ${(P.BELL.round + r - P.within(y)).toFixed(2)} m`); ok(P.BELL.round - r - 0.3 >= P.LAY.market.ramp + P.WIDE / 2, `${b.name} touches the ways at ${y.toFixed(1)} m`); if (y > P.LIP.y - 0.4) for (const v of voids.filter((q) => q.id.startsWith('span'))) ok(!b.wall.some((p) => { const k = r / P.BELL.r; return inside(v.poly, b.c[0] + (p[0] - b.c[0]) * k, b.c[1] + (p[1] - b.c[1]) * k) }), `${v.id} runs into ${b.name}`) }

const body = []
for (let y = P.PROFILE[0][0]; y <= 69; y += 1.5) for (let a = 0; a < 360; a += 10) body.push([P.outside(y), y, a])
for (let a = 0; a < 360; a += 5) { body.push([P.LIP.to + 0.3, P.LIP.y + 2.6, a], [P.LIP.to + 0.3, P.LIP.y - 1.2, a], [27.4, -10.5, a], [15, 88, a], [36, 73, a]) }
const cloud = body.map(([r, y, a]) => [r * Math.sin(K.rad(a)), y - P.SPHERE.y, -r * Math.cos(K.rad(a))]); for (let z = 26; z <= 157; z += 1) for (const x of [-1.8, 1.8]) for (const y of [-1, 2.6]) cloud.push([x, y - P.SPHERE.y, z])
for (let a = 0; a < 360; a += 15) { cloud.push([8 * Math.sin(K.rad(a)), 3 - P.SPHERE.y, P.START.z + 8 * Math.cos(K.rad(a))], [P.GATE.r * Math.sin(K.rad(a)), 6 - P.SPHERE.y, P.GATE.z + P.GATE.r * Math.cos(K.rad(a))]) }
let least = [Infinity]
const near = (o, normal) => { const l = Math.hypot(...normal), n = normal.map((q) => q / l); for (const c of cloud) { const h = c[0] * n[0] + c[1] * n[1] + c[2] * n[2], rr = Math.sqrt(Math.max(0, c[0] ** 2 + c[1] ** 2 + c[2] ** 2 - h * h)), d = Math.hypot(Math.max(0, Math.abs(h) - P.SPHERE.wide / 2), Math.max(0, Math.abs(rr - o.r) - P.SPHERE.deep / 2)); if (d < least[0]) least = [d, o.id, c.map((q) => +q.toFixed(1))] } }
const tilt = (o, a) => { const c = Math.cos(K.rad(a)), s = Math.sin(K.rad(a)); return o.axis === 'east-west' ? [0, c, s] : [s, c, 0] }
for (const o of P.ORBITS) { for (let a = o.low; a <= o.high; a += 2) near(o, tilt(o, a)); for (let a = 0; a >= -130; a -= 2) near(o, tilt({ axis: 'east-west' }, a)) }
said.push(`the outer rings stay ${least[0].toFixed(1)} m clear of everything (${least[1]}), also while they rise to the ring of fire`); ok(least[0] >= 3, `an outer ring comes too near: ${least}`)

const levels = [...new Set(voids.map((v) => v.level))]
let walk = 0
for (const id of levels) { const one = { voids: voids.filter((v) => v.level === id), doors: doors.filter((d) => d.level === id), solids: solids.filter((s) => s.level === id).map((s) => s.poly) }
  for (const r of P.ROUTES[id] ?? []) { walk += lengthOf(r); for (const w of offFloor({ ...one, route: r })) bad.push(`${id}: ${w}`); for (const s of stands.filter((q) => q.level === id)) for (let i = 1; i < r.length; i++) if (segment([s.x, s.z], r[i - 1], r[i]) < s.r + 0.35) { bad.push(`${id}: the walk runs into ${s.id}`); break } } }
const wall = P.LEGS.reduce((s, l) => s + l.length, 0)
said.push(`the whole walk: ${Math.round(walk + wall)} m, of it ${Math.round(wall)} m in the wall`)

// More than 14 works in one view: allowed only on the pieces of the walk named here, [from, to], and only up to `most`
const MORE = [{ level: 'body', most: 17, pieces: [[[4.36, -17.77], [6.98, -16.88]], [[6.98, -16.88], [9.53, -15.82]]], why: 'just inside the east door: twelve works stand in a row on the first pins, two are 25 m away, three small ones lie on the bench at 9 to 11 m' }]
const same = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.02, mostAt = (id, a, b) => MORE.find((m) => m.level === id && m.pieces.some(([p, q]) => same(p, a) && same(q, b)))?.most ?? 14
for (const m of MORE) for (const [p, q] of m.pieces) ok(P.ROUTES[m.level].some((r) => r.some((a, i) => i && same(r[i - 1], p) && same(a, q))), `${m.level}: the walk no longer has the piece ${p} to ${q}, for which more works in one view are allowed`)
const rows = []
for (const r of P.RINGS) { const one = { voids: voids.filter((v) => v.level === r.id && !v.ramp), doors: doors.filter((d) => d.level === r.id) }, lanes = one.doors.map((d) => strip(d.p, d.q, d.w)), free = (x, z) => one.voids.some((v) => within(v, x, z)) || lanes.some((q) => inside(q, x, z)), mine = stands.filter((s) => s.level === r.id), counts = []
  for (const path of P.ROUTES[r.id]) for (let i = 1; i < path.length; i++) { const a = path[i - 1], b = path[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d < 0.3) continue; const u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; const seen = new Set() // a row of coins on one desk is one thing to look at
    for (const s of mine) { const v = [s.x - a[0], s.z - a[1]], l = Math.hypot(...v); if (l < 0.8 || (v[0] * u[0] + v[1] * u[1]) / l < Math.cos(K.rad(39))) continue; let clear = true; for (let k = 0.3; k < l - s.r - 0.2; k += 0.4) if (!free(a[0] + (v[0] * k) / l, a[1] + (v[1] * k) / l)) { clear = false; break } if (clear) seen.add(/-desk-/.test(s.on ?? '') ? s.on : s.id) } const n = seen.size; counts.push(n); const most = mostAt(r.id, a, b); ok(n <= most, `${r.id}: ${n} works in one view at ${a.map((q) => q.toFixed(2))}, at most ${most}`) }
  counts.sort((a, b) => a - b); rows.push([r.id, mine.length, counts[counts.length >> 1], counts.at(-1)]) }
said.push('works in one view of 78° while walking (middle, most): ' + rows.map(([id, n, m, x]) => `${id} ${m}, ${x} of ${n}`).join('; '))
/** Metres between two stands. A long, flat work (`long` and `deep`, across the way it looks) is measured as it lies, not as the circle round it. */
const spine = (s) => { const h = s.long && s.deep ? (s.long - s.deep) / 2 : 0, t = K.rad(s.turn ?? 0), n = h ? Math.ceil(h / 0.02) : 0; return Array.from({ length: 2 * n + 1 }, (_, i) => { const u = n ? (h * (i - n)) / n : 0; return [s.x + u * Math.cos(t), s.z - u * Math.sin(t)] }) }
const gap = (s, q) => { const a = spine(s), b = spine(q), thick = (w, l) => (l.length > 1 ? w.deep / 2 : w.r); return Math.min(...a.flatMap((m) => b.map((n) => Math.hypot(m[0] - n[0], m[1] - n[1])))) - thick(s, a) - thick(q, b) }
for (const s of stands) for (const q of stands) if (s.id < q.id && s.level === q.level && gap(s, q) < (s.on && s.on === q.on ? 0 : 1.195 /* 1.2 m, less half a centimetre for rounding */) && s.level !== 'crown') bad.push(`${s.id} and ${q.id} stand too close: ${gap(s, q).toFixed(2)} m`)
const per = {}; for (const s of stands.filter((q) => !q.waiting)) per[s.room ?? s.level] = (per[s.room ?? s.level] ?? 0) + 1
const here = stands.filter((s) => !s.waiting); said.push(`stands: ${here.length}: ` + levels.map((l) => `${l} ${here.filter((s) => s.level === l).length}`).join(', ') + (here.length < stands.length ? `; ${stands.length - here.length} more wait and are not counted` : ''))
const uniq = [...new Set(bad)]
console.log(uniq.length ? `${uniq.length} to put right:\n- ${uniq.slice(0, 70).join('\n- ')}` : 'The plan holds.'); console.log('\n' + said.join('\n'))
fs.writeFileSync(new URL('./out/check.json', import.meta.url), JSON.stringify({ bad: uniq, said, walk: Math.round(walk + wall), ways: Math.round(wall), slopes, rows }, null, 1)); process.exitCode = uniq.length ? 1 : 0

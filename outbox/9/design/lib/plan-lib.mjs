/**
 * Geometry, checks and scores for a walkthrough's plan. No dependencies. A plan is an object:
 *   { name, voids, doors, links?, solids?, works?, stands?, levels?, route?, entrance }
 *   voids   every space cut or built: { id, name, poly: [[x, z], …], hole?, h? (clear height; none = open to the sky), shape: 'crescent', kind?: 'room' | 'court' | 'way' | 'alcove' }
 *   doors   { a, b, p: [x, z], q: [x, z], w }   p stands inside a, q inside b
 *   also    ['The Rim', …]                   named places that are not outlines on this level
 *   links   [['court', 'gallery'], …]           stairs, bridges: what doors do not show
 *   solids  polygons standing in a space that stop the eye (a tower, a screen)
 *   stands  [{ id, x, z, r, room }]
 *   route   [[x, z], …]
 * Metres; +x east, -z north; an azimuth is measured from north, clockwise.
 */
export const rad = (a) => (a * Math.PI) / 180
export const at = (c, r, az) => [c[0] + r * Math.sin(rad(az)), c[1] - r * Math.cos(rad(az))]
export const arc = (c, r, a0, a1, n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 2.5))) => [...Array(n + 1)].map((_, k) => at(c, r, a0 + ((a1 - a0) * k) / n))
export const circle = (c, r, n = 96) => arc(c, r, 0, 360, n).slice(0, -1)
export const sector = (c, r0, r1, a0, a1, n) => [...arc(c, r1, a0, a1, n), ...arc(c, r0, a1, a0, n)]
export const box = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
export const strip = (a, b, w) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [((b[1] - a[1]) / L) * (w / 2), (-(b[0] - a[0]) / L) * (w / 2)]; return [[a[0] + n[0], a[1] + n[1]], [b[0] + n[0], b[1] + n[1]], [b[0] - n[0], b[1] - n[1]], [a[0] - n[0], a[1] - n[1]]] }
/** A square turned about its centre `turns` times: turns * 4 points, every one a right angle. */
export const star = (c, R, turns, off = 0) => { const n = turns * 4, r = (R * Math.SQRT1_2) / Math.cos(rad(45 - 45 / turns)), q = []; for (let k = 0; k < n; k++) q.push(at(c, R, off + (k * 360) / n), at(c, r, off + ((k + 0.5) * 360) / n)); return q }

export const inside = (q, x, z) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const [a, b] = q[i], [d, e] = q[j]; if (b > z !== e > z && x < ((d - a) * (z - b)) / (e - b) + a) c = !c } return c }
export const segment = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t) }
export const edge = (q, p) => { let m = Infinity; for (let i = 0; i < q.length; i++) m = Math.min(m, segment(p, q[i], q[(i + 1) % q.length])); return m }
export const within = (v, x, z) => inside(v.poly, x, z) && !(v.hole && inside(v.hole, x, z))
export const dense = (q, step = 0.8) => q.flatMap((a, i) => { const b = q[(i + 1) % q.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); return [...Array(n)].map((_, k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]) })
const outlines = (v) => (v.hole ? [v.poly, v.hole] : [v.poly])
export const area = (q) => Math.abs(q.reduce((s, a, i) => { const b = q[(i + 1) % q.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0)) / 2

/** Pairs of spaces, and what is wrong with the ways between them. Returns a list of sentences; none means it holds. */
export function verify(plan, { wall = 1, clear = 0.1 } = {}) {
  const bad = [], V = Object.fromEntries(plan.voids.map((v) => [v.id, v]))
  for (let i = 0; i < plan.voids.length; i++) for (let j = i + 1; j < plan.voids.length; j++) { const a = plan.voids[i], b = plan.voids[j]; if (a.joins === b.id || b.joins === a.id) continue; let m = Infinity, cut = false
    for (const [s, t] of [[a, b], [b, a]]) for (const q of outlines(s)) for (const p of dense(q)) { if (within(t, ...p)) cut = true; for (const r of outlines(t)) m = Math.min(m, edge(r, p)) }
    if (cut) bad.push(`${a.id} overlaps ${b.id}`); else if (m < wall - 0.01) bad.push(`only ${m.toFixed(2)} m of wall between ${a.id} and ${b.id}`) }
  for (const d of plan.doors) { for (const [id, p] of [[d.a, d.p], [d.b, d.q]]) if (!V[id]) bad.push(`door to an unknown space: ${id}`); else if (!within(V[id], ...p)) bad.push(`the door ${d.a}-${d.b} does not reach ${id}`)
    for (const v of plan.voids) if (v.id !== d.a && v.id !== d.b && dense(strip(d.p, d.q, d.w)).some((p) => within(v, ...p))) bad.push(`the door ${d.a}-${d.b} runs through ${v.id}`) }
  const g = graph(plan); for (const n of g.nodes) if (!g.reach(plan.entrance).has(n)) bad.push(`${n} cannot be reached`)
  for (const n of g.nodes) if (n !== plan.entrance && V[n]?.kind !== 'alcove' && g.degree(n) < 2) bad.push(`${n} is a dead end`)
  if (plan.route) for (const t of offFloor(plan)) bad.push(t)
  for (const s of plan.stands ?? []) { const v = plan.voids.find((q) => within(q, s.x, s.z)), held = s.beside !== undefined; if (held) { if (s.beside < clear) bad.push(`${s.id} is only ${s.beside.toFixed(2)} m from the leaning wall`) } else if (!v) { bad.push(`${s.id} stands in the wall`); continue } if (v && s.room && v.id !== s.room) bad.push(`${s.id} is in ${v.id}, not ${s.room}`)
    if (!held && Math.min(...outlines(v).map((q) => edge(q, [s.x, s.z]))) - s.r < clear) bad.push(`${s.id} touches a wall`); for (const d of plan.doors) if (!d.wide /* no door but open floor from wall to wall: things stand on it as in the room */ && segment([s.x, s.z], d.p, d.q) < d.w / 2 + s.r) bad.push(`${s.id} stands in the door ${d.a}-${d.b}`) }
  return bad
}
/** Where the walk leaves the floor: through rock, or through something solid. */
export function offFloor(plan, step = 0.5) {
  const lanes = plan.doors.map((d) => strip(d.p, d.q, d.w)), ok = (x, z) => (plan.voids.some((v) => within(v, x, z)) || lanes.some((q) => inside(q, x, z))) && !(plan.solids ?? []).some((q) => inside(q, x, z)), out = []
  plan.route.forEach((b, i) => { if (!i) return; const a = plan.route[i - 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let k = 0; k <= n; k++) { const x = a[0] + ((b[0] - a[0]) * k) / n, z = a[1] + ((b[1] - a[1]) * k) / n; if (!ok(x, z)) { out.push(`the walk leaves the floor near ${x.toFixed(0)}, ${z.toFixed(0)}`); break } } })
  return out
}
export function graph(plan) {
  const E = [...plan.doors.map((d) => [d.a, d.b]), ...(plan.links ?? [])], nodes = [...new Set([...plan.voids.map((v) => v.id), ...E.flat()])]
  const reach = (from, cut = -1) => { const s = new Set([from]), q = [from]; while (q.length) { const c = q.pop(); E.forEach(([a, b], i) => { if (i === cut) return; const o = a === c ? b : b === c ? a : null; if (o && !s.has(o)) { s.add(o); q.push(o) } }) } return s }
  return { E, nodes, reach, degree: (n) => E.filter((e) => e.includes(n)).length }
}

/** Share of wall that bends: an edge counts when the outline turns a little, and not at a corner, at either end of it. */
export function walls(voids) {
  let all = 0, bent = 0, square = 0
  for (const v of voids) for (const q of outlines(v)) { const n = q.length, dir = q.map((a, i) => { const b = q[(i + 1) % n]; return [Math.atan2(b[1] - a[1], b[0] - a[0]), Math.hypot(b[0] - a[0], b[1] - a[1])] })
    for (let i = 0; i < n; i++) { const [a, l] = dir[i], turn = (k) => Math.abs((((dir[(k + n) % n][0] - a) * 180) / Math.PI + 540) % 360 - 180), soft = (t) => t > 0.4 && t < 16; all += l; if (soft(turn(i - 1)) || soft(turn(i + 1))) bent += l; const o = Math.abs(((a * 180) / Math.PI + 360) % 90); if (Math.min(o, 90 - o) < 0.5) square += l } }
  return { length: all, curved: bent / all, onAxes: square / all }
}
/** The longest line of sight at eye level, sampled: through doors, stopped by walls and solids. `free(x, z)` replaces the test when a plan is not made of voids. */
export function longestView(plan, { step = 4, turn = 2 } = {}) {
  const lanes = plan.doors?.map((d) => strip(d.p, d.q, d.w)) ?? [], free = plan.free ?? ((x, z) => (plan.voids.some((v) => within(v, x, z)) || lanes.some((q) => inside(q, x, z))) && !(plan.solids ?? []).some((q) => inside(q, x, z)))
  const pts = plan.voids.flatMap((v) => v.poly), X = pts.map((p) => p[0]), Z = pts.map((p) => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), z0 = Math.min(...Z), z1 = Math.max(...Z), c = 0.5, w = Math.ceil((x1 - x0) / c) + 1, h = Math.ceil((z1 - z0) / c) + 1, M = new Uint8Array(w * h)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) M[j * w + i] = free(x0 + i * c, z0 + j * c) ? 1 : 0
  const ok = (x, z) => { const i = Math.round((x - x0) / c), j = Math.round((z - z0) / c); return i >= 0 && j >= 0 && i < w && j < h && M[j * w + i] }, best = { length: 0, from: null, to: null }, all = []
  for (let z = z0; z <= z1; z += step) for (let x = x0; x <= x1; x += step) { if (!ok(x, z)) continue; let far = 0; for (let a = 0; a < 360; a += turn) { const u = [Math.sin(rad(a)), -Math.cos(rad(a))]; let l = 0; while (ok(x + u[0] * l, z + u[1] * l)) l += c; if (l > far) far = l; if (l > best.length) Object.assign(best, { length: l, from: [x, z], to: [x + u[0] * l, z + u[1] * l] }) } all.push(far) }
  all.sort((a, b) => a - b); return { ...best, usual: all[Math.floor(all.length / 2)] }
}
export const lengthOf = (r) => r.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - r[i - 1][0], p[1] - r[i - 1][1]) : 0), 0)
/** The scorecard. Compare a new plan with the ones before it, line by line. */
export function score(plan) {
  const g = graph(plan), named = plan.voids.filter((v) => v.kind !== 'alcove'), w = plan.walls ?? walls(plan.voids), v = longestView(plan), dead = g.nodes.filter((n) => n !== plan.entrance && !plan.voids.some((q) => q.id === n && q.kind === 'alcove') && g.degree(n) < 2)
  return { name: plan.name, spaces: new Set([...named.map((q) => q.name), ...(plan.also ?? [])]).size, floor: Math.round(plan.voids.reduce((s, q) => s + area(q.poly) - (q.hole ? area(q.hole) : 0), 0)), route: plan.route ? Math.round(lengthOf(plan.route)) : null, loops: new Set(g.E.map((e) => [...e].sort().join())).size - g.nodes.length + 1, dead, levels: plan.levels ?? 1, shapes: new Set(named.map((q) => q.shape)).size, view: Math.round(v.length), usual: Math.round(v.usual), curved: w.curved, onAxes: w.onAxes, open: named.filter((q) => !q.h).length, works: plan.works ?? 0 }
}
const LINES = [['Named spaces', (s) => s.spaces], ['Floor, m²', (s) => s.floor], ['Walk through all of it, m', (s) => s.route ?? '–'], ['Loops, two rooms joined counted once', (s) => s.loops], ['Dead ends', (s) => s.dead.length], ['Levels one walks on', (s) => s.levels], ['Distinct shapes of room', (s) => s.shapes], ['Spaces open to the sky', (s) => s.open], ['Longest view, m', (s) => s.view], ['Usual longest view from a spot, m', (s) => s.usual], ['Curved share of the walls', (s) => `${Math.round(s.curved * 100)} %`], ['Walls on the two main axes', (s) => `${Math.round(s.onAxes * 100)} %`], ['Stands for works', (s) => s.works], ['Stands per named space', (s) => (s.works / s.spaces).toFixed(1)]]
export const table = (scores) => [`| | ${scores.map((s) => s.name).join(' | ')} |`, `|---|${scores.map(() => '---:').join('|')}|`, ...LINES.map(([n, f]) => `| ${n} | ${scores.map(f).join(' | ')} |`)].join('\n')

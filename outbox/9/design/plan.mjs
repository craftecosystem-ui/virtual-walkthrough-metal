import fs from 'node:fs'
import { arc, at, circle, rad, sector, strip } from './lib/plan-lib.mjs'

const O = [0, 0], steps = (a, b, n) => [...Array(n + 1)].map((_, i) => a + ((b - a) * i) / n)
const smooth = (t) => { const x = Math.max(0, Math.min(1, t)); return x * x * (3 - 2 * x) }
export const through = (pts) => (y) => {
  const n = pts.length
  if (y <= pts[0][0]) return pts[0][1]
  if (y >= pts[n - 1][0]) return pts[n - 1][1]
  const h = [], d = [], m = []
  for (let i = 0; i < n - 1; i++) { h.push(pts[i + 1][0] - pts[i][0]); d.push((pts[i + 1][1] - pts[i][1]) / h[i]) }
  m.push(d[0])
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (3 * (h[i - 1] + h[i])) / ((2 * h[i] + h[i - 1]) / d[i - 1] + (h[i] + 2 * h[i - 1]) / d[i]))
  m.push(d[n - 2])
  const i = pts.findIndex((p, k) => k < n - 1 && y <= pts[k + 1][0]), t = (y - pts[i][0]) / h[i], a = t * t, b = a * t
  return (2 * b - 3 * a + 1) * pts[i][1] + (b - 2 * a + t) * h[i] * m[i] + (3 * a - 2 * b) * pts[i + 1][1] + (b - a) * h[i] * m[i + 1]
}

export const EYE = 1.62
export const POST = { r: 1.5, from: -9, head: 64.82 }
export const SHAFT = { r: 10.5, wall: 0.6 }
export const GONG = { gate: 2.4, hole: 1.6, table: 4.4, walkFrom: 4.55, walkTo: 9.6, edge: 10.15, tableHigh: 1.05, rim: 1.3, dock: 64.82 - 1.08 }
export const LIP = { y: 15.4, from: 59.6, to: 64.8 }
export const SHELL = 0.8
export const PROFILE = [[13.2, 60], [14.6, 60.6], [16.6, 58.8], [20, 54], [25, 47.6], [31, 41.6], [38, 37], [46, 34], [52, 32.4], [57, 31], [60.5, 29.5], [63.2, 27.6], [65.4, 24.4], [67.2, 20.8], [68.6, 18], [69.6, 16.8]]
export const outside = through(PROFILE), within = (y) => outside(y) - SHELL
export const FLOORS = { fire: -9, mouth: 0, house: 8.6, market: 15.4, field: 20.8, voice: 29.8, body: 40.4, sky: 46.4, lamp: 56, crown: 64.82 }
export const ORDER = Object.keys(FLOORS)
export const LAY = {
  fire: { edge: 21.9, ramp: 23.9 }, mouth: { edge: 21.5, ramp: 23.9 }, house: { edge: 21.9, ramp: 23.9 }, market: { edge: 21.9, ramp: 23.9 }, field: { edge: 25.6, ramp: 27.9 },
  voice: { edge: 25.9, ramp: 28.2 }, body: { edge: 25.2, ramp: 28 }, sky: { edge: 23.5, ramp: 27.3 }, lamp: { edge: 22.6, ramp: 25.4 }, crown: { edge: 12.35, ramp: 14.8 },
}
export const WIDE = 2.8
/** The level share at each end of a flight. Three storeys rise so high that their treads begin earlier, or they would be steeper than one in eight. As built. */
const LEVEL = { fire: 0.0205, voice: 0.0179, sky: 0.0187 }
export const leg = (from, side) => {
  const i = ORDER.indexOf(from), to = ORDER[i + 1], a0 = side === 'west' ? 180 : 0, y0 = FLOORS[from], y1 = FLOORS[to], r0 = LAY[from].ramp, r1 = LAY[to].ramp
  const last = to === 'crown', flat = LEVEL[from] ?? 1 / 30
  return (t) => ({ az: a0 + 180 * t, y: y0 + (y1 - y0) * Math.max(0, Math.min(1, (t - flat) / (1 - 2 * flat))), r: r0 + (r1 - r0) * (last ? smooth((t - 0.42) / 0.56) : from === 'market' ? smooth(t / 0.42) : smooth(t)) })
}
export const RINGS = [
  { id: 'house', name: 'House', east: 'The Table', west: 'The House', note: 'Sa', shape: 'scalloped crescent', high: 5.9 },
  { id: 'market', name: 'Market', east: 'The Counter', west: 'The Scales', note: 'Re', shape: 'street of booths', high: 4.5 },
  { id: 'field', name: 'Field', east: 'The Blade', west: 'The Shield', note: 'Ga', shape: 'star ring', high: 8.1 },
  { id: 'voice', name: 'Voice', east: 'The Struck', west: 'The Blown', note: 'Ma', shape: 'waving ring', high: 9.6 },
  { id: 'body', name: 'Body', east: 'The Necklace', west: 'The Mirror', note: 'Pa', shape: 'open ring', high: 4.9 },
  { id: 'sky', name: 'Sky', east: 'The Heavens', west: 'The Hours', note: 'Dha', shape: 'tapering crescent', high: 8.6 },
  { id: 'lamp', name: 'Lamp', east: 'The Lamps', west: 'The Images', note: 'Ni', shape: 'ring of niches', high: 7.6 },
]
export const BELL = { round: 38.2, r: 11.7, floor: 12.4, lip: 2.2 }
const petals = (n, r, deep, p = 1) => steps(0, 360, 180).slice(0, -1).map((a) => { const c = Math.abs(Math.sin(rad((a * n) / 2))) ** p; return [r * (1 - deep + deep * c), a] })
const box = (hx, hz, k) => steps(0, 360, 120).slice(0, -1).map((a) => { const s = Math.sin(rad(a)), c = Math.cos(rad(a)), q = (Math.abs(s / hx) ** k + Math.abs(c / hz) ** k) ** (-1 / k); return [q, a] })
const almond = (hx, hz) => { const R = (hx * hx + hz * hz) / (2 * hz), d = R - hz; return steps(0, 360, 120).slice(0, -1).map((a) => { const s = Math.sin(rad(a)), c = Math.abs(Math.cos(rad(a))); return [-c * d + Math.sqrt(c * c * d * d + R * R - d * d), a] }) }
const facet = (n, r) => steps(0, 360, n * 12).slice(0, -1).map((a) => { const w = 360 / n, q = ((a % w) + w) % w - w / 2; return [(r * Math.cos(rad(w / 2))) / Math.cos(rad(q)), a] })
export const BELLS = [
  { id: 'copper', name: 'The Copper Bell', craft: 'raised with the hammer from one sheet', az: 202.5, note: 'Sa', shape: 'round pot', out: petals(1, 1, 0), high: 14.6 },
  { id: 'bronze', name: 'The Bronze Bell', craft: 'cast in bell metal, almond in plan, so that it has two notes', az: 247.5, note: 'Re', shape: 'almond', out: almond(1, 0.78), high: 15.4 },
  { id: 'brass', name: 'The Brass Bell', craft: 'cast, turned and polished to a mirror', az: 292.5, note: 'Ga', shape: 'twelve-petalled flower', out: petals(12, 1, 0.09, 0.8), high: 14.2 },
  { id: 'thread', name: 'The Thread Bell', craft: 'Dhokra: wax threads laid over a clay core, then cast', az: 337.5, note: 'Ma', shape: 'incurved crown of claws', out: petals(8, 1, 0.13, 0.55), high: 13.8 },
  { id: 'iron', name: 'The Iron Bell', craft: 'forged sheet, folded and riveted', az: 22.5, note: 'Pa', shape: 'rounded square', out: box(0.86, 0.86, 5), high: 13.4 },
  { id: 'bidri', name: 'The Bidri Bell', craft: 'zinc alloy, blackened, with silver let in', az: 67.5, note: 'Dha', shape: 'octagon', out: facet(8, 1), high: 14 },
  { id: 'silver', name: 'The Silver Bell', craft: 'chased from both sides', az: 112.5, note: 'Ni', shape: 'crotal with four slits', out: petals(4, 1, 0.16, 0.35), high: 13.6 },
  { id: 'gold', name: 'The Gold Bell', craft: 'granulation and hanging drops', az: 157.5, note: 'Sa', shape: 'ear-bell with a fringe', out: petals(24, 1, 0.05, 1), high: 14.8 },
].map((b) => { const c = at(O, BELL.round, b.az), form = (r) => b.out.map(([k, a]) => at(c, k * r, a + b.az)); return { ...b, c, wall: form(BELL.r), floor: form(BELL.floor) } })

export const SHEET = { fire: [-160, -165], mouth: [0, 0], lip: [175, -20], house: [-160, -95], market: [-160, -25], field: [-160, 45], voice: [-160, 115], body: [-240, -95], sky: [-240, -25], lamp: [-240, 45], crown: [-240, 115] }
const voids = [], doors = [], links = [], stands = [], solids = [], routes = {}
const put = (level, v) => { voids.push({ level, floor: v.floorAt ?? FLOORS[level] ?? LIP.y, ...v, flat: v.poly }); return v }
const door = (level, a, b, p, q, w = 2.6, more = {}) => doors.push({ level, a, b, p, q, w, ...more })
const ringed = (inner, outer, a0, a1, step = 1) => { const n = Math.ceil((a1 - a0) / step); return [...steps(a0, a1, n).map((a) => at(O, outer(a), a)), ...steps(a1, a0, n).map((a) => at(O, inner(a), a))] }
const tooth = (x) => 1 - Math.abs((((x % 1) + 1) % 1) * 2 - 1)

const LOBBY = 11, WALLED = 0.62
const gapAt = (r) => ((WALLED / r) * 180) / Math.PI
const FORM = {
  house: { inner: () => 11.3, outer: (a) => { const t = ((a - 13.4) / 153.2) * 7, u = t - Math.floor(Math.min(6.999, t)) - 0.5; return 18.7 + 3.1 * Math.sqrt(Math.max(0, 1 - (u / 0.5) ** 2)) } },
  market: { inner: () => 11.9, outer: (a) => { const t = ((a - 13.4) / 153.2) * 13; return Math.floor(t) % 2 === 0 ? 21.8 : 18.9 }, step: 0.5 },
  field: { inner: (a) => 11.4 + 2.6 * tooth(((a - 13.4) / 153.2) * 8), outer: (a) => 19.6 + 5.8 * tooth(((a - 13.4) / 153.2) * 8), step: 0.5 },
  voice: { inner: (a) => 14.3 - 2.3 * Math.sin(rad((a - 13.4) * (900 / 153.2))), outer: (a) => 23.2 - 2.3 * Math.sin(rad((a - 13.4) * (900 / 153.2))) },
  sky: { inner: () => 11.3, outer: (a) => { const s = 2.5, R = 21, c = -Math.cos(rad(a)); return s * c + Math.sqrt(R * R - s * s * (1 - c * c)) } },
  lamp: { inner: (a) => { const t = ((a - 13.4) / 153.2) * 11, u = Math.abs(t - Math.floor(Math.min(10.999, t)) - 0.5); return u < 0.33 ? 11.3 : 12.5 }, outer: () => 19, mid: 17.05, step: 0.5 },
}
const BEADS = { d: 18.6, r: [3.4, 3.75, 3.6, 4.35, 3.6, 3.75, 3.4], az: [24, 45, 67, 90, 113, 135, 156] }
FORM.body = { inner: () => 11.8, outer: () => 24.85 } // one open room, no beads any more

const landing = (level, side) => { const z = side === 'south' ? 180 : 0, r = LAY[level].ramp; return sector(O, r - WIDE / 2, r + WIDE / 2, z - 5.4, z + 5.4) }
export const TURN = 0.43
const way = (level, side, t0 = 0.0375, t1 = 0.9625) => { const g = leg(level, side), q = steps(t0, t1, 90).map(g); return [...q.map((p) => at(O, p.r + WIDE / 2, p.az)), ...q.reverse().map((p) => at(O, p.r - WIDE / 2, p.az))] }
const up = { west: 'The Treasury', east: 'The Drawers' }
for (const id of ORDER) {
  for (const side of ['north', 'south']) if (id !== 'crown') put(id, { id: `${id}-${side}`, name: 'The Treasury', shape: 'landing', kind: 'room', way: true, h: 3.2, poly: landing(id, side) })
  if (id === 'crown') continue
  for (const side of ['west', 'east']) {
    const g = leg(id, side), next = ORDER[ORDER.indexOf(id) + 1], a = `${id}-${side === 'west' ? 'south' : 'north'}`, b = `${next}-${side === 'west' ? 'north' : 'south'}`, me = `${id}-up-${side}`
    const last = next === 'crown'
    put(id, { id: me, name: last ? 'The Last Steps' : up[side], shape: last ? 'steps drawing in' : 'rising curve', kind: 'room', way: true, h: 3.2, poly: way(id, side, 0.0375, last ? TURN : 0.9625), ramp: { from: id, to: next, side } })
    if (last) { put('crown', { id: `${me}-high`, name: 'The Last Steps', shape: 'steps drawing in', way: true, h: 3, poly: way(id, side, TURN, 0.935), ramp: { from: id, to: next, side } }); links.push([me, `${me}-high`]); door('crown', `${me}-high`, b, at(O, g(0.925).r, (side === 'west' ? 180 : 0) + 180 * 0.925), at(O, g(0.985).r, (side === 'west' ? 180 : 0) + 180 * 0.985), WIDE - 0.4) }
    const z = side === 'west' ? 180 : 0
    door(id, a, me, at(O, g(0).r, z + 5), at(O, g(0.04).r, z + 7.4), WIDE - 0.2)
    if (!last) links.push([me, b])
  }
}
const ring = (id) => {
  const L = LAY[id], F = FORM[id], info = RINGS.find((q) => q.id === id), i0 = 11.3
  for (const [side, z] of [['north', 0], ['south', 180]]) {
    const me = `${id}-hall-${side}`
    put(id, { id: me, name: info.east, shape: 'wedge', h: info.high, poly: sector(O, i0, L.edge, z - LOBBY, z + LOBBY) })
    door(id, me, `${id}-${side}`, at(O, L.edge - 0.5, z), at(O, L.ramp - WIDE / 2 + 0.4, z), 3)
    links.push([me, 'gong'])
  }
  for (const [side, s, name] of [['east', 1, info.east], ['west', -1, info.west]]) {
    const q = ringed(F.inner, F.outer, 13.4, 166.6, F.step ?? 1), poly = s > 0 ? q : q.map(([x, z]) => [-x, z]), me = `${id}-${side}`
    put(id, { id: me, name, shape: info.shape, h: info.high, poly })
    const mid = F.mid ?? (F.inner(13.6) + F.outer(13.6)) / 2, m2 = F.mid ?? (F.inner(166.4) + F.outer(166.4)) / 2, flip = ([x, z]) => (s > 0 ? [x, z] : [-x, z])
    door(id, `${id}-hall-north`, me, flip(at(O, mid, 9.5)), flip(at(O, mid, 14.6)), id === 'body' ? 2 : 3)
    door(id, `${id}-hall-south`, me, flip(at(O, m2, 170.5)), flip(at(O, m2, 165.4)), id === 'body' ? 2 : 3)
  }
}
RINGS.forEach((r) => ring(r.id))
for (const [side, z] of [['north', 0], ['south', 180]]) { const me = `fire-hall-${side}`; put('fire', { id: me, name: 'The Fire', shape: 'wedge', h: 8, poly: sector(O, 10.9, LAY.fire.edge, z - LOBBY, z + LOBBY) }); door('fire', me, `fire-${side}`, at(O, 21.4, z), at(O, 22.9, z), 3); links.push([me, 'gong']) }
for (const [side, s, name] of [['east', 1, 'The Fire'], ['west', -1, 'The Ironworks']]) { const me = `fire-${side}`, flip = ([x, z]) => [s * x, z]; put('fire', { id: me, name, shape: 'crescent floor', h: 8, poly: sector(O, 10.9, LAY.fire.edge, 13.4, 166.6).map(flip) }); door('fire', 'fire-hall-north', me, flip(at(O, 16.4, 9.3)), flip(at(O, 16.4, 15.1)), 10.8, { wide: true }); door('fire', 'fire-hall-south', me, flip(at(O, 16.4, 170.7)), flip(at(O, 16.4, 164.9)), 10.8, { wide: true }) }
put('mouth', { id: 'round', name: 'The Round', shape: 'round floor about the gong', h: 7.6, poly: circle(O, LAY.mouth.edge, 144), hole: circle(O, 10.9, 96) })
links.push(['round', 'gong'])
for (const [s, z] of [['north', 0], ['south', 180]]) door('mouth', 'round', `mouth-${s}`, at(O, 21, z), at(O, 23, z), 3)
const GAP = { d: 28.75, r: 2.3 }
for (let k = 0; k < 8; k++) put('mouth', { id: `cross-${k}`, name: 'The Round', shape: 'small round', way: true, poly: circle(at(O, GAP.d, k * 45), GAP.r, 36) })
door('mouth', 'mouth-north', 'cross-0', at(O, 24.9, 0), at(O, 27, 0), 2.4)
door('mouth', 'mouth-south', 'cross-4', at(O, 24.9, 180), at(O, 27, 180), 2.4)
for (const b of BELLS) {
  put('mouth', { id: b.id, name: b.name, shape: b.shape, h: b.high, poly: b.floor })
  for (const s of [-1, 1]) { const k = ((((b.az + s * 22.5) / 45) % 8) + 8) % 8, c = at(O, GAP.d, k * 45), l = Math.hypot(b.c[0] - c[0], b.c[1] - c[1]), u = [(b.c[0] - c[0]) / l, (b.c[1] - c[1]) / l]; door('mouth', `cross-${k}`, b.id, [c[0] + u[0] * 1.2, c[1] + u[1] * 1.2], [c[0] + u[0] * (l - 8.2), c[1] + u[1] * (l - 8.2)], 2) }
}
export const GATE = { z: 58, r: 8.6 }, CHAIN = { from: 67, to: 139.6, wide: 3.2 }, START = { z: 148, r: 8 }
put('mouth', { id: 'causeway', name: 'The Chain', shape: 'long bridge', poly: strip([0, 31.6], [0, 48.9], 3.1) })
put('mouth', { id: 'gate', name: 'The Cymbals', shape: 'round between two discs', poly: circle([0, GATE.z], GATE.r, 72) })
put('mouth', { id: 'chain', name: 'The Chain', shape: 'long bridge', poly: strip([0, CHAIN.from], [0, CHAIN.to], CHAIN.wide) })
put('mouth', { id: 'start', name: 'The Last Link', shape: 'round', poly: circle([0, START.z], START.r, 72) })
export const CYMBALS = [-1, 1].map((s) => ({ side: s < 0 ? 'west' : 'east', bears: s < 0 ? 'map of India' : 'partners', x: s * 4.7, poly: [...steps(-4.5, 4.5, 24).map((z) => [s * 4.7 + s * 0.75 * (1 - (z / 4.5) ** 2), GATE.z + z]), ...steps(4.5, -4.5, 24).map((z) => [s * 4.7 - s * 0.05, GATE.z + z])] }))
door('mouth', 'cross-4', 'causeway', [0, 30.2], [0, 32.4], 2.6); door('mouth', 'causeway', 'gate', [0, 48.2], [0, 50.4], 2.9); door('mouth', 'gate', 'chain', [0, 65.6], [0, 67.8], 2.9); door('mouth', 'chain', 'start', [0, 138.8], [0, 141], 2.9)
links.push(['start', 'chain'])
const L = [LIP.from, LIP.to]
put('lip', { id: 'lip-east', name: 'The Carillon', shape: 'open walk round the rim', poly: sector(O, ...L, 0.6, 179.4, 120) })
put('lip', { id: 'lip-west', name: 'The Bazaar', shape: 'open walk with stalls', poly: sector(O, ...L, 180.6, 359.4, 120) })
door('lip', 'lip-east', 'lip-west', at(O, 62.2, 178.4), at(O, 62.2, 181.6), 4.6); door('lip', 'lip-east', 'lip-west', at(O, 62.2, 1.6), at(O, 62.2, -1.6), 4.6)
for (const [id, a, b, to] of [['north', 0, 0, 'lip-east'], ['south', 180, 180, 'lip-west']]) { const p = at(O, 26, a), q = at(O, LIP.from - 0.8, b); put('lip', { id: `span-${id}`, name: 'The Carillon', shape: 'bridge over the bells', way: true, poly: strip(p, q, 2.4) }); links.push([`span-${id}`, id === 'north' ? 'market-north' : 'market-south']); const u = Math.hypot(q[0] - p[0], q[1] - p[1]), e = [(q[0] - p[0]) / u, (q[1] - p[1]) / u]; door('lip', `span-${id}`, to, [q[0] - e[0], q[1] - e[1]], at(O, 61.4, b + 1.6), 2.2) }
export const STAIRS = ['west', 'east'].map((side) => { const s = side === 'west' ? 1 : -1; return { side, wide: 2.8, line: (t) => ({ az: 180 + s * (9.2 + 31 * t), r: 57 - 2.4 * smooth(t), y: LIP.y * Math.min(1, [0, 1, 2].reduce((h, k) => h + Math.max(0, Math.min(1, (t * 3 - k) / 0.88)), 0) / 3) }) } })
for (const q of STAIRS) { const p = steps(0, 1, 60).map(q.line), me = `stair-${q.side}`, end = q.line(1), s = q.side === 'west' ? 1 : -1; put('mouth', { id: me, name: 'The Bazaar', shape: 'curved stair', way: true, h: 3, poly: [...p.map((a) => at(O, a.r + 1.4, a.az)), ...[...p].reverse().map((a) => at(O, a.r - 1.4, a.az))], stair: true }); door('mouth', 'gate', me, [-s * 7.4, 56.9], at(O, 57, 180 + s * 10.8), 2.4); const land = `landing-${q.side}`, a = 180 + s * 41.6; put('lip', { id: land, name: 'The Bazaar', shape: 'landing', way: true, poly: strip(at(O, 53, a), at(O, LIP.from - 0.8, a), 2.6) }); links.push([me, land]); door('lip', land, `lip-${q.side}`, at(O, 57.8, a), at(O, 61.4, a), 2.4) }
put('crown', { id: 'crown', name: 'The Dancer', shape: 'flower of eight leaves', h: 22.5, poly: circle(O, 10.5, 96) })
for (const [s, z] of [['north', 0], ['south', 180]]) { put('crown', { id: `crown-${s}`, name: 'The Last Steps', shape: 'landing', way: true, h: 3, poly: sector(O, LAY.crown.ramp - WIDE / 2, LAY.crown.ramp + WIDE / 2, z - 9, z + 9) }); door('crown', 'crown', `crown-${s}`, at(O, 9.9, z), at(O, 13.9, z), 1.4) }
solids.push({ level: 'mouth', poly: CYMBALS[0].poly }, { level: 'mouth', poly: CYMBALS[1].poly })
for (const id of ORDER) solids.push({ level: id, poly: circle(O, POST.r, 24) })

const stand = (level, room, id, p, r, more = {}) => stands.push({ level, room, id, x: p[0], z: p[1], r, floor: FLOORS[level] ?? LIP.y, ...more })
const both = (level, f) => { for (const [side, s] of [['east', 1], ['west', -1]]) { let n = 0; f((a, r, size, more) => { const p = at(O, r, a); stand(level, `${level}-${side}`, `${level}-${side}-${++n}`, [s * p[0], p[1]], size, more) }, side) } }
const share = (n, k, a0 = 13.4, a1 = 166.6) => a0 + ((k + 0.5) * (a1 - a0)) / n
// the works of the House lie on fourteen swings; written by scenes/rings/places.py: x, z, half its width, its swing
const HOUSE = {"east":[[9.566,-13.57,0.39,"swing-e1"],[9.137,-12.894,0.091,"swing-e1"],[8.793,-12.459,0.142,"swing-e1"],[7.396,-16.978,0.343,"swing-e0"],[8.091,-16.746,0.12,"swing-e0"],[8.491,-16.517,0.08,"swing-e0"],[16.892,-7.408,0.417,"swing-e2"],[17.255,-6.782,0.117,"swing-e2"],[17.404,-6.422,0.083,"swing-e2"],[18.554,-0.509,0.23,"swing-e3"],[18.49,0.144,0.105,"swing-e3"],[18.513,0.656,0.085,"swing-e3"],[17.359,6.292,0.215,"swing-e4"],[17.236,6.835,0.126,"swing-e4"],[17.047,7.224,0.089,"swing-e4"],[9.652,13.692,0.087,"swing-e9"],[9.44,13.288,0.08,"swing-e9"],[9.144,12.956,0.08,"swing-e9"],[8.306,16.593,0.104,"swing-e6"],[7.818,16.837,0.119,"swing-e6"],[7.316,17.011,0.091,"swing-e6"],[17.616,-6.113,0.1,"swing-e2"],[16.962,7.619,0.1,"swing-e4"],[8.882,12.533,0.1,"swing-e9"]],"west":[[-9.539,-13.531,0.119,"swing-w1"],[-9.266,-13.042,0.117,"swing-w1"],[-8.934,-12.659,0.08,"swing-w1"],[-7.288,-17.076,0.138,"swing-w0"],[-7.839,-16.796,0.159,"swing-w0"],[-8.4,-16.598,0.116,"swing-w0"],[-16.796,-7.652,0.124,"swing-w2"],[-17.039,-7.221,0.08,"swing-w2"],[-17.213,-6.771,0.11,"swing-w2"],[-17.543,-6.228,0.203,"swing-w2"],[-17.507,6.132,0.122,"swing-w4"],[-17.317,6.684,0.138,"swing-w4"],[-17.024,7.197,0.132,"swing-w4"],[-16.825,7.697,0.086,"swing-w4"],[-9.784,13.773,0.08,"swing-w9"],[-9.425,13.37,0.2,"swing-w9"],[-9.127,12.88,0.09,"swing-w9"],[-8.812,12.486,0.133,"swing-w9"],[-8.264,16.653,0.151,"swing-w6"],[-7.742,16.825,0.08,"swing-w6"],[-7.33,17.059,0.08,"swing-w6"]]}
for (const side of ['east', 'west']) HOUSE[side].forEach(([x, z, r, on], k) => stand('house', `house-${side}`, `house-${side}-${k + 1}`, [x, z], r, { on }))
both('market', (s) => { for (let k = 1; k < 13; k += 2) s(share(13, k), 18.64, 0.12); s(share(13, 12), 19.5, 0.5); [2, 4, 6, 8, 10].forEach((k, i) => s(share(13, k), i % 3 === 0 ? 13.35 : 17.65, 0.5)); s(share(13, 0), 19.5, 0.5) })
both('field', (s) => { for (let k = 0; k < 8; k++) { s(share(8, k), 20.55, 0.5); if (k) s(13.4 + (k * 153.2) / 8, 17.6, 0.5); s(share(8, k), 16.35, 0.4) } })
stand('field', 'field-east', 'field-east-24', [12.9, -4.4], 1.28) // the armour for man and horse, in a clearing of the grain where the walk turns; the vault leaves the lance free
// west 8, 10 and 12 are left out: the finished room has no base and no lamp there
// Body: numbers 1 to 12 stand on the pins of the great clasps; [east of the middle, south of it, pin]; in the south 13 to 22 on the second pin, west 13 before the great torc; the numbers after them are kept free along the walls. scenes/rings-high/body.py builds them there
const PINS = { east: [[11.83, -15.75, 1], [9.49, -14.07, 2], [10.79, -13.43, 2], [8.82, -14.39, 2], [11.42, -13.1, 2], [10.82, -16.22, 1], [12.09, -12.78, 2], [12.72, -12.47, 2], [10.12, -13.75, 2], [13.09, -15.35, 1], [14.24, -14.86, 1], [15.05, -14.46, 1], [19.79, 4.72, 3], [19.54, 5.34, 3], [19.29, 5.96, 3], [19.04, 6.57, 3], [18.8, 7.18, 3], [18.55, 7.78, 3], [18.31, 8.38, 3], [18.08, 8.94, 3], [17.89, 9.42, 3], [17.64, 10.03, 3]], west: [[10.49, -15.63, 1], [12.17, -13.63, 1], [11.03, -15.04, 1], [11.64, -14.35, 1], [12.66, -13.16, 1], [13.53, -12.11, 1], [14.47, -10.98, 1], null, [13.92, -11.55, 1], null, [13.02, -12.64, 1], null, [17.34, 6.16]] }
for (const [side, s] of [['east', 1], ['west', -1]]) {
  PINS[side].forEach((q, k) => { if (!q) return; const [x, z, pin] = q; stand('body', `body-${side}`, `body-${side}-${k + 1}`, [s * x, z], pin ? 0.12 : 0.35, pin ? { on: `body-${side}-pin-${pin}` } : {}) })
  const free = side === 'east' ? [0, 1, 2, 3, 4, 5].map((i) => at(O, 13, 98 + 13 * i)) : [...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => at(O, 12.6, 92.6 + 8.85 * i)), ...[0, 1, 2, 3, 4, 5].map((i) => at(O, 23.6, 122 + 7.6 * i))]
  free.forEach(([x, z], k) => stand('body', `body-${side}`, `body-${side}-${PINS[side].length + 1 + k}`, [s * x, z], 0.35))
}
const HORNS = { east: [[8.23, 12.34, 5], [9.4, -13.96, 1], [14.47, -0.1, 3], [7.74, -11.19, 1], [8.93, -13.28, 1], [19.57, 6.09, 4], [8.08, -12.33, 1], [20.34, -8.07, 2], [19.54, -6.78, 2], [21.04, -8.97, 2], [14.42, 1.51, 3], [19.57, -6.09, 2], [21.53, -9.67, 2], [14.35, -1.29, 3], [20.33, 8.07, 4], [14.16, -1.99, 3], [19.58, 6.77, 4], [20.99, 9.03, 4], [8.88, 13.33, 5], [21.48, 9.8, 4], [7.6, 11.07, 5], [9.15, 14.09, 5]], west: [[9.18, -13.41, 1], [7.47, -11.04, 1], [8.21, -11.44, 1], null, [20.93, -9.38, 2], [19.55, -6.78, 2], [20.53, -7.39, 2], [22.0, -9.3, 2], [8.19, -12.36, 1], [14.34, 1.29, 3], [14.26, -1.52, 3], null, [20.29, -8.1, 2], [21.05, 8.98, 4], [19.54, 6.78, 4], null, [20.29, 8.1, 4], [7.75, 11.14, 5], [8.19, 12.37, 5], [8.54, 13.58, 5], [14.63, -0.0, 3], [9.76, 13.71, 5]] }
for (const [side, s] of [['east', 1], ['west', -1]]) HORNS[side].forEach((q, k) => { if (!q) return; const [x, z, sheaf, high] = q; stand('voice', `voice-${side}`, `voice-${side}-${k + 1}`, [s * x, z], high ? 0.12 : 0.25, { on: `voice-${side}-sheaf-${sheaf}` }) })
// a hairpin and a collar on the bench of the jeweller, whose other pieces are the museum's own work. scenes/rings-high/groups.py builds it, scenes/rooms/add/body.py puts it into the finished room
for (const [k, x, z, r] of [[30, 12.056, -9.295, 0.08], [31, 11.572, -8.841, 0.16]]) stand('body', 'body-east', `body-east-${k}`, [x, z], r, { on: 'body-east-bench' })
// two bases for helmets on the floor of the west half
for (const [k, x, z, r] of [[29, -19.2, -6.2, 0.3], [30, -19.4, -3.1, 0.37]]) stand('body', 'body-west', `body-west-${k}`, [x, z], r)
// 23, 24 and 26 belong to the horns by the door, whose bells and gongs are the museum's own work; 25 and 27 lie on low drums before the great gong, seen from above. scenes/rings-high/groups.py builds them, scenes/rooms/add/voice.py puts them into the finished room
for (const [k, x, z, r, on] of [[23, 7.239, -19.797, 0.16, true], [24, 7.967, -19.212, 0.12, true], [25, 13.245, -16.711, 0.17], [26, 9.304, -18.187, 0.12, true], [27, 14.997, -15.748, 0.16]]) stand('voice', 'voice-east', `voice-east-${k}`, [x, z], r, on ? { on: 'voice-east-by-the-door' } : {})
// in the east the pallasite window fills the wall from 126 to 163 degrees: no work stands before it
const SKY_EAST = [28.72, 51, 74, 97, 119]
both('sky', (s, side) => { for (let k = 0; k < 7; k++) s(share(7, k), 12.9, 0.5); for (let k = 0; k < 5; k++) { const a = side === 'east' ? SKY_EAST[k] : share(5, k); s(a, FORM.sky.outer(a) - 1.9, 0.7) } })
// Lamp: eleven images in the inner niches; the floor ends at the foot of the bowl, and the outer works stand in its spouts, close to the lip
both('lamp', (s) => { for (let k = 0; k < 11; k++) s(share(11, k), 12.12, 0.35, { sacred: true }); [[21.6, 18.4], [37, 17.9], [68, 18.32], [93, 18.34], [119, 18.28], [145.5, 18.34]].forEach(([a, r]) => s(a, r, 0.32)) })
// lamp-east-18 to lamp-east-24 stand on a terrace of lamps between the second and the third spout, lamp-east-25 to lamp-east-28 in a quiet place between the fourth and the fifth, clear of the way up to the crown; scenes/rooms/add/lamp.py puts them into the finished room
for (const [n, p, r, sacred] of [[18, [13.707, -11.481], 0.08, true], [19, [14.075, -11.027], 0.08, true], [20, [14.477, -10.493], 0.14, true], [21, [14.871, -9.927], 0.11, false], [22, [15.204, -9.409], 0.18, false], [23, [14.847, -11.204], 0.08, true], [24, [15.274, -10.614], 0.10, true], [25, [17.625, 5.686], 0.11, true], [26, [17.452, 6.199], 0.10, true], [27, [17.263, 6.706], 0.12, true], [28, [18.021, 4.004], 0.42, true]]) stand('lamp', 'lamp-east', `lamp-east-${n}`, p, r, { on: n < 25 ? 'lamp-terrace-east' : 'lamp-quiet-east', ...(sacred && { sacred: true }) })
for (const r of RINGS) for (const [side, z] of [['north', 0], ['south', 180]]) stand(r.id, `${r.id}-hall-${side}`, `${r.id}-herald-${side}`, r.id === 'voice' ? { north: [2.59, -21.53], south: [-2.44, 21.18] }[side] : r.id === 'house' && side === 'north' ? [2.62, -19.3] : at(O, { house: 19.4, market: 19.4, field: 21.6, voice: 22.4, body: 22.4, sky: 19.6, lamp: 21.42 }[r.id], z + (r.id === 'lamp' ? 7.78 : 7.4)), r.id === 'lamp' ? 0.34 : 0.5, { herald: true })
// the north hall of the House: a small temple lion on a high stand; scenes/rooms/add/house.py puts them in
stand('house', 'house-hall-north', 'house-herald-north-2', [2.96, -17], 0.2, { herald: true })
// the south hall of the Sky, built in the bake sky-bdaf7cb: two before the inner wall, two before the outer one
for (const [n, x, z, r] of [[1, 1.98, 12.3, 0.3], [2, -1.98, 12.27, 0.28], [3, -3.52, 21.95, 0.34], [4, -1.45, 21.35, 0.22]]) stand('sky', 'sky-hall-south', `sky-hall-${n}`, [x, z], r)
stand('lamp', 'lamp-hall-south', 'lamp-herald-south-2', at(O, 21.42, 180 - 7.78), 0.34, { herald: true })
// eight rows of coins on sloping desks on the free counters of the Market, one stand to a coin, from the visitor's left; scenes/rooms/add/market.py puts them into the finished room
const DESKS = {"maurya":[[7.594,-19.809],[7.646,-19.788],[7.696,-19.767],[7.748,-19.748],[7.799,-19.728],[7.851,-19.71]],"bactria":[[14.313,-15.652],[14.356,-15.616],[14.392,-15.575],[14.44,-15.545],[14.475,-15.503],[14.514,-15.463]],"indo-greek-1":[[19.327,-8.73],[19.355,-8.682],[19.377,-8.632],[19.4,-8.581],[19.422,-8.531]],"maues":[[21.207,0.073],[21.209,0.128],[21.209,0.183]],"indo-greek-2":[[19.474,8.41],[19.454,8.461],[19.431,8.511],[19.41,8.562],[19.388,8.612]],"kushan":[[14.377,15.591],[14.336,15.628],[14.296,15.665],[14.255,15.702],[14.215,15.74]],"mughal":[[7.875,19.693],[7.825,19.715],[7.773,19.735],[7.726,19.764]],"satraps":[[-14.489,-15.497],[-14.448,-15.534],[-14.408,-15.572],[-14.367,-15.608],[-14.327,-15.646]]}
for (const [row, coins] of Object.entries(DESKS)) coins.forEach(([x, z], k) => stand('market', x > 0 ? 'market-east' : 'market-west', `market-counter-${row}-${k + 1}`, [x, z], 0.02, { on: `market-desk-${row}` }))
// one small work by itself between two heaps of vessels
stand('market', 'market-west', 'market-counter-shoe', [-19.284, 9.115], 0.08, { on: 'market-shoe' })
// the stands of the Gold Bell stand in three groups, gold-2 to gold-11, each facing the middle; its walk runs inside them (places from the bakes gold-3f206d1 and gold-2f74940)
const GOLD = [[20.2769, 36.2086], [10.6318, 29.9726], [12.6745, 30.5989], [19.8134, 32.9576], [17.8126, 40.7225], [16.1558, 38.9683], [13.6824, 28.7565], [14.0802, 39.2773], [18.6797, 34.7575], [12.9367, 41.3714]]
// the works of the Copper Bell lie in three great vessels, copper-2 to copper-12; its walk runs inside them too
const COPPER = [[-13.8200, 29.9620], [-13.4825, 29.7389], [-11.8832, 39.2480], [-19.2974, 35.3045], [-19.2235, 34.9194], [-11.3232, 39.0282], [-9.8602, 39.0756], [-10.7705, 39.3120], [-10.2742, 39.2498], [-19.1575, 34.6241], [-14.3825, 30.5627]]
// each vessel is one shelf; a stand there is as wide as its work
const COPPER_ON = ['dish', 'dish', 'bowl', 'pot', 'pot', 'bowl', 'bowl', 'bowl', 'bowl', 'pot', 'dish'], COPPER_R = [0.12, 0.12, 0.13, 0.12, 0.12, 0.12, 0.23, 0.22, 0.21, 0.12, 0.2]
// the Brass Bell: brass-2 to brass-11 lie on the shelves of three armillary spheres; what lies on one shelf (`on`) is one piece of furniture, nobody walks between
const BRASS = [[-34.4277, -20.4082], [-40.5579, -15.6738], [-39.9678, -9.9872], [-39.3226, -11.2006], [-39.7927, -12.4921], [-39.7404, -16.7785], [-40.0144, -18.1253], [-33.886, -19.4508], [-32.8696, -19.0298], [-31.8096, -19.3238]], SHELF = ['hand', 'sound', 'heaven', 'heaven', 'heaven', 'sound', 'sound', 'hand', 'hand', 'hand']
// the works of the Silver Bell stand before three great discs, silver-2 to silver-11
const SILVER = [[38.6349, 8.6394], [32.9953, 20.5354], [33.9407, 19.0037], [38.5864, 9.2427], [38.6589, 9.4793], [40.6355, 16.6500], [40.4670, 17.3187], [37.3790, 20.2686], [40.8974, 12.4781], [38.1093, 19.9419]], SILVER_ON = ['silver-old', 'silver-new', 'silver-new', 'silver-old', 'silver-old', 'silver-half', 'silver-half', 'silver-dark', 'silver-dark', 'silver-dark'], SILVER_R = [0.18, 0.15, 0.12, 0.1, 0.12, 0.26, 0.1, 0.13, 0.15, 0.12]
// the Iron Bell: iron-2 to iron-11 lie in the leaves of three split bars; the arms of one bar are one piece of furniture; iron-12 and iron-13, a tulwar and the head of a spear, share one forged rest beyond the helmet
const IRON = [[18.5546, -38.8645], [20.4755, -33.562], [17.8986, -33.7557], [9.2415, -38.1298], [16.0636, -41.1951], [17.7798, -40.4978], [21.4618, -31.1489], [6.8204, -37.2247], [14.3161, -40.5384], [11.323, -36.5686]], IRON_ON = ['back', 'east', 'east', 'west', 'back', 'back', 'east', 'west', 'back', 'west'], IRON_R = [0.32, 0.32, 0.35, 0.47, 0.3, 0.31, 0.34, 0.31, 0.32, 0.33]
// the Thread Bell: thread-1 to thread-12 lie in the broken mould, before both flanks of the horse and inside the net; thread-13, the small horse, stands free where both doors see it, thread-14 and thread-15, the two votive figures, side by side with one enlargement behind them. Its walk goes past these two, round the horse, before the mould and into the net
const THREAD = [[-14.7147, -34.7846], [-10.3011, -38.6551], [-9.913, -38.7518], [-10.7134, -38.6553], [-13.8202, -35.4586], [-21.1827, -32.3342], [-20.8133, -32.807], [-21.0768, -32.6322], [-10.843, -40.8285], [-10.4209, -40.9544], [-11.2312, -40.6493]], THREAD_R = [0.24, 0.08, 0.08, 0.1, 0.09, 0.08, 0.08, 0.08, 0.08, 0.09, 0.08], THREAD_ON = ['mould', 'horse', 'horse', 'horse', 'mould', 'net', 'net', 'net', 'horse-back', 'horse-back', 'horse-back']
const THREAD_FREE = [['thread-13', [-12.7685, -32.7022], 0.25, {}], ['thread-14', [-9.7370, -34.5459], 0.08, { on: 'thread-votive', sacred: true }], ['thread-15', [-9.6800, -34.7585], 0.08, { on: 'thread-votive', sacred: true }]]
const threadWay = (c) => [[6.64, 99.4], [8.13, 63.7], [9.06, 45.9], [8.49, 34.4], [7.56, 27.8], [6.41, 19.6], [4.74, 19.9], [3.59, 47], [5.23, 65.7], [2.41, 96.8], [1.67, 138.3], [1.94, 183.7], [5.69, 222.4], [6.56, 240.2], [5.49, 222.5]].map(([r, a]) => at(c, r, a))
// the Bidri Bell: bidri-1 stands before the middle, five works lie on the shelf of the one long stroke, 4, 6, 9, 10 and 11 stand before it on columns of their own; its walk goes in along the silver line, along the inner side of the stroke and out by the second door
const BIDRI = [[37.0045, -9.9176], [42.3099, -15.48], [30.637, -13.4483], [38.7746, -9.8427], [33.8625, -17.8132], [40.5266, -10.6751], [41.3476, -18.1768], [31.2601, -18.9258], [39.22, -15.6058], [37.2477, -11.8371]], BIDRI_1 = [34.606, -14.5593], BIDRI_R = [0.12, 0.09, 0.24, 0.13, 0.23, 0.08, 0.09, 0.19, 0.19, 0.19]
const bidriWay = (c, a) => [[9.4, 0], [7, 0], [5, 2], [3.6, 10], [2.1, 22], [1.55, 0], [1.5, -20], [1.55, -45], [1.7, -70], [2.2, -95], [3.15, -115], [3.93, -131], [4.83, -147], [5.4, -162], [5.7, -176], [5.85, -194], [5.9, -211], [5.85, -227], [5.7, -244], [5.3, -258], [4.8, -272], [4.7, -290], [4.7, -310], [4.7, -330], [4.9, -345], [5.6, -360], [6.3, -380], [6.9, -405], [7.6, -430]].map(([r, b]) => at(c, r, a + b))
const BRONZE = [[-40.7812, 7.2005], [-35.8243, 23.3175], [-41.923, 9.0546], [-41.3594, 18.9462], [-38.2559, 22.1423], [-30.1225, 22.429], [-42.6455, 11.1111], [-32.9118, 23.823], [-37.8457, 5.4109], [-42.6425, 15.8485], [-40.0686, 20.6232], [-42.9176, 13.2739]] // 2 to 13: before the great cloth in the outer half; 10 in a wide bay of its own; 11 and 12 on either side behind the Buddha, 13 beside 11
const PLACES = { gold: GOLD, brass: BRASS, copper: COPPER, bronze: BRONZE, thread: THREAD, iron: IRON, bidri: BIDRI, silver: SILVER }
for (const b of BELLS) { if (b.id === 'thread') stand('mouth', b.id, 'thread-1', [-14.1913, -35.0538], 0.12, { on: 'thread-mould' }); else if (b.id !== 'copper') stand('mouth', b.id, `${b.id}-1`, b.id === 'bidri' ? BIDRI_1 : b.id === 'bronze' ? [-37.3247, 15.4604] : b.c, b.id === 'bidri' ? 0.15 : 0.9, { sacred: b.id === 'bronze' }); for (let k = 0; k < (b.id === 'bronze' ? 12 : 10); k++) stand('mouth', b.id, `${b.id}-${k + 2}`, PLACES[b.id]?.[k] ?? at(b.c, k % 2 ? 7.9 : 5.6, b.az + 18 + k * 36), b.id === 'copper' ? COPPER_R[k] : b.id === 'bidri' ? BIDRI_R[k] : b.id === 'thread' ? THREAD_R[k] : b.id === 'iron' ? IRON_R[k] : b.id === 'silver' ? SILVER_R[k] : 0.45, b.id === 'brass' ? { on: SHELF[k] } : b.id === 'copper' ? { on: `copper-${COPPER_ON[k]}` } : b.id === 'thread' ? { on: `thread-${THREAD_ON[k]}` } : b.id === 'iron' ? { on: `iron-${IRON_ON[k]}` } : b.id === 'bronze' && [2, 3, 5, 6, 8].includes(k) ? { sacred: true } : b.id === 'bidri' && k === 8 ? { sacred: true } : b.id === 'bidri' && ![2, 4, 7, 9].includes(k) ? { on: 'stroke' } : b.id === 'silver' ? { on: SILVER_ON[k] } : {}); if (b.id === 'thread') { stand('mouth', b.id, 'thread-12', THREAD[10], THREAD_R[10], { on: 'thread-horse-back' }); for (const [id, p, r, more] of THREAD_FREE) stand('mouth', b.id, id, p, r, more) } if (b.id === 'iron') { stand('mouth', b.id, 'iron-12', [20.4, -29.5], 0.45, { on: 'iron-arms', long: 0.9, deep: 0.08, top: 1.09, turn: -95.71 }); stand('mouth', b.id, 'iron-13', [20.226, -29.517], 0.13, { on: 'iron-arms', top: 0.955, turn: -95.71 }) } if (b.id === 'copper') stand('mouth', b.id, 'copper-12', COPPER[10], COPPER_R[10], { on: 'copper-dish' }) } // the middle of copper holds the museum's own vessel, no work
// Bronze 14 to 36, without 20: two low flows of poured metal either side of the Buddha, 23 to 31 on the right one, the others on the left for figures of the subcontinent; scenes/rooms/add/bronze.py puts them into the finished bell
const FLOWS = [[14, -34.7638, 19.7502, 0.09], [15, -34.7745, 19.3867, 0.1], [16, -34.2022, 20.177, 0.09], [17, -34.4355, 19.6506, 0.08], [18, -34.2124, 19.654, 0.08], [19, -34.0794, 19.8891, 0.18], [21, -34.4733, 19.8891, 0.08], [22, -34.9735, 18.9206, 0.08], [23, -38.7508, 9.9875, 0.13], [24, -38.381, 11.8655, 0.19], [25, -38.7886, 9.5088, 0.18], [26, -38.5441, 9.7992, 0.08], [27, -38.4595, 9.6376, 0.08], [28, -38.7423, 10.476, 0.08], [29, -38.71, 10.3083, 0.09], [30, -39.1195, 10.323, 0.3], [31, -38.7342, 11.4973, 0.32], [32, -34.4276, 19.4136, 0.08], [33, -34.985, 19.1797, 0.08], [34, -34.2891, 19.5094, 0.08], [35, -34.4888, 19.1871, 0.08], [36, -34.7125, 18.7421, 0.08]]
FLOWS.forEach(([n, x, z, r]) => { const left = n < 23 || n > 31; stand('mouth', 'bronze', `bronze-${n}`, [x, z], r, { on: `bronze-flow-${left ? 'left' : 'right'}`, ...(left && n !== 34 && n !== 35 && { sacred: true }) }) })
// Bidri 12: the old huqqa base on the maker's table; scenes/rooms/add/bidri.py puts it into the finished bell
stand('mouth', 'bidri', 'bidri-12', [27.5552, -14.735], 0.12, { on: 'bidri-table' })
// Brass 12: a standing Buddha of Gandhara on a stand of its own; 13 and 14, a sultan's brazier and a pen box, before the row of lamps
stand('mouth', 'brass', 'brass-12', [-31.0578, -10.9805], 0.32, { sacred: true })
stand('mouth', 'brass', 'brass-13', [-35.862, -7.517], 0.36, { on: 'brass-lamp-row' })
stand('mouth', 'brass', 'brass-14', [-34.6289, -8.2875], 0.32, { on: 'brass-lamp-row' })
// Copper 13 and 14 on the coppersmith's bank, the left one coming in, and 15 on a bracket high on the wall; scenes/rooms/copper/group.py builds them, scenes/rooms/add/copper.py puts them into the finished bell
stand('mouth', 'copper', 'copper-13', [-6.1874, 35.1889], 0.21, { on: 'copper-bank' })
stand('mouth', 'copper', 'copper-14', [-7.4722, 35.2551], 0.25, { on: 'copper-bank' })
stand('mouth', 'copper', 'copper-15', [-19.1448, 44.1755], 0.24, { sacred: true }) // its foot at 4.75 m
// Silver 12 to 23: bowls, pieces and a plate on one table, the new moon laid down; scenes/rooms/add/silver.py puts it into the finished bell
for (const [n, x, z, r] of [[12, 29.5473, 11.0402, 0.08], [13, 29.4599, 11.3667, 0.08], [14, 29.9721, 10.9264, 0.09], [15, 29.8308, 11.2486, 0.09], [16, 31.3227, 11.606, 0.08], [17, 30.8845, 11.2478, 0.095], [18, 31.1252, 11.4089, 0.09], [19, 31.465, 11.7886, 0.035], [20, 31.5551, 11.9328, 0.03], [21, 29.1426, 11.2766, 0.06], [22, 29.0351, 11.4775, 0.09], [23, 30.4078, 11.1159, 0.11]]) stand('mouth', 'silver', `silver-${n}`, [x, z], r, { on: 'silver-table' })
for (let k = 0; k < 6; k++) stand('mouth', 'round', `round-${k + 1}`, at(O, 17.2, 30 + k * 60), 0.8)
// three more places of the Round, built in the bake round-d16d741. round-7 is 2.95 m long and 1.05 m deep and lies along the wall
for (const [id, p, r, more] of [['round-7', [-15.588, -9], 1.475, { long: 2.95, deep: 1.05, top: 0.3, turn: 60 }], ['round-8', [16.368, -9.45], 0.5, { top: 0.5, turn: 332.5 }], ['round-9', [-16.368, 9.45], 0.35, { top: 1, turn: 152.5 }]]) stand('mouth', 'round', id, p, r, more)
// round-10 to round-12 stand on the two beds of feeders inside the south door, among vessels, bells and lamps modelled for the museum; scenes/rooms/add/round.py puts them into the finished room. Never a sacred work on round-10: the doorways from the south halls of House and Field to the west pass above it
for (const [id, p, r, more] of [['round-10', [-3.163, 14.6314], 0.31, { on: 'round-bed-west' }], ['round-11', [-4.111, 14.65], 0.11, { on: 'round-bed-west' }], ['round-12', [4.626, 15.229], 0.17, { on: 'round-bed-east' }]]) stand('mouth', 'round', id, p, r, more)
const MACHINES = [['trip hammer', 203, 18.7, 2.3], ['mumbling hammer', 222, 18.9, 2.1], ['Lancashire hearth', 241, 18.9, 2.2], ['steam hammer', 260, 18.9, 2.2], ['blowing engine', 280, 18.7, 2.4], ['rolling mill', 300, 18.7, 2.5], ['heavy rolling mill', 320, 18.7, 2.5], ['shear', 338, 18.9, 1.8]]
MACHINES.forEach(([n, a, r, size]) => stand('fire', 'fire-west', n, at(O, r, a), size))
export const PLAY = ['strike', 'pour', 'raise', 'chase', 'lay the thread', 'let in the silver', 'draw the wire', 'strike the coin'].map((name, k) => ({ name, level: 'fire', p: name === 'pour' ? at(O, 13.85, 90) : at(O, 18.6, 20 + k * 20) })) // the pour stands between the two casting trees, at the bell
// the works hang in opened moulds on two casting trees; places from scenes/rooms/fire/tree.py. 3 and 7 lie in one mould, each with its own radius
const MAKING = [[10.6592, -14.8491], [10.1457, -13.4079], [10.5142, -11.6758], [11.7442, 7.683], [10.0619, 7.9092], [8.6278, 8.8173], [10.4205, -11.444]]
MAKING.forEach((p, k) => stand('fire', 'fire-east', `making-${k + 1}`, p, k === 2 || k === 6 ? 0.12 : 0.5, { on: k > 2 && k < 6 ? 'tree-2' : 'tree-1' }))
stand('fire', 'fire-east', 'field-smithy', [4.8923, -18.1195], 0.42)
// kept free until its work is there. The wagon stands along the way in; its handles reach to 3.23 m, more than the circle says
stand('fire', 'fire-hall-north', 'fire-engine', [-2.1, -18.2], 1.29, { long: 3.23, turn: 90 })
for (let k = 0; k < 8; k++) stand('lip', k < 4 ? 'lip-east' : 'lip-west', `lip-${k + 1}`, at(O, 63.4, 22.5 + k * 45), 0.6, k === 2 || k === 3 ? { sacred: true } : {})
// Lip 9 to 34: vessels on three stalls and a long table in the bazaar, six works that hang by the carillon. `up` is the height of a step of the stall over the floor, `high` the room kept for the vessel on it: the bell leans inwards behind the stalls, so the upper steps reach in over the edge of the floor
for (const [n, x, z, r, on, up] of [[9, -26.812, 54.368, 0.16, 'lip-stall-1', 0.42], [10, -26.099, 54.093, 0.16, 'lip-stall-1', 0.82], [11, -27.027, 53.635, 0.16, 'lip-stall-1', 0.82], [12, -26.298, 53.328, 0.16, 'lip-stall-1', 1.22], [13, -30.31, 52.498, 0.16, 'lip-stall-2', 0.42], [14, -29.58, 52.27, 0.16, 'lip-stall-2', 0.82], [15, -30.477, 51.753, 0.16, 'lip-stall-2', 0.82], [16, -29.73, 51.494, 0.16, 'lip-stall-2', 1.22], [17, -33.679, 50.404, 0.16, 'lip-stall-3', 0.42], [18, -32.936, 50.224, 0.16, 'lip-stall-3', 0.82], [19, -33.797, 49.649, 0.16, 'lip-stall-3', 0.82], [20, -33.034, 49.439, 0.16, 'lip-stall-3', 1.22], [21, -43.16, -47.081, 0.12, 'lip-table'], [22, -42.567, -47.618, 0.12, 'lip-table'], [23, -41.967, -48.147, 0.12, 'lip-table'], [24, -41.36, -48.669, 0.12, 'lip-table'], [25, -40.748, -49.183, 0.12, 'lip-table'], [26, -40.128, -49.69, 0.12, 'lip-table'], [27, -39.503, -50.189, 0.12, 'lip-table'], [28, -38.871, -50.679, 0.12, 'lip-table'], [29, 39.685, -50.147, 0.1], [30, 41.289, -48.834, 0.1], [31, 42.85, -47.471, 0.1], [32, 44.366, -46.057, 0.1], [33, 45.835, -44.595, 0.1], [34, 47.256, -43.086, 0.1]]) stand('lip', x > 0 ? 'lip-east' : 'lip-west', `lip-${n}`, [x, z], r, { ...(on && { on }), ...(up && { up, high: 0.35 }), ...((n === 30 || n === 31) && { sacred: true }) })
JSON.parse(fs.readFileSync(new URL('./crown.json', import.meta.url), 'utf8')).forEach((w) => stand('crown', 'crown', `crown-${w.key}`, [w.x, w.z], w.r, { sacred: true, image: !!w.image }))
export const STALLS = [...Array(9)].map((_, k) => at(O, 63.2, 236 + k * 8.5))

const walk = (level, ...p) => (routes[level] ??= []).push(p.flat())
const arcAt = (r, a, b) => arc(O, r, a, b)
// the walk of the Round goes at 19 m and swings inwards, before the faces of round-7, round-8 and round-9
const SWING = [[60, 17.3], [240, 17.3], [300, 16]], roundWalk = (a, b) => Array.from({ length: (b - a) / 3 + 1 }, (_, k) => { const az = a + k * 3; let r = 19; for (const [m, near] of SWING) { const d = Math.abs(az - m); if (d < 21) r += ((near - 19) * (1 + Math.cos((Math.PI * d) / 21))) / 2 } return at(O, r, az) })
// round the inner end of the four swings that hang across the ring
const houseWalk = (a) => 16 - 2.9 * [35.29, 144.71].reduce((m, b) => Math.max(m, Math.abs(a - b) < 15 ? Math.cos(((a - b) / 15) * (Math.PI / 2)) ** 2 : 0), 0)
const middle = (id, s, a0, a1) => steps(a0, a1, 40).map((a) => { const F = FORM[id], p = at(O, id === 'house' ? houseWalk(a) : id === 'market' ? 15.5 : id === 'field' ? 18.9 - 3.7 * (1 - (a < 13.4 || a > 166.6 ? 0 : tooth(((a - 13.4) / 153.2) * 8))) : id === 'sky' ? 14.9 + (2.4 * (a - 8)) / 164 : id === 'lamp' ? 16.4 : id === 'body' ? BEADS.d : (F.inner(a) + F.outer(a)) / 2 + (id === 'voice' ? 2.4 * (Math.exp(-(((a - 33) / 9) ** 2)) + Math.exp(-(((a - 147) / 9) ** 2))) : 0), a); return [s * p[0], p[1]] })
export const LEGS = []
for (const id of ORDER.slice(0, -1)) for (const side of ['west', 'east']) { const g = leg(id, side), q = steps(0, 1, 120).map(g); let l = 0; for (let i = 1; i < q.length; i++) { const a = at(O, q[i - 1].r, q[i - 1].az), b = at(O, q[i].r, q[i].az); l += Math.hypot(b[0] - a[0], b[1] - a[1], q[i].y - q[i - 1].y) } LEGS.push({ from: id, to: ORDER[ORDER.indexOf(id) + 1], side, length: l, rise: q.at(-1).y - q[0].y }) }
const bearing = (c, p) => ((Math.atan2(p[0] - c[0], -(p[1] - c[1])) * 180) / Math.PI + 360) % 360
// in the Brass Bell: in under the great sphere to the globe, out again, round before the three spheres, with a bow outwards between two feet of the great sphere
const brassWay = (c, a, z) => [...[7, 5, 3.8, 2.9, 1.62, 2.9, 3.8].map((r) => at(c, r, a)), ...[...Array(Math.ceil((z + 360 - 3 - a - 6) / 7.5))].map((_, k) => { const t = a + 6 + 7.5 * k; return at(c, 3.8 + 1.15 * Math.exp(-(((t - 193) / 17) ** 2)), t) }), ...[3.8, 5, 7].map((r) => at(c, r, z))]
// past the face of each of the three silver discs and before the fountain
const SILVER_WAY = [[29.719, 18.245], [31.233, 18.845], [34.129, 17.739], [38.588, 17.642], [34.346, 16.907], [33.227, 13.695], [30.3, 12.6] /* into the hollow of the new moon table and out again */, [33.227, 13.695], [36.534, 8.899]]
const silverWay = (c, a) => { const from = at(c, 9.4, a), far = (p) => Math.hypot(p[0] - from[0], p[1] - from[1]); return far(SILVER_WAY[0]) < far(SILVER_WAY.at(-1)) ? SILVER_WAY : [...SILVER_WAY].reverse() }
// in the Iron Bell: into the western leaves, behind the great bar into those at the back, round to the marked plate before the Muse, into the eastern leaves; metres to local 90 and local 0
const IRON_WAY = [[-5.45, -4.2], [-5.45, -2.4], [-4.9, -2.2], [-3.2, -2.2], [-2.25, -1.4], [-2.15, 0], [-2.05, 1.5], [-1.4, 2.95], [0, 3.6], [1.75, 2.95], [2.2, 1.5], [2.15, 0], [1.9, -1.6], [1.1, -2.7], [0, -3], [1.6, -3], [3.2, -2.4], [4.9, -2.2], [5.45, -2.4], [5.45, -4.2]]
const ironWay = (b, a, z) => { const t = (b.az * Math.PI) / 180, way = IRON_WAY.map(([x, y]) => [b.c[0] + x * Math.cos(t) + y * Math.sin(t), b.c[1] + x * Math.sin(t) - y * Math.cos(t)]); return Math.hypot(way[0][0] - at(b.c, 9.4, a)[0], way[0][1] - at(b.c, 9.4, a)[1]) < Math.hypot(way[0][0] - at(b.c, 9.4, z)[0], way[0][1] - at(b.c, 9.4, z)[1]) ? way : way.reverse() }
// in the Bronze Bell: before the works of one flow, behind the Buddha past the great cloth, and before those of the other; metres to the right of the axis and along it to the Buddha
const BRONZE_WAY = [[-3.5, -3.1], [-4.7, -2.0], [-5.55, -0.95], [-5.0, -0.45], [-4.2, -0.3], [-3.3, -0.42], [-2.6, -0.05], [-2.35, 0.9], [-2.35, 2.2], [-2.55, 3.4], [-2.98, 4.26], [-2.2, 4.71], [-1.13, 5.08], [0, 5.2], [1.13, 5.08], [2.2, 4.71], [2.98, 4.26], [2.55, 3.4], [2.35, 2.2], [2.35, 1.0], [2.75, 0.15], [3.6, 0.35], [4.5, 0.45], [5.2, 0.0], [5.5, -0.9], [4.7, -2.0], [3.5, -3.1]]
const bronzeWay = (b, a) => { const t = (b.az * Math.PI) / 180, way = BRONZE_WAY.map(([x, y]) => [b.c[0] + x * Math.cos(t) + y * Math.sin(t), b.c[1] + x * Math.sin(t) - y * Math.cos(t)]), from = at(b.c, 9.4, a), far = (p) => Math.hypot(p[0] - from[0], p[1] - from[1]); return far(way[0]) < far(way.at(-1)) ? way : way.reverse() }
const INNER = new Set(['gold', 'copper'])
const loop = BELLS.flatMap((b) => { const from = at(O, GAP.d, b.az - 22.5), to = at(O, GAP.d, b.az + 22.5), a = bearing(b.c, from), z = bearing(b.c, to), turn = ((z - a) % 360 + 360) % 360, over = ((b.az - a) % 360 + 360) % 360; return [from, at(b.c, 9.4, a), ...(b.id === 'brass' ? brassWay(b.c, a, z) : b.id === 'thread' ? threadWay(b.c) : b.id === 'iron' ? ironWay(b, a, z) : b.id === 'bidri' ? bidriWay(b.c, a) : b.id === 'bronze' ? bronzeWay(b, a) : b.id === 'silver' ? silverWay(b.c, a) : arc(b.c, b.id === 'gold' ? 3.15 : INNER.has(b.id) ? 3.2 : 6.8, a, (over < turn ? a + turn : a + turn - 360) + (INNER.has(b.id) ? (over < turn ? 360 : -360) : 0), INNER.has(b.id) ? 90 : 36)), at(b.c, 9.4, z), to] })
walk('mouth', [[0, START.z], [0, GATE.z], [0, GAP.d]], loop, [[0, 19]], roundWalk(180, 360))
walk('mouth', [[0, -19]], roundWalk(0, 180))
walk('fire', [[0, -23.9], [0, -16], [8.97, -15.15], [8.84, -11.35]], arcAt(15, 50, 58), arcAt(16, 64, 176), [[0, 16], [0, 23.9]]); walk('fire', [[0, 23.9], [0, 13.6]], arcAt(13.6, 184, 356), [[0, -13.6], [0, -23.9]])
// Body: east between the two pins to the one who is not there and on; west round the point of the free pin to the place before the mirror and out again, then round the small torc and through the great one
const CLASP = { east: [[2.53, -18.02], [4.36, -17.77], [6.98, -16.88], [9.53, -15.82], [11.23, -15.1], [12.06, -14.69], [12.84, -14.18], [13.53, -13.55], [14, -12.77], [14.25, -11.87], [14.47, -10.97], [14.87, -10.17], [15.47, -9.47], [16.12, -8.79], [16.7, -8.05], [17.17, -7.26], [17.55, -6.42], [17.85, -5.53], [18.25, -3.68], [18.47, -1.81], [18.6, 0], [18.75, 2], [18.68, 3.97], [17.52, 7.08], [16.11, 10.07]], west: [[2.53, -18.02], [3.54, -17.89], [4.39, -17.52], [5.1, -16.94], [6.27, -15.43], [7.31, -13.75], [8.43, -12.19], [9.64, -10.76], [11.02, -9.49], [12.71, -8.38], [13.66, -8], [14.59, -7.89], [15.43, -8.2], [16.12, -8.9], [16.59, -9.85], [16.8, -10.9], [16.69, -11.9], [16.21, -12.69], [16.33, -11.4], [16.33, -10.2], [16.85, -9.17], [17.51, -8.17], [18.05, -7.12], [18.4, -4.78], [18.34, -2.32], [18.6, 0], [18.55, 2], [18.42, 4.13], [18.62, 5.5], [18.18, 6.61], [17.44, 7.57], [16.07, 8.54], [15.13, 10.31]] }
const clasped = (s) => [...CLASP[s > 0 ? 'east' : 'west'].map(([x, z]) => [s * x, z]), ...middle('body', s, 130, 172).slice(1)]
for (const r of RINGS) for (const s of [1, -1]) walk(r.id, [[0, -LAY[r.id].ramp + 0.6]], [[0, -17]], r.id === 'body' ? clasped(s) : middle(r.id, s, 8, 172), [[0, 17]], [[0, LAY[r.id].ramp - 0.6]])
walk('crown', [[0, 14.8], [0, 9.6]], arc(O, 9.4, 180, 360), [[0, -14.8]]); walk('crown', [[0, 14.8], [0, 9.6]], arc(O, 9.4, 180, 0), [[0, -14.8]])
walk('lip', [[0, 27], [0, 57.6]], [at(O, 61.4, 181.8)], arcAt(61.4, 183, 531), [at(O, 61.4, 178.4)])
walk('mouth', [at(O, 57, 170)], [[6.9, 55.4], [5.3, 52.3], [1.2, 51.8], [1.2, START.z]])
export const ROUTES = routes
// a stand takes the mark `worship` from the work it holds: an image of a god, a Buddha or a saint, made for worship. check.mjs lets nobody walk above it
export const WORKS = JSON.parse(fs.readFileSync(new URL('./works.json', import.meta.url), 'utf8')).works
for (const w of WORKS) if (w.worship && w.stand) for (const s of stands) if (s.id === w.stand) s.worship = true
export const FLAT = { voids, doors, links, stands, solids }

export const SPHERE = { y: 38, wide: 2.4, deep: 0.9 }
export const ORBITS = RINGS.map((r, k) => ({ id: r.id, r: 77.4 + k * 4.5, axis: k % 2 ? 'east-west' : 'north-south', low: k % 2 ? -76 : -72, high: k % 2 ? 17 : 72 }))
export const FIRE_RING = { lean: 40 }
export const LAMP_ROOF = through([[11.3, 7.6], [14.2, 7.4], [16.4, 6.3], [18.4, 4.8], [21.6, 2.9], [23, 2.8]])
export const bellRadius = (b, y) => y < BELL.lip ? 0 : BELL.r * through([[0, 1], [0.05, 0.985], [0.2, 0.9], [0.45, 0.8], [0.66, 0.73], [0.8, 0.62], [0.9, 0.42], [0.96, 0.24], [1, 0.06]])((y - BELL.lip) / b.high)
const move = (level, p) => [p[0] + SHEET[level][0], p[1] + SHEET[level][1]]
export const plan = {
  name: 'The Bell', entrance: 'start', levels: 11, rules: { wall: 0.4 }, also: ['The Gong'], works: stands.filter((s) => !s.waiting).length,
  voids: voids.map((v) => ({ ...v, poly: v.poly.map((p) => move(v.level, p)), hole: v.hole?.map((p) => move(v.level, p)) })),
  doors: doors.map((d) => ({ ...d, p: move(d.level, d.p), q: move(d.level, d.q) })), links,
  solids: solids.map((s) => s.poly.map((p) => move(s.level, p))), /* a stand that is held up before the great bell is measured against the leaning wall there, not against the edge of the floor */
  stands: stands.map((s) => { const p = move(s.level, [s.x, s.z]); return { id: s.id, room: s.room, r: s.r, x: p[0], z: p[1], ...(s.up && { beside: Math.min(...[0, 0.25, 0.5, 0.75, 1].map((t) => Math.hypot(s.x, s.z) - s.r - outside(s.floor + s.up + t * s.high))) }) } }),
}

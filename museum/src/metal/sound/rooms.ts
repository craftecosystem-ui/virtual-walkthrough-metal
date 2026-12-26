import { LAYOUT, PLAN, type Vec3, type ZoneId } from '../world/plan'
import { centreOf, isBell, BELLS } from './tuning'

export type RoomId = ZoneId | 'open' | 'hollow'
export type EchoId = 'open' | 'hollow' | 'bell' | 'pierced' | 'round' | 'shaft' | 'way' | 'hall' | 'dancer' | 'forge'
export const BANDS = [125, 250, 500, 1000, 2000, 4000] as const
export const C = 343
type Six = readonly [number, number, number, number, number, number]

export const ABSORB = {
  metal: [0.03, 0.03, 0.03, 0.035, 0.04, 0.05],
  plate: [0.07, 0.06, 0.06, 0.07, 0.08, 0.09],
  fret: [0.10, 0.11, 0.12, 0.13, 0.14, 0.16],
  open: [1, 1, 1, 1, 1, 1],
  brick: [0.03, 0.03, 0.03, 0.04, 0.05, 0.07],
  earth: [0.1, 0.15, 0.25, 0.35, 0.4, 0.45],
} satisfies Record<string, Six>
type Skin = keyof typeof ABSORB
export const AIR: Six = [0.0001, 0.0003, 0.0006, 0.00105, 0.0025, 0.00725]

export interface Echo {
  id: EchoId
  size: [number, number, number]
  faces: { skin: Skin; open: number }[]
  rough: number
  clutter: number
}
const F = (skin: Skin, open = 0) => ({ skin, open }), four = (skin: Skin, open = 0) => [F(skin, open), F(skin, open)]
/** The lowest floor: half a ring of sooty brick over trodden sand, open to the pit on its inner side. Reckoned only when that floor is open. */
export const FORGE: Echo = { id: 'forge', size: [11, 7.6, 52], faces: [F('brick', 0.6), F('brick', 0.02), F('earth'), F('brick'), ...four('brick', 0.3)], rough: 0.75, clutter: 14 }
export const HEARTHS: readonly ZoneId[] = ['fire', 'ironworks']
export const LOW = LAYOUT.rooms.some((r) => r.zone === 'fire')
export const ECHOES: Echo[] = [
  { id: 'open', size: [120, 50, 120], faces: [...four('open'), F('plate', 0.9), F('open'), ...four('open')], rough: 0.6, clutter: 0 },
  { id: 'hollow', size: [110, 36, 110], faces: [...four('metal', 0.45), F('plate', 0.92), F('metal'), ...four('metal', 0.45)], rough: 0.7, clutter: 34 },
  { id: 'bell', size: [18, 11, 18], faces: [...four('metal', 0.2), F('plate'), F('metal'), ...four('metal', 0.2)], rough: 0.45, clutter: 40 },
  { id: 'pierced', size: [18, 11, 18], faces: [...four('fret', 0.42), F('plate'), F('fret', 0.3), ...four('fret', 0.42)], rough: 0.7, clutter: 34 },
  { id: 'round', size: [9.5, 6.6, 104], faces: [F('metal', 0.04), F('metal', 0.07), F('plate'), F('plate'), ...four('metal')], rough: 0.5, clutter: 30 },
  { id: 'shaft', size: [18.6, 64, 18.6], faces: [...four('fret', 0.01), F('plate'), F('metal'), ...four('fret', 0.01)], rough: 0.55, clutter: 0 },
  { id: 'way', size: [2.6, 3.2, 30], faces: [...four('metal'), F('plate'), F('metal'), ...four('open')], rough: 0.4, clutter: 0 },
  { id: 'hall', size: [10, 7.6, 100], faces: [F('metal', 0.02), F('metal'), F('plate'), F('plate'), ...four('metal')], rough: 0.55, clutter: 22 },
  { id: 'dancer', size: [18, 20, 18], faces: [...four('fret', 0.04), F('plate'), F('fret', 0.1), ...four('fret', 0.04)], rough: 0.7, clutter: 0 },
  ...(LOW ? [FORGE] : []),
]
const WAYS: readonly ZoneId[] = ['treasury', 'drawers', 'steps'], OUTSIDE: readonly ZoneId[] = ['link', 'carillon', 'bazaar']
export const LIP = 60
export const roomAt = (zone: ZoneId, z: number): RoomId => (OUTSIDE.includes(zone) ? 'open' : zone === 'chain' ? (z > LIP ? 'open' : 'hollow') : zone === 'cymbals' ? 'hollow' : zone)
export const echoOf = (r: RoomId): EchoId => (r === 'open' || r === 'hollow' || r === 'round' || r === 'dancer' ? r : r === 'thread' ? 'pierced' : isBell(r) ? 'bell' : r === 'gong' ? 'shaft' : WAYS.includes(r) ? 'way' : HEARTHS.includes(r) ? 'forge' : 'hall')

const rng = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

export const BIN = 0.01
export interface Early { t: number; dir: [number, number, number]; gain: number[] }
export interface Answer { late: Float32Array[]; early: Early[]; t60: number[]; seconds: number }

export async function trace(r: Echo, max = 8, rays = 1400, rest: () => Promise<void> = async () => {}): Promise<Answer> {
  const rnd = rng(r.size[0] * 1000 + r.size[2]), bins = Math.ceil(max / BIN), E = BANDS.map(() => new Float32Array(bins)), S = r.size, V = S[0] * S[1] * S[2]
  const late = BANDS.map(() => new Float32Array(bins)), keep = r.faces.map((f) => ABSORB[f.skin].map((a) => (1 - Math.min(1, a)) * (f.skin === 'open' ? 0 : 1))), ck = ABSORB.plate.map((a) => 1 - a * 1.2)
  const p = [0, 0, 0], d = [0, 0, 0], e = new Float64Array(6)
  let mark = now()
  for (let k = 0; k < rays; k++) {
    if (now() - mark > 4) { await rest(); mark = now() }
    p[0] = S[0] * (0.2 + 0.6 * rnd()); p[1] = Math.min(1.6, S[1] / 2); p[2] = S[2] * (0.2 + 0.6 * rnd())
    const z = 2 * rnd() - 1, a = 2 * Math.PI * rnd(), q = Math.sqrt(1 - z * z); d[0] = q * Math.cos(a); d[1] = z; d[2] = q * Math.sin(a); e.fill(1 / rays)
    let t = 0, bounces = 0
    while (t < max) {
      let s = Infinity, ax = 0; for (let i = 0; i < 3; i++) { const v = d[i] > 1e-6 ? (S[i] - p[i]) / d[i] : d[i] < -1e-6 ? -p[i] / d[i] : Infinity; if (v < s) { s = v; ax = i } }
      const c = r.clutter ? -Math.log(1 - rnd()) * r.clutter : Infinity, inner = c < s; if (inner) s = c
      const t1 = t + s / C, b0 = Math.floor(t / BIN), b1 = Math.min(bins - 1, Math.floor(t1 / BIN))
      for (let b = b0; b <= b1; b++) { const part = (Math.min(t1, (b + 1) * BIN) - Math.max(t, b * BIN)) / BIN; if (part > 0) for (let i = 0; i < 6; i++) { E[i][b] += e[i] * part; if (bounces > 2 || inner) late[i][b] += e[i] * part } }
      for (let i = 0; i < 6; i++) e[i] *= Math.exp(-AIR[i] * s)
      for (let i = 0; i < 3; i++) p[i] = Math.min(S[i], Math.max(0, p[i] + d[i] * s)); t = t1; bounces++
      if (inner) { for (let i = 0; i < 6; i++) e[i] *= ck[i]; const y = 2 * rnd() - 1, g = 2 * Math.PI * rnd(), h = Math.sqrt(1 - y * y); d[0] = h * Math.cos(g); d[1] = y; d[2] = h * Math.sin(g) }
      else {
        const f = ax * 2 + (d[ax] > 0 ? 1 : 0); if (r.faces[f].skin === 'open' || rnd() < r.faces[f].open) break
        for (let i = 0; i < 6; i++) e[i] *= keep[f][i]
        const sg = d[ax] > 0 ? -1 : 1
        if (rnd() < r.rough) { const u = rnd(), g = 2 * Math.PI * rnd(), h = Math.sqrt(u); d[ax] = sg * Math.sqrt(1 - u); d[(ax + 1) % 3] = h * Math.cos(g); d[(ax + 2) % 3] = h * Math.sin(g) } else d[ax] = -d[ax]
      }
      if (e[2] * rays < 1e-7) break
    }
  }
  const k = (4 * Math.PI * C * BIN) / V
  for (const b of late) for (let i = 0; i < bins; i++) b[i] *= k
  const t60 = E.map((e) => decay(e)); let end = 0; for (const t of t60) end = Math.max(end, t)
  return { late, early: images(r), t60, seconds: Math.min(max, Math.max(0.25, end)) }
}
const now = () => (typeof performance === 'undefined' ? 0 : performance.now())

export function decay(e: ArrayLike<number>): number {
  const n = e.length, s = new Float64Array(n); let q = 0; for (let i = n - 1; i >= 0; i--) { q += e[i]; s[i] = q }
  if (!q) return 0
  let sx = 0, sy = 0, sxx = 0, sxy = 0, m = 0; for (let i = 0; i < n; i++) { const y = 10 * Math.log10(s[i] / q + 1e-30); if (y > -5) continue; if (y < -25) break; const x = i * BIN; sx += x; sy += y; sxx += x * x; sxy += x * y; m++ }
  if (m < 3) { let i = 0; while (i < n && s[i] / q > 1e-2) i++; return i * BIN * 3 }
  return -60 / ((m * sxy - sx * sy) / (m * sxx - sx * sx))
}

export function images(r: Echo): Early[] {
  const S = r.size, me = [S[0] * 0.46, Math.min(1.66, S[1] / 2), S[2] * 0.55], src = [me[0], Math.min(1.2, S[1] / 2), Math.max(0.6, me[2] - Math.min(4, S[2] * 0.3))], out: Early[] = []
  const axis = (i: number) => [-2, -1, 0, 1, 2].map((n) => ({ n: Math.abs(n), at: n % 2 ? (n + 1) * S[i] - src[i] : n * S[i] + src[i], lo: n < 0 ? Math.ceil(-n / 2) : Math.floor(n / 2), hi: n > 0 ? Math.ceil(n / 2) : Math.floor(-n / 2) }))
  for (const x of axis(0)) for (const y of axis(1)) for (const z of axis(2)) {
    const n = x.n + y.n + z.n; if (n < 1 || n > 2) continue
    const v = [x.at - me[0], y.at - me[1], z.at - me[2]], L = Math.hypot(v[0], v[1], v[2]), hits = [x.lo, x.hi, y.lo, y.hi, z.lo, z.hi]
    const gain = BANDS.map((_, b) => { let g = (1 / (L * L)) * Math.exp(-AIR[b] * L); hits.forEach((h, f) => { for (let q = 0; q < h; q++) g *= r.faces[f].skin === 'open' ? 0 : (1 - ABSORB[r.faces[f].skin][b]) * (1 - r.faces[f].open) * (1 - r.rough) }); return Math.sqrt(g) })
    if (gain[2] > 1e-5) out.push({ t: L / C, dir: [v[0] / L, v[1] / L, v[2] / L], gain })
  }
  return out.sort((a, b) => a.t - b.t)
}

type V3 = Vec3
export interface Portal { a: RoomId; b: RoomId; p: V3; area: number; n: readonly [number, number]; y: number }
const TALL = 2.8
export const PORTALS: Portal[] = (() => {
  const by = new Map(LAYOUT.rooms.map((r) => [r.id, r])), out: Portal[] = [], cut = (z: ZoneId, at: number) => roomAt(z, at)
  for (const d of LAYOUT.doors) {
    const A = by.get(d.a)!, B = by.get(d.b)!, m: [number, number] = [(d.p[0] + d.q[0]) / 2, (d.p[1] + d.q[1]) / 2], l = Math.hypot(d.q[0] - d.p[0], d.q[1] - d.p[1]) || 1, a = cut(A.zone, d.p[1]), b = cut(B.zone, d.q[1]); if (a === b) continue
    const flat = typeof A.y === 'function' ? (typeof B.y === 'function' ? 0 : B.y ?? 0) : A.y ?? 0, y = d.y ? (d.y[0] + d.y[1]) / 2 : flat
    out.push({ a, b, p: [m[0], y + TALL / 2, m[1]], area: d.w * TALL, n: [(d.q[0] - d.p[0]) / l, (d.q[1] - d.p[1]) / l], y })
  }
  out.push({ a: 'hollow', b: 'open', p: [0, 6, LIP], area: 1400, n: [0, 1], y: 0 })
  for (const id of BELLS) { const [x, , z] = centreOf(id), u = -x, v = 44 - z, l = Math.hypot(u, v), lip = PLAN.bells.find((q) => q.id === id)!.lip; out.push({ a: id, b: 'hollow', p: [x + (u / l) * 11.5, lip / 2, z + (v / l) * 11.5], area: 24 * lip, n: [u / l, v / l], y: 0 }) }
  if (LOW) out.push({ a: 'fire', b: 'gong', p: [0, -1, 0], area: 340, n: [0, 0], y: -1.5 })
  return out
})()
const D = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const turn = (a: V3, b: V3) => Math.abs(((((Math.atan2(b[0], -b[2]) - Math.atan2(a[0], -a[2])) * 180) / Math.PI + 900) % 360) - 180)
const RINGED: Partial<Record<RoomId, number>> = { round: 12, lamps: 12, images: 12, treasury: 24, drawers: 24, steps: 22, fire: 16, ironworks: 16 }
const within = (room: RoomId, a: V3, b: V3) => { const r = RINGED[room]; if (!r) return D(a, b); const t = turn(a, b); return t < 40 ? D(a, b) : Math.hypot(((t * Math.PI) / 180) * r, a[1] - b[1]) }
const REACHES = (() => {
  const n = PORTALS.length, far = PORTALS.map((p, i) => PORTALS.map((q, j) => (i === j ? 0 : Math.min(...[p.a, p.b].filter((r) => r === q.a || r === q.b).map((r) => within(r, p.p, q.p)), Infinity)))), next = far.map((l) => l.map((d, j) => (d < Infinity ? j : -1)))
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (far[i][k] + far[k][j] < far[i][j]) { far[i][j] = far[i][k] + far[k][j]; next[i][j] = next[i][k] }
  return { far, next }
})()
export function way(from: RoomId, to: RoomId, me: V3, src: V3): Portal[] | null {
  if (from === to) return []
  let best = Infinity, first = -1, last = -1
  PORTALS.forEach((p, i) => { if (p.a !== from && p.b !== from) return; const d = within(from, me, p.p); PORTALS.forEach((q, j) => { if (q.a !== to && q.b !== to) return; const l = d + REACHES.far[i][j] + within(to, q.p, src); if (l < best) { best = l; first = i; last = j } }) })
  if (first < 0) return null
  const l = [PORTALS[first]]; while (first !== last) { first = REACHES.next[first][last]; l.push(PORTALS[first]) } return l
}
export interface Heard { at: V3; dist: number; low: number; high: number; send: number }

export function hear(me: V3, room: RoomId, src: V3, home: RoomId): Heard | null {
  const direct = D(me, src)
  if (room === home) return { at: src, dist: direct, low: 0, high: 0, send: 1 }
  const w = way(room, home, me, src); if (!w) return null
  let L = 0, from: V3 = me; const pts = w.map((q, i) => {
    const [u, v] = q.n, half = Math.sqrt(q.area) * 0.45, to = w[i + 1]?.p ?? src, off = (a: V3) => (a[0] - q.p[0]) * u + (a[2] - q.p[2]) * v, side = (a: V3) => (a[2] - q.p[2]) * u - (a[0] - q.p[0]) * v, d = off(from) - off(to), k = Math.min(1, Math.max(0, off(from) / (d || 1)))
    const s = Math.max(-half, Math.min(half, side(from) + (side(to) - side(from)) * k)), p: V3 = [q.p[0] - v * s, Math.max(q.y + 0.5, Math.min(q.y + 2 * half, from[1] + (to[1] - from[1]) * k)), q.p[2] + u * s]; from = p; return p
  }); from = me
  for (const p of pts) { L += D(from, p); from = p }
  L += D(from, src)
  const N = (f: number) => (2 * Math.max(0, L - direct)) / (C / f), loss = (f: number) => Math.min(30, 10 * Math.log10(1 + 20 * N(f)))
  let narrow = 0; for (let i = 1; i < w.length; i++) narrow += Math.max(0, 10 * Math.log10((2 * Math.PI * D(pts[i - 1], pts[i]) ** 2) / w[i].area) * 0.25)
  narrow *= Math.min(1, Math.max(0, L - direct) / 3)
  return { at: pts[0], dist: Math.max(1, L), low: Math.min(40, loss(250) * 0.6 + narrow), high: Math.min(60, loss(4000) + narrow), send: Math.min(1, Math.sqrt(w[0].area / (4 * Math.PI)) / Math.max(1, L - D(me, pts[0]))) }
}

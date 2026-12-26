import { nears, type Corner } from './plot'
import { azimuth, outline, polar, type Box, type Outline, type Pt, type Shape } from './outline'

export type High = number | ((x: number, z: number) => number)
export interface Room<Z extends string = string> {
  id: string; zone: Z; shape: Shape
  y?: High
  level?: string
  h?: number
  roof?: { over: Shape; h: number }
  clear?: (x: number, z: number) => number
  pad?: number
  within?: string
  drawn?: Shape
  line?: readonly Place[]
}
export interface Door {
  a: string; b: string
  p: Pt; q: Pt; w: number
  h?: number
  over?: number | readonly [number, number]
  y?: readonly [number, number]
  pad?: number; level?: string
  open?: () => boolean
  seen?: { w?: number; over?: readonly [number, number]; by?: 'a' | 'b' } | false
}
export interface Stair { id: string; a: string; b: string; c: Pt; r: number; core?: number; y0: number; y1: number; foot: number; head: number; turns?: number; anti?: boolean; w?: number }
export interface Solid { shape: Shape; gap?: number; in?: string | readonly string[]; but?: readonly (readonly [Shape, number])[] }
export interface Land<Z extends string = string> { zone: Z; shape: Shape; y?: High; over?: number; aloft?: true }
export interface Air<Z extends string = string> { zone: Z | null; shape: Shape; pad?: number; top: High }
export interface Layout<Z extends string = string> {
  rooms: readonly Room<Z>[]; doors: readonly Door[]; stairs?: readonly Stair[]; solids?: readonly Solid[]
  meets?: readonly (readonly [string, string])[]
  state?: () => number
  lands?: readonly Land<Z>[]
}
export interface Disc { x: number; z: number; r: number; y0?: number; y1?: number; poly?: readonly Corner[] }
export interface Place { x: number; y: number; z: number }
export interface Climb { id: string; path: Place[] }

export interface Space<Z extends string = string> { id: string; kind: 'room' | 'door' | 'stair'; zone: Z; other?: Z; level: string; raised: boolean; inner?: boolean; open?: () => boolean; out: Outline; pad: number; h: number; floors: (x: number, z: number) => readonly number[] }

export interface Meant<Z extends string = string> {
  groundY(x: number, z: number): number
  walkable(x: number, z: number, obstacles?: readonly Disc[]): boolean
  zoneAt(x: number, z: number): Z
}
export interface Ground<Z extends string = string> {
  readonly layout: Layout<Z>
  readonly spaces: readonly Space<Z>[]
  groundY(x: number, z: number, y: number): number
  walkable(x: number, z: number, y: number, obstacles?: readonly Disc[]): boolean
  zoneAt(x: number, z: number, y: number): Z
  zoneUnder(x: number, z: number, y: number): Z
  parted(a: Place, b: Place): boolean
  raisedAt(x: number, z: number, y: number): boolean
  readonly meant: Meant<Z>
  floorsAt(x: number, z: number, obstacles?: readonly Disc[]): number[]
  between(x: number, z: number, low: number, y: number): boolean
  ways(from: Place, to: Place): Climb[]
  state(): number
  readonly stairs: readonly Climb[]
}

export const NEAR = 0.9
const PAD = 0.45, TALL = 1.78, CELL = 8, HEADROOM = 2.3, REST = 30
const high = (y: High | undefined, x: number, z: number) => (typeof y === 'function' ? y(x, z) : (y ?? 0))
export const doorIds = (doors: readonly Door[]): string[] => { const n = new Map<string, number>(); return doors.map((d) => { const id = `${d.a}-${d.b}`, k = (n.get(id) ?? 0) + 1; n.set(id, k); return k > 1 ? `${id}-${k}` : id }) }
const reachOf = (o: Door['over']): readonly [number, number] => (typeof o === 'number' ? [o, o] : (o ?? [PAD + 0.15, PAD + 0.15]))
export const longer = (p: Pt, q: Pt, w: number, [a, b]: readonly [number, number]): Shape => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), u = (q[0] - p[0]) / L, v = (q[1] - p[1]) / L; return { k: 'strip', p: [p[0] - u * a, p[1] - v * a], q: [q[0] + u * b, q[1] + v * b], w } }

export function turning(s: Stair) {
  const core = s.core ?? 0.35, dir = s.anti ? -1 : 1, part = ((((s.head - s.foot) * dir) % 360) + 360) % 360, rise = s.y1 - s.y0
  const all = (n: number) => part + 360 * n, headroom = (n: number) => (all(n) <= 360 ? Infinity : (rise * (360 - 2 * REST)) / (all(n) - 2 * REST))
  let n = s.turns ?? 0; if (s.turns === undefined) while (all(n + 1) < 20 * 360 && headroom(n + 1) >= HEADROOM) n++
  if (all(n) < 4 * REST) n = Math.max(1, n)
  const sweep = all(n), y = (u: number) => s.y0 + rise * Math.max(0, Math.min(1, (u - REST) / (sweep - 2 * REST)))
  const floors = (x: number, z: number) => { const t = (((azimuth(s.c, [x, z]) - s.foot) * dir) % 360 + 360) % 360, l: number[] = []; for (let u = t - 360; u <= sweep + REST; u += 360) if (u >= -REST) l.push(y(u)); return l }
  const m = (core + s.r) / 2, k = Math.max(2, Math.ceil(sweep / 20)), line: Place[] = [...Array(k + 1)].map((_, i) => { const u = (i / k) * sweep, [x, z] = polar(s.c, m, s.foot + dir * u); return { x, y: y(u), z } })
  return { core, sweep, headroom: headroom(n), floors, line, y, dir }
}

export function lay<Z extends string>(layout: Layout<Z>): Ground<Z> {
  const rooms = new Map(layout.rooms.map((r) => [r.id, r])), spaces: Space<Z>[] = [], room = (id: string) => { const r = rooms.get(id); if (!r) throw new Error(`The plan has no room “${id}”`); return r }
  const raised = (level: string | undefined) => (level ?? 'ground') !== 'ground'
  for (const r of layout.rooms) spaces.push({ id: r.id, kind: 'room', zone: r.zone, level: r.level ?? 'ground', raised: raised(r.level), inner: !!r.within, out: outline(r.shape), pad: r.pad ?? PAD, h: r.h ?? Infinity, floors: typeof r.y === 'function' ? (x, z) => [high(r.y, x, z)] : (() => { const l = [r.y ?? 0]; return () => l })() })
  const names = doorIds(layout.doors), doors = new Map(layout.doors.map((d, i) => [names[i], d]))
  for (const [i, d] of layout.doors.entries()) {
    const A = room(d.a), B = room(d.b), [y0, y1] = d.y ?? [high(A.y, ...d.p), high(B.y, ...d.q)], dx = d.q[0] - d.p[0], dz = d.q[1] - d.p[1], L2 = dx * dx + dz * dz, flat = [y0], level = d.level ?? A.level ?? B.level, id = names[i]
    spaces.push({ id, kind: 'door', zone: A.zone, other: B.zone, level: level ?? 'ground', raised: raised(level), out: outline(longer(d.p, d.q, d.w, reachOf(d.over))), ...(d.open ? { open: d.open } : {}), pad: d.pad ?? 0, h: d.h ?? Infinity, floors: y0 === y1 ? () => flat : (x, z) => [y0 + (y1 - y0) * Math.max(0, Math.min(1, ((x - d.p[0]) * dx + (z - d.p[1]) * dz) / L2))] })
  }
  const solids: { out: Outline; gap: number; in: ReadonlySet<string> | null; but: readonly (readonly [Outline, number])[] }[] = (layout.solids ?? []).map((s) => ({ out: outline(s.shape), gap: s.gap ?? 0, in: s.in === undefined ? null : new Set(typeof s.in === 'string' ? [s.in] : s.in), but: (s.but ?? []).map(([q, p]) => [outline(q), p] as const) }))
  const climbs: (Climb & { a: string; b: string })[] = [], wells = new Map<string, Outline[]>()
  const holed = (s: Space<Z>, x: number, z: number) => s.kind === 'room' && !!wells.get(s.id)?.some((w) => w.holds(x, z))
  for (const s of layout.stairs ?? []) {
    const t = turning(s), level = `stair ${s.id}`, w = s.w ?? 1.5, ends: Place[] = []
    const well = outline({ k: 'ring', c: s.c, r0: t.core, r1: s.r }); for (const id of [s.a, s.b]) wells.set(id, [...(wells.get(id) ?? []), well])
    spaces.push({ id: s.id, kind: 'stair', zone: room(s.a).zone, other: room(s.b).zone, level, raised: true, out: well, pad: 0.3, h: t.headroom, floors: t.floors })
    for (const [id, az, y, end] of [[s.a, s.foot, s.y0, 'foot'], [s.b, s.head, s.y1, 'head']] as const) {
      const R = room(id), o = outline(R.shape); let far = s.r + 0.2; while (far < 14 && !o.holds(...polar(s.c, far, az), 0.7)) far += 0.1
      if (far >= 14) throw new Error(`The ${end} of stair “${s.id}” does not reach “${id}”`)
      const shape: Shape = { k: 'strip', p: polar(s.c, (t.core + s.r) / 2, az), q: polar(s.c, far, az), w }, flat = [y], e = polar(s.c, far, az)
      spaces.push({ id: `${s.id}.${end}`, kind: 'door', zone: R.zone, level: R.level ?? 'ground', raised: raised(R.level), out: outline(shape), pad: 0.25, h: t.headroom, floors: () => flat }); ends.push({ x: e[0], y, z: e[1] })
      solids.push({ out: outline({ k: 'circle', c: s.c, r: s.r }), gap: 0.3, in: new Set([id]), but: [] })
    }
    climbs.push({ id: s.id, a: s.a, b: s.b, path: [ends[0], ...t.line, ends[1]] })
  }

  const inCell = new Map<number, { s: Space<Z>[]; q: typeof solids }>(), key = (i: number, j: number) => (i + 512) * 1024 + j + 512, none = { s: [] as Space<Z>[], q: [] as typeof solids }
  const spread = (b: Box, far: number, put: (c: typeof none) => void) => { for (let i = Math.floor((b.x0 - far) / CELL); i <= Math.floor((b.x1 + far) / CELL); i++) for (let j = Math.floor((b.z0 - far) / CELL); j <= Math.floor((b.z1 + far) / CELL); j++) { const k = key(i, j); let c = inCell.get(k); if (!c) inCell.set(k, (c = { s: [], q: [] })); put(c) } }
  for (const s of spaces) spread(s.out.box, 0, (c) => c.s.push(s)); for (const q of solids) spread(q.out.box, q.gap, (c) => c.q.push(q))
  const cell = (x: number, z: number) => inCell.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? none
  const lands = (layout.lands ?? []).map((l) => ({ ...l, out: outline(l.shape) }))
  const land = (x: number, z: number, y?: number) => { for (const l of lands) if ((y === undefined ? !l.aloft : l.over === undefined || y >= l.over) && l.out.holds(x, z)) return l; return null }
  const blocked = (s: Space<Z>, x: number, z: number, q: typeof solids) => { for (const o of q) if ((o.in ? o.in.has(s.id) : !s.raised) && o.out.holds(x, z, -o.gap) && !o.but.some(([b, p]) => b.holds(x, z, p))) return true; return false }
  const under = (l: readonly number[], y: number) => { let f = -Infinity; for (const v of l) if (v <= y + NEAR && v > f) f = v; return f }

  const free = (x: number, z: number, obstacles: readonly Disc[], f: number | undefined) => { for (const o of obstacles) if (nears(o, x, z, 0.3) && (f === undefined || o.y0 === undefined || o.y1 === undefined || (f + TALL > o.y0 && f < o.y1))) return false; return true }
  function walkable(x: number, z: number, y?: number, obstacles: readonly Disc[] = []): boolean {
    const c = cell(x, z)
    for (const s of c.s) {
      if (s.open && !s.open()) continue
      if (!s.out.holds(x, z, s.pad)) continue
      if (y === undefined) { if (!blocked(s, x, z, c.q)) return free(x, z, obstacles, undefined); continue }
      const f = under(s.floors(x, z), y); if (y - f < NEAR && !blocked(s, x, z, c.q)) return free(x, z, obstacles, f)
    }
    return false
  }
  function floorsAt(x: number, z: number, obstacles: readonly Disc[] = []): number[] {
    const c = cell(x, z), l: number[] = []
    for (const s of c.s) if ((!s.open || s.open()) && s.out.holds(x, z, s.pad) && !blocked(s, x, z, c.q)) for (const f of s.floors(x, z)) if (!l.some((v) => Math.abs(v - f) < NEAR) && free(x, z, obstacles, f)) l.push(f)
    return l.sort((a, b) => a - b)
  }
  const floorOf = (x: number, z: number, y: number) => { let f = -Infinity; for (const s of cell(x, z).s) if ((s.raised || !lands.length) && s.out.holds(x, z) && !holed(s, x, z)) f = Math.max(f, under(s.floors(x, z), y)); return f }
  function groundY(x: number, z: number, y?: number): number {
    if (y !== undefined) { const f = floorOf(x, z, y), l = land(x, z, y), g = l ? high(l.y, x, z) : -Infinity; if (f > -Infinity || l) return g <= y + NEAR ? Math.max(f, g) : f > -Infinity ? f : g }
    const l = land(x, z); if (l) return high(l.y, x, z)
    let low = Infinity; for (const s of cell(x, z).s) if (s.out.holds(x, z)) low = Math.min(low, ...s.floors(x, z))
    return low < Infinity ? low : 0
  }
  const zoneOf = (s: Space<Z>, x: number, z: number, f: number): Z => {
    if (!s.other || s.zone === s.other) return s.zone
    if (s.kind === 'stair') { const t = layout.stairs!.find((q) => q.id === s.id)!; return f > (t.y0 + t.y1) / 2 ? s.other : s.zone }
    const q = s.out.shape as Extract<Shape, { k: 'strip' }>, dx = q.q[0] - q.p[0], dz = q.q[1] - q.p[1]; return (x - q.p[0]) * dx + (z - q.p[1]) * dz > (dx * dx + dz * dz) / 2 ? s.other : s.zone
  }
  function zoneAt(x: number, z: number, y?: number): Z {
    let best: Space<Z> | null = null, at = y === undefined ? Infinity : -Infinity
    if (y !== undefined || !lands.length) for (const s of cell(x, z).s) {
      if ((lands.length && !s.raised) || !s.out.holds(x, z) || holed(s, x, z)) continue
      if (y === undefined) { const f = s.floors(x, z)[0] ?? 0; if (f < at || (f === at && s.inner)) { at = f; best = s } continue }
      for (const f of s.floors(x, z)) if (y > f - 1 && y < f + s.h && (f > at || (f === at && s.inner))) { at = f; best = s }
    }
    if (best) return zoneOf(best, x, z, at)
    const l = land(x, z, y); if (l) return l.zone
    let most = -Infinity, zone = layout.rooms[0].zone; for (const s of spaces) if (s.kind === 'room' && !s.raised) { const d = s.out.depth(x, z); if (d > most) { most = d; zone = s.zone } }
    return zone
  }
  const zoneUnder = (x: number, z: number, y: number) => zoneAt(x, z, groundY(x, z, y - NEAR))
  const raisedAt = (x: number, z: number, y: number) => cell(x, z).s.some((s) => s.raised && s.out.holds(x, z) && !holed(s, x, z) && s.floors(x, z).some((f) => y > f - 1 && y < f + s.h))
  const between = (x: number, z: number, low: number, y: number) => cell(x, z).s.some((s) => s.raised && s.out.holds(x, z) && s.floors(x, z).some((f) => f > low && f <= y + 0.1))

  const parted = (a: Place, b: Place) => { const [low, top] = a.y < b.y ? [a, b] : [b, a]; return top.y - low.y >= NEAR && (between(top.x, top.z, low.y + 0.3, top.y) || between(low.x, low.z, low.y + 0.3, top.y)) }

  const own = new Map<string, string>(spaces.map((s) => [s.id, s.id])), root = (id: string): string => { const p = own.get(id)!; return p === id ? id : root(p) }
  for (const [a, b] of layout.meets ?? []) own.set(root(a), root(b))
  const links = [...climbs.map((c) => ({ ...c, open: undefined as (() => boolean) | undefined, key: `stair ${c.id}` })), ...spaces.flatMap((s) => { const d = doors.get(s.id), q = s.out.shape; if (!d || q.k !== 'strip') return []; return [{ id: s.id, key: s.id, open: d.open, a: d.a, b: d.b, path: [q.p, q.q].map(([x, z]) => ({ x, y: s.floors(x, z)[0], z })) }] })].map((l) => ({ ...l, a: root(l.a), b: root(l.b) }))
  const flat = (a: Place, b: Place) => Math.hypot(a.x - b.x, a.z - b.z), length = (p: readonly Place[]) => p.reduce((l, q, i) => (i ? l + Math.hypot(flat(q, p[i - 1]), q.y - p[i - 1].y) : 0), 0)
  const whereIs = (p: Place): string | null => { let id: string | null = null, best = NEAR; for (const s of cell(p.x, p.z).s) if (s.out.holds(p.x, p.z)) for (const f of s.floors(p.x, p.z)) { const d = Math.abs(f - p.y) + (s.kind === 'room' ? 0 : s.kind === 'stair' ? 0.1 : 0.2); if (Math.abs(f - p.y) < NEAR && d < best) { best = d; id = s.kind === 'stair' ? `stair ${s.id}` : s.id } } if (id && own.has(id)) return root(id); return id && (layout.stairs?.some((s) => id!.startsWith(`${s.id}.`)) ? root(id.endsWith('.foot') ? layout.stairs.find((s) => id === `${s.id}.foot`)!.a : layout.stairs.find((s) => id === `${s.id}.head`)!.b) : id) }
  const bends = new Map(layout.rooms.flatMap((r) => (r.shape.k === 'ring' || r.shape.k === 'sector' ? [[root(r.id), r.shape] as const] : [])))
  const lines = new Map(layout.rooms.flatMap((r) => (r.line ? [[root(r.id), r.line] as const] : [])))
  const round = (on: string, a: Place, b: Place): Place[] => {
    const l = lines.get(on)
    if (l) { const at = (p: Place) => { let k = 0, d = Infinity; l.forEach((q, i) => { const e = Math.hypot(q.x - p.x, q.z - p.z, 2 * (q.y - p.y)); if (e < d) { d = e; k = i } }); return k }, i = at(a), j = at(b), s = Math.sign(j - i), out: Place[] = []; for (let k = i + s * 2; s && (j - k) * s > 1; k += s * 3) out.push(l[k]); return out }
    const s = bends.get(on); if (!s) return []
    const p = azimuth(s.c, [a.x, a.z]), turn = s.k === 'ring' ? ((azimuth(s.c, [b.x, b.z]) - p + 540) % 360) - 180 : ((azimuth(s.c, [b.x, b.z]) - s.a0 + 360) % 360) - ((p - s.a0 + 360) % 360), n = Math.floor(Math.abs(turn) / 30)
    return [...Array(n > 1 ? n - 1 : 0)].map((_, k) => { const [x, z] = polar(s.c, (s.r0 + s.r1) / 2, p + (turn * (k + 1)) / n); return { x, y: a.y, z } })
  }
  function ways(from: Place, to: Place): Climb[] {
    if (!climbs.length && !lines.size) return []
    const a = whereIs(from) ?? root(layout.rooms[0].id), b = whereIs(to); if (!b) return []
    interface Node { at: Place; on: string; cost: number; back: Node | null; by: Climb[]; done: boolean; links: [Node, Climb][] }
    const node = (at: Place, on: string): Node => ({ at, on, cost: Infinity, back: null, by: [], done: false, links: [] }), start = node(from, a), goal = node(to, b), nodes = [start, goal]
    for (const c of links) {
      if (c.open && !c.open()) continue
      const n = c.path.length, foot = node(c.path[0], c.a), head = node(c.path[n - 1], c.b), part = (path: Place[]): Climb => ({ id: c.id, path }), down = [...c.path].reverse(); nodes.push(foot, head)
      const step = (p: Place) => { let m = 0, d = Infinity; c.path.forEach((q, i) => { const e = Math.hypot(flat(q, p), 3 * (q.y - p.y)); if (e < d) { d = e; m = i } }); return m }
      foot.links.push([head, part(c.path)]); head.links.push([foot, part(down)])
      if (c.key === a) { const i = step(from); start.links.push([head, part(c.path.slice(Math.min(n - 1, i + 1)))], [foot, part(c.path.slice(0, Math.max(1, i)).reverse())]) }
      if (c.key === b) { const i = step(to); foot.links.push([goal, part([...c.path.slice(0, i), to])]); head.links.push([goal, part([...down.slice(0, n - 1 - i), to])]) }
    }
    start.cost = 0
    for (;;) {
      let n: Node | null = null; for (const q of nodes) if (!q.done && q.cost < Infinity && (!n || q.cost < n.cost)) n = q
      if (!n) return []; n.done = true
      if (n === goal) { const out: Climb[] = []; for (let q: Node | null = n; q; q = q.back) out.unshift(...q.by); return out }
      const go = (m: Node, d: number, by: Climb[]) => { if (!m.done && n.cost + d < m.cost) { m.cost = n.cost + d; m.back = n; m.by = by } }
      for (const m of nodes) if (m !== n && !m.done && m.on === n.on) { const via = round(n.on, n.at, m.at); go(m, length([n.at, ...via, m.at]), via.map((p) => ({ id: n.on, path: [p] }))) }
      for (const [m, c] of n.links) go(m, length([n.at, ...c.path]), [c])
    }
  }
  const meant: Meant<Z> = { groundY: (x, z) => groundY(x, z), walkable: (x, z, obstacles) => walkable(x, z, undefined, obstacles), zoneAt: (x, z) => zoneAt(x, z) }
  return { layout, spaces, groundY, walkable, zoneAt, zoneUnder, parted, raisedAt, meant, floorsAt, between, ways, state: layout.state ?? (() => 0), stairs: climbs.map(({ id, path }) => ({ id, path })) }
}

export function flood(g: Pick<Ground, 'walkable' | 'groundY' | 'stairs'>, from: readonly Place[], step = 0.5, obstacles: readonly Disc[] = []) {
  const key = (i: number, j: number, y: number) => ((i + 1024) * 2048 + j + 1024) * 256 + Math.round(y / NEAR) + 64, B = 6, discs = new Map<number, Disc[]>(), at = (x: number, z: number) => Math.floor(x / B + 200) * 1000 + Math.floor(z / B + 200)
  for (const o of obstacles) for (let n = Math.max(1, Math.ceil((o.r + 0.3) / B)), a = -n; a <= n; a++) for (let b = -n; b <= n; b++) { const k = at(o.x + a * B, o.z + b * B), l = discs.get(k); if (l) l.push(o); else discs.set(k, [o]) }
  const seen = new Set<number>(), all: Place[] = [], ends = g.stairs.flatMap((c) => [[c.path[0], c.path[c.path.length - 1]], [c.path[c.path.length - 1], c.path[0]]] as const), columns = new Map<number, number[]>()
  const visit = (i: number, j: number, y: number) => {
    const x = i * step, z = j * step, f = g.groundY(x, z, y); if (Math.abs(f - y) > 0.55 || !g.walkable(x, z, f, discs.get(at(x, z)))) return
    const k = key(i, j, f), c = (i + 1024) * 2048 + j + 1024, l = columns.get(c); if (seen.has(k) || l?.some((v) => Math.abs(v - f) < NEAR)) return
    seen.add(k); if (l) l.push(f); else columns.set(c, [f]); all.push({ x, y: f, z })
  }
  const start = (p: Place) => { const i = Math.floor(p.x / step), j = Math.floor(p.z / step); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) visit(i + a, j + b, p.y) }
  for (const p of from) { visit(Math.round(p.x / step), Math.round(p.z / step), p.y) }
  if (!all.length) for (const p of from) start(p)
  for (let n = 0; n < all.length; n++) {
    const p = all[n], i = Math.round(p.x / step), j = Math.round(p.z / step); visit(i + 1, j, p.y); visit(i - 1, j, p.y); visit(i, j + 1, p.y); visit(i, j - 1, p.y)
    for (const [a, b] of ends) if (Math.abs(p.y - a.y) < 0.5 && Math.hypot(p.x - a.x, p.z - a.z) < step * 1.5) start(b)
  }
  const near = (x: number, z: number, r: number, y?: number) => { const n = Math.ceil(r / step), i0 = Math.round(x / step), j0 = Math.round(z / step); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) if (Math.hypot(i, j) * step <= r) { const l = columns.get((i0 + i + 1024) * 2048 + j0 + j + 1024); if (l && (y === undefined || l.some((v) => Math.abs(v - y) < 1.5))) return true } return false }
  return { near, places: all }
}

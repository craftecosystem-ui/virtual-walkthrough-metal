import type { Gong } from './gong'
import { doorIds, type Door, type Ground, type Layout, type Place, type Room } from './layout'
import { outline, type Outline, type Pt } from './outline'

type Seg = readonly [Pt, Pt]
export interface Eye { x: number; y: number; z: number }
export interface Seen<Z extends string = string> { rooms: ReadonlySet<string>; zones: readonly Z[]; low: number; high: number }
/** A walk behind a closed wall: from the rooms `of`, farther than `from` metres from every door through the wall, nothing of the rooms it `hides` is seen. */
export interface Wall { of: (id: string) => boolean; hides: (id: string) => boolean; from: number }
export interface Tube { r: number; out: number; top: number; leaf: number; opening: number; gong: Gong }

export const GONG = 'gong', TUBE = 'shaft'
const PAD = 0.35, EPS = 1e-6, STEEP_UP = 36, STEEP_DOWN = 4, MARGIN = 1, TALL = 4
/** How far above a storey's floor an eye in the shaft still sees through its opening. A gate is about 3 m high; the petals of the Round line the shaft up to 8.4 m, and who rides looks down past them until the table has gone by. */
const PETALS = 10.4, overStop = (floor: number) => (Math.abs(floor) < 0.1 ? PETALS : STEEP_DOWN)
const cross = (a: Pt, b: Pt, p: Pt) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])

export function pierced(l: readonly Seg[]): boolean {
  if (l.length < 2) return true
  const ends = l.flatMap((s, i) => s.map((p) => ({ p, i })))
  for (let i = 0; i < ends.length; i++) for (let j = i + 1; j < ends.length; j++) {
    const a = ends[i].p, b = ends[j].p, L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (ends[i].i === ends[j].i || L < 1e-6) continue
    let way = 0, last: number | null = null, ok = true
    for (const [p, q] of l) {
      const u = cross(a, b, p) / L, v = cross(a, b, q) / L; if (u * v > EPS) { ok = false; break }
      const k = Math.abs(u - v) < 1e-9 ? 0.5 : u / (u - v), t = ((p[0] + (q[0] - p[0]) * k - a[0]) * (b[0] - a[0]) + (p[1] + (q[1] - p[1]) * k - a[1]) * (b[1] - a[1])) / L
      if (last !== null && Math.abs(t - last) > 0.05) { const w = Math.sign(t - last); if (way && w !== way) { ok = false; break } way = w } last = t
    }
    if (ok) return true
  }
  return false
}

export function sightOf<Z extends string>(g: Ground<Z>, air: (r: Room<Z>) => boolean, tube?: Tube, wall?: Wall) {
  const l: Layout<Z> = g.layout, rooms = new Map(l.rooms.map((r) => [r.id, r])), outs = new Map<string, Outline>(l.rooms.map((r) => [r.id, outline(r.shape)])), open = new Set(l.rooms.filter(air).map((r) => r.id)), names = doorIds(l.doors), ends = new Map(l.doors.map((d, i) => [names[i], [d.a, d.b] as const])), by = new Map<string, Door[]>()
  for (const d of l.doors) for (const id of [d.a, d.b]) by.set(id, [...(by.get(id) ?? []), d])
  const across = (d: Door, from: string): Seg[] => { const L = Math.hypot(d.q[0] - d.p[0], d.q[1] - d.p[1]), h = d.w / 2 + PAD, nx = (-(d.q[1] - d.p[1]) / L) * h, nz = ((d.q[0] - d.p[0]) / L) * h, at = (p: Pt): Seg => [[p[0] - nx, p[1] - nz], [p[0] + nx, p[1] + nz]]; const hole = d.b === GONG && tube, to = (r: number): Pt => { const k = r / Math.hypot(...d.p); return [d.p[0] * k, d.p[1] * k] }, two = hole ? [at(to(tube.out)), at(to(tube.r))] : [at(d.p), at(d.q)]; return d.a === from ? two : two.reverse() }
  const crossways = (id: string): Seg[] => { const b = outs.get(id)!.box; return [[[b.x0, b.z0], [b.x1, b.z1]], [[b.x0, b.z1], [b.x1, b.z0]]] }
  const close = (line: readonly Place[], p: Pt) => { let k = 0, m = Infinity; line.forEach((q, i) => { const d = Math.hypot(q.x - p[0], q.z - p[1]); if (d < m) { m = d; k = i } }); return k }
  const bends = (r: Room<Z>, a: Seg, b: Seg): Seg[] => {
    const line = r.line; if (!line || line.length < 7) return []
    const mid = (s: Seg): Pt => [(s[0][0] + s[1][0]) / 2, (s[0][1] + s[1][1]) / 2], i = close(line, mid(a)), j = close(line, mid(b)), n = Math.abs(j - i), way = Math.sign(j - i), step = Math.max(2, Math.floor(n / 7)), o = outs.get(r.id)!, half = Math.max(...line.map((p) => o.depth(p.x, p.z))) + PAD, out: Seg[] = []
    for (let k = 2; k < n - 1; k += step) { const c = i + way * k, p = line[c], u = line[Math.max(0, c - 1)], v = line[Math.min(line.length - 1, c + 1)], L = Math.hypot(v.x - u.x, v.z - u.z), nx = (-(v.z - u.z) / L) * half, nz = ((v.x - u.x) / L) * half; out.push([[p.x - nx, p.z - nz], [p.x + nx, p.z + nz]]) }
    return out
  }

  let last: { key: string; seen: Seen<Z> } | null = null
  const kept = new Map<string, Set<string>>(), panes = new Map<string, Set<string>>()
  function also(covers: readonly string[], sees: readonly string[]) { for (const [a, b] of [[covers, sees], [sees, covers]]) for (const id of a) panes.set(id, new Set([...(panes.get(id) ?? []), ...b])); kept.clear(); last = null }
  const pits: { covers: readonly string[]; top: number; sees: readonly string[] }[] = []
  /** Rooms under the shaft, open to it up to the height `top`. They are seen down the shaft where nothing closes it: from its edge, or from the gong when it is no higher than the mouth. From inside them one looks up the shaft and into the rooms of `sees`. */
  function pit(covers: readonly string[], top: number, sees: readonly string[] = []) { pits.push({ covers, top, sees }); last = null }
  const windows: { rooms: readonly string[]; sees: readonly string[]; at: (x: number, z: number) => boolean }[] = []
  /** An open window beyond the next door: whoever stands in `rooms` where `at` holds looks straight through both, out and down to `sees`. One way only: from down there nobody looks up into the hall. */
  function out(rooms: readonly string[], sees: readonly string[], at: (x: number, z: number) => boolean) { windows.push({ rooms, sees, at }); last = null }
  function walk(id: string, chain: readonly Seg[], path: readonly string[], seen: Set<string>, level: number | null) {
    seen.add(id); if (id === GONG) seen.add(TUBE)
    for (const d of by.get(id) ?? []) {
      const next = d.a === id ? d.b : d.a; if (path.includes(next) || (id === GONG && level !== null && d.y && Math.abs(d.y[0] - level) > 0.1)) continue
      const own = across(d, id), r = rooms.get(id)!, on = [...chain, ...(chain.length ? bends(r, chain[chain.length - 1], own[0]) : []), ...own]; if (!pierced(on)) continue
      if (open.has(next)) { if (open.has(id)) continue; beam(on, [...path, next], seen); continue }
      walk(next, on, [...path, next], seen, next === GONG ? (d.y?.[0] ?? null) : level)
    }
  }
  function beam(chain: readonly Seg[], path: readonly string[], seen: Set<string>) {
    for (const id of open) if (path.includes(id) || crossways(id).some((s) => pierced([...chain, s]))) seen.add(id)
    for (const id of open) for (const d of by.get(id) ?? []) { const next = d.a === id ? d.b : d.a; if (open.has(next) || path.includes(next)) continue; const on = [...chain, ...across(d, id)]; if (pierced(on)) walk(next, on, [...path, ...open, next], seen, next === GONG ? (d.y?.[0] ?? null) : null) }
  }
  function from(id: string): ReadonlySet<string> {
    const was = kept.get(id); if (was) return was
    const seen = new Set<string>(), [room, at] = id.split('@')
    if (open.has(room)) { for (const o of open) seen.add(o); for (const o of open) for (const d of by.get(o) ?? []) { const next = d.a === o ? d.b : d.a; if (!open.has(next)) for (const s of crossways(room)) { const on = o === room ? across(d, o) : [s, ...across(d, o)]; if (pierced(on)) walk(next, on, [...open, next], seen, next === GONG ? (d.y?.[0] ?? null) : null) } } }
    else walk(room, [], [room], seen, at === undefined ? null : Number(at))
    for (const p of panes.get(room) ?? []) seen.add(p); kept.set(id, seen); return seen
  }

  function standing(e: Eye): string[] {
    let best = -Infinity; const hits: [number, readonly string[]][] = []
    for (const s of g.spaces) { if (!s.out.holds(e.x, e.z, -0.3) || s.id === GONG) continue; for (const f of s.floors(e.x, e.z)) if (f <= e.y + 0.9 && e.y < f + Math.max(4, s.h)) { hits.push([f, ends.get(s.id) ?? [s.id]]); best = Math.max(best, f) } }
    return [...new Set(hits.filter(([f]) => f > best - 1.5).flatMap(([, ids]) => ids))].filter((id) => rooms.has(id) && id !== GONG).sort()
  }

  const level = (t: Tube, e: Eye) => t.gong.stops.reduce((b, s) => (s.y <= e.y + 0.9 && s.y > b.y ? s : b), t.gong.stops[0])
  function reach(e: Eye): [number, number] {
    const t = tube!, r = Math.hypot(e.x, e.z); if (r < t.out + 0.3) return [r < t.r && e.y > t.gong.y ? t.gong.y - TALL : -Infinity, Infinity]
    const s = level(t, e), far = r + t.r, here = Math.abs(t.gong.y - s.y) < 0.6, sill = here ? 0 : (1 - Math.min(1, t.gong.gateAt(s.id))) * t.leaf, up = Math.max(0, s.y + t.opening - e.y), down = Math.max(0, e.y - s.y - sill)
    return [here ? s.y - MARGIN : e.y - (down / (r - t.out)) * far - MARGIN, e.y + (up / (r - t.r)) * far + MARGIN]
  }

  /** With the gong docked over a pit, a narrow ring stays open around it; only who stands close to it looks down through. */
  const beside = (e: Eye, top: number) => !!tube && Math.abs(tube.gong.y - top) < 2 && e.y > top && e.y < top + 4 && Math.hypot(e.x, e.z) < tube.out + 2
  const doors = wall ? l.doors.filter((d) => wall.of(d.a) !== wall.of(d.b)).map((d) => (wall.of(d.a) ? d.p : d.q)) : []
  const walled = (e: Eye, ids: readonly string[]) => !!wall && ids.length > 0 && ids.every(wall.of) && doors.every((p) => Math.hypot(p[0] - e.x, p[1] - e.z) > wall.from)
  const zoneOf = (ids: Iterable<string>) => [...new Set([...ids].flatMap((id) => (id === TUBE ? [rooms.get(GONG)?.zone ?? []].flat() : [rooms.get(id)?.zone ?? []].flat())))] as Z[]
  function look(e: Eye): Seen<Z> | null {
    const inside = !!tube && Math.hypot(e.x, e.z) < tube.out + 0.3 && e.y < tube.top && e.y > -12, ids = standing(e); if (!ids.length && !inside) return null
    const stops = inside ? [...new Set(l.doors.filter((d) => d.b === GONG && d.y && e.y > d.y[0] - STEEP_UP && e.y < d.y[0] + overStop(d.y[0])).map((d) => `${GONG}@${d.y![0]}`))] : [], key = [...ids, ...stops].join(), old = last?.key === key ? last.seen : null
    const seen = old ? new Set(old.rooms) : new Set([...ids, ...stops].flatMap((id) => [...from(id)])); if (!old) last = { key, seen: { rooms: new Set(seen), zones: [], low: 0, high: 0 } }
    let low = Infinity, high = -Infinity
    const under = tube ? pits.find((q) => ids.some((id) => q.covers.includes(id))) : undefined; if (under) for (const id of [TUBE, ...under.sees]) seen.add(id)
    if (tube && (inside || seen.has(TUBE))) { seen.add(TUBE); [low, high] = reach(e); if (under && !inside) { const r = Math.hypot(e.x, e.z); low = -Infinity; high = Math.max(high, e.y + (Math.max(0, under.top - e.y) / (r - tube.out)) * (r + tube.r) + MARGIN) } for (const q of pits) if ((low < q.top && !(tube.gong.y > q.top + 3 && tube.gong.y < e.y)) || beside(e, q.top)) for (const id of q.covers) seen.add(id); if (high > tube.top - 1.5) seen.add('crown'); if (tube.gong.y + TALL < low || tube.gong.y - 1 > high) seen.delete(GONG); else seen.add(GONG) }
    if (tube && seen.has('crown') && tube.gong.y > tube.top - 8) { seen.add(GONG).add(TUBE); low = Math.min(low, tube.gong.y - TALL); high = Math.max(high, tube.top) }
    for (const q of windows) if (q.at(e.x, e.z) && ids.some((id) => q.rooms.includes(id))) for (const id of q.sees) seen.add(id)
    if (walled(e, ids)) for (const id of [...seen]) if (wall!.hides(id)) seen.delete(id)
    return { rooms: seen, zones: zoneOf(seen), low, high }
  }
  return { from, look, standing, also, pit, out, open }
}
export type Sight<Z extends string = string> = ReturnType<typeof sightOf<Z>>

/** What only rooms cover that have not come yet. The shaft is left out: it gives way storey by storey. */
export const onTheWay = (rooms: readonly { here: boolean; covers: readonly string[] }[]) => { const here = new Set(rooms.filter((r) => r.here).flatMap((r) => r.covers)); return [...new Set(rooms.filter((r) => !r.here).flatMap((r) => r.covers))].filter((c) => c !== TUBE && !here.has(c)) }

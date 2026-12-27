/** The floors as one draws them on paper. Every floor has a sheet of the same size, 222 units wide as in the museum of stone, so that lines, letters and dots are the same on all of them; only the scale differs. North is up. */
import { arcOf, meet, put, stepAside, survey, two, type Arc, type Box, type Name, type Wanted } from './planNames'
import { outline, polar, type Pt } from '../world/outline'
import { GONG, PLAN, POST, zoneNamed, type ZoneId } from '../world/plan'
import { GROUND, PLACES, plateOf, RIM, type FloorId, type Place } from './plan2d'

export const WIDE = 222, HIGH = 344
/** Where the sheet lies: its west and north edge in metres, and units to the metre. The bells need the whole length of the chain; the storeys are all drawn to one scale, so that one sees the bell grow narrower. */
interface Lay { x: number; z: number; k: number }
const GROUND_LAY: Lay = { x: -75, z: -72.5, k: WIDE / 150 }, STOREY: Lay = { x: -34.5, z: -40, k: WIDE / 69 }
export const layOf = (id: FloorId): Lay => (id === GROUND ? GROUND_LAY : STOREY)
export const on = (l: Lay, x: number, z: number): Pt => [(x - l.x) * l.k, (z - l.z) * l.k]

const n2 = (n: number) => Math.round(n * 100) / 100
const closedPath = (l: Lay, p: readonly Pt[]) => `M${p.map((q) => on(l, q[0], q[1]).map(n2).join(' ')).join('L')}Z`
const open = (l: Lay, p: readonly Pt[]) => `M${p.map((q) => on(l, q[0], q[1]).map(n2).join(' ')).join('L')}`
const circle = (l: Lay, c: Pt, r: number) => { const [x, y] = on(l, c[0], c[1]).map(n2), q = n2(r * l.k); return `M${n2(x - q)} ${y}a${q} ${q} 0 1 0 ${2 * q} 0a${q} ${q} 0 1 0 ${-2 * q} 0Z` }
const O: Pt = [0, 0]

export interface Drawn { place: Place; d: string }
export interface Paper { rooms: Drawn[]; /** what one can choose: the rooms, and the gong */ zones: Drawn[]; /** the thresholds between them */ doors: string; /** steps, links, the lips of the bells: thin lines on the floors */ lines: string; /** pillars and posts */ posts: string; /** the round hole the gong moves in */ shaft: string; /** the gong, for the floor it is at */ gong: string }
const strip = ([ax, az]: Pt, [bx, bz]: Pt, w: number): Pt[] => { const l = Math.hypot(bx - ax, bz - az) || 1, x = ((bz - az) / l) * (w / 2), z = (-(bx - ax) / l) * (w / 2); return [[ax + x, az + z], [bx + x, bz + z], [bx - x, bz - z], [ax - x, az - z]] }

/** The steps of the two flights that a floor shows: the lower half of the one that goes up from it, the upper half of the one that comes to it. */
function steps(id: FloorId, l: Lay): string {
  const below = PLAN.order[PLAN.order.indexOf(id) - 1]; let d = ''
  for (const side of ['west', 'east']) for (const [from, a, b] of [[id, 0.05, 0.47], [below, 0.53, 0.95]] as const) {
    const leg = PLAN.legs.find((q) => q.from === from && q.side === side); if (!leg) continue
    const n = leg.line.length - 1, w = leg.wide / 2 + 0.3, many = 16
    for (let i = 1; i < many; i++) { const [az, , r] = leg.line[Math.round((a + ((b - a) * i) / many) * n)]; d += open(l, [polar(O, r - w, az), polar(O, r + w, az)]) }
  }
  return d
}
function links(l: Lay): string { // the chain one crosses, link by link: one lies flat, the next stands on its edge
  const { from, to, wide } = PLAN.chain, many = 15, step = (to - from) / many; let d = ''
  for (let i = 0; i < many; i++) { const half = (i % 2 ? 0.16 : 0.32) * wide, z = from + step * (i + 0.5), long = step * 0.62; d += closedPath(l, [...Array(24)].map((_, k) => { const a = (k / 24) * 2 * Math.PI; return [half * Math.sin(a), z + long * Math.cos(a)] as Pt })) }
  return d
}
function draw(id: FloorId): Paper {
  const l = layOf(id), bells = id === GROUND ? PLAN.bells.map((b) => ({ c: b.centre, p: PLAN.rooms.find((r) => r.id === b.id)!.p })) : []
  const zones = PLACES[id].map((place) => ({ place, d: place.id === 'gong' ? circle(l, O, GONG.edge) : place.rings.map((r) => closedPath(l, r)).join('') }))
  return {
    zones, rooms: zones.filter((z) => z.place.id !== 'gong'),
    doors: PLAN.doors.filter((d) => plateOf(d.level) === id).map((d) => closedPath(l, strip(d.p, d.q, d.w - 0.3))).join(''),
    lines: steps(id, l) + (id === GROUND ? circle(l, [0, PLAN.start.z], PLAN.start.r - 2.2) + links(l) + circle(l, O, 16.2) : id === 'crown' ? [5.2, 7.2, 9.2].map((r) => circle(l, O, r)).join('') : '') + bells.map(({ c, p }) => closedPath(l, p.map(([x, z]) => [c[0] + (x - c[0]) * 0.86, c[1] + (z - c[1]) * 0.86] as Pt))).join(''),
    posts: (id === 'crown' ? '' : circle(l, O, POST.r)) + PLAN.solids.filter((s) => plateOf(s.level) === id).map((s) => closedPath(l, s.p)).join(''),
    shaft: id === 'crown' ? '' : circle(l, O, GONG.edge),
    gong: [7.4, GONG.table].map((r) => circle(l, O, r)).join(''),
  }
}
export const PAPER = Object.fromEntries(RIM.map((f) => [f.id, draw(f.id)])) as Record<FloorId, Paper>
/** The bells, pale under a storey that hangs over them: the same drawing at the scale of the storey. The Fire lies under them and shows only rock. */
const BENEATH = PLACES[GROUND].filter((p) => p.id !== 'gong').map((p) => p.rings.map((r) => closedPath(STOREY, r)).join(''))
export const beneath = (id: FloorId): readonly string[] => (id === GROUND || id === 'fire' ? [] : BENEATH)

const FRAME: Box = { x0: 0, x1: WIDE, z0: 0, z1: HIGH }
export const ARROW: Box = { x0: 1, x1: 25, z0: 5, z1: 31 }
/** The floor about the gong and the flights run along a wall, and so do their names. */
function along(id: FloorId, zone: ZoneId): Arc | undefined {
  const l = layOf(id), [cx, cz] = on(l, 0, 0)
  if (zone === 'round') return arcOf({ k: 'ring', c: [cx, cz], r0: 11 * l.k, r1: 21.5 * l.k })
  if (id === GROUND && (zone === 'bazaar' || zone === 'carillon')) return arcOf({ k: 'sector', c: [cx, cz], r0: 59.6 * l.k, r1: 64.8 * l.k, ...(zone === 'bazaar' ? { a0: 200, a1: 260 } : { a0: 100, a1: 160 }) })
  if (zone === 'hold') return arcOf({ k: 'sector', c: [cx, cz], r0: 50.6 * l.k, r1: 59.2 * l.k, a0: 325, a1: 395 })
  let best: Arc | undefined
  for (const [from, a, b] of [[id, 0.04, 0.47], [PLAN.order[PLAN.order.indexOf(id) - 1], 0.53, 0.96]] as const) for (const leg of PLAN.legs.filter((q) => q.from === from && PLAN.rooms.some((r) => r.id === `${from}-up-${q.side}` && zoneNamed(r.name) === zone))) {
    const n = leg.line.length - 1, part = leg.line.slice(Math.round(a * n), Math.round(b * n)), w = leg.wide / 2 + 0.3
    for (let i = 0; i < part.length; i++) { // the longest stretch that keeps its distance from the middle
      let j = i, lo = part[i][2], hi = lo; while (j + 1 < part.length && Math.max(hi, part[j + 1][2]) - Math.min(lo, part[j + 1][2]) <= 0.4) { j++; lo = Math.min(lo, part[j][2]); hi = Math.max(hi, part[j][2]) }
      const at = [part[i][0], part[j][0]], turns = Math.floor(Math.min(...at) / 360) * 360, a0 = Math.min(...at) - turns, a1 = Math.max(...at) - turns, mid = (lo + hi) / 2
      if (a1 - a0 > 20 && (!best || a1 - a0 > best.a1 - best.a0 + 1)) best = arcOf({ k: 'sector', c: [cx, cz], r0: (mid - w) * l.k, r1: (mid + w) * l.k, a0, a1 })
    }
  }
  return best
}
/** The name of half a storey lies level in its southern part, where the half is broadest. Among the bells the two flights are too narrow for theirs: it stands across them, between two bells. */
function half(id: FloorId, zone: ZoneId): Pt | undefined {
  if (id === GROUND && (zone === 'treasury' || zone === 'drawers')) return on(GROUND_LAY, zone === 'treasury' ? -25.5 : 25.5, 0)
  if (id === GROUND || id === 'crown') return undefined
  const main = PLAN.rooms.filter((r) => r.level === id && !r.way && !/hall/.test(r.id) && zoneNamed(r.name) === zone)[0]; if (!main) return undefined
  return on(layOf(id), ...polar(O, 17, main.p.reduce((s, q) => s + q[0], 0) > 0 ? 132 : 228))
}
const LISTS = new Map<FloorId, Omit<Wanted, 'name'>[]>()
/** One name for every room of a floor, and where it may stand. */
function wanted(id: FloorId): Omit<Wanted, 'name'>[] {
  const had = LISTS.get(id); if (had) return had
  const l = layOf(id), seen = new Map<ZoneId, Pt[]>(); for (const p of PLACES[id]) if (p.id !== 'gong') seen.set(p.id, [...(seen.get(p.id) ?? []), ...p.rings.flat()])
  const list = [...seen].map(([zone, points]) => {
    const bell = id === GROUND ? PLAN.bells.find((b) => b.id === zone) : undefined, q = points.map(([x, z]) => on(l, x, z)), xs = q.map((p) => p[0]), zs = q.map((p) => p[1])
    const at = bell ? on(l, bell.centre[0], bell.centre[1]) : half(id, zone)
    return { id: zone, at, box: at ? undefined : { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }, arc: at ? undefined : along(id, zone) }
  })
  LISTS.set(id, list); return list
}
/** Every room of a floor by its walls. A ring that lies within the one before it is the hole in its middle. */
export const wallsOn = (id: FloorId) => { const l = layOf(id); return PLACES[id].flatMap((p) => { const walls: { id: ZoneId; p: Pt[]; holes: Pt[][] }[] = []
  for (const r of p.rings) { const ring = r.map(([x, z]) => on(l, x, z)), last = walls.at(-1); if (last && ring.every(([x, z]) => outline({ k: 'poly', p: last.p }).holds(x, z))) last.holes.push(ring); else walls.push({ id: p.id, p: ring, holes: [] }) }
  return walls.map((w) => ({ id: w.id, out: outline({ k: 'poly', p: w.p, holes: w.holes }) })) }) }
/** Ever farther from a place, two units at a time. */
const STEPS = [...Array(41 * 41)].map((_, k) => [((k % 41) - 20) * 2, (Math.floor(k / 41) - 20) * 2] as const).sort((a, b) => Math.hypot(...a) - Math.hypot(...b))
const SURVEYS = new Map<FloorId, ReturnType<typeof survey>>()
const surveyed = (id: FloorId) => { if (!SURVEYS.has(id)) SURVEYS.set(id, survey(FRAME, wallsOn(id))); return SURVEYS.get(id)! }
const named = (id: FloorId, name: (z: ZoneId) => string): Wanted[] => wanted(id).map((w) => ({ ...w, name: name(w.id) }))
/** The names of the small map: one without a place stays out until the plan is opened large. */
export function fewNamesOn(size: number, name: (z: ZoneId) => string, id: FloorId): Name[] {
  const list = named(id, name), done = stepAside(list, size, FRAME, surveyed(id), [ARROW]); if (id !== GROUND) return done
  // the bells are what one looks for: in a script with broad letters their names may reach over their own wall, but not to another bell
  const bells = PLAN.bells.map((b) => ({ id: b.id as ZoneId, at: on(GROUND_LAY, b.centre[0], b.centre[1]) })), r = 11.6 * GROUND_LAY.k
  for (const b of bells) if (!done.some((n) => n.id === b.id)) {
    const free = (n: Name) => !done.some((o) => (o.parts ?? [o.box]).some((q) => meet(q, n.box, 1))) && !bells.some((o) => o.id !== b.id && Math.hypot(Math.max(n.box.x0 - o.at[0], 0, o.at[0] - n.box.x1), Math.max(n.box.z0 - o.at[1], 0, o.at[1] - n.box.z1)) < r), word = list.find((w) => w.id === b.id)!.name
    const found = [0, 4, -4, 8, -8, 12, -12, 16, -16].flatMap((dx) => [[word], two(word)].map((l) => put(b.id, l, b.at[0] + dx, b.at[1], size))).find(free); if (found) done.push(found)
  }
  return done
}
/** Every name of a floor, for the large plan: first those with a free place, then the others as near to their room as they lie on no other name, though it be across a wall. */
export function namesOn(size: number, name: (z: ZoneId) => string, id: FloorId): Name[] {
  const done = fewNamesOn(size, name, id), taken = (n: Name) => meet(n.box, ARROW) || n.box.x0 < 2 || n.box.x1 > WIDE - 2 || n.box.z0 < 2 || n.box.z1 > HIGH - 2 || done.some((o) => (o.parts ?? [o.box]).some((q) => meet(q, n.box, 0.8)))
  for (const w of named(id, name)) if (!done.some((n) => n.id === w.id)) {
    const [x, z] = w.at ?? (w.arc ? polar(w.arc.c, w.arc.r, (w.arc.a0 + w.arc.a1) / 2) : [(w.box!.x0 + w.box!.x1) / 2, (w.box!.z0 + w.box!.z1) / 2]), forms = [[w.name], two(w.name)]
    done.push(STEPS.flatMap(([i, j]) => forms.map((lines) => put(w.id, lines, x + i, z + j, size))).find((n) => !taken(n)) ?? put(w.id, two(w.name), x, z, size))
  }
  return done
}

const ORDER = RIM.map((f) => f.id)
/** The floors that the switch names: the one that is shown, one over it and one under it, and the visitor's own. An arrow stands at a neighbour beyond which there is more. */
export function near(shown: FloorId, here: FloorId): { id: FloorId; way?: 'up' | 'down' }[] {
  const i = ORDER.indexOf(shown), first = Math.max(0, Math.min(ORDER.length - 3, i - 1)), ids = ORDER.slice(first, first + 3), own = ORDER.indexOf(here), rows: { id: FloorId; way?: 'up' | 'down' }[] = ids.map((id) => { const k = ORDER.indexOf(id); return { id, ...(k === first && k > 0 && k < i ? { way: 'up' as const } : k === first + 2 && k < ORDER.length - 1 && k > i ? { way: 'down' as const } : {}) } })
  return ids.includes(here) ? rows : own < first ? [{ id: here }, ...rows] : [...rows, { id: here }]
}

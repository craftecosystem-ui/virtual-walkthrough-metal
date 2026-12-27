import { arc, polar, type Pt } from '../world/outline'
import { FLOORS, GONG, NAMES, PART, PLAN, zoneNamed, THE_GONG, type ZoneId } from '../world/plan'

export type FloorId = 'crown' | 'lamp' | 'sky' | 'body' | 'voice' | 'field' | 'market' | 'house' | 'mouth' | 'fire'
export type Pose = [x: number, z: number, yaw: number, pitch: number, y: number]
export interface Place { key: string; id: ZoneId; d: string; /** its outlines in metres: every room of it, and the holes in them */ rings: Pt[][]; open: boolean; pose?: Pose }
export interface Frame { x: number; z: number; r: number }
export interface Sheet { x: number; z: number; w: number; h: number }

const square = (r: number): Sheet => ({ x: -r, z: -r, w: 2 * r, h: 2 * r })
export const RIM: readonly { id: FloorId; reach: number; near: number; sheet: Sheet; wide?: Frame }[] = [
  { id: 'crown', reach: 18.5, near: 11, sheet: square(28), wide: { x: 0, z: 0, r: 28 } }, { id: 'lamp', reach: 31, near: 16, sheet: square(31) }, { id: 'sky', reach: 32, near: 16, sheet: square(32) }, { id: 'body', reach: 32.5, near: 16, sheet: square(32.5) }, { id: 'voice', reach: 33.5, near: 17, sheet: square(33.5) },
  { id: 'field', reach: 33.5, near: 17, sheet: square(33.5) }, { id: 'market', reach: 31, near: 16, sheet: square(31) }, { id: 'house', reach: 31, near: 16, sheet: square(31) }, { id: 'mouth', reach: 67.5, near: 29, sheet: { x: -67.5, z: -67.5, w: 135, h: 225.5 }, wide: { x: 0, z: 44.5, r: 114 } }, { id: 'fire', reach: 28.5, near: 15, sheet: square(28.5) },
]
export const GROUND: FloorId = 'mouth'
export const FLOOR = Object.fromEntries(RIM.map((f) => [f.id, f])) as Record<FloorId, (typeof RIM)[number]>
const O: Pt = [0, 0], LEVELS = PLAN.order.map((id) => ({ id: id as FloorId, y: FLOORS[id] }))
export const plateOf = (level: string): FloorId => (level === 'lip' ? 'mouth' : (level as FloorId))
const edge = Object.fromEntries(LEVELS.map(({ id }) => [id, Math.max(...PLAN.rooms.filter((r) => r.level === id).flatMap((r) => r.p.map(([x, z]) => Math.hypot(x, z))))])) as Record<FloorId, number>

const south = ([x, z]: Pt) => z > 0 && Math.abs(Math.atan2(x, z)) < 0.148
export function floorAt(x: number, z: number, y: number, was?: FloorId): FloorId {
  let k = 0; while (k < LEVELS.length - 1 && y > (LEVELS[k].y + LEVELS[k + 1].y) / 2 + (was === LEVELS[k].id ? 0.4 : was === LEVELS[k + 1].id ? -0.4 : 0)) k++
  const { id } = LEVELS[k]; return id !== GROUND && Math.hypot(x, z) > edge[id] + 0.6 ? GROUND : id
}
export function frameOf(id: FloorId, near: boolean, at: { x: number; z: number } | null, was?: Frame | null): Frame {
  const f = FLOOR[id]; if (near && at) return { x: at.x, z: at.z, r: f.near }
  if (at && f.wide && Math.hypot(at.x, at.z) > f.reach + (was?.r === f.wide.r ? -2.5 : 0.8)) return f.wide
  return { x: 0, z: 0, r: f.reach }
}

const n1 = (n: number) => Math.round(n * 10) / 10
const path = (p: readonly Pt[]) => `M${p.map(([x, z]) => `${n1(x)} ${n1(z)}`).join('L')}Z`
const turn = (p: readonly Pt[]) => p.reduce((s, [x, z], i) => { const [a, b] = p[(i + 1) % p.length]; return s + x * b - a * z }, 0)
const holed = (p: readonly Pt[], hole?: readonly Pt[]): Pt[][] => [[...p], ...(hole ? [turn(p) * turn(hole) > 0 ? [...hole].reverse() : [...hole]] : [])]
const ringed = (r: number) => `M${-r} 0a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`
const leg = (from: string, side: string, a: number, b: number) => {
  const l = PLAN.legs.find((q) => q.from === from && q.side === side); if (!l) return null
  const n = l.line.length - 1, part = l.line.slice(Math.round(a * n), Math.round(b * n) + 1), w = l.wide / 2 + 0.3
  return [[...part.map(([az, , r]) => polar(O, r + w, az)), ...[...part].reverse().map(([az, , r]) => polar(O, r - w, az))]]
}

/** What lies over what on the ground: the Hold hangs under the Lip, and the Lip lies under the landings. */
const over = (r: { id: string; level: string }) => (/^hold-/.test(r.id) ? 0 : r.level === 'lip' ? 1 : 2)
function places(id: FloorId): Place[] {
  const parts = new Map<string, Place>(), add = (zone: ZoneId, open: boolean, rings: Pt[][], pose?: Pose, d = rings.map(path).join('')) => { const key = `${zone}${open ? '' : '-shut'}`, was = parts.get(key); if (was) { was.d += d; was.rings.push(...rings) } else parts.set(key, { key, id: zone, d, rings: [...rings], open, ...(pose ? { pose } : {}) }) }
  const below = PLAN.order[PLAN.order.indexOf(id) - 1], foot = PLAN.legs.find((l) => l.from === id)?.line[0][2] ?? PLAN.legs.find((l) => l.to === id)!.line.at(-1)![2]
  const landing = (end: 'north' | 'south'): Pose | undefined => { if (id === GROUND) return undefined; const [x, z] = polar(O, foot, end === 'south' ? 181.5 : 1.5); return [n1(x), n1(z), end === 'south' ? 270 : 90, 0, FLOORS[id]] }
  for (const side of ['west', 'east'] as const) for (const [from, a, b, end] of [[id, 0.03, 0.47, side === 'west' ? 'south' : 'north'], [below, 0.53, 0.97, side === 'west' ? 'north' : 'south']] as const) {
    const d = from && leg(from, side, a, b), room = PLAN.rooms.find((r) => r.id === `${from}-up-${side}`)
    if (d && room) add(zoneNamed(room.name), PART(room.id), d, landing(end))
  }
  const rooms = PLAN.rooms.filter((r) => plateOf(r.level) === id && !r.ramp && r.id !== 'span-south').sort((a, b) => over(a) - over(b))
  for (const r of rooms) { const end = r.level !== 'lip' && r.way ? /-(north|south)$/.exec(r.id)?.[1] : undefined; add(zoneNamed(r.name), PART(r.id), holed(r.level === 'lip' ? r.p.filter((q) => !south(q)) : r.p, r.hole), end ? landing(end as 'north' | 'south') : undefined) }
  if (THE_GONG.stops.some((s) => s.id === id)) add('gong', true, [arc(O, GONG.edge, 0, 360, 120).slice(0, -1)], undefined, ringed(GONG.edge))
  return [...parts.values()]
}
export const PLACES = Object.fromEntries(RIM.map((f) => [f.id, places(f.id)])) as Record<FloorId, Place[]>
export const OPEN = Object.fromEntries(RIM.map((f) => [f.id, PLAN.rooms.some((r) => r.level === f.id && !r.way && PART(r.id))])) as Record<FloorId, boolean>

const ORDER = Object.keys(NAMES) as ZoneId[]
export const LISTED = Object.fromEntries(RIM.map((f) => { const seen = new Map<ZoneId, Place>(); for (const p of PLACES[f.id]) if (!seen.get(p.id)?.open) seen.set(p.id, p); return [f.id, [...seen.values()].sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id))] })) as Record<FloorId, Place[]>

export const BELLS = PLAN.bells.map((b) => ({ id: b.id as ZoneId, x: b.centre[0], z: b.centre[1], light: b.id === 'bidri' || b.id === 'iron' }))
export const onDark = (x: number, z: number) => BELLS.some((b) => b.light && Math.hypot(x - b.x, z - b.z) < 12.4)

const SPLIT = 11.6
const block = (half: number, y: number, h: number) => `M${-half} ${-y}V${-(y + h)}H${-SPLIT}V${-y}ZM${half} ${-y}V${-(y + h)}H${SPLIT}V${-y}Z`
const bell = (x: number) => `M${x - 11.4} -1.2C${x - 9} -3.4 ${x - 8.4} -8.6 ${x - 5} -11.6Q${x - 2.6} -13.4 ${x} -13.4T${x + 5} -11.6C${x + 8.4} -8.6 ${x + 9} -3.4 ${x + 11.4} -1.2Z`
export const SECTION: Record<FloorId, { d: string; y: number; edge: number }> = {
  crown: { d: 'M-12.4 -66.4H12.4C11.6 -72 8.4 -77 4.6 -80Q2 -82 0 -83.4Q-2 -82 -4.6 -80C-8.4 -77 -11.6 -72 -12.4 -66.4Z', y: 72, edge: 11 },
  lamp: { d: block(22.4, 56.4, 7), y: 60, edge: 22.4 }, sky: { d: block(23.4, 46.8, 7.8), y: 50.6, edge: 23.4 }, body: { d: block(24.6, 40.8, 4.4), y: 43, edge: 24.6 }, voice: { d: block(25.4, 30.2, 9), y: 34.6, edge: 25.4 }, field: { d: block(25.4, 21.2, 7.4), y: 25, edge: 25.4 },
  market: { d: block(25.6, 15.8, 4), y: 17.8, edge: 25.6 }, house: { d: block(22.4, 9, 5.2), y: 11.6, edge: 22.4 }, mouth: { d: `${block(22.4, 0.4, 7)}${bell(-38.4)}${bell(38.4)}`, y: 5.4, edge: 48 }, fire: { d: block(22.4, -8.6, 7), y: -5, edge: 22.4 },
}

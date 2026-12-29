import { FLOORS, SHAFT, SIGHT, THE_GONG, zoneOfRoom, type ZoneId } from '../world/plan'
import { GROUND } from './pit'
import { GONG, TUBE, type Eye, type Seen } from '../world/sight'

/** The highest edge under which one looks into the shaft: its distance from the middle of the shaft and its height over the floor, in metres. */
export interface Edge { r: number; h: number }
/** The arch of a gate in its middle, near its inner face. */
export const ARCH: Edge = { r: 10.6, h: 3.35 }
/** There is no arch in the Mouth: one stands in the open hall under a wide ring that leans inwards. From outside the hall its doors are the edge, lower than any arch. */
export const EDGES: Readonly<Partial<Record<string, Edge>>> = { mouth: { r: 12, h: 4.1 } }
const OUT = SHAFT.r + SHAFT.wall, MARGIN = 1, TALL = 4, /* no hall before a gate reaches farther out */ HALLS = 30

/** How high up the far wall of the shaft one sees under the edge. */
export function upTo(e: Eye, floor: number, edge: Edge): number {
  const r = Math.hypot(e.x, e.z), up = floor + edge.h - e.y; if (up <= 0) return e.y + MARGIN; if (r <= edge.r) return Infinity
  return e.y + (up / (r - edge.r)) * (r + SHAFT.r) + MARGIN
}

/** The gates stand north and south. Who stands beside their line in a room next to the hall sees them through no door. */
const before = (e: Eye) => Math.abs(e.x) < 1.2 * (Math.abs(e.z) - SHAFT.r)

/** The archive of the open air holds the wall of the great bell too, in whose thickness the ways from the landings to the lip and to the bridges run. The table of the plan knows only its floors, and from a flight it named the bridge behind a landing's door but not that wall: there stood the sky. */
const WALL = 'chain', STAIRS: readonly unknown[] = ['treasury', 'drawers'], OUT_THERE = /^(span|lip|landing|cross)-/
const walled = (s: Seen<ZoneId>, on: readonly string[]): Seen<ZoneId> => { if (!on.some((id) => STAIRS.includes(zoneOfRoom(id))) || s.rooms.has(WALL) || ![...s.rooms].some((id) => OUT_THERE.test(id))) return s; const z = zoneOfRoom(WALL); return { ...s, rooms: new Set([...s.rooms, WALL]), zones: z && !s.zones.includes(z) ? [...s.zones, z] : s.zones } }
/** What is seen from `e`. */
export function look(e: Eye): Seen<ZoneId> | null { const s = lookUp(e); return s && walled(s, SIGHT.standing(e)) }
/** The table of the plan takes every gate for lower than its arch is drawn, so that a storey over it was lacking and the sky stood in its place. */
function lookUp(e: Eye): Seen<ZoneId> | null {
  const s = SIGHT.look(e), r = Math.hypot(e.x, e.z); if (!s || !s.rooms.has(TUBE) || r < OUT + 0.3 || r > HALLS) return s
  const stop = THE_GONG.stops.reduce((b, q) => (q.y <= e.y + 0.9 && q.y > b.y ? q : b), THE_GONG.stops[0]), wide = SIGHT.standing(e).includes('round') ? EDGES[stop.id] : undefined; if (!wide && !before(e)) return s
  const high = upTo(e, stop.y, wide ?? ARCH); if (!(high > s.high)) return s
  const rooms = new Set(s.rooms), zones = new Set(s.zones), top = zoneOfRoom('crown'); if (high > FLOORS.crown - 1.5) { rooms.add('crown'); if (top) zones.add(top) }
  if (THE_GONG.y + TALL >= s.low && THE_GONG.y - 1 <= high) rooms.add(GONG)
  return { rooms, zones: [...zones], low: s.low, high }
}

/** From the storey over the Mouth one looks down the shaft, open round about below it, into the Round. The table of the plan does not say so, and a closed floor lies in the pit until that hall is here. Only for the picture: no cover and no door waits for it. */
export function groundIn(e: Eye, s: Seen<ZoneId> | null): Seen<ZoneId> | null {
  const k = THE_GONG.stops.findIndex((q) => q.id === GROUND) + 1, stop = THE_GONG.stops[k], r = Math.hypot(e.x, e.z), up = e.y - stop.y; if (!s || !s.rooms.has(TUBE) || s.rooms.has(GROUND_HALL) || r <= SHAFT.r || r > HALLS || !before(e) || up < 0 || up > 3 || s.low > stop.y || Math.abs(THE_GONG.y - stop.y) < 1.5) return s
  const z = zoneOfRoom(GROUND_HALL); return { ...s, rooms: new Set([...s.rooms, GROUND_HALL]), zones: z && !s.zones.includes(z) ? [...s.zones, z] : s.zones }
}
const GROUND_HALL = 'round'

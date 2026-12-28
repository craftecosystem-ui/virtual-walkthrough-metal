import { CORE } from '../world/behind'
import { LAYOUT } from '../world/plan'

interface Spot { x: number; y: number; z: number }
const MOUTH = /^mouth-(?:north|south)$/, STAIRS: readonly string[] = ['treasury', 'drawers'], WAY: readonly string[] = ['chain', 'cymbals'], /** So near its door, on the bridges, one is on the way in, metres. */ NEAR = 14, /** The floor of the hall and no storey over or under it, by the height of the eye, metres. */ FLOOR = [0, 4]
/** The two ways into the hall from the bridges: the small room before it, and the middle of its outer door. */
export const MOUTHS = LAYOUT.doors.flatMap((d) => (MOUTH.test(d.a) && d.b.startsWith('cross-') ? [{ id: d.a as string, at: d.p }] : []))

/** The room before the hall to which the visitor is on the way, or in which one is already: over the Chain, on a bridge close to its door, and in the hall itself, on its gong too. Null anywhere else. `eye`: where the eye is. */
export function inward(zone: string, eye: Spot): string | null {
  if (eye.y < FLOOR[0] || eye.y > FLOOR[1]) return null
  const [m] = MOUTHS.map((q) => ({ id: q.id, d: Math.hypot(q.at[0] - eye.x, q.at[1] - eye.z) })).sort((a, b) => a.d - b.d); if (!m) return null
  return WAY.includes(zone) || ((zone === 'round' || zone === 'gong' || STAIRS.includes(zone)) && (Math.hypot(eye.x, eye.z) < CORE.r || m.d < NEAR)) ? m.id : null
}
/** A storey of the shaft: its foot and its top, metres, and whether its light form is meant. */
export interface Storey { low: number; top: number; light: boolean }
/** What comes before all other rooms on that way, the smallest number first: the small room, the hall, the gong in its middle, and over it the storeys of the shaft in their light form, from below, for one looks up into them as soon as one is in the hall; the one under its floor last. Then the storey round the gong itself, and from the door of the hall on (`inside`) the others: whoever walks on stands on the gong four seconds later. Null for everything else. */
export function firstIn(mouth: string | null, covers: readonly string[], storey: Storey | null, inside = false): number | null {
  if (mouth === null) return null
  if (storey) return storey.top < 0 ? (storey.light ? 90 : null) : storey.light ? 10 + storey.top : around(storey, 0) ? 100 : inside ? 200 + storey.top : null
  /* the bridge before the hall's door is reached first */ return covers.some((c) => c.startsWith('cross-')) ? -1 : covers.includes(mouth) ? 0 : covers.includes('round') ? 1 : covers.includes('gong') ? 2 : null
}
/** On the flights the light forms of the storeys next to the visitor come beside the rooms: at the top one looks through the landing and the hall into the shaft, and its arch was black there until the storey had come. The nearest first; null for all others, on the ground floor (`firstIn`) and outside the stairs. `y`: how high the eye is. */
export function byTheStairs(zone: string, y: number, storey: Storey): number | null {
  if (!storey.light || !STAIRS.includes(zone) || y <= FLOOR[1]) return null; const off = Math.max(storey.low - y, y - storey.top, 0); return off < 8 ? 10 + off : null
}
/** The doors through which one looks out of the great bell from its stairs, and their floors. */
const OUT = LAYOUT.doors.flatMap((d) => (/^(?:cross|span)-/.test(d.a) !== /^(?:cross|span)-/.test(d.b) && /-(?:north|south)$/.test(/^(?:cross|span)-/.test(d.a) ? d.b : d.a) ? [{ x: d.p[0], z: d.p[1], half: d.w / 2, y: d.y ? Math.min(...d.y) : 0 }] : []))
/** The flights run round between two walls, the inner one 22.4 metres from the middle. So far one sees along it from a point out there, up to where the line touches that wall; an eye and a door see each other when they are no farther apart than both together. */
const past = (x: number, z: number) => Math.sqrt(Math.max(0, x * x + z * z - 22.4 ** 2))
/** Whether the walls of the flight hide everything outside from somebody: then no bell out there may darken the view. `on`: the rooms one stands in; `eye`: where the eye is. */
export const enclosed = (on: readonly string[], eye: Spot) => on.length > 0 && on.every((id) => /-up-(?:east|west)$/.test(id)) && !OUT.some((d) => Math.abs(eye.y - d.y) < 8 && Math.hypot(eye.x - d.x, eye.z - d.z) <= past(eye.x, eye.z) + past(d.x, d.z) + d.half)
/** Whether this storey stands round somebody on a floor so high, metres. */
export const around = (s: { low: number; top: number }, floor: number) => s.low <= floor + 0.5 && s.top > floor + 0.5
/** Whether the visitor is past the outer door of the hall. */
export const inHall = (eye: Spot) => Math.hypot(eye.x, eye.z) < CORE.r
/** Zones whose rooms nothing closes against each other: the open air, the Hold with its windows from room to room, and the gong. */
const OPEN: readonly string[] = ['link', 'chain', 'cymbals', 'carillon', 'bazaar', 'hold', 'gong']
const ZONE_OF = new Map<string, string>(LAYOUT.rooms.map((r) => [r.id, r.zone]))
/** For whom the view may go dark on foot: only for the rooms the visitor stands in. Every other room of the zone lies behind a door that is closed while it is on its way (dusk.ts), so nobody sees that it is missing: the landings of all storeys are one zone, and so are the hall and the bridges. Null where that does not hold: on the bridges, for the hall is what hangs under the great bell before one and no door stands for it there; and where nobody can tell the room. There all that is in sight counts. */
export const grounded = (zone: string, standing: () => readonly string[]) => { if (OPEN.includes(zone)) return null; const l = standing(); return l.some((id) => ZONE_OF.get(id) === zone) && !(zone === 'round' && l.some((id) => id.startsWith('cross-'))) ? l : null }

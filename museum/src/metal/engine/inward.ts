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
  return covers.includes(mouth) ? 0 : covers.includes('round') ? 1 : covers.includes('gong') ? 2 : null
}
/** Whether this storey stands round somebody on a floor so high, metres. */
export const around = (s: { low: number; top: number }, floor: number) => s.low <= floor + 0.5 && s.top > floor + 0.5
/** Whether the visitor is past the outer door of the hall. */
export const inHall = (eye: Spot) => Math.hypot(eye.x, eye.z) < CORE.r
/** The small rooms before the hall belong to the same zone as the landings of every storey over them. Whoever stands in one waits for that room and for no landing: none of them is seen from there, and the ways to the stairs have their closed doors. Null where the visitor stands in none. */
export const grounded = (zone: string, standing: () => readonly string[]) => { const l = STAIRS.includes(zone) ? standing().filter((id) => MOUTH.test(id)) : []; return l.length ? l : null }

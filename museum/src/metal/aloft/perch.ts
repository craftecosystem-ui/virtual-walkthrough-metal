/** Places in the air one is lifted to. Each goes round the axis of the great bell, always outside the great rings, so that none of them is ever flown through. No three.js in here. */
import { PLAN, type ZoneId } from '../world/plan'

export type PerchId = 'whole' | 'bells'
export interface Perch { id: PerchId; /** whose rooms have to be here before anything is shown */ zone: ZoneId; /** the middle one looks at */ mid: [number, number, number]; /** metres away: nearest, at first, farthest */ far: [number, number, number]; /** compass way one looks at first, and how steeply down: least, at first, most; degrees */ yaw: number; down: [number, number, number] }
/** The outermost of the great rings, with its breadth: nearer than this no eye goes. */
export const CLEAR = Math.max(...PLAN.orbits.map((o) => o.r)) + 4
export const PERCHES: readonly Perch[] = [
  { id: 'whole', zone: 'chain', mid: [0, 36, 0], far: [CLEAR, 132, 210], yaw: 38, down: [24, 40, 70] },
  { id: 'bells', zone: 'chain', mid: [0, 22, 0], far: [CLEAR + 6, 116, 190], yaw: 24, down: [0, 1.5, 22] }, // the eight bells hang under the lip: from higher up it hides them
]
export const ON_OFFER = PERCHES
export interface Air { yaw: number; down: number; far: number }
/** Keeps the eye clear of the rings, and off the straight-down view where left and right change places. */
export const held = (p: Perch, a: Air): Air => ({ yaw: ((a.yaw % 360) + 360) % 360, down: Math.min(p.down[2], Math.max(p.down[0], a.down)), far: Math.min(p.far[2], Math.max(p.far[0], a.far)) })
export function eye(p: Perch, a: Air): [number, number, number] {
  const y = (a.yaw * Math.PI) / 180, d = (a.down * Math.PI) / 180, r = Math.cos(d) * a.far; return [p.mid[0] - Math.sin(y) * r, p.mid[1] + Math.sin(d) * a.far, p.mid[2] + Math.cos(y) * r]
}
/** From one of the eight bells or the way to them one is lifted to look at their ring, from everywhere else over the great bell. */
export const perchFor = (zone: ZoneId): PerchId => (['round', ...PLAN.bells.map((b) => b.id)].includes(zone) ? 'bells' : 'whole')
